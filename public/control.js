(() => {
  const token = new URLSearchParams(location.search).get('token');

  const invalidEl = document.getElementById('invalid-token');
  const appEl = document.getElementById('app');
  const statusEl = document.getElementById('status');
  const modLabelEl = document.getElementById('mod-label');
  const paletteEl = document.getElementById('palette');
  const canvas = document.getElementById('draw-canvas');
  const placementHintEl = document.getElementById('placement-hint');
  const clearDrawBtn = document.getElementById('clear-draw-btn');
  const clearMediaBtn = document.getElementById('clear-media-btn');
  const fileInput = document.getElementById('file-input');
  const uploadStatusEl = document.getElementById('upload-status');
  const durationOptionsEl = document.getElementById('duration-options');

  if (!token) {
    invalidEl.classList.remove('hidden');
    return;
  }

  const ctx = canvas.getContext('2d');
  const strokes = new Map();
  let redrawScheduled = false;
  let selectedColor = PROTOCOL.COLORS[0];
  let selectedDurationMs = PROTOCOL.DEFAULT_MEDIA_DURATION_MS;
  let pendingUpload = null; // { url }
  let activeStrokeId = null;
  let lastSentPoint = null;

  function resizeCanvas() {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    scheduleRedraw();
  }
  window.addEventListener('resize', resizeCanvas);

  function scheduleRedraw() {
    if (redrawScheduled) return;
    redrawScheduled = true;
    requestAnimationFrame(() => {
      redrawScheduled = false;
      redraw();
    });
  }

  function redraw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const stroke of strokes.values()) {
      if (stroke.points.length === 0) continue;
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size * canvas.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const [first, ...rest] = stroke.points;
      ctx.moveTo(first.x * canvas.width, first.y * canvas.height);
      for (const p of rest) ctx.lineTo(p.x * canvas.width, p.y * canvas.height);
      if (rest.length === 0) ctx.lineTo(first.x * canvas.width + 0.01, first.y * canvas.height + 0.01);
      ctx.stroke();
    }
  }

  function buildPalette() {
    for (const color of PROTOCOL.COLORS) {
      const btn = document.createElement('button');
      btn.className = 'swatch';
      btn.style.background = color;
      btn.type = 'button';
      btn.addEventListener('click', () => {
        selectedColor = color;
        document.querySelectorAll('.swatch').forEach((s) => s.classList.remove('selected'));
        btn.classList.add('selected');
      });
      paletteEl.appendChild(btn);
    }
    paletteEl.firstElementChild.classList.add('selected');
  }

  function buildDurationOptions() {
    for (const ms of PROTOCOL.MEDIA_DURATIONS_MS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `${ms / 1000}s`;
      btn.addEventListener('click', () => {
        selectedDurationMs = ms;
        document.querySelectorAll('#duration-options button').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
      });
      if (ms === selectedDurationMs) btn.classList.add('selected');
      durationOptionsEl.appendChild(btn);
    }
  }

  function normalizedPointFromEvent(evt) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (evt.clientX - rect.left) / rect.width,
      y: (evt.clientY - rect.top) / rect.height,
    };
  }

  function send(ws, payload) {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
  }

  function setPlacementMode(active) {
    placementHintEl.classList.toggle('hidden', !active);
    canvas.style.cursor = active ? 'cell' : 'crosshair';
  }

  let currentWs = null;

  function setupCanvasEvents() {
    canvas.addEventListener('pointerdown', (evt) => {
      const point = normalizedPointFromEvent(evt);

      if (pendingUpload) {
        send(currentWs, {
          type: PROTOCOL.MSG.MEDIA_ADD,
          url: pendingUpload.url,
          x: point.x,
          y: point.y,
          width: PROTOCOL.DEFAULT_MEDIA_WIDTH,
          ttlMs: selectedDurationMs,
        });
        pendingUpload = null;
        setPlacementMode(false);
        uploadStatusEl.textContent = 'Placed!';
        return;
      }

      activeStrokeId = crypto.randomUUID();
      lastSentPoint = point;
      strokes.set(activeStrokeId, { color: selectedColor, size: PROTOCOL.BRUSH_SIZE, points: [point] });
      scheduleRedraw();
      send(currentWs, { type: PROTOCOL.MSG.STROKE_START, id: activeStrokeId, color: selectedColor, size: PROTOCOL.BRUSH_SIZE, x: point.x, y: point.y });
      canvas.setPointerCapture(evt.pointerId);
    });

    canvas.addEventListener('pointermove', (evt) => {
      if (!activeStrokeId) return;
      const point = normalizedPointFromEvent(evt);
      const stroke = strokes.get(activeStrokeId);
      if (stroke) stroke.points.push(point);
      scheduleRedraw();

      const dx = point.x - lastSentPoint.x;
      const dy = point.y - lastSentPoint.y;
      if (Math.hypot(dx, dy) < 0.003) return; // throttle network sends, keep local rendering smooth
      lastSentPoint = point;
      send(currentWs, { type: PROTOCOL.MSG.STROKE_POINT, id: activeStrokeId, x: point.x, y: point.y });
    });

    function endStroke() {
      if (!activeStrokeId) return;
      send(currentWs, { type: PROTOCOL.MSG.STROKE_END, id: activeStrokeId });
      activeStrokeId = null;
      lastSentPoint = null;
    }
    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);

    clearDrawBtn.addEventListener('click', () => {
      strokes.clear();
      scheduleRedraw();
      send(currentWs, { type: PROTOCOL.MSG.CLEAR_DRAW });
    });

    clearMediaBtn.addEventListener('click', () => {
      send(currentWs, { type: PROTOCOL.MSG.CLEAR_MEDIA });
    });

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files[0];
      if (!file) return;
      uploadStatusEl.textContent = 'Uploading…';
      const formData = new FormData();
      formData.append('file', file);
      try {
        const res = await fetch(`/api/upload?token=${encodeURIComponent(token)}`, { method: 'POST', body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'upload failed');
        pendingUpload = { url: data.url };
        setPlacementMode(true);
        uploadStatusEl.textContent = 'Uploaded. Click the canvas to place it.';
      } catch (err) {
        uploadStatusEl.textContent = `Error: ${err.message}`;
      } finally {
        fileInput.value = '';
      }
    });
  }

  function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}?token=${encodeURIComponent(token)}`);
    currentWs = ws;

    ws.addEventListener('open', () => {
      statusEl.textContent = 'connected';
      statusEl.classList.add('connected');
    });

    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      switch (msg.type) {
        case PROTOCOL.MSG.INIT:
          if (!msg.mod) {
            ws.close();
            invalidEl.classList.remove('hidden');
            appEl.classList.add('hidden');
            return;
          }
          appEl.classList.remove('hidden');
          modLabelEl.textContent = msg.modLabel ? `(${msg.modLabel})` : '';
          strokes.clear();
          for (const s of msg.strokes) strokes.set(s.id, { color: s.color, size: s.size, points: s.points });
          scheduleRedraw();
          break;
        case PROTOCOL.MSG.STROKE_START:
          if (msg.id !== activeStrokeId) strokes.set(msg.id, { color: msg.color, size: msg.size, points: [{ x: msg.x, y: msg.y }] });
          scheduleRedraw();
          break;
        case PROTOCOL.MSG.STROKE_POINT: {
          if (msg.id === activeStrokeId) break; // already rendered locally
          const stroke = strokes.get(msg.id);
          if (stroke) stroke.points.push({ x: msg.x, y: msg.y });
          scheduleRedraw();
          break;
        }
        case PROTOCOL.MSG.CLEAR_DRAW:
          strokes.clear();
          scheduleRedraw();
          break;
        default:
          break;
      }
    });

    ws.addEventListener('close', () => {
      statusEl.textContent = 'reconnecting…';
      statusEl.classList.remove('connected');
      setTimeout(connect, 2000);
    });
    ws.addEventListener('error', () => ws.close());
  }

  buildPalette();
  buildDurationOptions();
  resizeCanvas();
  setupCanvasEvents();
  connect();
})();
