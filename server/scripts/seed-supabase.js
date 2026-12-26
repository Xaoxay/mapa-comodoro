// Script para cargar los 135 locales reales de Comodoro Rivadavia en tu tabla public.shops de Supabase
// Uso:
//   $env:SUPABASE_URL="https://TU-PROYECTO.supabase.co"
//   $env:SUPABASE_SERVICE_ROLE_KEY="TU-SERVICE-ROLE-KEY"
//   node server/scripts/seed-supabase.js

const fs = require('fs');
const path = require('path');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Definí SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY antes de ejecutar este script.');
  process.exit(1);
}

const shopsPath = path.join(__dirname, '..', 'data', 'shops.json');
const shops = JSON.parse(fs.readFileSync(shopsPath, 'utf8'));

const rows = shops.map((s) => ({
  id: s.id,
  owner_id: s.ownerId || 'osm',
  owner_name: s.ownerName || 'OpenStreetMap Comodoro',
  name: s.name,
  category: s.category || 'otros',
  business_type: s.businessType || 'local',
  description: s.description || '',
  barrio: s.barrio || 'Comodoro Rivadavia',
  address: s.address || '',
  lat: Number(s.lat),
  lng: Number(s.lng),
  whatsapp: s.whatsapp || '',
  instagram: s.instagram || '',
  schedule: s.schedule || '',
  image_url: s.imageUrl || '',
  gallery: Array.isArray(s.gallery) ? s.gallery : [],
  has_delivery: Boolean(s.hasDelivery),
  delivery_zone: s.deliveryZone || '',
  accepts_mercado_pago: Boolean(s.acceptsMercadoPago),
  promo_text: s.promoText || '',
  promo_expires_at: s.promoExpiresAt || null,
  status_note: s.statusNote || '',
  verified: Boolean(s.verified),
  reviews: Array.isArray(s.reviews) ? s.reviews : [],
  stats: s.stats || { views: 0, directions: 0, whatsapp: 0, shares: 0 },
  is_open: s.isOpen !== false
}));

async function main() {
  const res = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/shops`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates'
    },
    body: JSON.stringify(rows)
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Error Supabase (${res.status}): ${text}`);
  }
  console.log(`¡Listo! Se cargaron ${rows.length} locales de Comodoro Rivadavia en Supabase.`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
