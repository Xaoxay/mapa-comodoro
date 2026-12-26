const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', 'data');
const SHOPS_FILE = path.join(DATA_DIR, 'shops.json');

// Bounding box covering Comodoro Rivadavia (Centro, Loma, Pueyrredón, Roca, Km 3-8, Palazzo, Rada Tilly)
const BBOX = '-45.94,-67.60,-45.77,-67.43';

const OVERPASS_QUERY = `
[out:json][timeout:30];
(
  node["shop"]["name"](${BBOX});
  way["shop"]["name"](${BBOX});
  node["amenity"~"^(cafe|restaurant|fast_food|bar|pub|ice_cream|bakery|pharmacy|beauty_salon|veterinary)$"]["name"](${BBOX});
  way["amenity"~"^(cafe|restaurant|fast_food|bar|pub|ice_cream|bakery|pharmacy|beauty_salon|veterinary)$"]["name"](${BBOX});
);
out center tags;
`;

function mapCategory(tags) {
  const shop = (tags.shop || '').toLowerCase();
  const amenity = (tags.amenity || '').toLowerCase();

  if (
    ['cafe', 'restaurant', 'fast_food', 'bar', 'pub', 'ice_cream', 'bakery'].includes(amenity) ||
    [
      'bakery',
      'butcher',
      'supermarket',
      'convenience',
      'greengrocer',
      'deli',
      'pastry',
      'confectionery',
      'beverages',
      'alcohol',
      'wine',
      'coffee',
      'chocolate',
      'seafood',
      'pasta',
      'kiosk',
      'ice_cream',
      'health_food'
    ].includes(shop)
  ) {
    return 'gastronomia';
  }

  if (
    [
      'clothes',
      'shoes',
      'fashion',
      'boutique',
      'bag',
      'jewelry',
      'watches',
      'fabric',
      'tailor',
      'sports',
      'baby_goods',
      'second_hand'
    ].includes(shop)
  ) {
    return 'indumentaria';
  }

  if (
    [
      'electronics',
      'mobile_phone',
      'computer',
      'hifi',
      'video_games',
      'telecommunication',
      'camera'
    ].includes(shop)
  ) {
    return 'tecnologia';
  }

  if (
    [
      'furniture',
      'hardware',
      'doityourself',
      'interior_decoration',
      'houseware',
      'garden_centre',
      'florist',
      'paint',
      'lighting',
      'appliance',
      'bed',
      'carpet',
      'curtain',
      'kitchen'
    ].includes(shop)
  ) {
    return 'hogar';
  }

  if (
    ['pharmacy', 'beauty_salon', 'veterinary'].includes(amenity) ||
    [
      'hairdresser',
      'beauty',
      'cosmetics',
      'chemist',
      'optician',
      'perfumery',
      'massage',
      'medical_supply',
      'herbalist'
    ].includes(shop)
  ) {
    return 'salud';
  }

  if (
    [
      'car_repair',
      'car_parts',
      'tyres',
      'laundry',
      'dry_cleaning',
      'copyshop',
      'travel_agency',
      'real_estate',
      'locksmith',
      'shoe_repair',
      'bicycle'
    ].includes(shop)
  ) {
    return 'servicios';
  }

  return 'otros';
}

function describeType(tags) {
  const map = {
    cafe: 'Cafetería',
    restaurant: 'Restaurante',
    fast_food: 'Comida rápida',
    bar: 'Bar',
    pub: 'Pub / Cervecería',
    ice_cream: 'Heladería',
    bakery: 'Panadería',
    pharmacy: 'Farmacia',
    supermarket: 'Supermercado',
    convenience: 'Almacén / Despensa',
    kiosk: 'Kiosco',
    butcher: 'Carnicería',
    greengrocer: 'Verdulería',
    clothes: 'Tienda de indumentaria',
    shoes: 'Zapatería',
    hardware: 'Ferretería',
    hairdresser: 'Peluquería',
    beauty: 'Estética y belleza',
    electronics: 'Electrónica',
    mobile_phone: 'Celulares y accesorios',
    computer: 'Computación',
    books: 'Librería',
    stationery: 'Librería / Papelería',
    pet: 'Veterinaria / Pet shop',
    veterinary: 'Veterinaria',
    florist: 'Florería',
    furniture: 'Mueblería',
    car_repair: 'Taller mecánico',
    car_parts: 'Repuestos automotor',
    optician: 'Óptica',
    jewelry: 'Joyería',
    sports: 'Artículos deportivos',
    toys: 'Juguetería',
    gift: 'Regalería',
    laundry: 'Lavandería',
    copyshop: 'Gráfica / Fotocopias'
  };
  const key = (tags.amenity || tags.shop || '').toLowerCase();
  const base = map[key] || 'Comercio local';
  const cuisine = tags.cuisine ? ` · ${tags.cuisine.replace(/_/g, ' ')}` : '';
  return `${base}${cuisine} en Comodoro Rivadavia.`;
}

