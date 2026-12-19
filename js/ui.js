/* MEMEZY — liquid-glass UI kit: sheets, modals, toggles, segmented controls, sliders */
(() => {
  const M = window.M;
  const { h } = M;

  /* ---------- sheet / modal stack ---------- */
  const stack = [];
  M.openSheet = (content, { title, cls = '', modal = false, onClose } = {}) => {
    const layer = M.$('#layer');
    const scrim = h('div.scrim');
    const panel = h(`div.${modal ? 'modal' : 'sheet'}.glass.spec${cls ? '.' + cls.split(' ').join('.') : ''}`,
      !modal && h('div.grabber'),
      title && h('div.sheet-head', h('h3', title), h('button.icon-btn', { title: 'Close', onclick: () => close() }, M.svg('close'))),
      h('div.sheet-body', content));
    const wrap = h('div.overlay', scrim, panel);
    layer.append(wrap);
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('in')));
    const close = () => {
      if (wrap.closing) return;
      wrap.closing = true;
      wrap.classList.remove('in');
      const i = stack.indexOf(entry); if (i >= 0) stack.splice(i, 1);
      setTimeout(() => wrap.remove(), 380);
      onClose && onClose();
    };
    scrim.onclick = close;
    // swipe down to close (sheets)
    if (!modal) {
      let y0 = null, dy = 0;
      panel.addEventListener('pointerdown', (e) => { if (e.target.closest('.grabber, .sheet-head')) { y0 = e.clientY; panel.setPointerCapture(e.pointerId); panel.style.transition = 'none'; } });
      panel.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); panel.style.transform = `translateY(${dy}px)`; });
      panel.addEventListener('pointerup', () => { if (y0 == null) return; panel.style.transition = ''; panel.style.transform = ''; if (dy > 90) close(); y0 = null; dy = 0; });
    }
    const entry = { close, panel };
    stack.push(entry);
    return entry;
  };
  M.closeTop = () => { const e = stack[stack.length - 1]; if (e) { e.close(); return true; } return false; };
  M.closeAll = () => [...stack].reverse().forEach((e) => e.close());

  M.confirm = (msg, { ok = 'OK', cancel = 'Cancel', emoji = '🤔', danger = false } = {}) => new Promise((res) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; res(v); s.close(); };
    const s = M.openSheet(h('div.confirm',
      h('div.big-emoji', emoji), h('p', msg),
      h('div.row.end', h('button.btn', { onclick: () => finish(false) }, cancel), h(`button.btn.${danger ? 'danger' : 'primary'}`, { onclick: () => finish(true) }, ok))),
      { modal: true, onClose: () => { if (!done) { done = true; res(false); } } });
  });

  M.prompt = (msg, value = '', { ok = 'Save', placeholder = '' } = {}) => new Promise((res) => {
    let done = false;
    const inp = h('input.field', { value, placeholder, maxlength: 60 });
    const finish = (v) => { if (done) return; done = true; res(v); s.close(); };
    inp.onkeydown = (e) => { if (e.key === 'Enter') finish(inp.value.trim()); };
    const s = M.openSheet(h('div.confirm', h('p', msg), inp, h('div.row.end', h('button.btn', { onclick: () => finish(null) }, 'Cancel'), h('button.btn.primary', { onclick: () => finish(inp.value.trim()) }, ok))),
      { modal: true, onClose: () => { if (!done) { done = true; res(null); } } });
    setTimeout(() => inp.focus(), 200);
  });

  /* ---------- liquid toggle: the thumb stretches like a drop of liquid ---------- */
  M.toggle = (on, onChange, { label, hint } = {}) => {
    const t = h('button.ltoggle' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': String(!!on), type: 'button' }, h('span.lt-track', h('span.lt-blob')));
    t.onclick = () => {
      on = !on;
      t.classList.toggle('on', on);
      t.setAttribute('aria-checked', String(on));
      t.classList.remove('squish'); void t.offsetWidth; t.classList.add('squish');
      M.buzz(); M.click();
      onChange && onChange(on);
    };
    if (!label) return t;
    return h('label.setting', h('div.st-text', h('div', label), hint && h('small', hint)), t);
  };

  /* ---------- segmented control with a sliding glass pill ---------- */
  M.segmented = (items, value, onChange, cls = '') => {
    const el = h('div.seg' + (cls ? '.' + cls : ''));
    const pill = h('span.seg-pill');
    el.append(pill);
    const btns = items.map((it) => {
      const b = h('button.seg-btn', { type: 'button', 'data-v': it.value }, it.emoji && h('span.se', it.emoji), h('span.sl', it.label), it.lock && h('span.lock', M.svg('lock')));
      b.onclick = () => { if (b.classList.contains('active')) return; set(it.value); M.buzz(); M.click(); onChange && onChange(it.value); };
      el.append(b);
      return b;
    });
    const place = () => {
      const a = btns.find((b) => b.classList.contains('active'));
      if (!a) return;
      pill.style.width = a.offsetWidth + 'px';
      pill.style.transform = `translateX(${a.offsetLeft}px)`;
      if (a.scrollIntoView && el.scrollWidth > el.clientWidth) a.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    };
    const set = (v) => { btns.forEach((b) => b.classList.toggle('active', b.dataset.v === String(v))); el.classList.remove('morph'); void el.offsetWidth; el.classList.add('morph'); requestAnimationFrame(place); };
    set(value);
    new ResizeObserver(place).observe(el);
    el.set = set;
    return el;
  };

  /* ---------- chips ---------- */
  M.chips = (items, value, onChange) => {
    const el = h('div.chips');
    items.forEach((it) => {
      const c = h('button.chip' + (it.value === value ? '.active' : ''), { type: 'button' }, it.emoji && h('span', it.emoji), it.label);
      c.onclick = () => { M.$$('.chip', el).forEach((x) => x.classList.remove('active')); c.classList.add('active'); M.buzz(); onChange(it.value); };
      el.append(c);
    });
    return el;
  };

  /* ---------- range slider (glass) ---------- */
  M.range = ({ min = 0, max = 100, step = 1, value = 50, label, fmt = (v) => v, onInput }) => {
    const out = h('span.rv', fmt(value));
    const inp = h('input.range', { type: 'range', min, max, step, value });
    const paint = () => inp.style.setProperty('--p', ((inp.value - min) / (max - min)) * 100 + '%');
    inp.oninput = () => { paint(); out.textContent = fmt(+inp.value); onInput && onInput(+inp.value); };
    paint();
    return label ? h('label.setting.col', h('div.st-text.row', h('div', label), out), inp) : inp;
  };

  /* ---------- colour swatches ---------- */
  M.swatches = (colors, value, onPick, { custom = true } = {}) => {
    const el = h('div.swatches');
    const mk = (c) => {
      const none = !c && !custom;
      const s = h('button.sw' + (c === value ? '.active' : ''), { type: 'button', title: none ? 'None' : c || 'Theme default', style: { '--c': c || 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' } });
      if (none) s.classList.add('none');
      s.onclick = () => { M.$$('.sw', el).forEach((x) => x.classList.remove('active')); s.classList.add('active'); onPick(c); M.buzz(); };
      return s;
    };
    colors.forEach((c) => el.append(mk(c)));
    if (custom) {
      const inp = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(value) ? value : '#ff3cac' });
      const lab = h('label.sw.custom', { title: 'Custom colour' }, inp, '+');
      inp.oninput = () => { M.$$('.sw', el).forEach((x) => x.classList.remove('active')); lab.classList.add('active'); lab.style.setProperty('--c', inp.value); onPick(inp.value); };
      el.append(lab);
    }
    return el;
  };

  /* ---------- specular highlight follows the pointer across glass ---------- */
  let raf = 0;
  document.addEventListener('pointermove', (e) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const el = e.target.closest && e.target.closest('.spec');
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', ((e.clientX - r.left) / r.width) * 100 + '%');
      el.style.setProperty('--my', ((e.clientY - r.top) / r.height) * 100 + '%');
    });
  }, { passive: true });

  /* ripple on press for any .btn / .icon-btn / .card */
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.btn, .icon-btn, .nav-item, .tab-item, .chip');
    if (!b || M.settings.motion === false) return;
    const r = b.getBoundingClientRect();
    const rip = h('span.ripple');
    rip.style.left = e.clientX - r.left + 'px';
    rip.style.top = e.clientY - r.top + 'px';
    b.append(rip);
    setTimeout(() => rip.remove(), 600);
  }, { passive: true });
})();
