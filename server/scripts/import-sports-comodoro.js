const fs = require('fs');
const path = require('path');

const SERVER_SHOPS_FILE = path.join(__dirname, '..', 'data', 'shops.json');
const CLIENT_SHOPS_FILE = path.join(__dirname, '..', '..', 'client', 'public', 'data', 'shops.json');

const BBOX = '-45.95,-67.62,-45.74,-67.35';

const OVERPASS_SPORTS_QUERY = `
[out:json][timeout:30];
(
  node["leisure"~"^(sports_centre|fitness_centre|stadium|pitch|swimming_pool|track|marina|slipway)$"]["name"](${BBOX});
  way["leisure"~"^(sports_centre|fitness_centre|stadium|pitch|swimming_pool|track|marina|slipway)$"]["name"](${BBOX});
  node["club"="sport"]["name"](${BBOX});
  way["club"="sport"]["name"](${BBOX});
);
out center tags;
`;

// Curated iconic public sports & coastal activity spots in Comodoro Rivadavia & Rada Tilly
const CURATED_SPORTS_SPOTS = [
  {
    id: 'sport-costanera-nautico',
    ownerId: 'osm',
    ownerName: 'Zonas Deportivas Comodoro',
    name: 'Playa Costanera & Club Náutico Espora',
    category: 'deportes',
    businessType: 'local',
    description: 'Zona náutica y costera para kayak, SUP, remo, natación en aguas abiertas y running por el Paseo Costero.',
    barrio: 'Centro',
    address: 'Av. Costanera / Club Náutico Comandante Espora',
    lat: -45.8622,
    lng: -67.4738,
    whatsapp: '',
    instagram: '',
    schedule: 'Acceso libre · Náutica con luz diurna y sin alerta de viento',
    imageUrl: '',
    gallery: [],
    hasDelivery: false,
    deliveryZone: '',
    acceptsMercadoPago: false,
    promoText: '',
    promoExpiresAt: null,
    statusNote: 'Zona náutica habilitada hasta 350 m de la costa',
    verified: true,
    isOpen: true
  },
  {
    id: 'sport-playa-km3-ypf',
    ownerId: 'osm',
    ownerName: 'Zonas Deportivas Comodoro',
    name: 'Playa Km 3 & Club Náutico YPF',
    category: 'deportes',
    businessType: 'local',
    description: 'Punto clásico de deportes acuáticos en Zona Norte: kitesurf, windsurf, kayak, vela ligera y natación costera.',
    barrio: 'Km 3',
    address: 'Costanera Km 3 · Club Náutico YPF',
    lat: -45.8396,
    lng: -67.4608,
    whatsapp: '',
    instagram: '',
    schedule: 'Acceso libre · Recomendado con chaleco y sin viento oeste fuerte',
    imageUrl: '',
    gallery: [],
    hasDelivery: false,
    deliveryZone: '',
    acceptsMercadoPago: false,
    promoText: '',
    promoExpiresAt: null,
    statusNote: 'Zona náutica habilitada hasta 400 m de la costa',
    verified: true,
    isOpen: true
  },
  {
    id: 'sport-playa-km4-km5',
    ownerId: 'osm',
    ownerName: 'Zonas Deportivas Comodoro',
    name: 'Costa Km 4 / Km 5 — Aguas Abiertas y Kayak',
    category: 'deportes',
    businessType: 'local',
    description: 'Sector costero elegido para entrenamiento de kayak, stand up paddle y natación en aguas abiertas.',
    barrio: 'Km 5',
    address: 'Playa Km 4 - Km 5',
    lat: -45.8218,
    lng: -67.4562,
    whatsapp: '',
    instagram: '',
    schedule: 'Acceso libre durante el día',
    imageUrl: '',
    gallery: [],
    hasDelivery: false,
    deliveryZone: '',
    acceptsMercadoPago: false,
    promoText: '',
    promoExpiresAt: null,
    statusNote: 'Zona náutica segura hasta 300 m de la costa',
    verified: true,
    isOpen: true
  },
  {
    id: 'sport-caleta-cordova',
    ownerId: 'osm',
    ownerName: 'Zonas Deportivas Comodoro',
    name: 'Caleta Córdova — Kayak, Buceo y Senderismo',
    category: 'deportes',
    businessType: 'local',
    description: 'Zona de kayak costero, buceo recreativo y caminatas hacia el Faro San Jorge (mantenerse fuera del canal portuario).',
    barrio: 'Caleta Córdova',
    address: 'Playa Caleta Córdova',
    lat: -45.7525,
    lng: -67.3672,
    whatsapp: '',
    instagram: '',
    schedule: 'Acceso libre · Respetar canal de embarcaciones',
    imageUrl: '',
    gallery: [],
    hasDelivery: false,
    deliveryZone: '',
    acceptsMercadoPago: false,
    promoText: '',
    promoExpiresAt: null,
    statusNote: 'Zona náutica marcada hasta 350 m (fuera de canal portuario)',
    verified: true,
    isOpen: true
  },
  {
    id: 'sport-playa-rada-tilly',
    ownerId: 'osm',
    ownerName: 'Zonas Deportivas Comodoro',
    name: 'Playa Rada Tilly — Kitesurf, Windsurf, SUP y Carrovelismo',
    category: 'deportes',
    businessType: 'local',
    description: 'Playa amplia ideal para kitesurf, windsurf, surf, kayak, stand up paddle, running costero y carrovelismo en bajamar.',
    barrio: 'Rada Tilly',
    address: 'Av. Costanera Almirante Brown',
    lat: -45.9275,
    lng: -67.5472,
    whatsapp: '',
    instagram: '',
    schedule: 'Acceso libre · Respetar zona de bañistas en verano',
    imageUrl: '',
    gallery: [],
    hasDelivery: false,
    deliveryZone: '',
    acceptsMercadoPago: false,
    promoText: '',
    promoExpiresAt: null,
    statusNote: 'Zona náutica deportiva hasta 500 m de la costa',
    verified: true,
    isOpen: true
  },
  {
    id: 'sport-cerro-chenque-mtb',
    ownerId: 'osm',
    ownerName: 'Zonas Deportivas Comodoro',
    name: 'Cerro Chenque — Trail Running y Mountain Bike',
    category: 'deportes',
    businessType: 'local',
    description: 'Circuitos de senderismo, trail running y ciclismo MTB con vista panorámica de toda la ciudad y el Golfo San Jorge.',
    barrio: 'Centro',
    address: 'Acceso Cerro Chenque / Mirador',
    lat: -45.8555,
    lng: -67.4865,
    whatsapp: '',
    instagram: '',
    schedule: 'Acceso libre con luz diurna',
    imageUrl: '',
    gallery: [],
    hasDelivery: false,
    deliveryZone: '',
    acceptsMercadoPago: false,
    promoText: '',
    promoExpiresAt: null,
    statusNote: 'Senderos de trail y MTB',
    verified: true,
    isOpen: true
  },
  {
    id: 'sport-paseo-costero-running',
    ownerId: 'osm',
    ownerName: 'Zonas Deportivas Comodoro',
    name: 'Paseo Costero — Circuito Running, Bici y Calistenia',
    category: 'deportes',
    businessType: 'local',
    description: 'Bulevar costero con bicisenda, estaciones de calistenia y circuito plano para correr frente al mar.',
    barrio: 'Centro',
    address: 'Av. Ducós y Costanera',
    lat: -45.8675,
    lng: -67.4792,
    whatsapp: '',
    instagram: '',
    schedule: 'Abierto 24 hs',
    imageUrl: '',
    gallery: [],
    hasDelivery: false,
    deliveryZone: '',
    acceptsMercadoPago: false,
    promoText: '',
    promoExpiresAt: null,
    statusNote: 'Circuito público iluminado',
    verified: true,
    isOpen: true
  }
];

