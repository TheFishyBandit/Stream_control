(() => {
  const canvas = document.getElementById('draw-layer');
  const ctx = canvas.getContext('2d');
  const mediaLayer = document.getElementById('media-layer');

  const strokes = new Map(); // id -> { color, size, points: [{x,y}] }
  const mediaEls = new Map(); // id -> element

  let redrawScheduled = false;

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    scheduleRedraw();
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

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
      if (rest.length === 0) {
        // Single point (a click/tap) -- draw a dot.
        ctx.lineTo(first.x * canvas.width + 0.01, first.y * canvas.height + 0.01);
      }
      ctx.stroke();
    }
  }

  function renderMedia(item) {
    const img = document.createElement('img');
    img.className = 'media-item';
    img.src = item.url;
    img.style.left = `${item.x * 100}%`;
    img.style.top = `${item.y * 100}%`;
    img.style.width = `${item.width * 100}%`;
    mediaLayer.appendChild(img);
    mediaEls.set(item.id, img);
  }

  function removeMedia(id) {
    const el = mediaEls.get(id);
    if (el) {
      el.remove();
      mediaEls.delete(id);
    }
  }

  function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}`);

    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      switch (msg.type) {
        case PROTOCOL.MSG.INIT:
          strokes.clear();
          for (const s of msg.strokes) strokes.set(s.id, { color: s.color, size: s.size, points: s.points });
          mediaLayer.innerHTML = '';
          mediaEls.clear();
          for (const m of msg.media) renderMedia(m);
          scheduleRedraw();
          break;
        case PROTOCOL.MSG.STROKE_START:
          strokes.set(msg.id, { color: msg.color, size: msg.size, points: [{ x: msg.x, y: msg.y }] });
          scheduleRedraw();
          break;
        case PROTOCOL.MSG.STROKE_POINT: {
          const stroke = strokes.get(msg.id);
          if (stroke) stroke.points.push({ x: msg.x, y: msg.y });
          scheduleRedraw();
          break;
        }
        case PROTOCOL.MSG.CLEAR_DRAW:
          strokes.clear();
          scheduleRedraw();
          break;
        case PROTOCOL.MSG.MEDIA_ADD:
          renderMedia(msg);
          break;
        case PROTOCOL.MSG.MEDIA_REMOVE:
          removeMedia(msg.id);
          break;
        case PROTOCOL.MSG.CLEAR_MEDIA:
          mediaLayer.innerHTML = '';
          mediaEls.clear();
          break;
        default:
          break;
      }
    });

    ws.addEventListener('close', () => {
      setTimeout(connect, 2000); // OBS browser sources can stay open for hours; reconnect if the server restarts
    });
    ws.addEventListener('error', () => ws.close());
  }

  connect();
})();
