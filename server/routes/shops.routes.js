const express = require('express');
const db = require('../db');
const { requireAuth } = require('../auth');
const { broadcast } = require('../ws');

const router = express.Router();

const ALLOWED_CATEGORIES = new Set([
  'gastronomia',
  'indumentaria',
  'servicios',
  'tecnologia',
  'hogar',
  'salud',
  'deportes',
  'otros'
]);

const ALLOWED_BUSINESS_TYPES = new Set(['local', 'delivery', 'feria']);
const ALLOWED_METRICS = new Set(['views', 'directions', 'whatsapp', 'shares']);

function isValidImageUrl(url) {
  return (
    url.startsWith('/uploads/') ||
    url.startsWith('http://') ||
    url.startsWith('https://')
  );
}

function validateShopPayload(body) {
  const {
    name,
    category,
    businessType = 'local',
    description = '',
    barrio = '',
    address = '',
    lat,
    lng,
    whatsapp = '',
    instagram = '',
    schedule = '',
    imageUrl = '',
    gallery = [],
    hasDelivery = false,
    deliveryZone = '',
    acceptsMercadoPago = false,
    promoText = '',
    promoExpiresAt = null,
    statusNote = '',
    isOpen = true
  } = body || {};

  if (!name || String(name).trim().length < 2) {
    return { error: 'El nombre de la tienda o emprendimiento es obligatorio.' };
  }
  if (!category || !ALLOWED_CATEGORIES.has(category)) {
    return { error: 'Seleccioná una categoría válida.' };
  }
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) {
    return { error: 'Seleccioná una ubicación válida en el mapa.' };
  }

  const cleanImageUrl = String(imageUrl || '').trim();
  if (cleanImageUrl && !isValidImageUrl(cleanImageUrl)) {
    return { error: 'La URL de la imagen debe comenzar con http://, https:// o subirse desde el equipo.' };
  }

  const cleanGallery = Array.isArray(gallery)
    ? gallery
        .map((u) => String(u || '').trim())
        .filter((u) => u && isValidImageUrl(u))
        .slice(0, 5)
    : [];

  let cleanPromoExpiresAt = null;
  if (promoExpiresAt) {
    const parsed = new Date(promoExpiresAt);
    if (!Number.isNaN(parsed.getTime())) {
      cleanPromoExpiresAt = parsed.toISOString();
    }
  }

  return {
    data: {
      name: String(name).trim(),
      category: String(category),
      businessType: ALLOWED_BUSINESS_TYPES.has(businessType) ? businessType : 'local',
      description: String(description).trim(),
      barrio: String(barrio).trim(),
      address: String(address).trim(),
      lat: numLat,
      lng: numLng,
      whatsapp: String(whatsapp).trim(),
      instagram: String(instagram).trim(),
      schedule: String(schedule).trim(),
      imageUrl: cleanImageUrl || cleanGallery[0] || '',
      gallery: cleanGallery,
      hasDelivery: Boolean(hasDelivery),
      deliveryZone: String(deliveryZone || '').trim(),
      acceptsMercadoPago: Boolean(acceptsMercadoPago),
      promoText: String(promoText || '').trim().slice(0, 120),
      promoExpiresAt: String(promoText || '').trim() ? cleanPromoExpiresAt : null,
      statusNote: String(statusNote || '').trim().slice(0, 80),
      isOpen: Boolean(isOpen)
    }
  };
}

// Public list endpoint
router.get('/', (req, res) => {
  const { category, barrio, q, onlyOpen } = req.query;
  let shops = db.getShops();

  if (category && category !== 'all') {
    shops = shops.filter((s) => s.category === category);
  }
  if (barrio && barrio !== 'all') {
    shops = shops.filter((s) => s.barrio.toLowerCase() === String(barrio).toLowerCase());
  }
  if (onlyOpen === 'true') {
    shops = shops.filter((s) => s.isOpen);
  }
  if (q && String(q).trim()) {
    const query = String(q).trim().toLowerCase();
    shops = shops.filter(
      (s) =>
        s.name.toLowerCase().includes(query) ||
        s.description.toLowerCase().includes(query) ||
        s.barrio.toLowerCase().includes(query) ||
        s.address.toLowerCase().includes(query)
    );
  }

  res.json({ shops });
});

// Create a new shop (authenticated users only)
router.post('/', requireAuth, (req, res) => {
  const { data, error } = validateShopPayload(req.body);
  if (error) return res.status(400).json({ error });

  const shop = db.createShop({
    ...data,
    ownerId: req.user.id,
    ownerName: req.user.name,
    verified: true
  });

  broadcast('shop:created', shop);
  return res.status(201).json({ shop });
});

