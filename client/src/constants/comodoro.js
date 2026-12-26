export const COMODORO_CENTER = [-45.86413, -67.49656];
export const COMODORO_DEFAULT_ZOOM = 13;

export const COMODORO_ZONES = [
  { id: 'all', label: 'Todo Comodoro', center: [-45.86413, -67.49656], zoom: 12 },
  { id: 'centro', label: 'Centro', center: [-45.8625, -67.4825], zoom: 15 },
  { id: 'loma', label: 'La Loma', center: [-45.8685, -67.4965], zoom: 15 },
  { id: 'pueyrredon', label: 'Pueyrredón', center: [-45.8845, -67.5145], zoom: 14 },
  { id: 'km3', label: 'Km 3', center: [-45.8405, -67.4705], zoom: 15 },
  { id: 'km8', label: 'Km 8', center: [-45.8058, -67.4655], zoom: 14 },
  { id: 'radatilly', label: 'Rada Tilly', center: [-45.9255, -67.5545], zoom: 14 }
];

export const CATEGORIES = [
  {
    id: 'gastronomia',
    label: 'Gastronomía',
    color: '#d97706',
    softBg: '#fef3c7',
    pinSvg:
      '<path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/>'
  },
  {
    id: 'indumentaria',
    label: 'Indumentaria',
    color: '#db2777',
    softBg: '#fce7f3',
    pinSvg:
      '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>'
  },
  {
    id: 'servicios',
    label: 'Servicios',
    color: '#2563eb',
    softBg: '#dbeafe',
    pinSvg:
      '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>'
  },
  {
    id: 'tecnologia',
    label: 'Tecnología',
    color: '#4f46e5',
    softBg: '#e0e7ff',
    pinSvg:
      '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><line x1="12" x2="12.01" y1="18" y2="18"/>'
  },
  {
    id: 'hogar',
    label: 'Hogar y Deco',
    color: '#059669',
    softBg: '#d1fae5',
    pinSvg:
      '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>'
  },
  {
    id: 'salud',
    label: 'Salud y Belleza',
    color: '#0d9488',
    softBg: '#ccfbf1',
    pinSvg:
      '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>'
  },
  {
    id: 'otros',
    label: 'Otros',
    color: '#475569',
    softBg: '#f1f5f9',
    pinSvg:
      '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>'
  }
];

export const BARRIOS_COMODORO = [
  'Centro',
  'La Loma',
  'Pueyrredón',
  'Roca',
  'Jorge Newbery',
  'San Martín',
  'Km 3',
  'Km 4',
  'Km 5',
  'Km 8',
  'Diadema Argentina',
  'Próspero Palazzo',
  'Caleta Córdova',
  'Rada Tilly',
  'Otro'
];

export function getCategoryMeta(categoryId) {
  return CATEGORIES.find((c) => c.id === categoryId) || CATEGORIES[CATEGORIES.length - 1];
}

export function getCategoryLabel(categoryId) {
  return getCategoryMeta(categoryId).label;
}

