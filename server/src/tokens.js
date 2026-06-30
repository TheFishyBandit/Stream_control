const fs = require('fs');
const config = require('./config');

let tokenMap = new Map();
let lastLoaded = 0;

function load() {
  if (!fs.existsSync(config.tokensFile)) {
    if (tokenMap.size > 0) tokenMap = new Map();
    return;
  }
  const mtime = fs.statSync(config.tokensFile).mtimeMs;
  if (mtime === lastLoaded) return;
  lastLoaded = mtime;

  const raw = fs.readFileSync(config.tokensFile, 'utf8');
  const entries = JSON.parse(raw);
  const next = new Map();
  for (const entry of entries) {
    if (entry && typeof entry.token === 'string' && entry.token.length >= 16) {
      next.set(entry.token, entry.label || 'unlabeled');
    }
  }
  tokenMap = next;
}

function isValidToken(token) {
  if (!token) return false;
  load();
  return tokenMap.has(token);
}

function labelFor(token) {
  load();
  return tokenMap.get(token) || null;
}

module.exports = { isValidToken, labelFor };
