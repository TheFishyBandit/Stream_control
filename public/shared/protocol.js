// Shared constants between the overlay page and the control panel.
// Loaded as a plain <script> on both pages (no bundler in this project).
const PROTOCOL = {
  MSG: {
    INIT: 'init',
    STROKE_START: 'stroke:start',
    STROKE_POINT: 'stroke:point',
    STROKE_END: 'stroke:end',
    CLEAR_DRAW: 'clear:draw',
    MEDIA_ADD: 'media:add',
    MEDIA_REMOVE: 'media:remove',
    CLEAR_MEDIA: 'clear:media',
  },
  COLORS: ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#0a84ff', '#ffffff'],
  BRUSH_SIZE: 0.01,
  DEFAULT_MEDIA_WIDTH: 0.25,
  MEDIA_DURATIONS_MS: [5000, 10000, 20000],
  DEFAULT_MEDIA_DURATION_MS: 10000,
};

// Usable as a plain <script> in the browser (defines global PROTOCOL) and as
// a CommonJS module on the server, so both sides share one source of truth.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = PROTOCOL;
}
