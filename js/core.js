/* MEMEZY — core helpers, storage, icons, themes */
(() => {
  const M = (window.M = window.M || {});

  M.$ = (s, r = document) => r.querySelector(s);
  M.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  M.h = (sel, attrs, ...kids) => {
    const m = sel.match(/^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i) || [];
    const el = document.createElement(m[1] || 'div');
    (m[2] || '').replace(/([.#])([\w-]+)/g, (_, t, v) => (t === '.' ? el.classList.add(v) : (el.id = v)));
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') for (const p in v) { if (v[p] == null || v[p] === '') continue; p.startsWith('--') ? el.style.setProperty(p, v[p]) : (el.style[p] = v[p]); }
      else if (k === 'html') el.innerHTML = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    const add = (c) => { if (c == null || c === false) return; if (Array.isArray(c)) return c.forEach(add); el.append(c instanceof Node ? c : document.createTextNode(String(c))); };
    kids.forEach(add);
    return el;
  };
  M.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  M.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  M.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  M.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  M.shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  M.compact = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(n || 0));
  M.norm = (s) => (s || '').toLowerCase().trim();
  M.slug = (s) => (s || 'meme').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'meme';

  /* ---------- line icons (UI chrome) ---------- */
  const P = {
    share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    heart: '<path d="M12 20.5s-8-4.7-8-11A4.5 4.5 0 0 1 12 6.6a4.5 4.5 0 0 1 8 2.9c0 6.3-8 11-8 11z"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    left: '<path d="m15 6-6 6 6 6"/>', right: '<path d="m9 6 6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    brush: '<path d="M20 4 9 15"/><path d="M8 16c-2 0-4 1.5-4 4 2.5 0 4-2 4-4z"/>', smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
    sound: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    play: '<path d="M7 4.8v14.4c0 .8.9 1.3 1.6.9l11.2-7.2c.6-.4.6-1.3 0-1.7L8.6 3.9C7.9 3.5 7 4 7 4.8z" fill="currentColor"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>', wand: '<path d="M15 4V2M15 10V8M11 6h2M17 6h2M4 20 14 10"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', check: '<path d="m5 12 5 5 9-10"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    dup: '<rect x="8" y="8" width="12" height="12" rx="3"/><rect x="4" y="4" width="12" height="12" rx="3"/>', front: '<rect x="8" y="8" width="12" height="12" rx="3" fill="currentColor" fill-opacity=".25"/><rect x="4" y="4" width="12" height="12" rx="3"/>',
  };
  M.svg = (name, cls = '') => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('class', 'ic ' + cls);
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.innerHTML = P[name] || '';
    return s;
  };

  /* ---------- event bus ---------- */
  const H = {};
  M.on = (e, f) => ((H[e] ||= new Set()).add(f), () => H[e].delete(f));
  M.emit = (e, d) => H[e] && H[e].forEach((f) => { try { f(d); } catch (err) { console.error(e, err); } });

  /* ---------- persistent store ---------- */
  const KEY = 'memezy:';
  M.store = {
    get(k, def) { try { const v = localStorage.getItem(KEY + k); return v == null ? def : JSON.parse(v); } catch { return def; } },
    set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) { console.warn('store', e); } },
  };

  /* ---------- IndexedDB for user creations & recorded sounds ---------- */
  let dbp;
  const db = () => (dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('memezy', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('creations', { keyPath: 'id' }); d.createObjectStore('sounds', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const tx = async (store, mode, fn) => {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
    });
  };
  M.idb = {
    put: (s, v) => tx(s, 'readwrite', (o) => o.put(v)),
    del: (s, k) => tx(s, 'readwrite', (o) => o.delete(k)),
    all: (s) => tx(s, 'readonly', (o) => o.getAll()).catch(() => []),
  };

  /* ---------- toast ---------- */
  M.toast = (msg, emoji = '✨', ms = 2400) => {
    const t = M.h('div.toast.glass', M.h('span.te', emoji), M.h('span', msg));
    M.$('#toasts').append(t);
    requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('in')));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 450); }, ms);
  };
  M.buzz = (ms = 8) => { try { if (M.settings.haptics && navigator.vibrate) navigator.vibrate(ms); } catch {} };

  /* ---------- themes ---------- */
  M.THEMES = {
    glass:     { name: 'Liquid Glass',  emoji: '🫧', mode: 'dark',  bg: ['#0b1026', '#5b2bd1', '#0f7f9a', '#e0607e'], accent: '#7cf6ff', tint: 0.10 },
    dark:      { name: 'Midnight',      emoji: '🌑', mode: 'dark',  bg: ['#050507', '#1c1b29', '#22222e', '#101018'], accent: '#a78bfa', tint: 0.07 },
    light:     { name: 'Daylight',      emoji: '☀️', mode: 'light', bg: ['#eef2ff', '#fbcfe8', '#a5f3fc', '#fed7aa'], accent: '#6d28d9', tint: 0.55 },
    orange:    { name: 'Sunset Orange', emoji: '🍊', mode: 'dark',  bg: ['#2a0f00', '#ff6a00', '#ee0979', '#ffb347'], accent: '#ffc46b', tint: 0.12 },
    halloween: { name: 'Halloween',     emoji: '🎃', mode: 'dark',  bg: ['#0a0612', '#ff7518', '#5b0fa8', '#1a0f00'], accent: '#ff8a2a', tint: 0.09, deco: '🎃👻🦇🕸️💀' },
    anime:     { name: 'Anime Sakura',  emoji: '🌸', mode: 'dark',  bg: ['#1b1035', '#ff6fb5', '#6a5cff', '#ffc2e2'], accent: '#ff9fd2', tint: 0.12, deco: '🌸✨⭐💮' },
    meme:      { name: 'Meme Lord',     emoji: '🤡', mode: 'light', bg: ['#fff200', '#00e5ff', '#ff3cac', '#7cff6b'], accent: '#111111', tint: 0.55, comic: true, deco: '😂🤣💀🗿' },
    matrix:    { name: 'Hacker',        emoji: '💚', mode: 'dark',  bg: ['#000000', '#003b00', '#00a32a', '#001a00'], accent: '#00ff41', tint: 0.06 },
    ocean:     { name: 'Deep Ocean',    emoji: '🌊', mode: 'dark',  bg: ['#001219', '#005f73', '#0a9396', '#94d2bd'], accent: '#a6f0dc', tint: 0.10, deco: '🫧🐟🫧🐠' },
    desi:      { name: 'Desi Tadka',    emoji: '🪔', mode: 'dark',  bg: ['#1a0500', '#ff9933', '#138808', '#f5f5f5'], accent: '#ffb35c', tint: 0.10, deco: '🪔🌼✨' },
  };
  M.ACCENTS = ['', '#7cf6ff', '#a78bfa', '#ff5c8a', '#ffb347', '#7cff6b', '#ffe14d', '#ff4d4d', '#4d9dff', '#ffffff'];

  M.ICON_STYLES = {
    emoji:   { name: 'Emoji',   map: { home: '🔥', templates: '🧩', create: '🎨', sounds: '🔊', stickers: '😂', saved: '💾', settings: '⚙️' } },
    animals: { name: 'Animals', map: { home: '🐯', templates: '🦊', create: '🦄', sounds: '🐸', stickers: '🐵', saved: '🐶', settings: '🐙' } },
    food:    { name: 'Food',    map: { home: '🌶️', templates: '🍱', create: '🧁', sounds: '🥁', stickers: '🍩', saved: '🍯', settings: '🧂' } },
    faces:   { name: 'Faces',   map: { home: '🤩', templates: '🤓', create: '🥳', sounds: '🗣️', stickers: '🤣', saved: '😍', settings: '🧐' } },
    minimal: { name: 'Minimal', map: { home: '●', templates: '▦', create: '✚', sounds: '♫', stickers: '☺', saved: '♥', settings: '⚙' } },
  };

  const DEFAULTS = {
    theme: 'glass', accent: '', iconStyle: 'emoji', blur: 26, tint: -1, radius: 22,
    layout: 'auto', cards: 'masonry', bg: 'aurora', font: 'rounded', motion: true, haptics: true,
    clickSfx: false, tapFx: true, adultOk: false, watermark: true, autoplayPreview: true, region: 'all',
  };
  M.settings = Object.assign({}, DEFAULTS, M.store.get('settings', {}));
  M.saveSettings = () => { M.store.set('settings', M.settings); M.applyTheme(); M.emit('settings'); };
  M.resetSettings = () => { const a = M.settings.adultOk; M.settings = Object.assign({}, DEFAULTS, { adultOk: a }); M.saveSettings(); };

  M.applyTheme = () => {
    const s = M.settings, t = M.THEMES[s.theme] || M.THEMES.glass, r = document.documentElement;
    Object.assign(r.dataset, { theme: s.theme, mode: t.mode, bg: s.bg, cards: s.cards, font: s.font, layout: s.layout });
    r.classList.toggle('comic', !!t.comic);
    r.classList.toggle('no-motion', !s.motion);
    t.bg.forEach((c, i) => r.style.setProperty('--bg' + i, c));
    const acc = s.accent || t.accent;
    r.style.setProperty('--accent', acc);
    const rgb = acc.match(/[0-9a-f]{2}/gi)?.map((x) => parseInt(x, 16)) || [255, 255, 255];
    r.style.setProperty('--on-accent', 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] > 150 ? '#111' : '#fff');
    r.style.setProperty('--blur', s.blur + 'px');
    r.style.setProperty('--tint', s.tint >= 0 ? s.tint : t.tint);
    r.style.setProperty('--radius', s.radius + 'px');
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = t.bg[0];
    const deco = M.$('#deco');
    if (deco) {
      deco.textContent = '';
      const glyphs = t.deco ? [...t.deco.matchAll(/\p{Extended_Pictographic}️?/gu)].map((x) => x[0]) : [];
      if ((glyphs.length && s.motion) || s.bg === 'emoji') {
        const g = glyphs.length ? glyphs : ['😂', '🔥', '💀', '🗿', '😭', '🤡'];
        for (let i = 0; i < 16; i++) {
          const e = M.h('span', g[i % g.length]);
          e.style.left = Math.random() * 100 + '%';
          e.style.animationDelay = -Math.random() * 24 + 's';
          e.style.animationDuration = 16 + Math.random() * 18 + 's';
          e.style.fontSize = 14 + Math.random() * 24 + 'px';
          deco.append(e);
        }
      }
    }
  };

  /* ---------- favourites ---------- */
  M.favs = M.store.get('favs', []);
  M.isFav = (id) => M.favs.some((f) => f.id === id);
  M.toggleFav = (item) => {
    const i = M.favs.findIndex((f) => f.id === item.id);
    if (i >= 0) M.favs.splice(i, 1); else M.favs.unshift(item);
    M.store.set('favs', M.favs.slice(0, 3000));
    M.emit('favs');
    return i < 0;
  };

  /* ---------- tiny UI click sound ---------- */
  let clickCtx;
  M.click = () => {
    if (!M.settings.clickSfx) return;
    try {
      clickCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      const o = clickCtx.createOscillator(), g = clickCtx.createGain(), t = clickCtx.currentTime;
      o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(400, t + 0.04);
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g).connect(clickCtx.destination); o.start(t); o.stop(t + 0.06);
    } catch {}
  };
})();
