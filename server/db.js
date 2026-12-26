const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SHOPS_FILE = path.join(DATA_DIR, 'shops.json');
const REPORTS_FILE = path.join(DATA_DIR, 'reports.json');

const SEED_SHOPS = [
  {
    id: 'seed-1',
    ownerId: 'seed',
    ownerName: 'Emprendimiento Demo',
    name: 'Café del Viento',
    category: 'gastronomia',
    businessType: 'local',
    description: 'Café de especialidad, pastelería artesanal y desayunos en el centro.',
    barrio: 'Centro',
    address: 'San Martín 450',
    lat: -45.8647,
    lng: -67.4822,
    whatsapp: '2974001122',
    instagram: '@cafedelviento.cr',
    schedule: 'Lun a Sáb 08:00 - 20:00',
    hasDelivery: true,
    deliveryZone: 'Zona Sur',
    acceptsMercadoPago: true,
    promoText: '2x1 en café con leche hasta las 18:00 hs',
    promoExpiresAt: null,
    statusNote: '',
    verified: false,
    gallery: [],
    reviews: [],
    stats: { views: 0, directions: 0, whatsapp: 0, shares: 0 },
    isOpen: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

function ensureDataFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(SHOPS_FILE)) {
    fs.writeFileSync(SHOPS_FILE, JSON.stringify(SEED_SHOPS, null, 2), 'utf8');
  }
  if (!fs.existsSync(REPORTS_FILE)) {
    fs.writeFileSync(REPORTS_FILE, JSON.stringify([], null, 2), 'utf8');
  }
}

function readJson(filePath) {
  ensureDataFiles();
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

function writeJson(filePath, data) {
  ensureDataFiles();
  const content = JSON.stringify(data, null, 2);
  const tempPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tempPath, content, 'utf8');
    fs.renameSync(tempPath, filePath);
  } catch {
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {
      // ignore cleanup error
    }
    fs.writeFileSync(filePath, content, 'utf8');
  }
}

function normalizeShop(shop) {
  const reviews = Array.isArray(shop.reviews) ? shop.reviews : [];
  const avgRating =
    reviews.length > 0
      ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1))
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

const db = {
  getUsers() {
    return readJson(USERS_FILE);
  },
  saveUsers(users) {
    writeJson(USERS_FILE, users);
  },
  findUserByEmail(email) {
    const normalized = String(email || '').trim().toLowerCase();
    return this.getUsers().find((u) => u.email === normalized) || null;
  },
  findUserById(id) {
    return this.getUsers().find((u) => u.id === id) || null;
  },
  createUser({ name, email, passwordHash }) {
    const users = this.getUsers();
    const user = {
      id: crypto.randomUUID(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      favoriteShopIds: [],
      createdAt: new Date().toISOString()
    };
    users.push(user);
    this.saveUsers(users);
    return user;
  },
  toggleUserFavorite(userId, shopId) {
    const users = this.getUsers();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) return null;
    const current = Array.isArray(users[idx].favoriteShopIds)
      ? users[idx].favoriteShopIds
      : [];
    const exists = current.includes(shopId);
    const next = exists ? current.filter((id) => id !== shopId) : [shopId, ...current];
    users[idx] = { ...users[idx], favoriteShopIds: next };
    this.saveUsers(users);
    return next;
  },

  getShops() {
    return readJson(SHOPS_FILE).map(normalizeShop);
  },
  saveShops(shops) {
    writeJson(SHOPS_FILE, shops);
  },
  findShopById(id) {
    const found = readJson(SHOPS_FILE).find((s) => s.id === id);
    return found ? normalizeShop(found) : null;
  },
  createShop(shopData) {
    const shops = readJson(SHOPS_FILE);
    const now = new Date().toISOString();
    const shop = normalizeShop({
      id: crypto.randomUUID(),
      verified: true,
      gallery: [],
      reviews: [],
      stats: { views: 0, directions: 0, whatsapp: 0, shares: 0 },
      ...shopData,
      createdAt: now,
      updatedAt: now
    });
    shops.unshift(shop);
    this.saveShops(shops);
    return shop;
  },
  updateShop(id, updates) {
    const shops = readJson(SHOPS_FILE);
    const idx = shops.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const updated = normalizeShop({
      ...shops[idx],
      ...updates,
      id: shops[idx].id,
      updatedAt: new Date().toISOString()
    });
    shops[idx] = updated;
    this.saveShops(shops);
    return updated;
  },
  addReview(shopId, { userId, userName, rating, comment }) {
    const shops = readJson(SHOPS_FILE);
    const idx = shops.findIndex((s) => s.id === shopId);
    if (idx === -1) return null;
    const current = Array.isArray(shops[idx].reviews) ? shops[idx].reviews : [];
    const filtered = current.filter((r) => r.userId !== userId);
    const review = {
      id: crypto.randomUUID(),
      userId,
      userName,
      rating,
      comment,
      createdAt: new Date().toISOString()
    };
    const updated = normalizeShop({
      ...shops[idx],
      reviews: [review, ...filtered],
      updatedAt: new Date().toISOString()
    });
    shops[idx] = updated;
    this.saveShops(shops);
    return updated;
  },
  incrementStat(shopId, metric) {
    const shops = readJson(SHOPS_FILE);
    const idx = shops.findIndex((s) => s.id === shopId);
    if (idx === -1) return null;
    const stats = {
      views: 0,
      directions: 0,
      whatsapp: 0,
      shares: 0,
      ...(shops[idx].stats || {})
    };
    if (metric in stats) {
      stats[metric] += 1;
    }
    const updated = normalizeShop({
      ...shops[idx],
      stats
    });
    shops[idx] = updated;
    this.saveShops(shops);
    return updated;
  },
  deleteShop(id) {
    const shops = readJson(SHOPS_FILE);
    const idx = shops.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    shops.splice(idx, 1);
    this.saveShops(shops);
    return true;
  },
  addReport({ shopId, shopName, reason, details, reporterName }) {
    const reports = readJson(REPORTS_FILE);
    const report = {
      id: crypto.randomUUID(),
      shopId,
      shopName,
      reason,
      details: String(details || '').trim().slice(0, 300),
      reporterName: reporterName || 'Visitante',
      createdAt: new Date().toISOString()
    };
    reports.unshift(report);
    writeJson(REPORTS_FILE, reports);
    return report;
  }
};

module.exports = db;
