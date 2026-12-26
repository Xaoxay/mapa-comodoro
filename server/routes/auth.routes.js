const express = require('express');
const db = require('../db');
const {
  hashPassword,
  verifyPassword,
  signToken,
  sanitizeUser,
  requireAuth
} = require('../auth');

const router = express.Router();

router.post('/register', (req, res) => {
  const { name, email, password } = req.body || {};

  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Ingresá un nombre de al menos 2 caracteres.' });
  }
  if (!email || !String(email).includes('@')) {
    return res.status(400).json({ error: 'Ingresá un correo electrónico válido.' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
  }

  const existing = db.findUserByEmail(email);
  if (existing) {
    return res.status(409).json({ error: 'Ya existe una cuenta registrada con ese correo.' });
  }

  const passwordHash = hashPassword(String(password));
  const user = db.createUser({
    name: String(name),
    email: String(email),
    passwordHash
  });

  const token = signToken({ sub: user.id });
  return res.status(201).json({
    token,
    user: sanitizeUser(user)
  });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Completá tu correo y contraseña.' });
  }

  const user = db.findUserByEmail(email);
  if (!user || !verifyPassword(String(password), user.passwordHash)) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  }

  const token = signToken({ sub: user.id });
  return res.json({
    token,
    user: sanitizeUser(user)
  });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

router.post('/favorites/:shopId', requireAuth, (req, res) => {
  const { shopId } = req.params;
  const shop = db.findShopById(shopId);
  if (!shop) {
    return res.status(404).json({ error: 'Emprendimiento no encontrado.' });
  }
  const favoriteShopIds = db.toggleUserFavorite(req.user.id, shopId);
  if (!favoriteShopIds) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }
  return res.json({ favoriteShopIds });
});

module.exports = router;
