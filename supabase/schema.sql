-- Mapa Comodoro — Esquema completo para Supabase (Postgres + Auth + Realtime + Storage)
-- Copiá y ejecutá este archivo completo en Supabase Dashboard -> SQL Editor -> Run

create extension if not exists "pgcrypto";

-- 1. Tabla principal de tiendas y emprendimientos
create table if not exists public.shops (
  id text primary key default gen_random_uuid()::text,
  owner_id text not null default 'osm',
  owner_name text not null default 'OpenStreetMap Comodoro',
  name text not null,
  category text not null default 'otros',
  business_type text not null default 'local',
  description text not null default '',
  barrio text not null default 'Comodoro Rivadavia',
  address text not null default '',
  lat double precision not null,
  lng double precision not null,
  whatsapp text not null default '',
  instagram text not null default '',
  schedule text not null default '',
  image_url text not null default '',
  gallery jsonb not null default '[]'::jsonb,
  has_delivery boolean not null default false,
  delivery_zone text not null default '',
  accepts_mercado_pago boolean not null default false,
  promo_text text not null default '',
  promo_expires_at timestamptz null,
  status_note text not null default '',
  verified boolean not null default false,
  reviews jsonb not null default '[]'::jsonb,
  stats jsonb not null default '{"views":0,"directions":0,"whatsapp":0,"shares":0}'::jsonb,
  is_open boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Tabla de favoritos por usuario autenticado
create table if not exists public.user_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  shop_id text not null references public.shops(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, shop_id)
);

-- 3. Tabla de reportes de la comunidad
create table if not exists public.shop_reports (
  id uuid primary key default gen_random_uuid(),
  shop_id text not null references public.shops(id) on delete cascade,
  shop_name text not null,
  reason text not null,
  details text not null default '',
  reporter_name text not null default 'Vecino de Comodoro',
  created_at timestamptz not null default now()
);

-- Activar Realtime en shops
alter publication supabase_realtime add table public.shops;

-- Row Level Security (RLS)
alter table public.shops enable row level security;
alter table public.user_favorites enable row level security;
alter table public.shop_reports enable row level security;

-- Cualquiera (invitados y registrados) puede ver tiendas
create policy "shops_select_public" on public.shops
  for select using (true);

-- Usuarios autenticados pueden crear sus tiendas
create policy "shops_insert_auth" on public.shops
  for insert to authenticated
  with check (owner_id = auth.uid()::text);

-- Dueños pueden editar sus tiendas, o usuarios autenticados pueden reclamar tiendas sin dueño / dejar reseña
create policy "shops_update_auth" on public.shops
  for update to authenticated
  using (owner_id = auth.uid()::text or owner_id in ('osm', 'seed'))
  with check (true);

-- Dueños pueden eliminar sus tiendas
create policy "shops_delete_owner" on public.shops
  for delete to authenticated
  using (owner_id = auth.uid()::text);

-- Favoritos: cada usuario administra los suyos
create policy "favorites_own_all" on public.user_favorites
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Reportes: cualquiera puede enviar un reporte
create policy "reports_insert_public" on public.shop_reports
  for insert with check (true);

-- Bucket público de fotos (shop-photos)
insert into storage.buckets (id, name, public)
values ('shop-photos', 'shop-photos', true)
on conflict (id) do nothing;

create policy "shop_photos_public_read" on storage.objects
  for select using (bucket_id = 'shop-photos');

create policy "shop_photos_auth_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'shop-photos');
