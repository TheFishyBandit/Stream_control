// In-memory snapshot of what's currently on the overlay, so a freshly
// (re)loaded overlay page isn't blank. Not persisted across server restarts
// on purpose -- this is meant to mirror "what's on stream right now".

const MAX_STROKES = 4000; // points across all active strokes, oldest trimmed first

let strokes = []; // { id, color, size, points: [{x,y}, ...] }
let strokesById = new Map();
let media = new Map(); // id -> { id, url, x, y, width, ttlMs, addedAt }

function trimStrokes() {
  let total = strokes.reduce((sum, s) => sum + s.points.length, 0);
  while (total > MAX_STROKES && strokes.length > 0) {
    const removed = strokes.shift();
    strokesById.delete(removed.id);
    total -= removed.points.length;
  }
}

function startStroke({ id, color, size, x, y }) {
  const stroke = { id, color, size, points: [{ x, y }] };
  strokes.push(stroke);
  strokesById.set(id, stroke);
  trimStrokes();
}

function addStrokePoint({ id, x, y }) {
  const stroke = strokesById.get(id);
  if (!stroke) return;
  stroke.points.push({ x, y });
  trimStrokes();
}

function endStroke() {
  // No-op for state purposes; stroke stays in the snapshot until cleared.
}

function clearDraw() {
  strokes = [];
  strokesById.clear();
}

function addMedia(item) {
  media.set(item.id, item);
}

function removeMedia(id) {
  media.delete(id);
}

function clearMedia() {
  media.clear();
}

function getSnapshot() {
  return {
    strokes: strokes.map((s) => ({ id: s.id, color: s.color, size: s.size, points: s.points })),
    media: Array.from(media.values()),
  };
}

module.exports = {
  startStroke,
  addStrokePoint,
  endStroke,
  clearDraw,
  addMedia,
  removeMedia,
  clearMedia,
  getSnapshot,
};
