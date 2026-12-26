const { WebSocketServer } = require('ws');

let wss = null;

function initWebSocket(httpServer) {
  wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (socket) => {
    broadcastPresence();

    socket.on('close', () => {
      broadcastPresence();
    });

    socket.on('error', () => {
      // Ignore transient socket errors
    });
  });

  return wss;
}

function broadcast(type, payload) {
  if (!wss) return;
  const message = JSON.stringify({ type, payload, timestamp: new Date().toISOString() });
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(message);
    }
  }
}

function broadcastPresence() {
  if (!wss) return;
  let onlineCount = 0;
  for (const client of wss.clients) {
    if (client.readyState === 1) onlineCount += 1;
  }
  broadcast('presence', { onlineCount });
}

module.exports = {
  initWebSocket,
  broadcast
};