function inferBarrio(lat, lng, tags) {
  if (tags['addr:suburb']) return tags['addr:suburb'];
  if (lat < -45.915) return 'Rada Tilly';
  if (lat > -45.77) return 'Caleta Córdova';
  if (lat > -45.82) return 'Km 8';
  if (lat > -45.833) return 'Km 5';
  if (lat > -45.847) return 'Km 3';
  if (lng > -67.49 && lat >= -45.872 && lat <= -45.855) return 'Centro';
  if (lng <= -67.49 && lng > -67.508 && lat >= -45.876 && lat <= -45.858) return 'La Loma';
  if (lat < -45.876 && lng <= -67.50) return 'Pueyrredón';
  if (lat < -45.876 && lng > -67.50) return 'Roca';
  return 'Comodoro Rivadavia';
}

function describeSport(tags) {
  const sport = tags.sport ? ` (${tags.sport.replace(/_/g, ' ')})` : '';
  const map = {
    sports_centre: 'Centro deportivo',
    fitness_centre: 'Gimnasio',
    stadium: 'Estadio / Cancha',
    pitch: 'Cancha deportiva',
    swimming_pool: 'Natatorio / Pileta',
    track: 'Pista de atletismo / ciclismo',
    marina: 'Club náutico / Puerto deportivo',
    slipway: 'Bajada náutica al mar'
  };
  const base = map[tags.leisure] || 'Zona deportiva';
  return `${base}${sport} en Comodoro Rivadavia.`;
}