// Edit an existing shop (owner only)
router.put('/:id', requireAuth, (req, res) => {
  const existing = db.findShopById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Emprendimiento no encontrado.' });
  }
  if (existing.ownerId !== req.user.id) {
    return res.status(403).json({ error: 'Solo podés editar tus propios emprendimientos.' });
  }

  const { data, error } = validateShopPayload(req.body);
  if (error) return res.status(400).json({ error });

  const updated = db.updateShop(existing.id, data);
  broadcast('shop:updated', updated);
  return res.json({ shop: updated });
});

// Claim an unclaimed OSM/seed business
router.post('/:id/claim', requireAuth, (req, res) => {
  const existing = db.findShopById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Comercio no encontrado.' });
  }
  if (existing.ownerId && existing.ownerId !== 'osm' && existing.ownerId !== 'seed') {
    return res.status(409).json({ error: 'Este comercio ya tiene una cuenta administradora.' });
  }

  const updated = db.updateShop(existing.id, {
    ownerId: req.user.id,
    ownerName: req.user.name,
    verified: true,
    claimedAt: new Date().toISOString()
  });
  broadcast('shop:updated', updated);
  return res.json({ shop: updated });
});

// Toggle open/closed status + optional quick statusNote in real time (owner only)
router.patch('/:id/status', requireAuth, (req, res) => {
  const existing = db.findShopById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Emprendimiento no encontrado.' });
  }
  if (existing.ownerId !== req.user.id) {
    return res.status(403).json({ error: 'Solo podés cambiar el estado de tus propios emprendimientos.' });
  }

  const nextOpen =
    typeof req.body?.isOpen === 'boolean' ? req.body.isOpen : !existing.isOpen;
  const updates = { isOpen: nextOpen };
  if (typeof req.body?.statusNote === 'string') {
    updates.statusNote = req.body.statusNote.trim().slice(0, 80);
  }
  const updated = db.updateShop(existing.id, updates);
  broadcast('shop:updated', updated);
  return res.json({ shop: updated });
});

// Update or clear flash promo with optional durationHours in real time (owner only)
router.patch('/:id/promo', requireAuth, (req, res) => {
  const existing = db.findShopById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Emprendimiento no encontrado.' });
  }
  if (existing.ownerId !== req.user.id) {
    return res.status(403).json({ error: 'Solo podés actualizar promos de tus propios emprendimientos.' });
  }

  const promoText = String(req.body?.promoText || '').trim().slice(0, 120);
  const durationHours = Number(req.body?.durationHours);
  let promoExpiresAt = null;
  if (promoText && Number.isFinite(durationHours) && durationHours > 0) {
    promoExpiresAt = new Date(Date.now() + durationHours * 3600 * 1000).toISOString();
  }

  const updated = db.updateShop(existing.id, { promoText, promoExpiresAt });
  broadcast('shop:updated', updated);
  return res.json({ shop: updated });
});

// Add or update a user review (authenticated users)
router.post('/:id/reviews', requireAuth, (req, res) => {
  const existing = db.findShopById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Emprendimiento no encontrado.' });
  }

  const rating = Number(req.body?.rating);
  const comment = String(req.body?.comment || '').trim().slice(0, 280);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Elegí una calificación entre 1 y 5 estrellas.' });
  }

  const updated = db.addReview(existing.id, {
    userId: req.user.id,
    userName: req.user.name,
    rating,
    comment
  });
  broadcast('shop:updated', updated);
  return res.status(201).json({ shop: updated });
});

// Report an error / closed business (public)
router.post('/:id/report', (req, res) => {
  const existing = db.findShopById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Emprendimiento no encontrado.' });
  }

  const reason = String(req.body?.reason || '').trim();
  if (!reason) {
    return res.status(400).json({ error: 'Seleccioná el motivo del reporte.' });
  }

  const report = db.addReport({
    shopId: existing.id,
    shopName: existing.name,
    reason,
    details: req.body?.details || '',
    reporterName: req.body?.reporterName || 'Vecino de Comodoro'
  });

  return res.status(201).json({ ok: true, reportId: report.id });
});

// Lightweight analytics tracking (views, directions, whatsapp, shares)
router.post('/:id/track', (req, res) => {
  const metric = String(req.body?.metric || '');
  if (!ALLOWED_METRICS.has(metric)) {
    return res.status(400).json({ error: 'Métrica inválida.' });
  }
  const updated = db.incrementStat(req.params.id, metric);
  if (!updated) {
    return res.status(404).json({ error: 'Emprendimiento no encontrado.' });
  }
  return res.json({ stats: updated.stats });
});

// Delete a shop (owner only)
router.delete('/:id', requireAuth, (req, res) => {
  const existing = db.findShopById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Emprendimiento no encontrado.' });
  }
  if (existing.ownerId !== req.user.id) {
    return res.status(403).json({ error: 'Solo podés eliminar tus propios emprendimientos.' });
  }

  db.deleteShop(existing.id);
  broadcast('shop:deleted', { id: existing.id });
  return res.json({ deletedId: existing.id });
});

module.exports = router;
