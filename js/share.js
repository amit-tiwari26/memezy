/* MEMEZY — rendering helpers, export (PNG / WebP sticker / MP4 with sound) and sharing */
(() => {
  const M = window.M;
  const { h } = M;

  M.EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
  M.FONTS = {
    impact: { label: 'Impact', css: 'Impact, Anton, "Arial Black", sans-serif', weight: 400, upper: true },
    anton: { label: 'Anton', css: 'Anton, Impact, sans-serif', weight: 400, upper: true },
    bangers: { label: 'Comic', css: 'Bangers, "Comic Sans MS", cursive', weight: 400 },
    marker: { label: 'Marker', css: '"Permanent Marker", "Marker Felt", cursive', weight: 400 },
    modern: { label: 'Modern', css: 'Nunito, -apple-system, "Segoe UI", Roboto, sans-serif', weight: 800 },
    serif: { label: 'Serif', css: 'Georgia, "Times New Roman", serif', weight: 700 },
    mono: { label: 'Mono', css: '"SF Mono", Menlo, Consolas, monospace', weight: 700 },
  };
  M.fontsReady = async () => {
    try { await Promise.all(['Anton', 'Bangers', 'Permanent Marker', 'Nunito'].map((f) => document.fonts.load(`40px "${f}"`))); } catch {}
  };

  /* ---------- images ---------- */
  M.loadImage = (src) => new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Image failed to load'));
    img.src = src;
  });
  M.canvasBlob = (cv, type = 'image/png', q = 0.92) => new Promise((res) => cv.toBlob((b) => res(b), type, q));
  M.fetchBlob = async (item) => {
    if (item.blob) return item.blob;
    const r = await fetch(M.proxy(item.url, { gif: item.gif }));
    if (!r.ok) throw new Error('Download failed');
    return r.blob();
  };
  const blobToImage = async (blob) => { const u = URL.createObjectURL(blob); try { return await M.loadImage(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 3000); } };

  /* ---------- text ---------- */
  M.wrapLines = (ctx, text, maxW) => {
    const out = [];
    String(text).split('\n').forEach((para) => {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) return out.push('');
      let line = words.shift();
      for (const w of words) {
        const test = line + ' ' + w;
        if (ctx.measureText(test).width > maxW) { out.push(line); line = w; } else line = test;
      }
      out.push(line);
    });
    return out;
  };
  // Draw meme-style text centred at (0,0). Returns {w,h} of the block.
  M.drawText = (ctx, L, measureOnly = false) => {
    const f = M.FONTS[L.font] || M.FONTS.impact;
    const size = L.size;
    ctx.font = `${f.weight} ${size}px ${f.css}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = L.align || 'center';
    const txt = L.upper ?? f.upper ? String(L.text).toUpperCase() : String(L.text);
    const lines = M.wrapLines(ctx, txt, L.maxW || 900);
    const lh = size * (L.lineHeight || 1.08);
    const w = Math.max(10, ...lines.map((l) => ctx.measureText(l).width));
    const hgt = lines.length * lh;
    if (measureOnly) return { w, h: hgt };
    const x0 = ctx.textAlign === 'left' ? -w / 2 : ctx.textAlign === 'right' ? w / 2 : 0;
    if (L.box) {
      const pad = size * 0.28;
      ctx.fillStyle = L.box;
      roundRect(ctx, -w / 2 - pad, -hgt / 2 - pad * 0.6, w + pad * 2, hgt + pad * 1.2, size * 0.3);
      ctx.fill();
    }
    lines.forEach((ln, i) => {
      const y = -hgt / 2 + lh * (i + 0.5);
      if (L.glow) { ctx.shadowColor = L.glow; ctx.shadowBlur = size * 0.5; }
      if (L.shadow) { ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = size * 0.18; ctx.shadowOffsetY = size * 0.06; }
      if (L.stroke && L.strokeW !== 0) {
        ctx.lineJoin = 'round'; ctx.miterLimit = 2;
        ctx.lineWidth = Math.max(2, size * (L.strokeW ?? 0.14));
        ctx.strokeStyle = L.stroke;
        ctx.strokeText(ln, x0, y);
      }
      ctx.fillStyle = L.color || '#fff';
      ctx.fillText(ln, x0, y);
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.shadowColor = 'transparent';
    });
    return { w, h: hgt };
  };
  function roundRect(ctx, x, y, w, hh, r) {
    r = Math.min(r, w / 2, hh / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r);
    ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  M.roundRect = roundRect;

  M.watermark = (ctx, w, hh) => {
    if (!M.settings.watermark) return;
    const s = Math.max(14, Math.round(Math.min(w, hh) * 0.026));
    ctx.save();
    ctx.font = `800 ${s}px Nunito, -apple-system, sans-serif`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.globalAlpha = 0.6; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = s * 0.18;
    ctx.strokeText('MEMEZY', w - s * 0.7, hh - s * 0.5); ctx.fillText('MEMEZY', w - s * 0.7, hh - s * 0.5);
    ctx.restore();
  };

  /* ---------- stickers (rendered locally, transparent 512×512) ---------- */
  const STICKER_COLORS = [['#ff3cac', '#784ba0'], ['#ffb347', '#ff5f6d'], ['#00c6ff', '#0072ff'], ['#7cff6b', '#00a86b'], ['#f7ff00', '#db36a4'], ['#a18cd1', '#fbc2eb'], ['#ff512f', '#dd2476'], ['#43e97b', '#38f9d7']];
  M.renderSticker = (item, style = 'outline', size = 512, idx = 0) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const c = cv.getContext('2d');
    const s = size / 512;
    const [c1, c2] = STICKER_COLORS[idx % STICKER_COLORS.length];
    c.save();
    c.translate(size / 2, size / 2);
    const emoji = (y, sz) => { c.font = `${sz * s}px ${M.EMOJI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(item.emoji, 0, y * s); };
    const txt = (o) => M.drawText(c, Object.assign({ text: item.text, size: 64 * s, maxW: 440 * s, color: '#fff', stroke: '#000', strokeW: 0.16, font: 'bangers', upper: false }, o));
    if (style === 'outline') {
      emoji(-70, 190);
      c.translate(0, 140 * s);
      txt({ size: (item.text.length > 18 ? 54 : 68) * s });
    } else if (style === 'bubble') {
      c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = 10 * s;
      roundRect(c, -230 * s, -190 * s, 460 * s, 280 * s, 70 * s); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-60 * s, 85 * s); c.lineTo(-120 * s, 170 * s); c.lineTo(10 * s, 88 * s); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.fillRect(-70 * s, 76 * s, 90 * s, 16 * s);
      c.save(); c.translate(0, -50 * s); txt({ color: '#111', stroke: null, font: 'modern', size: (item.text.length > 18 ? 46 : 58) * s, maxW: 400 * s }); c.restore();
      emoji(170, 130);
    } else if (style === 'neon') {
      emoji(-90, 170);
      c.translate(0, 120 * s);
      txt({ color: '#fff', stroke: c1, strokeW: 0.06, glow: c1, font: 'modern', size: (item.text.length > 18 ? 50 : 62) * s });
    } else if (style === 'comic') {
      c.save(); c.rotate(-0.06);
      c.beginPath();
      const spikes = 14;
      for (let i = 0; i <= spikes * 2; i++) { const a = (i / (spikes * 2)) * Math.PI * 2, r = (i % 2 ? 200 : 245) * s; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.86); }
      c.closePath(); c.fillStyle = '#ffe14d'; c.fill(); c.lineWidth = 10 * s; c.strokeStyle = '#111'; c.stroke();
      c.translate(0, 30 * s); txt({ color: '#111', stroke: '#fff', strokeW: 0.1, size: (item.text.length > 18 ? 48 : 60) * s, maxW: 330 * s });
      c.restore();
      c.save(); c.translate(150 * s, -170 * s); c.rotate(0.25); emoji(0, 120); c.restore();
    } else {
      c.font = `800 ${56 * s}px Nunito, sans-serif`;
      const lines = M.wrapLines(c, item.text, 340 * s);
      const hh = Math.max(150, lines.length * 64 + 80) * s;
      const g = c.createLinearGradient(-240 * s, 0, 240 * s, 0); g.addColorStop(0, c1); g.addColorStop(1, c2);
      c.fillStyle = g; roundRect(c, -245 * s, -hh / 2, 490 * s, hh, 80 * s); c.fill();
      c.lineWidth = 8 * s; c.strokeStyle = 'rgba(255,255,255,.85)'; c.stroke();
      c.save(); c.translate(-165 * s, 0); emoji(0, 110); c.restore();
      c.save(); c.translate(60 * s, 0); txt({ font: 'modern', stroke: null, shadow: true, size: (item.text.length > 16 ? 46 : 56) * s, maxW: 330 * s }); c.restore();
    }
    c.restore();
    return cv;
  };

  M.toSticker = async (blobOrCanvas) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    const c = cv.getContext('2d');
    const src = blobOrCanvas instanceof HTMLCanvasElement ? blobOrCanvas : await blobToImage(blobOrCanvas);
    const w = src.width, hh = src.height, k = Math.min(496 / w, 496 / hh);
    c.drawImage(src, (512 - w * k) / 2, (512 - hh * k) / 2, w * k, hh * k);
    const webp = await M.canvasBlob(cv, 'image/webp', 0.9);
    return webp && webp.type === 'image/webp' ? webp : M.canvasBlob(cv, 'image/png');
  };
  /* WhatsApp sticker: exactly 512x512 transparent WebP, at most 100 KB.
     WhatsApp sends a shared 512x512 WebP as a real sticker (no white box), a PNG as a flat photo. */
  M.stickerWebp = async (src) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    const c = cv.getContext('2d');
    const img = src instanceof HTMLCanvasElement ? src : await blobToImage(src);
    const w = img.width, hh = img.height, k = Math.min(496 / w, 496 / hh);
    c.drawImage(img, (512 - w * k) / 2, (512 - hh * k) / 2, w * k, hh * k);
    for (const q of [0.92, 0.85, 0.75, 0.65, 0.5, 0.4, 0.3, 0.2]) {
      const b = await M.canvasBlob(cv, 'image/webp', q);
      if (!b || b.type !== 'image/webp') throw new Error('This phone cannot make WebP stickers');
      if (b.size <= 100 * 1024) return b;
    }
    throw new Error('Sticker too detailed for WhatsApp (100 KB limit)');
  };
  M.waStickerData = async (src) => toB64(await M.stickerWebp(src));
  M.toPng = async (blob) => {
    if (blob.type === 'image/png') return blob;
    const img = await blobToImage(blob);
    const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    cv.getContext('2d').drawImage(img, 0, 0);
    return M.canvasBlob(cv);
  };

  /* ---------- video with sound (canvas + audio -> MP4 / WebM) ---------- */
  M.videoMime = () => {
    if (!window.MediaRecorder) return null;
    return ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) || null;
  };
  M.recordVideo = async ({ w, h: hh, duration, draw, audio, onProgress }) => {
    const mimeType = M.videoMime();
    if (!mimeType) throw new Error('Video export is not supported in this browser');
    const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
    cv.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    document.body.append(cv);
    const ctx = cv.getContext('2d');
    draw(ctx, 0);
    const stream = cv.captureStream(30);
    const ac = M.audioCtx();
    let src;
    if (audio) {
      const dest = ac.createMediaStreamDestination();
      src = ac.createBufferSource(); src.buffer = audio; src.connect(dest);
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    }
    const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6e6, audioBitsPerSecond: 128e3 });
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise((r) => (rec.onstop = r));
    rec.start(100);
    src && src.start(ac.currentTime + 0.05);
    const t0 = performance.now();
    await new Promise((res) => {
      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        draw(ctx, Math.min(t, duration));
        onProgress && onProgress(Math.min(1, t / duration));
        if (t < duration) (document.hidden ? setTimeout(tick, 33) : requestAnimationFrame(tick)); else res();
      };
      requestAnimationFrame(tick);
    });
    await M.sleep(120);
    rec.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
    try { src && src.stop(); } catch {}
    cv.remove();
    return new Blob(chunks, { type: mimeType.split(';')[0] });
  };
  M.videoExt = (blob) => (blob.type.includes('mp4') ? 'mp4' : 'webm');

  /* "sound emoji" clip: big bouncing emoji + name, synced to the sound */
  M.soundClip = async (ref, { size = 720, onProgress } = {}) => {
    const info = M.soundInfo(ref);
    const buf = await M.soundBuffer(ref);
    const dur = Math.max(1.5, Math.min(15, buf.duration + 0.4));
    const th = M.THEMES[M.settings.theme] || M.THEMES.glass;
    // envelope for reactive bounce
    const data = buf.getChannelData(0), win = Math.floor(buf.sampleRate / 30), envl = [];
    for (let i = 0; i < data.length; i += win) { let m = 0; for (let j = i; j < Math.min(i + win, data.length); j++) m = Math.max(m, Math.abs(data[j])); envl.push(m); }
    return M.recordVideo({
      w: size, h: size, duration: dur, audio: buf, onProgress,
      draw(c, t) {
        const g = c.createLinearGradient(0, 0, size, size);
        g.addColorStop(0, th.bg[1]); g.addColorStop(1, th.bg[2]);
        c.fillStyle = g; c.fillRect(0, 0, size, size);
        const e = envl[Math.floor(t * 30)] || 0;
        const k = 1 + e * 0.5 + Math.sin(t * 6) * 0.03;
        c.save(); c.translate(size / 2, size * 0.44); c.rotate(Math.sin(t * 9) * e * 0.25); c.scale(k, k);
        c.font = `${size * 0.42}px ${M.EMOJI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 40; c.fillText(info.emoji, 0, 0); c.restore();
        c.save(); c.translate(size / 2, size * 0.83);
        M.drawText(c, { text: info.name, size: size * 0.08, font: 'bangers', color: '#fff', stroke: '#000', strokeW: 0.14, upper: false });
        c.restore();
        // ring pulse
        c.strokeStyle = `rgba(255,255,255,${0.5 * e})`; c.lineWidth = 8;
        c.beginPath(); c.arc(size / 2, size * 0.44, size * (0.28 + e * 0.15), 0, Math.PI * 2); c.stroke();
        M.watermark(c, size, size);
      },
    });
  };

  /* ---------- busy overlay ---------- */
  M.busy = (msg) => {
    const bar = h('div.busy-bar', h('i'));
    const el = h('div.busy.glass', h('div.spinner'), h('div', msg), bar);
    M.$('#layer').append(el);
    requestAnimationFrame(() => el.classList.add('in'));
    return { progress: (p) => bar.firstChild.style.width = p * 100 + '%', done: () => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); } };
  };

  /* ---------- low-level share / save ---------- */
  /* Android app (APK) bridge: native gallery save + direct send to WhatsApp/Insta/etc. */
  const appBridge = () => {
    const C = window.Capacitor;
    if (!C || !C.isNativePlatform || !C.isNativePlatform()) return null;
    return (C.Plugins && C.Plugins.Memezy) || (C.registerPlugin && (C.Plugins.Memezy = C.registerPlugin('Memezy'))) || null;
  };
  M.isApp = !!appBridge();
  M.native = appBridge;
  const toB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  const PKG = { whatsapp: 'com.whatsapp', instagram: 'com.instagram.android', snapchat: 'com.snapchat.android', facebook: 'com.facebook.katana', telegram: 'org.telegram.messenger', x: 'com.twitter.android' };
  M.appShare = async (blob, name, text, app) => {
    const B = appBridge(); if (!B) return false;
    await B.share({ data: await toB64(blob), name, mime: blob.type || 'application/octet-stream', text: text || '', pkg: (app && PKG[app]) || '' });
    return true;
  };

  /* ---------- WhatsApp sticker packs (Android app only) ---------- */
  M.MY_PACK = { id: 'memezy_my', name: 'MEMEZY — My Stickers' };
  M.addToMyPack = async (src, emoji) => {
    const B = appBridge(); if (!B) throw new Error('WhatsApp packs work in the Android app');
    const data = await M.waStickerData(src);
    const r = await B.packAppend({ id: M.MY_PACK.id, name: M.MY_PACK.name, data, emoji: emoji || '😂' });
    M.emit('mypack', r.count);
    M.toast(r.count < 3 ? `My Pack mein ${r.count}/3 — ${3 - r.count} aur daalo, phir WhatsApp mein add karo` : `My Pack: ${r.count} stickers. Stickers tab se WhatsApp mein add karo`, '🏷️', 3200);
    return r.count;
  };
  M.packToWhatsApp = async (id) => {
    const B = appBridge(); if (!B) throw new Error('Android app needed');
    const r = await B.addToWhatsApp({ id });
    M.toast(r.added ? 'WhatsApp mein pack add ho gaya! 🎉' : 'Pack add nahi hua (cancel kiya?)', r.added ? '✅' : '🤔', 3000);
    return r.added;
  };
  // items: [{ canvas, emoji }]
  M.savePack = async (id, name, items, onProgress) => {
    const B = appBridge(); if (!B) throw new Error('Android app needed');
    const stickers = [];
    for (let i = 0; i < items.length; i++) { stickers.push({ data: await M.waStickerData(items[i].canvas), emoji: items[i].emoji || '😂' }); onProgress && onProgress((i + 1) / items.length); }
    return B.savePack({ id, name, stickers });
  };

  M.canShareFiles = (file) => { try { return !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch { return false; } };
  M.download = (blob, name) => {
    const B = appBridge();
    if (B) {
      return toB64(blob).then((data) => B.save({ data, name, mime: blob.type || 'application/octet-stream' }))
        .then(() => M.toast('Gallery mein save ho gaya (MEMEZY folder)', '📥'))
        .catch((e) => M.toast('Save nahi hua: ' + (e.message || e), '😵'));
    }
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  M.nativeShare = async (blob, name, text) => {
    if (appBridge()) return M.appShare(blob, name, text);
    const file = new File([blob], name, { type: blob.type });
    if (!M.canShareFiles(file)) return false;
    try { await navigator.share({ files: [file], text: text || undefined }); return true; }
    catch (e) { return e.name === 'AbortError' ? true : false; }
  };
  M.copyImage = async (blob) => {
    const png = await M.toPng(blob);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
  };
  const openUrl = (u) => window.open(u, '_blank', 'noopener');

  /* ---------- the share sheet ---------- */
  // opts: { title, getBlob: async()=>Blob, name, link, kind: 'image'|'video'|'audio', onRemix, fav }
  M.shareSheet = (opts) => {
    let blobP;
    const getBlob = () => (blobP ||= opts.getBlob());
    const fname = () => getBlob().then((b) => `memezy-${M.slug(opts.title)}.${opts.kind === 'video' ? M.videoExt(b) : opts.kind === 'audio' ? 'wav' : extOf(b)}`);
    const run = (fn) => async () => {
      const busy = M.busy('Preparing…');
      try { await fn(); } catch (e) { console.error(e); M.toast(e.message || 'Something went wrong', '😵'); }
      finally { busy.done(); }
    };
    const send = (app) => run(async () => {
      let b = await getBlob(), n = await fname();
      // stickers → transparent 512px WebP so WhatsApp/Telegram show them as stickers, not on a white photo
      if (opts.sticker && ['whatsapp', 'telegram'].includes(app)) {
        try { b = await M.stickerWebp(b); n = n.replace(/\.\w+$/, '.webp'); } catch (e) { console.warn(e); }
      }
      if (M.isApp) { await M.appShare(b, n, opts.link, app); return; }
      const isMobile = matchMedia('(pointer: coarse)').matches;
      if (isMobile || ['instagram', 'snapchat'].includes(app)) {
        if (await M.nativeShare(b, n, opts.link)) return;
      }
      const t = encodeURIComponent(opts.title || ''), u = encodeURIComponent(opts.link || '');
      const links = {
        whatsapp: opts.link ? `https://wa.me/?text=${t}%20${u}` : 'https://web.whatsapp.com/',
        telegram: opts.link ? `https://t.me/share/url?url=${u}&text=${t}` : 'https://web.telegram.org/',
        facebook: opts.link ? `https://www.facebook.com/sharer/sharer.php?u=${u}` : 'https://www.facebook.com/',
        x: `https://twitter.com/intent/tweet?text=${t}${opts.link ? '&url=' + u : ''}`,
        instagram: 'https://www.instagram.com/',
        snapchat: 'https://web.snapchat.com/',
      };
      if (!opts.link || ['instagram', 'snapchat'].includes(app)) { M.download(b, n); M.toast(`Saved! Attach it in ${app[0].toUpperCase() + app.slice(1)}`, '📥', 3200); }
      openUrl(links[app]);
    });
    const apps = [
      ['whatsapp', 'WhatsApp', '💬', '#25d366'], ['instagram', 'Instagram', '📸', '#e1306c'], ['snapchat', 'Snapchat', '👻', '#f7d800'],
      ['facebook', 'Facebook', '📘', '#1877f2'], ['telegram', 'Telegram', '✈️', '#29a9eb'], ['x', 'X', '✖️', '#111'],
    ];
    const grid = h('div.share-apps',
      apps.map(([id, label, em, col]) => h('button.share-app', { style: { '--c': col }, onclick: send(id) }, h('span.sa-ic', em), h('span', label))));
    const actions = h('div.share-actions',
      h('button.btn.primary.wide', { onclick: run(async () => { let b = await getBlob(), n = await fname(); if (opts.sticker) { try { b = await M.stickerWebp(b); n = n.replace(/\.\w+$/, '.webp'); } catch {} } if (!(await M.nativeShare(b, n, opts.link))) { M.download(b, n); M.toast('Your device has no share menu — saved instead', '📥'); } }) }, M.svg('share'), 'Share… (all apps)'),
      h('div.row.wrap',
        h('button.btn', { onclick: run(async () => { const b = await getBlob(); M.download(b, await fname()); M.toast('Downloaded', '📥'); }) }, M.svg('download'), 'Download'),
        opts.kind === 'image' && M.isApp && h('button.btn', { onclick: run(async () => { await M.addToMyPack(await getBlob(), opts.emoji); }) }, '➕ My WhatsApp pack'),
        opts.kind === 'image' && !M.isApp && h('button.btn', { onclick: run(async () => { const b = await M.toSticker(await getBlob()); M.download(b, `memezy-${M.slug(opts.title)}-sticker.${b.type === 'image/webp' ? 'webp' : 'png'}`); M.toast('Sticker saved (512×512)', '🏷️'); }) }, '🏷️ Sticker'),
        opts.kind === 'image' && navigator.clipboard && window.ClipboardItem && h('button.btn', { onclick: run(async () => { await M.copyImage(await getBlob()); M.toast('Image copied — paste it anywhere', '📋'); }) }, M.svg('copy'), 'Copy image'),
        opts.link && h('button.btn', { onclick: async () => { await navigator.clipboard.writeText(opts.link); M.toast('Link copied', '🔗'); } }, M.svg('link'), 'Copy link'),
        opts.onRemix && h('button.btn', { onclick: () => { M.closeAll(); opts.onRemix(); } }, M.svg('edit'), 'Remix'),
      ));
    const preview = opts.preview ? h('div.share-preview', opts.preview) : null;
    M.openSheet(h('div.share', preview, grid, actions), { title: opts.heading || 'Send this meme', cls: 'share-sheet' });
  };
  const extOf = (b) => (/gif/.test(b.type) ? 'gif' : /png/.test(b.type) ? 'png' : /webp/.test(b.type) ? 'webp' : 'jpg');
})();