async function fetchOverpassSports() {
  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter'
  ];
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'MapaComodoro/1.0'
        },
        body: `data=${encodeURIComponent(OVERPASS_SPORTS_QUERY)}`
      });
      if (!res.ok) continue;
      return await res.json();
    } catch {
      // try next mirror
    }
  }
  return { elements: [] };
}

async function main() {
  console.log('Consultando zonas deportivas de Comodoro Rivadavia en OpenStreetMap...');
  const json = await fetchOverpassSports();
  const elements = Array.isArray(json.elements) ? json.elements : [];
  console.log(`Elementos deportivos recibidos de OSM: ${elements.length}`);

  const now = new Date().toISOString();
  const current = JSON.parse(fs.readFileSync(SERVER_SHOPS_FILE, 'utf8'));
  const existingIds = new Set(current.map((s) => s.id));
  const seenNames = new Set(current.map((s) => `${s.name.toLowerCase()}|${Number(s.lat).toFixed(3)}`));

  const toAdd = [];

  for (const spot of CURATED_SPORTS_SPOTS) {
    if (!existingIds.has(spot.id)) {
      toAdd.push({
        ...spot,
        reviews: [],
        stats: { views: 0, directions: 0, whatsapp: 0, shares: 0 },
        createdAt: now,
        updatedAt: now
      });
      existingIds.add(spot.id);
      seenNames.add(`${spot.name.toLowerCase()}|${spot.lat.toFixed(3)}`);
    }
  }

  for (const el of elements) {
    const tags = el.tags || {};
    const name = String(tags.name || '').trim();
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const id = `osm-sport-${el.type}-${el.id}`;
    const dedup = `${name.toLowerCase()}|${lat.toFixed(3)}`;
    if (existingIds.has(id) || seenNames.has(dedup)) continue;

    existingIds.add(id);
    seenNames.add(dedup);

    const street = tags['addr:street'] || '';
    const number = tags['addr:housenumber'] || '';
    const address = street && number ? `${street} ${number}` : street;

    toAdd.push({
      id,
      ownerId: 'osm',
      ownerName: 'OpenStreetMap Deportes',
      name,
      category: 'deportes',
      businessType: 'local',
      description: tags.description || describeSport(tags),
      barrio: inferBarrio(lat, lng, tags),
      address,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      whatsapp: tags.phone || tags['contact:phone'] || '',
      instagram: tags['contact:instagram'] || '',
      schedule: tags.opening_hours || '',
      imageUrl: '',
      gallery: [],
      hasDelivery: false,
      deliveryZone: '',
      acceptsMercadoPago: false,
      promoText: '',
      promoExpiresAt: null,
      statusNote: '',
      verified: false,
      reviews: [],
      stats: { views: 0, directions: 0, whatsapp: 0, shares: 0 },
      isOpen: true,
      createdAt: now,
      updatedAt: now
    });
  }

  const merged = [...current, ...toAdd].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  fs.writeFileSync(SERVER_SHOPS_FILE, JSON.stringify(merged, null, 2), 'utf8');
  fs.writeFileSync(CLIENT_SHOPS_FILE, JSON.stringify(merged, null, 2), 'utf8');

  console.log(`Agregadas ${toAdd.length} zonas deportivas. Total en el mapa: ${merged.length}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
