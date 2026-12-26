const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { requireAuth } = require('../auth');

const router = express.Router();
const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, '..', 'uploads');

const ALLOWED_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif'
};

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

router.post('/', requireAuth, (req, res) => {
  const { dataUrl } = req.body || {};
  if (typeof dataUrl !== 'string') {
    return res.status(400).json({ error: 'Imagen inválida.' });
  }

  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Formato de imagen no soportado.' });
  }

  const [, mime, base64Data] = match;
  const ext = ALLOWED_MIME[mime];
  if (!ext) {
    return res.status(400).json({ error: 'Solo se permiten imágenes JPG, PNG, WebP o GIF.' });
  }

  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_BYTES) {
    return res.status(400).json({ error: 'La imagen debe pesar menos de 4 MB.' });
  }

  ensureUploadsDir();
  const filename = `${crypto.randomUUID()}${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);

  return res.status(201).json({
    imageUrl: `/uploads/${filename}`
  });
});

module.exports = router;