function inferBarrio(lat, lng, tags) {
  if (tags['addr:suburb']) return tags['addr:suburb'];
  if (lat < -45.915) return 'Rada Tilly';
  if (lat > -45.82) return 'Km 8';
  if (lat > -45.833) return 'Km 5';
  if (lat > -45.847) return 'Km 3';
  if (lng > -67.49 && lat >= -45.872 && lat <= -45.855) return 'Centro';
  if (lng <= -67.49 && lng > -67.508 && lat >= -45.876 && lat <= -45.858) return 'La Loma';
  if (lat < -45.876 && lng <= -67.50) return 'Pueyrredón';
  if (lat < -45.876 && lng > -67.50) return 'Roca';
  return 'Comodoro Rivadavia';
}

function buildAddress(tags) {
  const street = tags['addr:street'] || '';
  const number = tags['addr:housenumber'] || '';
  if (street && number) return `${street} ${number}`;
  if (street) return street;
  return '';
}

function extractPhone(tags) {
  const raw = tags['contact:whatsapp'] || tags['contact:phone'] || tags.phone || '';
  return raw.replace(/^\+54\s*9?\s*/, '').trim();
}

function extractInstagram(tags) {
  const ig = tags['contact:instagram'] || tags.instagram || '';
  if (!ig) return '';
  if (ig.startsWith('http')) {
    const match = ig.match(/instagram\.com\/([^/?#]+)/i);
    return match ? `@${match[1]}` : '';
  }
  return ig.startsWith('@') ? ig : `@${ig}`;
}

async function fetchOverpass() {
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter'
  ];

  let lastError = null;
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'MapaComodoro/1.0'
        },
        body: `data=${encodeURIComponent(OVERPASS_QUERY)}`
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} en ${endpoint}`);
      return await res.json();
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

async function main() {
  console.log('Consultando comercios reales de Comodoro Rivadavia en OpenStreetMap...');
  const json = await fetchOverpass();
  const elements = Array.isArray(json.elements) ? json.elements : [];
  console.log(`Elementos recibidos de OSM: ${elements.length}`);

  const seen = new Set();
  const imported = [];
  const now = new Date().toISOString();

  for (const el of elements) {
    const tags = el.tags || {};
    const name = String(tags.name || '').trim();
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    // Deduplicate nearby entries with the same normalized name
    const dedupKey = `${name.toLowerCase()}|${lat.toFixed(3)}|${lng.toFixed(3)}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    imported.push({
      id: `osm-${el.type}-${el.id}`,
      ownerId: 'osm',
      ownerName: 'OpenStreetMap Comodoro',
      name,
      category: mapCategory(tags),
      description: tags.description || describeType(tags),
      barrio: inferBarrio(lat, lng, tags),
      address: buildAddress(tags),
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      whatsapp: extractPhone(tags),
      instagram: extractInstagram(tags),
      schedule: tags.opening_hours || '',
      imageUrl: '',
      promoText: '',
      isOpen: true,
      createdAt: now,
      updatedAt: now
    });
  }

  // Keep any real user-created shops (non-seed, non-osm)
  let existingUserShops = [];
  if (fs.existsSync(SHOPS_FILE)) {
    try {
      const current = JSON.parse(fs.readFileSync(SHOPS_FILE, 'utf8'));
      existingUserShops = current.filter(
        (s) => s.ownerId && s.ownerId !== 'seed' && s.ownerId !== 'osm'
      );
    } catch {
      existingUserShops = [];
    }
  }

  // Sort alphabetically for clean browsing
  imported.sort((a, b) => a.name.localeCompare(b.name, 'es'));

  const finalShops = [...existingUserShops, ...imported];
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(SHOPS_FILE, JSON.stringify(finalShops, null, 2), 'utf8');

  // Print breakdown by category
  const counts = {};
  for (const s of imported) {
    counts[s.category] = (counts[s.category] || 0) + 1;
  }
  console.log(`Guardados ${finalShops.length} locales reales (${imported.length} de OSM + ${existingUserShops.length} de usuarios).`);
  console.log('Por categoría:', counts);
}

main().catch((err) => {
  console.error('Error importando locales:', err.message);
  process.exit(1);
});
