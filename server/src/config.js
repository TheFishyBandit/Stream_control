const path = require('path');
const fs = require('fs');

// Minimal .env loader so we don't need an extra dependency for this small project.
function loadEnvFile() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvFile();

module.exports = {
  host: process.env.HOST || '0.0.0.0',
  port: parseInt(process.env.PORT, 10) || 4848,
  uploadMaxBytes: parseInt(process.env.UPLOAD_MAX_BYTES, 10) || 8 * 1024 * 1024,
  mediaDefaultTtlMs: parseInt(process.env.MEDIA_DEFAULT_TTL_MS, 10) || 10000,
  uploadsDir: path.join(__dirname, '..', 'uploads'),
  publicDir: path.join(__dirname, '..', '..', 'public'),
  tokensFile: path.join(__dirname, '..', 'tokens.json'),
};
