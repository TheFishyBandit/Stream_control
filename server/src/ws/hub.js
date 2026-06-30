const { WebSocketServer } = require('ws');
const url = require('url');
const crypto = require('crypto');
const tokens = require('../tokens');
const state = require('../state');
const config = require('../config');
const PROTOCOL = require('../../../public/shared/protocol');

const MAX_DURATION_MS = Math.max(...PROTOCOL.MEDIA_DURATIONS_MS);
const MAX_LABEL_LEN = 64;

function isFiniteNumber(n) {
  return typeof n === 'number' && Number.isFinite(n);
}

function isUnitInterval(n) {
  return isFiniteNumber(n) && n >= -0.5 && n <= 1.5;
}

function attachHub(server) {
  const wss = new WebSocketServer({ server });
  const clients = new Set();

  wss.on('connection', (ws, req) => {
    const { query } = url.parse(req.url, true);
    const token = query.token;
    const isMod = tokens.isValidToken(token);
    ws.isMod = isMod;
    ws.modLabel = isMod ? tokens.labelFor(token) : null;
    clients.add(ws);

    ws.send(JSON.stringify({ type: PROTOCOL.MSG.INIT, mod: isMod, modLabel: ws.modLabel, ...state.getSnapshot() }));

    ws.on('message', (raw) => {
      if (!ws.isMod) return; // overlay / unauthenticated connections are receive-only

      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case PROTOCOL.MSG.STROKE_START: {
          if (typeof msg.id !== 'string' || !PROTOCOL.COLORS.includes(msg.color)) return;
          if (!isUnitInterval(msg.x) || !isUnitInterval(msg.y)) return;
          const size = isFiniteNumber(msg.size) ? Math.min(Math.max(msg.size, 0.002), 0.05) : PROTOCOL.BRUSH_SIZE;
          state.startStroke({ id: msg.id, color: msg.color, size, x: msg.x, y: msg.y });
          broadcastExcept(ws, { type: msg.type, id: msg.id, color: msg.color, size, x: msg.x, y: msg.y });
          break;
        }
        case PROTOCOL.MSG.STROKE_POINT: {
          if (typeof msg.id !== 'string' || !isUnitInterval(msg.x) || !isUnitInterval(msg.y)) return;
          state.addStrokePoint({ id: msg.id, x: msg.x, y: msg.y });
          broadcastExcept(ws, { type: msg.type, id: msg.id, x: msg.x, y: msg.y });
          break;
        }
        case PROTOCOL.MSG.STROKE_END: {
          if (typeof msg.id !== 'string') return;
          state.endStroke(msg.id);
          broadcastExcept(ws, { type: msg.type, id: msg.id });
          break;
        }
        case PROTOCOL.MSG.CLEAR_DRAW: {
          state.clearDraw();
          broadcastExcept(ws, { type: msg.type });
          break;
        }
        case PROTOCOL.MSG.MEDIA_ADD: {
          if (typeof msg.url !== 'string' || !msg.url.startsWith('/uploads/')) return;
          if (!isUnitInterval(msg.x) || !isUnitInterval(msg.y)) return;
          const width = isFiniteNumber(msg.width) ? Math.min(Math.max(msg.width, 0.05), 1) : PROTOCOL.DEFAULT_MEDIA_WIDTH;
          const ttlMs = isFiniteNumber(msg.ttlMs)
            ? Math.min(Math.max(msg.ttlMs, 1000), MAX_DURATION_MS)
            : config.mediaDefaultTtlMs;
          const id = crypto.randomUUID();
          const item = { id, url: msg.url, x: msg.x, y: msg.y, width, ttlMs, addedAt: Date.now() };
          state.addMedia(item);
          broadcastAll({ type: PROTOCOL.MSG.MEDIA_ADD, ...item });
          setTimeout(() => {
            state.removeMedia(id);
            broadcastAll({ type: PROTOCOL.MSG.MEDIA_REMOVE, id });
          }, ttlMs);
          break;
        }
        case PROTOCOL.MSG.CLEAR_MEDIA: {
          state.clearMedia();
          broadcastExcept(ws, { type: msg.type });
          break;
        }
        default:
          break;
      }
    });

    ws.on('close', () => clients.delete(ws));
  });

  function broadcastAll(payload) {
    const data = JSON.stringify(payload);
    for (const client of clients) {
      if (client.readyState === 1) client.send(data);
    }
  }

  function broadcastExcept(sender, payload) {
    const data = JSON.stringify(payload);
    for (const client of clients) {
      if (client !== sender && client.readyState === 1) client.send(data);
    }
  }

  return wss;
}

module.exports = { attachHub };
