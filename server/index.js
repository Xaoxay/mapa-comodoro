const fs = require('fs');
const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth.routes');
const shopsRoutes = require('./routes/shops.routes');
const uploadsRoutes = require('./routes/uploads.routes');
const { initWebSocket } = require('./ws');

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || '0.0.0.0';
const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(__dirname, 'uploads');
const CLIENT_DIST_DIR = path.join(__dirname, '..', 'client', 'dist');

const app = express();
app.use(cors());
app.use(express.json({ limit: '6mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    city: 'Comodoro Rivadavia',
    env: process.env.NODE_ENV || 'development'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/shops', shopsRoutes);
app.use('/api/uploads', uploadsRoutes);

// Serve built React PWA in production (or whenever client/dist exists)
if (fs.existsSync(CLIENT_DIST_DIR)) {
  app.use(express.static(CLIENT_DIST_DIR));
  app.get('*', (req, res, next) => {
    if (
      req.path.startsWith('/api/') ||
      req.path.startsWith('/uploads/') ||
      req.path.startsWith('/ws')
    ) {
      return next();
    }
    return res.sendFile(path.join(CLIENT_DIST_DIR, 'index.html'));
  });
}

const server = http.createServer(app);
initWebSocket(server);

server.listen(PORT, HOST, () => {
  console.log(`[Mapa Comodoro] Servidor API + WS + Web en http://${HOST}:${PORT}`);
});
