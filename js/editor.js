/* MEMEZY — the meme creator
 * Layers (text / emoji / image / drawing) on a canvas, drag-pinch-rotate, undo/redo,
 * filters, caption bar, formats, sound + animation -> MP4 export.
 */
(() => {
  const M = window.M;
  const { h } = M;
  const E = (M.editor = {});
  const RAD = Math.PI / 180;

  const FILTERS = {
    none: { label: 'Original', css: 'none' },
    fry: { label: 'Deep Fry 🍳', css: 'contrast(1.8) saturate(3.2) brightness(1.08)', fry: true },
    bw: { label: 'B&W', css: 'grayscale(1) contrast(1.15)' },
    sepia: { label: 'Old Photo', css: 'sepia(.85) contrast(1.1)' },
    vintage: { label: 'Vintage', css: 'sepia(.35) saturate(1.4) contrast(1.08) hue-rotate(-8deg)' },
    vivid: { label: 'Vivid', css: 'saturate(1.7) contrast(1.12)' },
    neon: { label: 'Neon', css: 'saturate(2.2) hue-rotate(45deg) contrast(1.2)' },
    cold: { label: 'Cold', css: 'saturate(1.1) hue-rotate(185deg)' },
    invert: { label: 'Invert', css: 'invert(1)' },
    blur: { label: 'Blur', css: 'blur(8px)' },
    dark: { label: 'Dramatic', css: 'brightness(.7) contrast(1.4) saturate(1.2)', vignette: true },
  };
  const ANIMS = { none: 'None', punch: '💥 Zoom punch', shake: '🫨 Shake', pulse: '💓 Beat pulse', zoom: '🔍 Slow zoom', spin: '🌀 Wobble' };
  const FORMATS = { square: ['Square 1:1', 1080, 1080], portrait: ['Post 4:5', 1080, 1350], story: ['Story 9:16', 1080, 1920], wide: ['Wide 16:9', 1280, 720] };
  const TEXT_STYLES = {
    classic: { label: 'Classic', font: 'impact', color: '#ffffff', stroke: '#000000', strokeW: 0.14, upper: true, box: '' },
    caption: { label: 'Caption', font: 'modern', color: '#111111', stroke: '', strokeW: 0, upper: false, box: '' },
    subtitle: { label: 'Subtitle', font: 'modern', color: '#ffe14d', stroke: '#000000', strokeW: 0.16, upper: false, box: '' },
    label: { label: 'Label', font: 'modern', color: '#ffffff', stroke: '', strokeW: 0, upper: false, box: 'rgba(0,0,0,.72)' },
    comic: { label: 'Comic', font: 'bangers', color: '#ffe14d', stroke: '#000000', strokeW: 0.18, upper: false, box: '' },
    neon: { label: 'Neon', font: 'modern', color: '#ffffff', stroke: '#ff3cac', strokeW: 0.05, upper: false, box: '', glow: '#ff3cac' },
  };
  const TEXT_COLORS = ['#ffffff', '#000000', '#ffe14d', '#ff3b3b', '#ff3cac', '#7cf6ff', '#7cff6b', '#ffb347', '#a78bfa'];
  const BG_COLORS = ['#ffffff', '#000000', '#14141c', '#ff3cac', '#ffe14d', '#7cf6ff', '#7cff6b', '#ffb347', '#a78bfa'];
  const GRADS = [['#ff3cac', '#784ba0', '#2b86c5'], ['#ffb347', '#ff5f6d'], ['#00c6ff', '#0072ff'], ['#f7ff00', '#db36a4'], ['#43e97b', '#38f9d7'], ['#0f0c29', '#302b63', '#24243e']];

  const FILTER_OK = (() => { const c = document.createElement('canvas').getContext('2d'); if (typeof c.filter !== 'string') return false; c.filter = 'blur(1px)'; return c.filter === 'blur(1px)'; })();
  const imgCache = new Map();
  const loadImg = async (src) => { if (imgCache.has(src)) return imgCache.get(src); const i = await M.loadImage(src); imgCache.set(src, i); return i; };

  /* ---------- state ---------- */
  const S = { doc: null, sel: null, tab: 'text', tool: 'move', brush: { color: '#ff3cac', size: 14 }, hist: [], fut: [], guides: {}, mounted: false, preview: null };
  const even = (n) => Math.max(2, Math.round(n / 2) * 2);
  const newDoc = (w = 1080, hh = 1080) => ({ w: even(w), h: even(hh), bg: { type: 'color', color: '#ffffff' }, fit: 'cover', pad: 0, padColor: '#ffffff', filter: 'none', layers: [], sound: null, anim: 'punch', name: 'My meme' });
  S.doc = newDoc();

  const textLayer = (o = {}) => Object.assign({ id: M.uid(), type: 'text', x: S.doc.w / 2, y: S.doc.h / 2, scale: 1, rot: 0, text: 'YOUR TEXT', size: Math.round(Math.min(S.doc.w, S.doc.h) * 0.09), maxW: S.doc.w * 0.9, align: 'center' }, TEXT_STYLES.classic, o);

  /* ---------- history ---------- */
  const ser = () => JSON.stringify(S.doc, (k, v) => (k === 'img' ? undefined : v));
  const attach = (d) => { if (d.bg.src) d.bg.img = imgCache.get(d.bg.src); d.layers.forEach((l) => l.src && (l.img = imgCache.get(l.src))); return d; };
  const commit = () => { const s = ser(); if (S.hist[S.hist.length - 1] === s) return; S.hist.push(s); if (S.hist.length > 80) S.hist.shift(); S.fut = []; syncTop(); };
  const commitSoon = M.debounce(commit, 400);
  E.undo = () => { if (S.hist.length < 2) return; S.fut.push(S.hist.pop()); S.doc = attach(JSON.parse(S.hist[S.hist.length - 1])); S.sel = null; bgKey = ''; refresh(); };
  E.redo = () => { if (!S.fut.length) return; const s = S.fut.pop(); S.hist.push(s); S.doc = attach(JSON.parse(s)); S.sel = null; bgKey = ''; refresh(); };

  /* ---------- background cache (filters applied once, not every frame) ---------- */
  let bgCanvas = null, bgKey = '';
  const bgArea = (d) => ({ x: 0, y: d.pad, w: d.w, h: d.h - d.pad });
  function getBg(d) {
    const a = bgArea(d);
    const key = [d.bg.type, d.bg.src, d.bg.color, (d.bg.colors || []).join(), d.fit, d.filter, a.w, a.h].join('|');
    if (key === bgKey && bgCanvas) return bgCanvas;
    const cv = document.createElement('canvas'); cv.width = a.w; cv.height = Math.max(1, a.h);
    const c = cv.getContext('2d');
    if (d.bg.type === 'gradient') {
      const g = c.createLinearGradient(0, 0, a.w, a.h); d.bg.colors.forEach((col, i) => g.addColorStop(i / (d.bg.colors.length - 1), col));
      c.fillStyle = g; c.fillRect(0, 0, a.w, a.h);
    } else if (d.bg.type === 'image' && d.bg.img) {
      const im = d.bg.img, iw = im.naturalWidth, ih = im.naturalHeight;
      const k = d.fit === 'contain' ? Math.min(a.w / iw, a.h / ih) : Math.max(a.w / iw, a.h / ih);
      c.fillStyle = d.bg.color || '#000'; c.fillRect(0, 0, a.w, a.h);
      const f = FILTERS[d.filter] || FILTERS.none;
      if (FILTER_OK && f.css !== 'none') c.filter = f.css;
      c.drawImage(im, (a.w - iw * k) / 2, (a.h - ih * k) / 2, iw * k, ih * k);
      c.filter = 'none';
      if (!FILTER_OK && d.filter !== 'none') pixelFilter(c, a.w, a.h, d.filter);
      if (f.fry) fry(c, a.w, a.h);
      if (f.vignette) vignette(c, a.w, a.h);
    } else { c.fillStyle = d.bg.color || '#fff'; c.fillRect(0, 0, a.w, a.h); }
    bgKey = key; bgCanvas = cv;
    return cv;
  }
  function pixelFilter(c, w, hh, name) {
    const im = c.getImageData(0, 0, w, hh), p = im.data;
    for (let i = 0; i < p.length; i += 4) {
      let r = p[i], g = p[i + 1], b = p[i + 2];
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      if (name === 'bw' || name === 'dark') r = g = b = y;
      else if (name === 'sepia' || name === 'vintage') { r = y * 1.07 + 30; g = y * 0.87 + 15; b = y * 0.68; }
      else if (name === 'invert') { r = 255 - r; g = 255 - g; b = 255 - b; }
      else if (name === 'fry' || name === 'vivid' || name === 'neon') { const s = name === 'vivid' ? 1.6 : 2.6; r = y + (r - y) * s; g = y + (g - y) * s; b = y + (b - y) * s; r = (r - 128) * 1.5 + 128; g = (g - 128) * 1.5 + 128; b = (b - 128) * 1.5 + 128; }
      p[i] = r; p[i + 1] = g; p[i + 2] = b;
    }
    c.putImageData(im, 0, 0);
  }
  function fry(c, w, hh) {
    c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(255,140,0,.28)'; c.fillRect(0, 0, w, hh);
    c.globalCompositeOperation = 'source-over';
    const im = c.getImageData(0, 0, w, hh), p = im.data;
    for (let i = 0; i < p.length; i += 4) { const n = (Math.random() - 0.5) * 70; p[i] += n; p[i + 1] += n; p[i + 2] += n; }
    c.putImageData(im, 0, 0);
    // a few lens flares, the classic deep-fried look
    for (let i = 0; i < 3; i++) {
      const x = Math.random() * w, y = Math.random() * hh * 0.6, r = Math.min(w, hh) * 0.08;
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.3, 'rgba(255,60,0,.6)'); g.addColorStop(1, 'rgba(255,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
  }
  function vignette(c, w, hh) {
    const g = c.createRadialGradient(w / 2, hh / 2, Math.min(w, hh) * 0.3, w / 2, hh / 2, Math.max(w, hh) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.75)');
    c.fillStyle = g; c.fillRect(0, 0, w, hh);
  }

  /* ---------- drawing ---------- */
  function animXf(d, t, e) {
    switch (d.anim) {
      case 'punch': { if (t < 0.06) return { k: 1 }; const p = t - 0.06; return { k: 1.3 - 0.06 * Math.min(1, p * 2.5), flash: Math.max(0, 1 - p * 5) }; }
      case 'shake': { const a = Math.min(d.w, d.h) * 0.03 * (e * 1.6 + 0.2); return { k: 1.08, dx: (Math.random() - 0.5) * a, dy: (Math.random() - 0.5) * a, r: (Math.random() - 0.5) * 0.03 }; }
      case 'pulse': return { k: 1 + e * 0.16 };
      case 'zoom': return { k: 1 + t * 0.05 };
      case 'spin': return { k: 1.05, r: Math.sin(t * 5) * 0.06 };
      default: return { k: 1 };
    }
  }
  function render(c, d, { t = null, env = 0, ui = false } = {}) {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, d.w, d.h);
    const xf = t != null ? animXf(d, t, env) : { k: 1 };
    if (xf.k !== 1 || xf.dx || xf.r) { c.translate(d.w / 2 + (xf.dx || 0), d.h / 2 + (xf.dy || 0)); c.rotate(xf.r || 0); c.scale(xf.k, xf.k); c.translate(-d.w / 2, -d.h / 2); }
    if (d.pad) { c.fillStyle = d.padColor; c.fillRect(0, 0, d.w, d.pad); }
    const a = bgArea(d);
    c.drawImage(getBg(d), a.x, a.y);
    for (const l of d.layers) drawLayer(c, l);
    c.restore();
    if (xf.flash) { c.fillStyle = `rgba(255,255,255,${xf.flash * 0.35})`; c.fillRect(0, 0, d.w, d.h); }
    if (ui) drawUi(c, d);
  }
  function drawLayer(c, l) {
    if (l.type === 'draw') {
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
      for (const s of l.strokes) {
        c.strokeStyle = s.color; c.lineWidth = s.size; c.beginPath();
        s.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        if (s.pts.length === 1) c.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]);
        c.stroke();
      }
      c.restore(); return;
    }
    c.save();
    c.translate(l.x, l.y); c.rotate(l.rot * RAD); c.scale(l.scale, l.scale);
    if (l.opacity != null) c.globalAlpha = l.opacity;
    if (l.type === 'text') M.drawText(c, l);
    else if (l.type === 'emoji') { c.font = `${l.size}px ${M.EMOJI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(l.char, 0, l.size * 0.04); }
    else if (l.type === 'image' && l.img) c.drawImage(l.img, -l.w / 2, -l.h / 2, l.w, l.h);
    c.restore();
  }
  const mctx = document.createElement('canvas').getContext('2d');
  function size(l) {
    if (l.type === 'text') { const m = M.drawText(mctx, l, true); const pad = l.size * 0.3; return { w: m.w + pad * 2, h: m.h + pad }; }
    if (l.type === 'emoji') return { w: l.size * 1.15, h: l.size * 1.15 };
    if (l.type === 'image') return { w: l.w, h: l.h };
    return { w: 0, h: 0 };
  }
  const corner = (l, sx, sy) => { const b = size(l), x = (sx * b.w / 2) * l.scale, y = (sy * b.h / 2) * l.scale, a = l.rot * RAD; return [l.x + x * Math.cos(a) - y * Math.sin(a), l.y + x * Math.sin(a) + y * Math.cos(a)]; };
  const local = (l, px, py) => { const a = -l.rot * RAD, dx = px - l.x, dy = py - l.y; return [(dx * Math.cos(a) - dy * Math.sin(a)) / l.scale, (dx * Math.sin(a) + dy * Math.cos(a)) / l.scale]; };
  const hit = (px, py) => {
    for (let i = S.doc.layers.length - 1; i >= 0; i--) {
      const l = S.doc.layers[i]; if (l.type === 'draw' || l.locked) continue;
      const b = size(l), [lx, ly] = local(l, px, py);
      if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return l;
    }
    return null;
  };
  const uiScale = () => S.doc.w / (S.cv?.getBoundingClientRect().width || S.doc.w);
  function drawUi(c, d) {
    const k = uiScale();
    if (S.guides.v) { c.strokeStyle = 'rgba(255,60,172,.9)'; c.lineWidth = 2 * k; c.setLineDash([8 * k, 6 * k]); c.beginPath(); c.moveTo(d.w / 2, 0); c.lineTo(d.w / 2, d.h); c.stroke(); }
    if (S.guides.h) { c.strokeStyle = 'rgba(255,60,172,.9)'; c.lineWidth = 2 * k; c.setLineDash([8 * k, 6 * k]); c.beginPath(); c.moveTo(0, d.h / 2); c.lineTo(d.w, d.h / 2); c.stroke(); }
    c.setLineDash([]);
    const l = S.sel; if (!l || l.type === 'draw') return;
    const pts = [corner(l, -1, -1), corner(l, 1, -1), corner(l, 1, 1), corner(l, -1, 1)];
    c.lineWidth = 2.5 * k; c.strokeStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 6 * k;
    c.setLineDash([10 * k, 7 * k]); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.stroke(); c.setLineDash([]);
    const knob = ([x, y], col, glyph) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, 15 * k, 0, 7); c.fill(); c.shadowBlur = 0; c.fillStyle = '#fff'; c.font = `bold ${16 * k}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(glyph, x, y + k); c.shadowBlur = 6 * k; };
    knob(pts[2], '#ff3cac', '⤡'); knob(pts[1], '#ff4d4d', '×');
    c.shadowBlur = 0;
  }

  let rq = 0;
  const draw = () => { if (rq || !S.ctx || S.preview) return; rq = requestAnimationFrame(() => { rq = 0; render(S.ctx, S.doc, { ui: true }); }); };

  /* ---------- pointer interaction ---------- */
  function bindCanvas(cv) {
    const ptrs = new Map();
    let mode = null, start = null, stroke = null, changed = false;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * S.doc.w, ((e.clientY - r.top) / r.height) * S.doc.h]; };
    const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 26 * uiScale();
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId);
      const p = pos(e); ptrs.set(e.pointerId, p); changed = false;
      if (S.tool === 'draw') {
        let dl = S.doc.layers.find((l) => l.type === 'draw');
        if (!dl) { dl = { id: M.uid(), type: 'draw', strokes: [] }; S.doc.layers.push(dl); }
        stroke = { color: S.brush.color, size: S.brush.size * (S.doc.w / 1080) * 2, pts: [p] };
        dl.strokes.push(stroke); mode = 'draw'; draw(); return;
      }
      if (ptrs.size === 2 && S.sel) {
        const [a, b] = [...ptrs.values()];
        mode = 'pinch'; start = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), ang: Math.atan2(b[1] - a[1], b[0] - a[0]), scale: S.sel.scale, rot: S.sel.rot };
        return;
      }
      if (S.sel && S.sel.type !== 'draw') {
        if (near(p, corner(S.sel, 1, -1))) { removeLayer(S.sel); return; }
        if (near(p, corner(S.sel, 1, 1))) { const l = S.sel; mode = 'xform'; start = { d: Math.hypot(p[0] - l.x, p[1] - l.y), ang: Math.atan2(p[1] - l.y, p[0] - l.x), scale: l.scale, rot: l.rot }; return; }
      }
      const l = hit(...p);
      if (l !== S.sel) { S.sel = l; buildProps(); }
      if (l) { mode = 'drag'; start = { dx: p[0] - l.x, dy: p[1] - l.y }; M.buzz(5); }
      else mode = null;
      draw();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return;
      const p = pos(e); ptrs.set(e.pointerId, p);
      const l = S.sel;
      if (mode === 'draw' && stroke) { stroke.pts.push(p); changed = true; draw(); return; }
      if (mode === 'drag' && l) {
        let x = p[0] - start.dx, y = p[1] - start.dy;
        const snap = 14 * uiScale();
        S.guides.v = Math.abs(x - S.doc.w / 2) < snap; if (S.guides.v) x = S.doc.w / 2;
        S.guides.h = Math.abs(y - S.doc.h / 2) < snap; if (S.guides.h) y = S.doc.h / 2;
        l.x = x; l.y = y; changed = true; draw();
      } else if (mode === 'xform' && l) {
        const d = Math.hypot(p[0] - l.x, p[1] - l.y), ang = Math.atan2(p[1] - l.y, p[0] - l.x);
        l.scale = M.clamp(start.scale * (d / start.d), 0.1, 8);
        let rot = start.rot + (ang - start.ang) / RAD;
        for (const s of [-180, -90, 0, 90, 180]) if (Math.abs(rot - s) < 4) rot = s;
        l.rot = rot; changed = true; draw(); syncProps();
      } else if (mode === 'pinch' && l && ptrs.size >= 2) {
        const [a, b] = [...ptrs.values()];
        l.scale = M.clamp(start.scale * (Math.hypot(a[0] - b[0], a[1] - b[1]) / start.d), 0.1, 8);
        l.rot = start.rot + (Math.atan2(b[1] - a[1], b[0] - a[0]) - start.ang) / RAD;
        changed = true; draw(); syncProps();
      }
    });
    const up = (e) => {
      ptrs.delete(e.pointerId);
      if (ptrs.size) return;
      S.guides = {}; stroke = null;
      if (changed) commit();
      mode = null; draw();
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('dblclick', (e) => { const l = hit(...pos(e)); if (l && l.type === 'text') { S.sel = l; buildProps(); setTimeout(() => M.$('.ed-props textarea')?.select(), 50); } });
    cv.addEventListener('wheel', (e) => { if (!S.sel || S.sel.type === 'draw') return; e.preventDefault(); S.sel.scale = M.clamp(S.sel.scale * (1 - e.deltaY * 0.0015), 0.1, 8); draw(); syncProps(); commitSoon(); }, { passive: false });
  }

  /* ---------- layer ops ---------- */
  function addLayer(l) { S.doc.layers.push(l); S.sel = l; commit(); buildProps(); draw(); M.buzz(); }
  function removeLayer(l) { S.doc.layers = S.doc.layers.filter((x) => x !== l); if (S.sel === l) S.sel = null; commit(); buildProps(); draw(); M.buzz(12); }
  function dupLayer(l) { const c = JSON.parse(JSON.stringify(l, (k, v) => (k === 'img' ? undefined : v))); c.id = M.uid(); c.x += 30; c.y += 30; if (c.src) c.img = imgCache.get(c.src); addLayer(c); }
  function toFront(l) { S.doc.layers = S.doc.layers.filter((x) => x !== l).concat(l); commit(); draw(); }
  E.addText = (style = 'classic', o = {}) => {
    const st = TEXT_STYLES[style] || TEXT_STYLES.classic;
    addLayer(textLayer(Object.assign({}, st, { text: st.upper ? 'YOUR TEXT' : 'Your text' }, o)));
  };
  E.addEmoji = (ch) => addLayer({ id: M.uid(), type: 'emoji', char: ch, x: S.doc.w / 2 + (Math.random() - 0.5) * 120, y: S.doc.h / 2 + (Math.random() - 0.5) * 120, size: Math.round(Math.min(S.doc.w, S.doc.h) * 0.22), scale: 1, rot: 0 });
  E.addImage = async (src, { name = 'Image' } = {}) => {
    const img = await loadImg(src);
    const k = Math.min((S.doc.w * 0.6) / img.naturalWidth, (S.doc.h * 0.6) / img.naturalHeight, 1.5);
    addLayer({ id: M.uid(), type: 'image', src, img, name, w: img.naturalWidth * k, h: img.naturalHeight * k, x: S.doc.w / 2, y: S.doc.h / 2, scale: 1, rot: 0 });
  };

  /* ---------- open / setup ---------- */
  E.blank = (w = 1080, hh = 1080, bg) => {
    S.doc = newDoc(w, hh);
    if (bg) S.doc.bg = bg;
    S.sel = null; bgKey = ''; S.hist = []; S.fut = [];
  };
  // opts: { template, imageUrl, file, title, sticker (canvas) }
  E.open = async (opts = {}) => {
    const busy = M.busy('Loading…');
    try {
      await M.fontsReady();
      if (opts.template && opts.template.builtin) {
        const t = opts.template;
        E.blank(t.w, t.h, t.gradient ? { type: 'gradient', colors: t.gradient } : { type: 'color', color: t.color });
        if (t.layout === 'tweet') {
          addQuiet(textLayer(Object.assign({}, TEXT_STYLES.caption, { text: 'When you open the fridge for the 10th time hoping something new appeared', x: S.doc.w / 2, y: S.doc.h / 2, size: 54, maxW: S.doc.w * 0.86, align: 'left' })));
        } else {
          const dark = t.color === '#000000' || t.gradient || t.color === '#14141c';
          addQuiet(textLayer({ text: 'TOP TEXT', y: S.doc.h * 0.13, color: dark ? '#fff' : '#000', stroke: dark ? '#000' : '' , strokeW: dark ? 0.14 : 0 }));
          addQuiet(textLayer({ text: 'BOTTOM TEXT', y: S.doc.h * 0.87, color: dark ? '#fff' : '#000', stroke: dark ? '#000' : '', strokeW: dark ? 0.14 : 0 }));
        }
        S.doc.name = t.name;
      } else if (opts.template || opts.imageUrl || opts.file) {
        const src = opts.file ? URL.createObjectURL(opts.file) : opts.template ? M.proxy(opts.template.url) : M.proxy(opts.imageUrl);
        const img = await loadImg(src);
        const k = Math.min(1, 1080 / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(320, img.naturalWidth * k), hh = Math.max(320, img.naturalHeight * k);
        E.blank(w, hh, { type: 'image', src, img, color: '#000' });
        S.doc.fit = 'cover';
        S.doc.name = opts.title || opts.template?.name || 'My meme';
        const boxes = opts.template ? Math.max(1, Math.min(opts.template.boxes || 2, 6)) : 0;
        if (boxes === 2 || (opts.template && boxes < 3)) {
          addQuiet(textLayer({ text: 'TOP TEXT', y: S.doc.h * 0.11 }));
          addQuiet(textLayer({ text: 'BOTTOM TEXT', y: S.doc.h * 0.89 }));
        } else if (boxes > 2) {
          for (let i = 0; i < boxes; i++) addQuiet(textLayer({ text: 'TEXT ' + (i + 1), size: Math.round(Math.min(S.doc.w, S.doc.h) * 0.065), y: S.doc.h * ((i + 0.5) / boxes) }));
        } else if (opts.imageUrl && !opts.file) {
          // remixing someone's meme: add a caption bar on top
          setCaptionBar(true, false);
        }
      } else if (opts.sticker) {
        E.blank(512, 512, { type: 'color', color: '#ffffff' });
        const src = opts.sticker.toDataURL('image/png');
        await loadImg(src);
        addQuiet({ id: M.uid(), type: 'image', src, img: imgCache.get(src), name: 'Sticker', w: 480, h: 480, x: 256, y: 256, scale: 1, rot: 0 });
        S.doc.name = opts.title || 'Sticker';
      } else E.blank();
      S.sel = null; commit();
      if (S.mounted) refresh();
    } catch (e) {
      console.error(e); M.toast("Couldn't load that image", '😵'); E.blank(); commit();
    } finally { busy.done(); }
  };
  const addQuiet = (l) => S.doc.layers.push(l);

  function setCaptionBar(on, doCommit = true) {
    const d = S.doc, old = d.pad;
    if (on && !old) {
      const pad = even(Math.round(d.w * 0.28));
      d.pad = pad; d.h = even(d.h + pad);
      d.layers.forEach((l) => { if (l.type === 'draw') l.strokes.forEach((s) => s.pts.forEach((p) => (p[1] += pad))); else l.y += pad; });
      const t = textLayer(Object.assign({}, TEXT_STYLES.caption, { text: 'when the meme hits different', size: Math.round(d.w * 0.06), x: d.w / 2, y: pad / 2, maxW: d.w * 0.9 }));
      t.isCaption = true;
      d.layers.push(t); S.sel = t;
    } else if (!on && old) {
      d.layers = d.layers.filter((l) => !l.isCaption);
      d.h = even(d.h - old); d.pad = 0;
      d.layers.forEach((l) => { if (l.type === 'draw') l.strokes.forEach((s) => s.pts.forEach((p) => (p[1] -= old))); else l.y -= old; });
      S.sel = null;
    }
    bgKey = '';
    if (doCommit) { commit(); refresh(); }
  }
  function setFormat(key) {
    const d = S.doc;
    let w, hh;
    if (key === 'original' && d.bg.img) { const k = Math.min(1, 1080 / Math.max(d.bg.img.naturalWidth, d.bg.img.naturalHeight)); w = d.bg.img.naturalWidth * k; hh = d.bg.img.naturalHeight * k + d.pad; }
    else if (FORMATS[key]) [, w, hh] = FORMATS[key];
    else return;
    w = even(w); hh = even(hh);
    const sx = w / d.w, sy = hh / d.h;
    d.layers.forEach((l) => { if (l.type === 'draw') l.strokes.forEach((s) => s.pts.forEach((p) => { p[0] *= sx; p[1] *= sy; })); else { l.x *= sx; l.y *= sy; if (l.maxW) l.maxW = w * 0.9; } });
    if (d.pad) d.pad = even(d.pad * sx);
    d.w = w; d.h = hh; bgKey = '';
    commit(); refresh();
  }

  /* ---------- export ---------- */
  E.exportImage = async (doc = S.doc) => {
    const cv = document.createElement('canvas'); cv.width = doc.w; cv.height = doc.h;
    const c = cv.getContext('2d');
    render(c, doc, {}); M.watermark(c, doc.w, doc.h);
    return M.canvasBlob(cv, 'image/png');
  };
  const envelope = (buf, fps = 30) => {
    if (!buf) return [];
    const d = buf.getChannelData(0), win = Math.floor(buf.sampleRate / fps), out = [];
    let max = 0.0001;
    for (let i = 0; i < d.length; i += win) { let m = 0; for (let j = i; j < Math.min(i + win, d.length); j += 4) m = Math.max(m, Math.abs(d[j])); out.push(m); max = Math.max(max, m); }
    return out.map((v) => v / max);
  };
  E.exportVideo = async (onProgress) => {
    const doc = S.doc;
    const buf = doc.sound ? await M.soundBuffer(doc.sound) : null;
    const env = envelope(buf);
    const dur = buf ? M.clamp(buf.duration + 0.6, 2, 15) : 3;
    return M.recordVideo({
      w: doc.w, h: doc.h, duration: dur, audio: buf, onProgress,
      draw: (c, t) => { render(c, doc, { t, env: env[Math.floor(t * 30)] || 0 }); M.watermark(c, doc.w, doc.h); },
    });
  };
  async function previewAnim() {
    if (S.preview) { stopPreview(); return; }
    const buf = S.doc.sound ? await M.soundBuffer(S.doc.sound) : null;
    const env = envelope(buf);
    const dur = buf ? buf.duration + 0.4 : 2.5;
    if (S.doc.sound) M.playSound(S.doc.sound);
    const t0 = performance.now();
    S.preview = { t0 };
    S.stage.classList.add('previewing');
    const loop = () => {
      if (!S.preview) return;
      const t = (performance.now() - t0) / 1000;
      render(S.ctx, S.doc, { t, env: env[Math.floor(t * 30)] || 0 });
      if (t < dur) S.preview.raf = requestAnimationFrame(loop); else stopPreview();
    };
    loop();
  }
  function stopPreview() { if (!S.preview) return; cancelAnimationFrame(S.preview.raf); S.preview = null; M.stopSound(); S.stage?.classList.remove('previewing'); draw(); }

  async function saveCreation() {
    const busy = M.busy('Saving…');
    try {
      const blob = await E.exportImage();
      await M.idb.put('creations', { id: M.uid(), name: S.doc.name || 'My meme', created: Date.now(), blob, sound: S.doc.sound, w: S.doc.w, h: S.doc.h });
      M.toast('Saved to My Memes', '💾'); M.emit('creations');
    } finally { busy.done(); }
  }
  function shareNow() {
    stopPreview();
    const name = S.doc.name || 'meme';
    const hasSound = !!S.doc.sound;
    const imageOpts = { title: name, kind: 'image', getBlob: () => E.exportImage() };
    if (!hasSound) {
      const prev = h('canvas.sp-canvas'); prev.width = S.doc.w; prev.height = S.doc.h; render(prev.getContext('2d'), S.doc, {});
      return M.shareSheet(Object.assign(imageOpts, { preview: prev }));
    }
    const info = M.soundInfo(S.doc.sound);
    const s = M.openSheet(h('div.export-choice',
      h('button.choice.glass.spec', { onclick: () => { s.close(); exportVideoFlow(); } }, h('div.ce', '🎬'), h('div', h('b', 'Video with sound'), h('small', `${info?.emoji || '🔊'} ${info?.name || 'Sound'} · ${ANIMS[S.doc.anim]}`))),
      h('button.choice.glass.spec', { onclick: () => { s.close(); M.shareSheet(imageOpts); } }, h('div.ce', '🖼️'), h('div', h('b', 'Image only'), h('small', 'PNG · sticker · copy'))),
      !M.videoMime() && h('p.muted', 'Your browser cannot record video. Try Chrome, Edge or Safari 17+.')), { title: 'How do you want to send it?' });
  }
  async function exportVideoFlow() {
    if (!M.videoMime()) return M.toast('Video export is not supported in this browser', '😵');
    const busy = M.busy('Recording your meme with sound…');
    try {
      const blob = await E.exportVideo((p) => busy.progress(p));
      busy.done();
      const v = h('video.sp-canvas', { src: URL.createObjectURL(blob), autoplay: true, loop: true, playsinline: true, controls: true });
      M.shareSheet({ title: S.doc.name, kind: 'video', getBlob: async () => blob, preview: v, heading: 'Your sound meme is ready 🎬' });
    } catch (e) { busy.done(); console.error(e); M.toast(e.message || 'Video failed', '😵'); }
  }

  /* ---------- UI ---------- */
  let root, propsEl, panelEl, topEls = {};
  E.mount = (container) => {
    if (S.mounted) { container.append(root); refresh(); return; }
    S.mounted = true;
    const cv = h('canvas.ed-canvas');
    S.cv = cv; S.ctx = cv.getContext('2d');
    S.stage = h('div.ed-stage', h('div.ed-frame', cv));
    bindCanvas(cv);
    const fileBg = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (e) => { const f = e.target.files[0]; if (f) E.open({ file: f }); e.target.value = ''; } });
    const fileImg = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (e) => { const f = e.target.files[0]; if (f) E.addImage(URL.createObjectURL(f), { name: f.name }); e.target.value = ''; } });
    E.pickBg = () => fileBg.click();
    E.pickImg = () => fileImg.click();
    topEls.undo = h('button.icon-btn', { title: 'Undo (Ctrl+Z)', onclick: E.undo }, M.svg('undo'));
    topEls.redo = h('button.icon-btn', { title: 'Redo', onclick: E.redo }, M.svg('redo'));
    topEls.sound = h('button.chip.sound-chip', { onclick: () => setTab('sound') });
    topEls.name = h('input.ed-name', { value: S.doc.name, maxlength: 40, onchange: (e) => { S.doc.name = e.target.value || 'My meme'; commit(); } });
    const top = h('div.ed-top.glass',
      h('button.icon-btn.ed-exit', { title: 'Close', 'aria-label': 'Close creator', onclick: () => M.exitCreate && M.exitCreate() }, M.svg('close')),
      h('button.btn.sm.ed-new', { onclick: startSheet, title: 'New meme' }, M.svg('image'), h('span.hide-sm', 'New')),
      topEls.undo, topEls.redo, topEls.name, h('div.spacer'), topEls.sound,
      h('button.btn.sm', { onclick: saveCreation, title: 'Save to My Memes' }, '💾', h('span.hide-sm', 'Save')),
      h('button.btn.primary.sm.ed-share', { onclick: shareNow }, M.svg('share'), h('span.ed-share-t', 'Share')));
    propsEl = h('div.ed-props');
    panelEl = h('div.ed-tabbody');
    const tabs = M.segmented([
      { value: 'text', label: 'Text', emoji: '🔤' }, { value: 'emoji', label: 'Emoji', emoji: '😂' }, { value: 'image', label: 'Image', emoji: '🖼️' },
      { value: 'draw', label: 'Draw', emoji: '🖌️' }, { value: 'fx', label: 'Effects', emoji: '✨' }, { value: 'sound', label: 'Sound', emoji: '🔊' }, { value: 'layers', label: 'Layers', emoji: '🧱' },
    ], S.tab, (v) => setTab(v, true), 'ed-tabs');
    S.tabsEl = tabs;
    root = h('div.editor', top, h('div.ed-main', S.stage, h('div.ed-panel.glass', propsEl, tabs, panelEl)), fileBg, fileImg);
    container.append(root);
    new ResizeObserver(() => draw()).observe(S.stage);
    document.addEventListener('keydown', onKey);
    if (!S.hist.length) commit();
    refresh();
  };
  E.unmount = () => { stopPreview(); };

  function onKey(e) {
    if (!root || !root.isConnected) return;
    const typing = /input|textarea|select/i.test(document.activeElement?.tagName);
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? E.redo() : E.undo(); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); E.redo(); return; }
    if (typing) return;
    const l = S.sel; if (!l) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeLayer(l); }
    else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); dupLayer(l); }
    else if (e.key.startsWith('Arrow')) { e.preventDefault(); const st = e.shiftKey ? 20 : 4; if (e.key === 'ArrowLeft') l.x -= st; if (e.key === 'ArrowRight') l.x += st; if (e.key === 'ArrowUp') l.y -= st; if (e.key === 'ArrowDown') l.y += st; draw(); commitSoon(); }
  }

  function refresh() {
    if (!S.mounted) return;
    S.cv.width = S.doc.w; S.cv.height = S.doc.h;
    S.cv.style.aspectRatio = `${S.doc.w} / ${S.doc.h}`;
    S.stage.classList.toggle('drawing', S.tool === 'draw');
    topEls.name.value = S.doc.name;
    syncTop(); buildProps(); buildPanel(); draw();
  }
  function syncTop() {
    if (!topEls.undo) return;
    topEls.undo.disabled = S.hist.length < 2; topEls.redo.disabled = !S.fut.length;
    const info = M.soundInfo(S.doc.sound);
    topEls.sound.textContent = '';
    topEls.sound.append(h('span.sc-e', info ? info.emoji : '🔇'), h('span.sc-t', info ? info.name : 'Add sound'));
    topEls.sound.title = info ? info.name : 'Add sound';
    topEls.sound.classList.toggle('active', !!info);
  }
  function setTab(t, fromSeg) { S.tab = t; if (!fromSeg) S.tabsEl.set(t); if (t !== 'draw' && S.tool === 'draw') { S.tool = 'move'; S.stage.classList.remove('drawing'); } buildPanel(); }

  function startSheet() {
    const s = M.openSheet(h('div.start-grid',
      h('button.choice.glass.spec', { onclick: () => { s.close(); M.go('templates'); } }, h('div.ce', '🧩'), h('div', h('b', 'Meme template'), h('small', '350+ classics'))),
      h('button.choice.glass.spec', { onclick: () => { s.close(); E.pickBg(); } }, h('div.ce', '📷'), h('div', h('b', 'Your photo'), h('small', 'From gallery / camera'))),
      ...Object.entries(FORMATS).map(([k, [label, w, hh]]) => h('button.choice.glass.spec', { onclick: () => { s.close(); E.blank(w, hh, { type: 'color', color: '#ffffff' }); E.addText('caption', { y: hh * 0.15, text: 'Type something funny…' }); refresh(); } }, h('div.ce', '⬜'), h('div', h('b', 'Blank ' + label), h('small', `${w}×${hh}`)))),
      h('button.choice.glass.spec', { onclick: () => { s.close(); E.blank(1080, 1080, { type: 'gradient', colors: GRADS[(Math.random() * GRADS.length) | 0] }); E.addText('comic', { text: 'Big mood' }); refresh(); } }, h('div.ce', '🌈'), h('div', h('b', 'Gradient'), h('small', 'Random colours')))),
      { title: 'Start a new meme' });
  }

  /* ---------- contextual properties for the selected layer ---------- */
  let propRefs = {};
  function syncProps() { if (propRefs.scale) { propRefs.scale.value = S.sel.scale; propRefs.scale.dispatchEvent(new Event('paint')); } if (propRefs.rot) propRefs.rot.value = Math.round(S.sel.rot); }
  function buildProps() {
    if (!propsEl) return;
    propsEl.textContent = ''; propRefs = {};
    const l = S.sel;
    if (!l || l.type === 'draw') { propsEl.classList.remove('show'); return; }
    propsEl.classList.add('show');
    const change = (fn) => (v) => { fn(v); draw(); commitSoon(); };
    const scale = h('input.range', { type: 'range', min: 0.1, max: 5, step: 0.01, value: l.scale, oninput: (e) => change((v) => (l.scale = +v))(e.target.value) });
    const rot = h('input.range', { type: 'range', min: -180, max: 180, step: 1, value: l.rot, oninput: (e) => change((v) => (l.rot = +v))(e.target.value) });
    propRefs.scale = scale; propRefs.rot = rot;
    const actions = h('div.prop-actions',
      h('button.icon-btn.sm', { title: 'Duplicate', onclick: () => dupLayer(l) }, M.svg('dup')),
      h('button.icon-btn.sm', { title: 'Bring to front', onclick: () => toFront(l) }, M.svg('front')),
      h('button.icon-btn.sm.danger', { title: 'Delete', onclick: () => removeLayer(l) }, M.svg('trash')),
      h('button.icon-btn.sm', { title: 'Deselect', onclick: () => { S.sel = null; buildProps(); draw(); } }, M.svg('check')));
    if (l.type === 'text') {
      const ta = h('textarea.field', { rows: 2, value: l.text, placeholder: 'Type your meme text', oninput: (e) => { l.text = e.target.value; draw(); commitSoon(); } });
      ta.value = l.text;
      propsEl.append(
        h('div.prop-row', ta, actions),
        h('div.prop-row.scroll', ...Object.entries(M.FONTS).map(([k, f]) => h('button.chip' + (l.font === k ? '.active' : ''), { style: { fontFamily: f.css }, onclick: (e) => { l.font = k; l.upper = !!f.upper; M.$$('.chip', e.target.parentNode).forEach((c) => c.classList.remove('active')); e.target.classList.add('active'); draw(); commit(); } }, f.label))),
        h('div.prop-row', h('span.pl', 'Colour'), M.swatches(TEXT_COLORS, l.color, (c) => { l.color = c; draw(); commit(); })),
        h('div.prop-row', h('span.pl', 'Outline'), M.swatches(['', '#000000', '#ffffff', '#ff3cac', '#ffe14d', '#2b86c5'], l.stroke || '', (c) => { l.stroke = c; l.strokeW = c ? l.strokeW || 0.14 : 0; draw(); commit(); }, { custom: false })),
        h('div.prop-row', h('span.pl', 'Box'), M.swatches(['', 'rgba(0,0,0,.72)', 'rgba(255,255,255,.9)', '#ff3cac', '#ffe14d'], l.box || '', (c) => { l.box = c; draw(); commit(); }, { custom: false }),
          h('button.chip' + (l.upper ? '.active' : ''), { onclick: (e) => { l.upper = !l.upper; e.target.classList.toggle('active', l.upper); draw(); commit(); } }, 'AA'),
          M.segmented([{ value: 'left', label: '⟸' }, { value: 'center', label: '≡' }, { value: 'right', label: '⟹' }], l.align || 'center', (v) => { l.align = v; draw(); commit(); }, 'mini')),
        h('div.prop-row', h('span.pl', 'Size'), scale, h('span.pl', 'Turn'), rot));
    } else {
      propsEl.append(h('div.prop-row', h('span.pl.big', l.type === 'emoji' ? l.char : '🖼️'), h('span.pl', 'Size'), scale, actions), h('div.prop-row', h('span.pl', 'Turn'), rot,
        h('span.pl', 'Opacity'), h('input.range', { type: 'range', min: 0.1, max: 1, step: 0.01, value: l.opacity ?? 1, oninput: (e) => change((v) => (l.opacity = +v))(e.target.value) })));
    }
    M.$$('input.range', propsEl).forEach((r) => { const p = () => r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min)) * 100 + '%'); r.addEventListener('input', p); r.addEventListener('paint', p); p(); });
  }

  /* ---------- tool panels ---------- */
  function buildPanel() {
    if (!panelEl) return;
    panelEl.textContent = '';
    const d = S.doc;
    const P = (...k) => panelEl.append(...k);
    if (S.tab === 'text') {
      P(h('div.tool-grid', ...Object.entries(TEXT_STYLES).map(([k, st]) =>
        h('button.style-card', { onclick: () => E.addText(k) }, h('span', { style: { fontFamily: M.FONTS[st.font].css, color: st.color, background: st.box || (st.color === '#111111' ? '#fff' : 'rgba(0,0,0,.35)'), WebkitTextStroke: st.stroke ? `1px ${st.stroke}` : '', textShadow: st.glow ? `0 0 8px ${st.glow}` : '' } }, st.upper ? 'ABC' : 'Abc'), h('small', st.label)))),
      h('div.row.wrap', h('button.btn', { onclick: () => E.addText('classic') }, M.svg('plus'), 'Add text'),
        M.toggle(!!d.pad, (on) => setCaptionBar(on), { label: 'Caption bar on top', hint: 'Modern white-bar meme style' })));
    } else if (S.tab === 'emoji') {
      let cat = S.emojiCat || 'Faces';
      const grid = h('div.emoji-grid');
      const fill = () => { grid.textContent = ''; M.EMOJI[cat].split(' ').forEach((em) => grid.append(h('button.emo', { onclick: () => E.addEmoji(em) }, em))); };
      P(M.chips(Object.keys(M.EMOJI).map((k) => ({ value: k, label: k })), cat, (v) => { cat = S.emojiCat = v; fill(); }), grid);
      fill();
    } else if (S.tab === 'image') {
      P(h('div.row.wrap',
          h('button.btn', { onclick: () => E.pickImg() }, M.svg('plus'), 'Add photo / sticker'),
          h('button.btn', { onclick: () => E.pickBg() }, M.svg('image'), 'Replace background'),
          h('button.btn', { onclick: () => M.go('templates') }, '🧩 Templates')),
        h('div.prop-row', h('span.pl', 'Format'), M.segmented([...(d.bg.img ? [{ value: 'original', label: 'Original' }] : []), ...Object.entries(FORMATS).map(([k, [l]]) => ({ value: k, label: l.split(' ')[1] }))], '', setFormat, 'mini')),
        d.bg.img && h('div.prop-row', h('span.pl', 'Fit'), M.segmented([{ value: 'cover', label: 'Fill' }, { value: 'contain', label: 'Fit whole' }], d.fit, (v) => { d.fit = v; bgKey = ''; draw(); commit(); }, 'mini')),
        h('div.prop-row', h('span.pl', 'Background'), M.swatches(BG_COLORS, d.bg.type === 'color' ? d.bg.color : null, (c) => { if (d.bg.type === 'image') d.bg.color = c; else d.bg = { type: 'color', color: c }; bgKey = ''; draw(); commit(); })),
        h('div.prop-row.scroll', h('span.pl', 'Gradient'), ...GRADS.map((g) => h('button.sw', { style: { '--c': `linear-gradient(135deg, ${g.join(',')})` }, onclick: () => { d.bg = { type: 'gradient', colors: g }; bgKey = ''; draw(); commit(); } }))),
        d.pad ? h('div.prop-row', h('span.pl', 'Caption bar'), M.swatches(['#ffffff', '#000000', '#ffe14d', '#ff3cac'], d.padColor, (c) => { d.padColor = c; draw(); commit(); })) : null);
    } else if (S.tab === 'draw') {
      S.tool = 'draw'; S.stage.classList.add('drawing');
      P(h('p.muted', '🖌️ Draw directly on the meme. Switch tab to move things again.'),
        h('div.prop-row', h('span.pl', 'Colour'), M.swatches(['#ff3b3b', '#ffffff', '#000000', '#ffe14d', '#7cff6b', '#7cf6ff', '#ff3cac', '#a78bfa'], S.brush.color, (c) => (S.brush.color = c))),
        M.range({ label: 'Brush size', min: 2, max: 60, value: S.brush.size, onInput: (v) => (S.brush.size = v) }),
        h('div.row.wrap',
          h('button.btn', { onclick: () => { const dl = d.layers.find((l) => l.type === 'draw'); if (dl && dl.strokes.length) { dl.strokes.pop(); commit(); draw(); } } }, M.svg('undo'), 'Undo stroke'),
          h('button.btn.danger', { onclick: () => { d.layers = d.layers.filter((l) => l.type !== 'draw'); commit(); draw(); } }, M.svg('trash'), 'Clear drawing')));
    } else if (S.tab === 'fx') {
      P(h('div.tool-label', 'Filter'), h('div.chips.wrap', ...Object.entries(FILTERS).map(([k, f]) => h('button.chip' + (d.filter === k ? '.active' : ''), { onclick: (e) => { d.filter = k; bgKey = ''; M.$$('.chip', e.target.parentNode).forEach((c) => c.classList.remove('active')); e.target.classList.add('active'); draw(); commit(); if (!d.bg.img) M.toast('Filters work on photo backgrounds', '📷'); } }, f.label))),
        h('div.tool-label', 'Animation (for video memes)'),
        h('div.chips.wrap', ...Object.entries(ANIMS).map(([k, label]) => h('button.chip' + (d.anim === k ? '.active' : ''), { onclick: (e) => { d.anim = k; M.$$('.chip', e.target.parentNode).forEach((c) => c.classList.remove('active')); e.target.classList.add('active'); commit(); previewAnim(); } }, label))),
        h('button.btn', { onclick: previewAnim }, M.svg('play'), 'Preview animation'));
    } else if (S.tab === 'sound') {
      const pick = (ref) => { d.sound = ref; commit(); syncTop(); buildPanel(); if (ref) previewAnim(); };
      const list = h('div.sound-pick',
        h('button.sp-item' + (!d.sound ? '.active' : ''), { onclick: () => pick(null) }, h('span', '🔇'), 'No sound'),
        ...M.userSounds.map((u) => h('button.sp-item' + (d.sound?.kind === 'user' && d.sound.id === u.id ? '.active' : ''), { onclick: () => pick({ kind: 'user', id: u.id }) }, h('span', u.emoji || '🎙️'), u.name)),
        ...M.SOUNDS.map((s) => h('button.sp-item' + (d.sound?.id === s.id && d.sound?.kind !== 'user' ? '.active' : ''), { onclick: () => pick({ id: s.id }) }, h('span', s.emoji), s.name)));
      P(h('p.muted', 'Add a sound and your meme exports as a short video — WhatsApp, Insta & Snap play it with audio.'), list,
        h('div.row.wrap', h('button.btn', { onclick: previewAnim }, M.svg('play'), 'Preview'), h('button.btn', { onclick: () => M.go('sounds') }, M.svg('mic'), 'Record your own')));
    } else if (S.tab === 'layers') {
      if (!d.layers.length) P(h('p.muted', 'No layers yet — add text or emoji.'));
      const list = h('div.layer-list');
      [...d.layers].reverse().forEach((l) => {
        const name = l.type === 'text' ? '🔤 ' + (l.text || '').slice(0, 28) : l.type === 'emoji' ? l.char + ' Emoji' : l.type === 'image' ? '🖼️ ' + (l.name || 'Image') : '🖌️ Drawing';
        const i = d.layers.indexOf(l);
        list.append(h('div.layer-row' + (S.sel === l ? '.active' : ''),
          h('button.lr-name', { onclick: () => { S.sel = l; buildProps(); buildPanel(); draw(); } }, name),
          h('button.icon-btn.sm', { title: 'Up', disabled: i === d.layers.length - 1, onclick: () => { d.layers.splice(i, 1); d.layers.splice(i + 1, 0, l); commit(); buildPanel(); draw(); } }, M.svg('up')),
          h('button.icon-btn.sm.danger', { title: 'Delete', onclick: () => { removeLayer(l); buildPanel(); } }, M.svg('trash'))));
      });
      P(list);
    }
  }

  E.applySound = (ref) => {
    S.doc.sound = ref; commit(); setTab('sound'); syncTop();
    const info = M.soundInfo(ref);
    M.toast(`${info ? info.emoji + ' ' + info.name : 'Sound'} added — share to export a video`, '🔊', 2600);
  };
  M.on('sounds-changed', () => S.tab === 'sound' && buildPanel());
})();
