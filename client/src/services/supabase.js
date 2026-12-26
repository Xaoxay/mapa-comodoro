import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const IS_GITHUB_PAGES =
  import.meta.env.VITE_GITHUB_PAGES === 'true' ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io'));

export const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

export const BACKEND_MODE = supabase
  ? 'supabase'
  : IS_GITHUB_PAGES
    ? 'static'
    : 'api';

export function normalizeShopObject(shop) {
  const reviews = Array.isArray(shop.reviews) ? shop.reviews : [];
  const avgRating =
    reviews.length > 0
      ? Number(
          (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
        )
      : 0;
  return {
    businessType: 'local',
    hasDelivery: false,
    deliveryZone: '',
    acceptsMercadoPago: false,
    promoText: '',
    promoExpiresAt: null,
    statusNote: '',
    verified: Boolean(shop.ownerId && shop.ownerId !== 'osm' && shop.ownerId !== 'seed'),
    gallery: [],
    stats: { views: 0, directions: 0, whatsapp: 0, shares: 0 },
    ...shop,
    reviews,
    avgRating,
    reviewCount: reviews.length
  };
}

export function rowToShop(row) {
  if (!row) return null;
  return normalizeShopObject({
    id: row.id,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    name: row.name,
    category: row.category,
    businessType: row.business_type,
    description: row.description,
    barrio: row.barrio,
    address: row.address,
    lat: Number(row.lat),
    lng: Number(row.lng),
    whatsapp: row.whatsapp,
    instagram: row.instagram,
    schedule: row.schedule,
    imageUrl: row.image_url,
    gallery: Array.isArray(row.gallery) ? row.gallery : [],
    hasDelivery: Boolean(row.has_delivery),
    deliveryZone: row.delivery_zone || '',
    acceptsMercadoPago: Boolean(row.accepts_mercado_pago),
    promoText: row.promo_text || '',
    promoExpiresAt: row.promo_expires_at || null,
    statusNote: row.status_note || '',
    verified: Boolean(row.verified),
    reviews: Array.isArray(row.reviews) ? row.reviews : [],
    stats: row.stats || { views: 0, directions: 0, whatsapp: 0, shares: 0 },
    isOpen: Boolean(row.is_open),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  });
}

export function shopPayloadToRow(payload) {
  return {
    name: payload.name,
    category: payload.category,
    business_type: payload.businessType || 'local',
    description: payload.description || '',
    barrio: payload.barrio || 'Comodoro Rivadavia',
    address: payload.address || '',
    lat: Number(payload.lat),
    lng: Number(payload.lng),
    whatsapp: payload.whatsapp || '',
    instagram: payload.instagram || '',
    schedule: payload.schedule || '',
    image_url: payload.imageUrl || payload.gallery?.[0] || '',
    gallery: Array.isArray(payload.gallery) ? payload.gallery.slice(0, 5) : [],
    has_delivery: Boolean(payload.hasDelivery),
    delivery_zone: payload.deliveryZone || '',
    accepts_mercado_pago: Boolean(payload.acceptsMercadoPago),
    promo_text: payload.promoText || '',
    promo_expires_at: payload.promoText ? payload.promoExpiresAt || null : null,
    status_note: payload.statusNote || '',
    is_open: Boolean(payload.isOpen),
    updated_at: new Date().toISOString()
  };
}

export async function uploadImageToSupabase(file) {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from('shop-photos')
    .upload(fileName, file, { cacheControl: '3600', upsert: false });
  if (error) throw new Error(error.message || 'No se pudo subir la imagen a Supabase.');
  const { data } = supabase.storage.from('shop-photos').getPublicUrl(fileName);
  return data.publicUrl;
}