export function getDistanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistance(km) {
  if (!Number.isFinite(km)) return '';
  if (km < 1) {
    return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function estimateTravelTimes(km) {
  if (!Number.isFinite(km)) return null;
  // Realistic city speed in Comodoro: ~28 km/h car, ~4.8 km/h walking
  const driveMin = Math.max(1, Math.round((km / 28) * 60));
  const walkMin = Math.max(1, Math.round((km / 4.8) * 60));
  return { driveMin, walkMin };
}

export function isPromoActive(shop) {
  if (!shop?.promoText || !shop.promoText.trim()) return false;
  if (!shop.promoExpiresAt) return true;
  return new Date(shop.promoExpiresAt).getTime() > Date.now();
}

export function formatPromoCountdown(promoExpiresAt) {
  if (!promoExpiresAt) return '';
  const diffMs = new Date(promoExpiresAt).getTime() - Date.now();
  if (diffMs <= 0) return '';
  const totalMin = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `Termina en ${days}d ${hours % 24}h`;
  }
  if (hours > 0) return `Termina en ${hours}h ${mins}m`;
  return `Termina en ${mins} min`;
}

export function buildWhatsAppUrl(phone, shopName) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.startsWith('54') ? digits : `549${digits}`;
  const text = `Hola ${shopName || ''}, te vi en Mapa Comodoro y quería hacerte una consulta.`.trim();
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export const BUSINESS_TYPES = [
  { id: 'local', label: 'Local a la calle' },
  { id: 'delivery', label: 'Sin local / Delivery' },
  { id: 'feria', label: 'Feria / Stand' }
];

export const DELIVERY_ZONES = [
  'Todo Comodoro',
  'Zona Sur',
  'Zona Norte',
  'Centro y Loma',
  'Rada Tilly'
];

export const QUICK_STATUS_NOTES = [
  'Abierto de corrido',
  'Cerrado por viento',
  'Solo delivery hoy',
  'Abierto feriado'
];

export const REPORT_REASONS = [
  'Cerrado definitivamente',
  'Dirección o ubicación incorrecta',
  'Horario desactualizado',
  'Comercio duplicado'
];

export const BARRIO_CENTERS = {
  Centro: { lat: -45.8625, lng: -67.4825 },
  'La Loma': { lat: -45.8685, lng: -67.4965 },
  Pueyrredón: { lat: -45.8845, lng: -67.5145 },
  Roca: { lat: -45.8855, lng: -67.4925 },
  'Jorge Newbery': { lat: -45.8735, lng: -67.5085 },
  'San Martín': { lat: -45.8755, lng: -67.5225 },
  'Km 3': { lat: -45.8405, lng: -67.4705 },
  'Km 4': { lat: -45.8295, lng: -67.4685 },
  'Km 5': { lat: -45.8225, lng: -67.4665 },
  'Km 8': { lat: -45.8058, lng: -67.4655 },
  'Diadema Argentina': { lat: -45.7895, lng: -67.6845 },
  'Próspero Palazzo': { lat: -45.7925, lng: -67.4765 },
  'Caleta Córdova': { lat: -45.7525, lng: -67.3725 },
  'Rada Tilly': { lat: -45.9255, lng: -67.5545 }
};

const CATEGORY_SYNONYMS = {
  gastronomia: [
    'comida',
    'comer',
    'cafe',
    'cafeteria',
    'desayuno',
    'merienda',
    'cena',
    'almuerzo',
    'pan',
    'panaderia',
    'facturas',
    'pizza',
    'empanadas',
    'hamburguesa',
    'cerveza',
    'bar',
    'helado',
    'heladeria',
    'super',
    'supermercado',
    'almacen',
    'kiosco',
    'carniceria',
    'verduleria',
    'restaurante'
  ],
  indumentaria: [
    'ropa',
    'zapatillas',
    'zapatos',
    'campera',
    'remera',
    'pantalon',
    'moda',
    'tienda',
    'boutique'
  ],
  salud: [
    'farmacia',
    'remedios',
    'medicamentos',
    'peluqueria',
    'barberia',
    'estetica',
    'belleza',
    'veterinaria',
    'mascotas',
    'optica',
    'lentes'
  ],
  tecnologia: [
    'celular',
    'celulares',
    'telefono',
    'computadora',
    'notebook',
    'pc',
    'reparacion',
    'tecnico',
    'electronica',
    'accesorios'
  ],
  hogar: [
    'ferreteria',
    'herramientas',
    'muebles',
    'deco',
    'decoracion',
    'plantas',
    'vivero',
    'flores',
    'floreria',
    'pintura',
    'bazar'
  ],
  servicios: [
    'taller',
    'mecanico',
    'auto',
    'repuestos',
    'lavanderia',
    'fotocopias',
    'imprenta',
    'grafica',
    'inmobiliaria',
    'cerrajeria',
    'bicicleta'
  ]
};

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function matchesSmartSearch(shop, rawQuery) {
  const q = normalizeText(rawQuery).trim();
  if (!q) return true;

  const tokens = q.split(/\s+/).filter(Boolean);
  const meta = getCategoryMeta(shop.category);
  const synonyms = CATEGORY_SYNONYMS[shop.category] || [];
  const haystack = normalizeText(
    `${shop.name} ${shop.description} ${shop.barrio} ${shop.address} ${shop.promoText || ''} ${meta.label} ${synonyms.join(' ')}`
  );

  return tokens.every((token) => haystack.includes(token));
}
