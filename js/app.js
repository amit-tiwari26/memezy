/* MEMEZY — app shell, routing and screens */
(() => {
  const M = window.M;
  const { h, $, $$ } = M;

  const ROUTES = {
    home: { label: 'Memes' },
    templates: { label: 'Templates' },
    create: { label: 'Create' },
    sounds: { label: 'Sounds' },
    stickers: { label: 'Stickers' },
    saved: { label: 'Saved' },
    settings: { label: 'Settings' },
  };
  const BOTTOM = ['home', 'templates', 'create', 'sounds', 'stickers'];
  const state = { route: 'home', feed: M.store.get('lastFeed', 'trending'), chip: 'all', lastBrowse: 'home', q: '' };
  M.exitCreate = () => M.go(state.lastBrowse || 'home');
  const feeds = new Map();
  let viewCleanup = null;

  /* ---------- navigation chrome ---------- */
  const navIcon = (r) => (M.ICON_STYLES[M.settings.iconStyle] || M.ICON_STYLES.emoji).map[r];
  function buildNav() {
    const side = $('#sideNav'), bot = $('#tabbar');
    side.textContent = ''; bot.textContent = '';
    Object.entries(ROUTES).forEach(([r, d]) => {
      side.append(h('button.nav-item' + (state.route === r ? '.active' : ''), { 'data-r': r, onclick: () => M.go(r) }, h('span.ni', navIcon(r)), h('span', d.label)));
    });
    BOTTOM.forEach((r) => {
      bot.append(h('button.tab-item' + (r === 'create' ? '.center' : '') + (state.route === r ? '.active' : ''), { 'data-r': r, onclick: () => M.go(r) }, h('span.ti', navIcon(r)), h('span.tl', ROUTES[r].label)));
    });
    bot.append(h('span.tab-glow'));
    placeGlow();
  }
  function placeGlow() {
    const bot = $('#tabbar'), a = $('.tab-item.active', bot), g = $('.tab-glow', bot);
    if (!g) return;
    if (!a) { g.style.opacity = 0; return; }
    g.style.opacity = 1;
    g.style.width = a.offsetWidth + 'px';
    g.style.transform = `translateX(${a.offsetLeft}px)`;
  }
  window.addEventListener('resize', M.debounce(placeGlow, 100));

  /* ---------- router ---------- */
  M.go = (route, { replace } = {}) => {
    if (!ROUTES[route]) route = 'home';
    if (route !== 'create' && route !== 'settings') state.lastBrowse = route;
    const changed = state.route !== route || !$('#view').childElementCount;
    state.route = route;
    const hash = '#/' + route;
    if (location.hash !== hash) history[replace ? 'replaceState' : 'pushState'](null, '', hash);
    $$('.nav-item, .tab-item').forEach((b) => b.classList.toggle('active', b.dataset.r === route));
    placeGlow();
    createToggle?.sync(route === 'create');
    document.documentElement.dataset.route = route;
    if (changed) renderView();
    M.click();
  };
  window.addEventListener('popstate', () => M.go((location.hash.slice(2) || 'home'), { replace: true }));

  function renderView() {
    const view = $('#view');
    if (viewCleanup) { try { viewCleanup(); } catch {} viewCleanup = null; }
    M.editor.unmount();
    view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
    view.textContent = '';
    window.scrollTo(0, 0);
    state.q = '';
    $('#search').value = ''; $('#searchClear').hidden = true;
    $('#search').placeholder = { home: 'Search memes…', templates: 'Search 350+ templates…', sounds: 'Search sounds…', stickers: 'Search stickers…', saved: 'Search saved…' }[state.route] || 'Search…';
    const fn = VIEWS[state.route];
    viewCleanup = fn(view) || null;
  }
  const onSearch = M.debounce(() => M.emit('search', state.q), 160);

  /* ---------- reusable bits ---------- */
  const HEAD_ICON = { templates: '🧩', sounds: '🔊', stickers: '😂', saved: '💾', settings: '⚙️' };
  const header = (title, sub, ...right) => {
    right = right.filter(Boolean);
    return h('header.view-head.glass.spec',
      h('div.vh-icon', HEAD_ICON[state.route] || '✨'),
      h('div.vh-text', h('h1', title), sub && h('p.sub', sub)),
      right.length ? h('div.vh-right', ...right) : null);
  };
  const empty = (emoji, title, text, action) => h('div.empty', h('div.big-emoji.float', emoji), h('h3', title), text && h('p', text), action);
  const favBtn = (item) => {
    const b = h('button.icon-btn.sm.fav' + (M.isFav(item.id) ? '.on' : ''), { title: 'Save', onclick: (e) => { e.stopPropagation(); const on = M.toggleFav(item); b.classList.toggle('on', on); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); M.buzz(); M.toast(on ? 'Saved to favourites' : 'Removed', on ? '❤️' : '💔', 1400); } }, M.svg('heart'));
    return b;
  };
  const shareItem = (item) => M.shareSheet({
    title: item.title, kind: 'image', link: item.link,
    getBlob: () => M.fetchBlob(item),
    preview: h('img', { src: item.thumb || item.url, alt: '' }),
    onRemix: () => remix(item),
  });
  const remix = async (item) => {
    if (item.kind === 'template') await M.editor.open({ template: item.tpl });
    else await M.editor.open({ imageUrl: item.url, title: item.title });
    M.go('create');
  };

  function memeCard(item, getList) {
    const img = h('img', { loading: 'lazy', decoding: 'async', alt: item.title, src: item.thumb, referrerpolicy: 'no-referrer' });
    const card = h('article.card.glass.spec',
      h('div.card-media', { onclick: () => { const list = getList(); viewer(list, list.indexOf(item)); } }, img, item.gif && h('span.badge', 'GIF')),
      h('div.card-meta',
        h('div.card-title', item.title),
        h('div.card-sub', h('span', 'r/' + item.sub), h('span', '▲ ' + M.compact(item.ups)))),
      h('div.card-actions',
        favBtn(item),
        h('button.icon-btn.sm', { title: 'Remix', onclick: (e) => { e.stopPropagation(); remix(item); } }, M.svg('edit')),
        h('button.icon-btn.sm', { title: 'Download', onclick: async (e) => { e.stopPropagation(); const b = M.busy('Downloading…'); try { const blob = await M.fetchBlob(item); M.download(blob, `memezy-${M.slug(item.title)}.${item.gif ? 'gif' : 'jpg'}`); } catch { M.toast('Download failed', '😵'); } b.done(); } }, M.svg('download')),
        h('button.icon-btn.sm.accent', { title: 'Send', onclick: (e) => { e.stopPropagation(); shareItem(item); } }, M.svg('share'))));
    card.dataset.search = M.norm(item.title + ' ' + item.sub);
    img.onload = () => card.classList.add('loaded');
    img.onerror = () => card.remove();
    return card;
  }

  /* ---------- full-screen viewer ---------- */
  function viewer(list, idx) {
    if (idx < 0) idx = 0;
    const stage = h('div.viewer-stage');
    const title = h('h3'), sub = h('p.muted');
    const actions = h('div.viewer-actions');
    const show = (i) => {
      idx = (i + list.length) % list.length;
      const it = list[idx];
      stage.classList.remove('in'); void stage.offsetWidth;
      stage.textContent = '';
      stage.append(h('img', { src: it.url, alt: it.title, referrerpolicy: 'no-referrer', onerror: (e) => (e.target.src = it.thumb) }));
      stage.classList.add('in');
      title.textContent = it.title;
      sub.textContent = it.sub ? `r/${it.sub} · ▲ ${M.compact(it.ups)} · u/${it.author}` : '';
      actions.textContent = '';
      actions.append(favBtn(it),
        h('button.btn', { onclick: () => remix(it) }, M.svg('edit'), 'Remix'),
        h('button.btn', { onclick: async () => { const b = M.busy('Downloading…'); try { M.download(await M.fetchBlob(it), `memezy-${M.slug(it.title)}.${it.gif ? 'gif' : 'jpg'}`); } catch { M.toast('Download failed', '😵'); } b.done(); } }, M.svg('download'), 'Save'),
        it.link && h('a.btn', { href: it.link, target: '_blank', rel: 'noopener' }, M.svg('link'), 'Source'),
        h('button.btn.primary', { onclick: () => shareItem(it) }, M.svg('share'), 'Send'));
    };
    const prev = h('button.icon-btn.nav-arrow.left', { onclick: () => show(idx - 1) }, M.svg('left'));
    const next = h('button.icon-btn.nav-arrow.right', { onclick: () => show(idx + 1) }, M.svg('right'));
    const s = M.openSheet(h('div.viewer', stage, prev, next, h('div.viewer-info', title, sub, actions)), { modal: true, cls: 'viewer-modal', onClose: () => document.removeEventListener('keydown', key) });
    const key = (e) => { if (e.key === 'ArrowLeft') show(idx - 1); if (e.key === 'ArrowRight') show(idx + 1); };
    document.addEventListener('keydown', key);
    let x0 = null;
    stage.addEventListener('touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true });
    stage.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1)); x0 = null; });
    s.panel.append(h('button.icon-btn.viewer-close', { onclick: () => s.close() }, M.svg('close')));
    show(idx);
  }

  /* ---------- age gate ---------- */
  M.ageGate = () => new Promise((res) => {
    if (M.settings.adultOk) return res(true);
    let done = false;
    const fin = (v) => { if (done) return; done = true; if (v) { M.settings.adultOk = true; M.saveSettings(); } s.close(); res(v); };
    const s = M.openSheet(h('div.confirm.age',
      h('div.big-emoji', '🔞'), h('h3', 'Adults only'),
      h('p', 'This section has adult humour and strong language (gaalis). There is never any nudity — those posts are filtered out automatically.'),
      h('p.muted', 'You must be 18 or older to continue.'),
      h('div.row.end', h('button.btn', { onclick: () => fin(false) }, "I'm under 18"), h('button.btn.primary', { onclick: () => fin(true) }, "I'm 18+ — continue"))),
      { modal: true, onClose: () => { if (!done) { done = true; res(false); } } });
  });

  /* ================= VIEWS ================= */
  const VIEWS = {};

  /* ----- Home: Trending / Top / Below the Belt / 18+ ----- */
  VIEWS.home = (view) => {
    const grid = h('div.grid.masonry');
    const sentinel = h('div.sentinel', h('div.spinner'));
    const chipsWrap = h('div.chips-wrap');
    const status = h('div.feed-status');
    const feedTabs = M.segmented(Object.entries(M.FEEDS).map(([k, f]) => ({ value: k, label: f.label, emoji: f.emoji, lock: f.adult && !M.settings.adultOk })), state.feed, async (v) => {
      if (M.FEEDS[v].adult && !(await M.ageGate())) { feedTabs.set(state.feed); return; }
      state.feed = v; state.chip = 'all'; M.store.set('lastFeed', v); swap();
    }, 'feed-tabs');
    const refreshBtn = h('button.icon-btn', { title: 'Fresh memes', 'aria-label': 'Load fresh memes', onclick: () => { feeds.delete(fkey()); swap(); } }, M.svg('refresh'));
    const getApp = !M.isApp && h('a.btn.primary.get-app', { href: M.LINKS.apk, rel: 'noopener', title: 'Download Android APK' }, '🤖 Get the app');
    const hero = h('section.hero.glass.spec',
      h('div.hero-art', { 'aria-hidden': 'true' }, h('span.ha1', '😂'), h('span.ha2', '🗿'), h('span.ha3', '🔥')),
      h('div.hero-text',
        h('span.live-pill', h('i.live-dot'), 'Live', h('span.lp-more', ' · refreshed every minute')),
        h('h1.hero-title', 'Fresh ', h('span.grad', 'desi memes'), h('br'), 'served every minute.'),
        h('p.hero-sub', 'Bollywood, cricket, TMKOC & everyday desi chaos. Remix it, sticker it, send it.')),
      h('div.hero-actions', getApp, h('button.btn', { onclick: () => M.go('create') }, '🎨 Make a meme'), refreshBtn));
    view.append(hero, feedTabs, chipsWrap, status, grid, sentinel);
    const fkey = () => state.feed + ':' + state.chip;
    const feed = () => { if (!feeds.has(fkey())) feeds.set(fkey(), new M.Feed(state.feed, state.chip)); return feeds.get(fkey()); };
    const list = () => feed().items;
    // add cards a few per frame so switching tabs never stutters
    let appendJob = 0;
    const append = (items) => {
      const job = appendJob;
      let i = 0;
      const step = () => {
        if (job !== appendJob) return;
        const frag = document.createDocumentFragment();
        const n = i === 0 ? 8 : 6;
        for (const it of items.slice(i, i + n)) { const c = memeCard(it, list); c.style.transitionDelay = Math.min(i++ % 8, 7) * 35 + 'ms'; frag.append(c); }
        grid.append(frag); applySearch();
        if (i < items.length) requestAnimationFrame(step);
      };
      step();
    };
    // crossfade the grid while the tab pill glides, then load the new feed
    let swapT = 0;
    const swap = () => {
      clearTimeout(swapT); appendJob++;
      grid.classList.add('swap'); chipsWrap.classList.add('swap');
      swapT = setTimeout(() => { load(true); requestAnimationFrame(() => { grid.classList.remove('swap'); chipsWrap.classList.remove('swap'); }); }, 170);
    };
    const load = async (reset) => {
      const f = M.FEEDS[state.feed];
      chipsWrap.textContent = '';
      if (f.chips) chipsWrap.append(M.chips(Object.entries(f.chips).map(([k, c]) => ({ value: k, label: c.label, emoji: c.emoji })), state.chip, (v) => { state.chip = v; swap(); }));
      else chipsWrap.append(h('p.feed-note', f.adult ? '🌶️ Adult humour & strong language. No nudity — ever.' : '😈 Dark, dank and unhinged. Viewer discretion advised.'));
      if (reset) { appendJob++; grid.textContent = ''; status.textContent = ''; }
      const fd = feed();
      if (reset && fd.items.length) append(fd.items);
      if (fd.items.length < 12) await more();
    };
    const more = async () => {
      const fd = feed();
      if (fd.loading) return;
      sentinel.classList.add('loading');
      const fresh = await fd.more();
      sentinel.classList.remove('loading');
      if (fd !== feed()) return;
      append(fresh);
      if (!fresh.length && fd.fails >= 2) {
        status.textContent = '';
        status.append(empty('📡', 'Memes are taking a nap', 'Check your internet connection and try again.', h('button.btn.primary', { onclick: () => { fd.fails = 0; more(); } }, M.svg('refresh'), 'Try again')));
      } else if (!fresh.length) more();
    };
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && more(), { rootMargin: '1200px' });
    io.observe(sentinel);
    const applySearch = () => { const q = M.norm(state.q); $$('.card', grid).forEach((c) => (c.style.display = !q || c.dataset.search.includes(q) ? '' : 'none')); };
    const off = M.on('search', applySearch);
    if (M.FEEDS[state.feed].adult && !M.settings.adultOk) state.feed = 'trending', feedTabs.set('trending');
    load(true);
    return () => { io.disconnect(); off(); appendJob++; clearTimeout(swapT); };
  };

  /* ----- Templates ----- */
  VIEWS.templates = (view) => {
    const grid = h('div.grid.tpl-grid');
    let sort = 'desi';
    view.append(header('Templates', 'Pick a template, add your text, send it.', M.segmented([{ value: 'desi', label: '🇮🇳 Desi' }, { value: 'popular', label: '🔥 Classic' }, { value: 'az', label: 'A–Z' }], sort, (v) => { sort = v; fill(); }, 'mini')), grid);
    grid.append(h('div.spinner.center'));
    const card = (t) => {
      const isB = t.builtin;
      const media = isB
        ? h('div.tpl-blank', { style: { background: t.gradient ? `linear-gradient(135deg, ${t.gradient.join(',')})` : t.color } }, h('span', t.layout === 'tweet' ? '💬' : '✍️'))
        : h('img', { loading: 'lazy', decoding: 'async', alt: t.name, referrerpolicy: 'no-referrer', src: t.thumb || 'https://wsrv.nl/?url=' + encodeURIComponent(t.url.replace(/^https?:\/\//, '')) + '&w=360&output=webp', onerror: (e) => { if (e.target.src !== t.url) e.target.src = t.url; } });
      const item = { id: 'tpl:' + t.id, kind: 'template', title: t.name, url: t.url, thumb: t.url, tpl: t };
      const c = h('article.tpl.glass.spec', { onclick: () => remix(item) }, h('div.tpl-media', media), h('div.tpl-name', t.name), !isB && h('div.tpl-fav', favBtn(item)));
      c.dataset.search = M.norm(t.name + ' ' + (t.keywords || ''));
      return c;
    };
    const fill = () => {
      grid.textContent = '';
      const upload = h('article.tpl.glass.spec.upload', { onclick: async () => { M.go('create'); setTimeout(() => M.editor.pickBg(), 60); } }, h('div.tpl-media', h('div.tpl-blank', h('span', '📷'))), h('div.tpl-name', 'Use your own photo'));
      let list = M.templates.list.slice();
      const b = list.filter((t) => t.builtin);
      let rest = list.filter((t) => !t.builtin);
      if (sort === 'desi') {
        if (!M.desiTpl) {
          grid.append(upload, h('div.spinner.center'));
          M.loadDesiTemplates().then((d) => { M.desiTpl = d; if (sort === 'desi') fill(); }).catch(() => { M.desiTpl = []; fill(); });
          return;
        }
        rest = M.desiTpl.concat(rest.sort((a, c) => (c.pop || 0) - (a.pop || 0)));
        grid.append(upload, ...rest.map(card), ...b.map(card));
      } else {
        if (sort === 'az') rest.sort((a, c) => a.name.localeCompare(c.name));
        else rest.sort((a, c) => (c.pop || 0) - (a.pop || 0));
        grid.append(upload, ...b.concat(rest).map(card));
      }
      applySearch();
    };
    const applySearch = () => { const q = M.norm(state.q); $$('.tpl', grid).forEach((c) => (c.style.display = !q || (c.dataset.search || '').includes(q) ? '' : 'none')); };
    const off = M.on('search', applySearch);
    (M.templates.loaded ? Promise.resolve() : M.loadTemplates()).then(fill).catch(() => { grid.textContent = ''; grid.append(empty('📡', 'Could not load templates', 'Check your connection.')); });
    return off;
  };

  /* ----- Create ----- */
  VIEWS.create = (view) => { M.editor.mount(view); };

  /* ----- Sounds ----- */
  VIEWS.sounds = (view) => {
    const grid = h('div.grid.sound-grid');
    const mine = h('div.grid.sound-grid');
    const mineWrap = h('section', h('h2.section-title', '🎙️ Your sounds'), mine);
    view.append(header('Sound memes', 'Tap to play · add to any meme · send as a video',
      h('button.btn', { onclick: recordSheet }, M.svg('mic'), 'Record'),
      h('label.btn', h('input', { type: 'file', accept: 'audio/*', hidden: true, onchange: uploadSound }), M.svg('plus'), 'Upload')),
    mineWrap, h('h2.section-title', '🔥 Meme sound board'), grid);
    const card = (s, ref, user) => {
      const bars = h('span.bars', h('i'), h('i'), h('i'), h('i'), h('i'));
      const c = h('article.sound.glass.spec',
        h('button.sound-play', { onclick: async () => {
          if (c.classList.contains('playing')) { M.stopSound(); return; }
          $$('.sound.playing').forEach((x) => x.classList.remove('playing'));
          c.classList.add('playing'); M.buzz();
          await M.playSound(ref, () => c.classList.remove('playing'));
        } }, h('span.se', s.emoji), bars),
        h('div.sound-name', s.name),
        h('div.sound-actions',
          h('button.icon-btn.sm', { title: 'Use in a meme', onclick: () => { M.pendingSound = ref; M.go('create'); } }, M.svg('edit')),
          h('button.icon-btn.sm', { title: 'Download audio', onclick: async () => { const b = M.busy('Preparing…'); const buf = await M.soundBuffer(ref); M.download(M.toWav(buf), `memezy-${M.slug(s.name)}.wav`); b.done(); } }, M.svg('download')),
          user && h('button.icon-btn.sm.danger', { title: 'Delete', onclick: async () => { if (await M.confirm(`Delete “${s.name}”?`, { ok: 'Delete', danger: true, emoji: '🗑️' })) { await M.idb.del('sounds', s.id); await M.loadUserSounds(); M.emit('sounds-changed'); fillMine(); } } }, M.svg('trash')),
          h('button.icon-btn.sm.accent', { title: 'Send as video emoji', onclick: () => sendSound(s, ref) }, M.svg('share'))));
      c.dataset.search = M.norm(s.name + ' ' + (s.tags || ''));
      return c;
    };
    const fillMine = () => { mine.textContent = ''; mineWrap.style.display = M.userSounds.length ? '' : 'none'; M.userSounds.forEach((u) => mine.append(card({ ...u, emoji: u.emoji || '🎙️' }, { kind: 'user', id: u.id }, true))); };
    M.SOUNDS.forEach((s) => grid.append(card(s, { id: s.id })));
    M.loadUserSounds().then(fillMine);
    const applySearch = () => { const q = M.norm(state.q); $$('.sound', view).forEach((c) => (c.style.display = !q || c.dataset.search.includes(q) ? '' : 'none')); };
    const off = M.on('search', applySearch);
    async function uploadSound(e) {
      const f = e.target.files[0]; e.target.value = '';
      if (!f) return;
      if (f.size > 8e6) return M.toast('Max 8 MB please', '🙏');
      const name = (await M.prompt('Name your sound', f.name.replace(/\.[^.]+$/, '').slice(0, 30))) || 'My sound';
      await M.idb.put('sounds', { id: M.uid(), name, emoji: '🎵', blob: f, created: Date.now() });
      await M.loadUserSounds(); fillMine(); M.emit('sounds-changed'); M.toast('Sound added', '🎵');
    }
    async function recordSheet() {
      const rec = new M.Recorder();
      const meter = h('div.meter', h('i'));
      const timer = h('div.rec-time', '0:00');
      const btn = h('button.rec-btn', h('span'));
      let raf, recording = false;
      const s = M.openSheet(h('div.recorder', h('p.muted', 'Record a voice, a laugh, a dialogue — up to 15 seconds.'), btn, timer, meter), { title: 'Record a sound', onClose: () => { cancelAnimationFrame(raf); if (recording) rec.stop(); } });
      btn.onclick = async () => {
        if (!recording) {
          try { await rec.start(); } catch { M.toast('Microphone permission needed', '🎙️'); return; }
          recording = true; btn.classList.add('on');
          const loop = () => { const t = (Date.now() - rec.t0) / 1000; timer.textContent = `0:${String(Math.floor(t)).padStart(2, '0')}`; meter.firstChild.style.width = Math.min(100, rec.level() * 160) + '%'; if (t >= 15) return btn.onclick(); raf = requestAnimationFrame(loop); };
          loop();
        } else {
          recording = false; cancelAnimationFrame(raf); btn.classList.remove('on');
          const blob = await rec.stop();
          s.close();
          const name = (await M.prompt('Name your sound', 'My sound')) || 'My sound';
          await M.idb.put('sounds', { id: M.uid(), name, emoji: '🎙️', blob, created: Date.now() });
          await M.loadUserSounds(); fillMine(); M.emit('sounds-changed'); M.toast('Saved to your sounds', '🎙️');
        }
      };
    }
    return () => { off(); M.stopSound(); };
  };
  async function sendSound(s, ref) {
    if (!M.videoMime()) {
      const buf = await M.soundBuffer(ref);
      return M.shareSheet({ title: s.name, kind: 'audio', getBlob: async () => M.toWav(buf) });
    }
    const busy = M.busy(`Making “${s.name}” video emoji…`);
    try {
      const blob = await M.soundClip(ref, { onProgress: busy.progress });
      busy.done();
      M.shareSheet({ title: s.name, kind: 'video', getBlob: async () => blob, heading: `${s.emoji} ${s.name}`, preview: h('video', { src: URL.createObjectURL(blob), autoplay: true, loop: true, playsinline: true, controls: true }) });
    } catch (e) { busy.done(); M.toast(e.message || 'Failed', '😵'); }
  }

  /* ----- Stickers ----- */
  VIEWS.stickers = (view) => {
    let pack = M.store.get('stickerPack', 'desi');
    if (M.STICKER_PACKS[pack]?.adult && !M.settings.adultOk) pack = 'desi';
    let style = M.store.get('stickerStyle', 'mix');
    const grid = h('div.grid.sticker-grid');
    const packs = M.segmented(Object.entries(M.STICKER_PACKS).map(([k, p]) => ({ value: k, label: p.label, emoji: p.emoji, lock: p.adult && !M.settings.adultOk })), pack, async (v) => {
      if (M.STICKER_PACKS[v].adult && !(await M.ageGate())) { packs.set(pack); return; }
      pack = v; M.store.set('stickerPack', v); fill();
    }, 'feed-tabs');
    const styles = M.chips([{ value: 'mix', label: 'Mix', emoji: '🎲' }, ...Object.entries(M.STICKER_STYLES).map(([k, l]) => ({ value: k, label: l }))], style, (v) => { style = v; M.store.set('stickerStyle', v); fill(); });
    const waBar = h('div.wa-bar.glass.spec');
    view.append(header('Stickers', 'Transparent text + emoji stickers. Straight into WhatsApp.'), packs, styles, waBar, grid);
    const styleKeys = Object.keys(M.STICKER_STYLES);
    const styleFor = (i) => (style === 'mix' ? styleKeys[i % styleKeys.length] : style);
    const fillWa = async () => {
      waBar.textContent = '';
      if (!M.isApp) {
        waBar.append(h('div.wa-text', h('b', '🟢 WhatsApp sticker packs'), h('span', 'Poora pack ek tap mein WhatsApp mein — Android app mein milega')),
          h('a.btn.primary.sm', { href: M.LINKS.apk, rel: 'noopener' }, '🤖 Get App'));
        return;
      }
      const P = M.STICKER_PACKS[pack], items = P.items, parts = Math.ceil(items.length / 30);
      const addPart = (n) => async () => {
        const slice = items.slice(n * 30, n * 30 + 30);
        if (slice.length < 3) { M.toast('Is part mein 3 se kam stickers hain', '🤔'); return; }
        const busy = M.busy('WhatsApp pack bana rahe hain…');
        try {
          const id = `memezy_${pack}_${n + 1}`, name = `MEMEZY ${P.label}${parts > 1 ? ' ' + (n + 1) : ''}`;
          await M.savePack(id, name, slice.map((it, j) => ({ canvas: M.renderSticker(it, styleFor(n * 30 + j), 512, n * 30 + j), emoji: it.emoji })), busy.progress);
          busy.done();
          await M.packToWhatsApp(id);
        } catch (e) { busy.done(); M.toast(e.message || 'Pack add nahi hua', '😵', 3500); }
      };
      waBar.append(h('div.wa-text', h('b', `🟢 ${P.label} pack → WhatsApp`), h('span', `${items.length} stickers${parts > 1 ? ` · ${parts} packs (WhatsApp max 30)` : ''}`)),
        h('div.row.wrap', ...Array.from({ length: parts }, (_, n) => h('button.btn.primary.sm', { onclick: addPart(n) }, parts > 1 ? `➕ Part ${n + 1}` : '➕ Add to WhatsApp'))));
      let count = 0;
      try { count = (await M.native().packInfo({ id: M.MY_PACK.id })).count; } catch {}
      waBar.append(h('div.wa-my',
        h('div.wa-text', h('b', `🏷️ My Pack (${count}/30)`), h('span', count < 3 ? 'Kisi bhi meme ke Share → “➕ My WhatsApp pack” se jodo (min 3)' : 'Aapke apne stickers')),
        h('div.row.wrap',
          h('button.btn.sm', { disabled: count < 3, onclick: async () => { try { await M.packToWhatsApp(M.MY_PACK.id); } catch (e) { M.toast(e.message, '😵', 3500); } } }, '➕ Add My Pack'),
          count > 0 && h('button.btn.sm.danger', { onclick: async () => { if (await M.confirm('My Pack ke saare stickers hata dein?', { ok: 'Clear', danger: true, emoji: '🧹' })) { await M.native().packClear({ id: M.MY_PACK.id }); fillWa(); } } }, 'Clear'))));
    };
    const offMy = M.on('mypack', fillWa);
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const t = e.target; io.unobserve(t);
      const cv = M.renderSticker(t._item, t._style, 256, t._i);
      t.querySelector('.st-media').append(h('img', { src: cv.toDataURL('image/png'), alt: t._item.text }));
      t.classList.add('loaded');
    }), { rootMargin: '400px' });
    const fill = () => {
      grid.textContent = '';
      M.STICKER_PACKS[pack].items.forEach((it, i) => {
        const st = styleFor(i);
        const item = { id: `st:${pack}:${i}:${st}`, kind: 'sticker', title: it.text, text: it.text, emoji: it.emoji, style: st, i };
        const c = h('article.sticker.glass.spec', { onclick: () => openSticker(item) }, h('div.st-media'), h('div.st-name', it.text));
        Object.assign(c, { _item: it, _style: st, _i: i });
        c.dataset.search = M.norm(it.text);
        grid.append(c); io.observe(c);
      });
      applySearch();
      fillWa();
    };
    const applySearch = () => { const q = M.norm(state.q); $$('.sticker', grid).forEach((c) => (c.style.display = !q || c.dataset.search.includes(q) ? '' : 'none')); };
    const off = M.on('search', applySearch);
    fill();
    return () => { io.disconnect(); off(); offMy(); };
  };
  function openSticker(item) {
    const cv = M.renderSticker(item, item.style, 512, item.i);
    M.shareSheet({
      title: item.text, kind: 'image', sticker: true, heading: 'Send sticker', emoji: item.emoji,
      getBlob: () => M.canvasBlob(cv, 'image/png'),
      preview: h('img.checker', { src: cv.toDataURL('image/png'), alt: '' }),
      onRemix: async () => { await M.editor.open({ sticker: cv, title: item.text }); M.go('create'); },
    });
  }

  /* ----- Saved ----- */
  VIEWS.saved = (view) => {
    let tab = 'mine';
    const body = h('div');
    view.append(header('Saved', 'Your favourites and your own creations.', M.segmented([{ value: 'mine', label: '🎨 My memes' }, { value: 'favs', label: '❤️ Favourites' }], tab, (v) => { tab = v; fill(); }, 'mini')), body);
    const fill = async () => {
      body.textContent = '';
      if (tab === 'favs') {
        if (!M.favs.length) return body.append(empty('💔', 'No favourites yet', 'Tap the heart on any meme or template.', h('button.btn.primary', { onclick: () => M.go('home') }, 'Browse memes')));
        const grid = h('div.grid.masonry');
        const list = M.favs.filter((f) => f.kind === 'reddit');
        M.favs.forEach((f) => {
          if (f.kind === 'reddit') grid.append(memeCard(f, () => list));
          else if (f.kind === 'template') grid.append(h('article.card.glass.spec.loaded', h('div.card-media', { onclick: () => remix(f) }, h('img', { src: f.url, loading: 'lazy', alt: f.title })), h('div.card-meta', h('div.card-title', '🧩 ' + f.title)), h('div.card-actions', favBtn(f), h('button.icon-btn.sm.accent', { onclick: () => remix(f) }, M.svg('edit')))));
        });
        body.append(grid);
      } else {
        const items = (await M.idb.all('creations')).sort((a, b) => b.created - a.created);
        if (!items.length) return body.append(empty('🎨', 'Nothing created yet', 'Make your first meme — it takes 10 seconds.', h('button.btn.primary', { onclick: () => M.go('create') }, M.svg('plus'), 'Create a meme')));
        const grid = h('div.grid.masonry');
        items.forEach((it) => {
          const url = URL.createObjectURL(it.blob);
          grid.append(h('article.card.glass.spec.loaded',
            h('div.card-media', { onclick: () => M.shareSheet({ title: it.name, kind: 'image', getBlob: async () => it.blob, preview: h('img', { src: url }) }) }, h('img', { src: url, alt: it.name })),
            h('div.card-meta', h('div.card-title', it.name), h('div.card-sub', h('span', new Date(it.created).toLocaleDateString()), it.sound && h('span', '🔊'))),
            h('div.card-actions',
              h('button.icon-btn.sm.danger', { title: 'Delete', onclick: async () => { if (await M.confirm('Delete this meme?', { ok: 'Delete', danger: true, emoji: '🗑️' })) { await M.idb.del('creations', it.id); fill(); } } }, M.svg('trash')),
              h('button.icon-btn.sm', { title: 'Edit', onclick: async () => { await M.editor.open({ file: it.blob, title: it.name }); M.go('create'); } }, M.svg('edit')),
              h('button.icon-btn.sm.accent', { title: 'Send', onclick: () => M.shareSheet({ title: it.name, kind: 'image', getBlob: async () => it.blob, preview: h('img', { src: url }) }) }, M.svg('share')))));
        });
        body.append(grid);
      }
    };
    fill();
    const offs = [M.on('favs', () => tab === 'favs' && null), M.on('creations', fill)];
    return () => offs.forEach((o) => o());
  };

  /* ----- Settings ----- */
  M.LINKS = {
    apk: 'https://github.com/amit-tiwari26/memezy/releases/latest/download/MEMEZY.apk',
    releases: 'https://github.com/amit-tiwari26/memezy/releases/latest',
    repo: 'https://github.com/amit-tiwari26/memezy',
    site: 'https://amit-tiwari26.github.io/memezy/',
  };
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $$('.install-btn').forEach((b) => (b.hidden = false)); });
  VIEWS.settings = (view) => {
    const s = M.settings;
    const set = (k, v, rebuild) => { s[k] = v; M.saveSettings(); if (rebuild) { buildNav(); } };
    const section = (title, ...kids) => h('section.set-section.glass.spec', h('h2', title), ...kids);
    const themeGrid = h('div.theme-grid', ...Object.entries(M.THEMES).map(([k, t]) =>
      h('button.theme-card' + (s.theme === k ? '.active' : ''), { onclick: (e) => { set('theme', k); $$('.theme-card', themeGrid).forEach((c) => c.classList.remove('active')); e.currentTarget.classList.add('active'); M.buzz(); } },
        h('span.tc-prev', { style: { background: `radial-gradient(circle at 30% 30%, ${t.bg[1]}, transparent 60%), radial-gradient(circle at 70% 70%, ${t.bg[2]}, transparent 60%), ${t.bg[0]}` } }, h('span.tc-glass', t.emoji)),
        h('span.tc-name', t.name))));
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    view.append(header('Settings', 'Themes, glass, icons & effects. Make it yours.'),
      section('🎨 Theme', themeGrid),
      section('🌈 Colours & icons',
        h('div.setting.col', h('div.st-text', h('div', 'Accent colour')), M.swatches(M.ACCENTS, s.accent, (c) => set('accent', c))),
        h('div.setting.col', h('div.st-text', h('div', 'Icon style')), M.chips(Object.entries(M.ICON_STYLES).map(([k, v]) => ({ value: k, label: v.name, emoji: v.map.home })), s.iconStyle, (v) => set('iconStyle', v, true))),
        h('div.setting.col', h('div.st-text', h('div', 'Background')), M.chips([{ value: 'aurora', label: 'Aurora', emoji: '🌌' }, { value: 'mesh', label: 'Mesh', emoji: '🎨' }, { value: 'solid', label: 'Solid', emoji: '⬛' }, { value: 'emoji', label: 'Emoji rain', emoji: '😂' }], s.bg, (v) => set('bg', v)))),
      section('🫧 Glass & panels',
        M.range({ label: 'Glass blur', min: 0, max: 60, value: s.blur, fmt: (v) => v + 'px', onInput: (v) => set('blur', v) }),
        M.range({ label: 'Glass tint', min: 0, max: 70, value: Math.round((s.tint >= 0 ? s.tint : (M.THEMES[s.theme] || M.THEMES.glass).tint) * 100), fmt: (v) => v + '%', onInput: (v) => set('tint', v / 100) }),
        M.range({ label: 'Corner roundness', min: 4, max: 36, value: s.radius, fmt: (v) => v + 'px', onInput: (v) => set('radius', v) }),
        h('div.setting.col', h('div.st-text', h('div', 'Navigation')), M.segmented([{ value: 'auto', label: 'Auto' }, { value: 'side', label: 'Sidebar' }, { value: 'bottom', label: 'Bottom bar' }], s.layout, (v) => set('layout', v))),
        h('div.setting.col', h('div.st-text', h('div', 'Meme cards')), M.segmented([{ value: 'masonry', label: 'Masonry' }, { value: 'grid', label: 'Grid' }, { value: 'list', label: 'Feed' }], s.cards, (v) => set('cards', v))),
        h('div.setting.col', h('div.st-text', h('div', 'Font')), M.segmented([{ value: 'rounded', label: 'Rounded' }, { value: 'system', label: 'System' }, { value: 'comic', label: 'Comic' }, { value: 'mono', label: 'Mono' }], s.font, (v) => set('font', v))),
        h('button.btn', { onclick: () => { s.tint = -1; M.saveSettings(); M.go('settings'); renderView(); } }, 'Reset glass to theme default')),
      section('⚡ Behaviour',
        M.toggle(s.tapFx !== false, (v) => set('tapFx', v), { label: '💧 Liquid tap splash', hint: 'Water-drop effect every time you tap' }),
        M.toggle(s.motion, (v) => set('motion', v), { label: 'Smooth animations', hint: 'Turn off on slow phones' }),
        M.toggle(s.haptics, (v) => set('haptics', v), { label: 'Haptic taps', hint: 'Vibration on phones' }),
        M.toggle(s.clickSfx, (v) => set('clickSfx', v), { label: 'Click sounds' }),
        M.toggle(s.watermark, (v) => set('watermark', v), { label: 'MEMEZY watermark', hint: 'Small tag on memes you create' }),
        M.toggle(s.adultOk, async (v) => { if (v && !(await M.ageGate())) { renderView(); return; } set('adultOk', v); }, { label: 'Show 18+ sections', hint: 'Adult humour & gaalis. Never nudity.' })),
      M.isApp ? section('📲 App', h('p.muted', 'You are using the MEMEZY Android app. Get the newest version here:'), h('a.btn', { href: M.LINKS.releases, target: '_blank', rel: 'noopener' }, '🆕 Check for update'))
      : section('📲 Download the app',
        h('p.muted', 'Get the Android APK, or install straight from your browser (Windows, Mac, Android, iPhone).'),
        h('div.row.wrap',
          h('a.btn.primary', { href: M.LINKS.apk, rel: 'noopener' }, '🤖 Download Android APK'),
          h('button.btn.install-btn', { hidden: !installEvt, onclick: async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $$('.install-btn').forEach((b) => (b.hidden = true)); } }, '💻 Install on this device'),
          h('a.btn', { href: M.LINKS.repo, target: '_blank', rel: 'noopener' }, '⭐ GitHub')),
        h('p.muted', isIOS ? 'iPhone: in Safari tap Share → “Add to Home Screen”.' : 'While installing, Android asks to allow “Unknown apps” — allow it for Chrome or Files.')),
      section('🧹 Data',
        h('div.row.wrap',
          h('button.btn', { onclick: async () => { localStorage.removeItem('memezy:tpl'); M.templates.loaded = false; await M.loadTemplates(true); M.toast('Templates refreshed', '🧩'); } }, M.svg('refresh'), 'Refresh templates'),
          h('button.btn', { onclick: async () => { if (await M.confirm('Reset all settings to default?', { ok: 'Reset' })) { M.resetSettings(); buildNav(); renderView(); } } }, 'Reset settings'),
          h('button.btn.danger', { onclick: async () => { if (await M.confirm('Remove all favourites?', { ok: 'Remove', danger: true, emoji: '💔' })) { M.favs.length = 0; M.store.set('favs', []); M.toast('Favourites cleared', '🧹'); } } }, 'Clear favourites'))),
      section('ℹ️ About',
        h('p', h('b', 'MEMEZY'), ' v1.1 — free & open source (MIT).'),
        h('p.muted', 'Live memes: public Reddit communities via meme-api.com. Templates: Imgflip & Memegen. All sound effects are synthesized in the app. NSFW-flagged posts are always filtered out.'),
        h('p.muted', 'Memes belong to their creators. MEMEZY only links to them; use “Source” to visit the original post.')));
  };

  /* ---------- top bar ---------- */
  let createToggle;
  function buildTop() {
    const search = $('#search'), box = $('#searchBox'), panel = $('#searchPanel'), clear = $('#searchClear');
    const TRENDING = {
      home: ['Moye moye', 'Jethalal', 'Rasode mein kaun tha', 'Virat', 'Hera Pheri', 'Exam', 'Monday', 'Engineer'],
      templates: ['Drake', 'Jethalal', 'Babu Bhaiya', 'Distracted', 'Two buttons', 'Hera Pheri', 'Bernie'],
      sounds: ['Bruh', 'Air horn', 'Ba dum', 'Sad', 'Boom', 'Moye'],
      stickers: ['Bhai', 'Moye moye', 'Happy', 'Kya', 'Sorry', 'Love'],
      saved: ['Mine', 'Funny'],
    };
    const routeKey = () => (TRENDING[state.route] ? state.route : 'home');
    const recent = () => M.store.get('recentQ', []);
    const remember = (q) => { q = (q || '').trim(); if (q.length < 2) return; M.store.set('recentQ', [q, ...recent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6)); };
    const keep = (e) => e.preventDefault(); // tapping a suggestion must not blur the input first
    const apply = () => {
      if (!TRENDING[state.route]) { const v = search.value; M.go(state.lastBrowse || 'home'); search.value = v; }
      state.q = search.value; clear.hidden = !search.value; onSearch();
    };
    const setQ = (q) => { search.value = q; apply(); remember(q); fillPanel(); };
    const chip = (t, em) => h('button.s-chip', { type: 'button', onmousedown: keep, onclick: () => setQ(t) }, em && h('span.s-em', em), t);
    const fillPanel = () => {
      panel.textContent = '';
      const r = recent();
      if (r.length) panel.append(h('div.sp-head', h('span', '🕘 Recent'), h('button.s-link', { type: 'button', onmousedown: keep, onclick: () => { M.store.set('recentQ', []); fillPanel(); } }, 'Clear')), h('div.s-chips', r.map((t) => chip(t))));
      panel.append(h('div.sp-head', h('span', '🔥 Trending searches')), h('div.s-chips', TRENDING[routeKey()].map((t) => chip(t))));
      panel.append(h('div.sp-head', h('span', '🧭 Jump to')), h('div.s-chips',
        [['home', '🔥', 'Memes'], ['templates', '🧩', 'Templates'], ['sounds', '🔊', 'Sounds'], ['stickers', '😂', 'Stickers'], ['create', '🎨', 'Create']]
          .map(([r2, em, l]) => h('button.s-chip.ghost', { type: 'button', onmousedown: keep, onclick: () => { search.blur(); M.go(r2); } }, h('span.s-em', em), l))));
    };
    const place = () => {
      const r = box.getBoundingClientRect(), vw = innerWidth;
      const w = vw < 600 ? vw - 16 : Math.max(r.width, 360);
      panel.style.width = w + 'px';
      panel.style.left = Math.max(8, Math.min(vw < 600 ? 8 : r.left, vw - w - 8)) + 'px';
      panel.style.top = r.bottom + 10 + 'px';
    };
    search.addEventListener('focus', () => { fillPanel(); place(); panel.hidden = false; box.classList.add('open'); requestAnimationFrame(() => panel.classList.add('in')); });
    search.addEventListener('blur', () => { remember(search.value); panel.classList.remove('in'); box.classList.remove('open'); setTimeout(() => { if (document.activeElement !== search) panel.hidden = true; }, 220); });
    search.addEventListener('input', apply);
    search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { remember(search.value); search.blur(); } if (e.key === 'Escape') search.blur(); });
    clear.addEventListener('mousedown', keep);
    clear.addEventListener('click', () => { search.value = ''; apply(); search.focus(); });
    box.addEventListener('click', (e) => { if (e.target === box) search.focus(); });
    window.addEventListener('resize', M.debounce(() => { if (!panel.hidden) place(); }, 80));
    // gently rotating suggestions in the empty search box
    let ti = 0;
    setInterval(() => {
      if (document.activeElement === search || search.value) return;
      const list = TRENDING[routeKey()];
      search.placeholder = `Try “${list[ti++ % list.length]}”`;
    }, 2600);
    const tg = M.toggle(false, (on) => M.go(on ? 'create' : state.lastBrowse || 'home'));
    tg.classList.add('create-toggle');
    tg.title = 'Create mode';
    createToggle = { sync: (on) => { tg.classList.toggle('on', on); tg.setAttribute('aria-checked', String(on)); } };
    $('#createToggle').append(h('span.ct-label', 'Create'), tg);
    $('#themeBtn').onclick = quickTheme;
    $('#savedBtn').onclick = () => M.go('saved');
    $('#settingsBtn').onclick = () => M.go('settings');
    $('#logo').onclick = () => M.go('home');
  }
  function quickTheme() {
    const s = M.openSheet(h('div.theme-grid.quick', ...Object.entries(M.THEMES).map(([k, t]) =>
      h('button.theme-card' + (M.settings.theme === k ? '.active' : ''), { onclick: (e) => { M.settings.theme = k; M.saveSettings(); $$('.theme-card', s.panel).forEach((c) => c.classList.remove('active')); e.currentTarget.classList.add('active'); M.buzz(); } },
        h('span.tc-prev', { style: { background: `radial-gradient(circle at 30% 30%, ${t.bg[1]}, transparent 60%), radial-gradient(circle at 70% 70%, ${t.bg[2]}, transparent 60%), ${t.bg[0]}` } }, h('span.tc-glass', t.emoji)),
        h('span.tc-name', t.name)))), { title: 'Theme' });
  }

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (M.closeTop()) e.preventDefault(); return; }
    const typing = /input|textarea|select/i.test(document.activeElement?.tagName);
    if (!typing && e.key === '/') { e.preventDefault(); $('#search').focus(); }
  });

  /* ---------- boot ---------- */
  async function boot() {
    M.applyTheme();
    buildNav();
    buildTop();
    M.on('settings', () => { buildNav(); });
    const r = location.hash.slice(2);
    M.go(ROUTES[r] ? r : 'home', { replace: true });
    M.loadTemplates().catch(() => {});
    M.loadUserSounds().catch(() => {});
    M.fontsReady();
    if (!M.store.get('welcomed')) { M.store.set('welcomed', 1); setTimeout(() => M.toast('Welcome to MEMEZY! Switch on Create to make your own', '🤩', 3600), 800); }
    if (M.isApp) document.documentElement.classList.add('is-app');
    else if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
    document.documentElement.classList.add('ready');
  }
  // apply a pending sound once the editor is open
  const origMount = M.editor.mount;
  M.editor.mount = (c) => { origMount(c); if (M.pendingSound) { const ref = M.pendingSound; M.pendingSound = null; M.editor.applySound(ref); } };
  boot();
})();
