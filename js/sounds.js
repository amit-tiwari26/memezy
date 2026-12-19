/* MEMEZY — meme sound effects
 * Every sound here is synthesized in code (no copyrighted clips), rendered once with an
 * OfflineAudioContext and cached. Users can also record or upload their own sounds.
 */
(() => {
  const M = window.M;
  const SR = 44100;

  /* ---------- synth helpers ---------- */
  const env = (g, t, a, peak, d, end = 0.0001) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(end, t + a + d);
  };
  const tone = (ctx, out, o) => {
    const { type = 'sine', f, f2, t = 0, a = 0.005, d = 0.3, v = 0.5, glide, vib, vibRate = 6 } = o;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    if (f2) osc.frequency.exponentialRampToValueAtTime(f2, t + (glide || a + d));
    if (vib) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = vibRate; lg.gain.value = vib;
      lfo.connect(lg).connect(osc.frequency); lfo.start(t); lfo.stop(t + a + d + 0.1);
    }
    const g = ctx.createGain();
    env(g, t, a, v, d);
    let node = osc.connect(g);
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = o.q || 1; node = node.connect(f); }
    node.connect(out);
    osc.start(t); osc.stop(t + a + d + 0.05);
    return osc;
  };
  let NOISE;
  const noiseBuf = (ctx) => {
    if (NOISE && NOISE.sampleRate === ctx.sampleRate) return NOISE;
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (NOISE = b);
  };
  const noise = (ctx, out, o) => {
    const { t = 0, a = 0.002, d = 0.3, v = 0.5, type = 'lowpass', f = 2000, f2, q = 1 } = o;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf(ctx); s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    const g = ctx.createGain(); env(g, t, a, v, d);
    s.connect(fl).connect(g).connect(out);
    s.start(t, Math.random()); s.stop(t + a + d + 0.05);
  };
  const shaper = (ctx, amt = 40) => {
    const ws = ctx.createWaveShaper(), n = 1024, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; c[i] = ((3 + amt) * x * 20 * Math.PI / 180) / (Math.PI + amt * Math.abs(x)); }
    ws.curve = c; ws.oversample = '4x';
    return ws;
  };
  const reverb = (ctx, secs = 1.5, decay = 3) => {
    const len = ctx.sampleRate * secs, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    const c = ctx.createConvolver(); c.buffer = ir; return c;
  };
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // midi -> Hz
  const kick = (ctx, out, t, v = 0.9) => { tone(ctx, out, { f: 150, f2: 45, t, a: 0.002, d: 0.35, v, glide: 0.12 }); noise(ctx, out, { t, d: 0.02, v: 0.3, f: 3000 }); };
  const snare = (ctx, out, t, v = 0.5) => { noise(ctx, out, { t, d: 0.18, v, type: 'highpass', f: 1500 }); tone(ctx, out, { f: 220, f2: 160, t, d: 0.1, v: v * 0.6, type: 'triangle' }); };
  const hat = (ctx, out, t, v = 0.25, d = 0.05) => noise(ctx, out, { t, d, v, type: 'highpass', f: 8000 });

  /* ---------- the sound board ---------- */
  const S = [
    { id: 'boom', name: 'Deep Boom', emoji: '💥', dur: 2.2, tags: 'vine bass drop dramatic', make(c, o) {
      const ws = shaper(c, 60), rv = reverb(c, 2, 2.5), dry = c.createGain(), wet = c.createGain(); wet.gain.value = 0.35;
      ws.connect(dry).connect(o); ws.connect(rv).connect(wet).connect(o);
      tone(c, ws, { f: 90, f2: 38, a: 0.004, d: 1.6, v: 0.9, glide: 0.5 });
      tone(c, ws, { f: 180, f2: 60, a: 0.004, d: 0.6, v: 0.4, type: 'triangle', glide: 0.3 });
      noise(c, o, { d: 0.05, v: 0.5, f: 1200 });
    } },
    { id: 'airhorn', name: 'Air Horn', emoji: '📯', dur: 2.4, tags: 'mlg hype party', make(c, o) {
      const ws = shaper(c, 8); ws.connect(o);
      [[0, 0.16], [0.22, 0.16], [0.44, 0.16], [0.7, 1.4]].forEach(([t, d]) => {
        [466, 470, 932, 699].forEach((f, i) => tone(c, ws, { type: 'sawtooth', f, t, a: 0.01, d, v: i > 1 ? 0.08 : 0.14, lp: 3500 }));
      });
    } },
    { id: 'badumtss', name: 'Ba Dum Tss', emoji: '🥁', dur: 1.8, tags: 'rimshot joke drum', make(c, o) {
      snare(c, o, 0.0, 0.45); kick(c, o, 0.22, 0.7); hat(c, o, 0.45, 0.35, 1.2); noise(c, o, { t: 0.45, d: 1.2, v: 0.25, type: 'bandpass', f: 6000, q: 0.5 });
    } },
    { id: 'sadtrombone', name: 'Sad Trombone', emoji: '🎺', dur: 3, tags: 'fail wah wah', make(c, o) {
      const notes = [N(58), N(57), N(56)];
      notes.forEach((f, i) => tone(c, o, { type: 'sawtooth', f, t: i * 0.45, a: 0.03, d: 0.38, v: 0.25, lp: 1400 }));
      tone(c, o, { type: 'sawtooth', f: N(55), t: 1.35, a: 0.03, d: 1.4, v: 0.25, lp: 1400, vib: 9, vibRate: 5 });
    } },
    { id: 'buzzer', name: 'Wrong Buzzer', emoji: '❌', dur: 1.1, tags: 'fail error no', make(c, o) {
      tone(c, o, { type: 'square', f: 110, d: 0.9, v: 0.22, lp: 1800 }); tone(c, o, { type: 'square', f: 116, d: 0.9, v: 0.18, lp: 1800 });
    } },
    { id: 'ding', name: 'Correct Ding', emoji: '✅', dur: 1.4, tags: 'right yes win', make(c, o) {
      [1318.5, 2637, 3951].forEach((f, i) => tone(c, o, { f, d: 1.2, v: 0.35 / (i + 1) }));
      [1760, 3520].forEach((f, i) => tone(c, o, { f, t: 0.12, d: 1.1, v: 0.3 / (i + 1) }));
    } },
    { id: 'crickets', name: 'Crickets', emoji: '🦗', dur: 3.2, tags: 'silence awkward', make(c, o) {
      for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) tone(c, o, { f: 4600 + Math.random() * 200, t: i * 0.5 + k * 0.045 + 0.05, a: 0.004, d: 0.03, v: 0.12 });
    } },
    { id: 'scratch', name: 'Record Scratch', emoji: '💿', dur: 0.9, tags: 'stop wait what', make(c, o) {
      noise(c, o, { d: 0.25, v: 0.6, type: 'bandpass', f: 400, f2: 3000, q: 3 }); noise(c, o, { t: 0.22, d: 0.35, v: 0.5, type: 'bandpass', f: 2500, f2: 300, q: 3 });
    } },
    { id: 'dramatic', name: 'Dun Dun Dunnn', emoji: '😱', dur: 3.4, tags: 'dramatic shock suspense', make(c, o) {
      const rv = reverb(c, 2.5, 2); const wet = c.createGain(); wet.gain.value = 0.4; rv.connect(wet).connect(o);
      const chord = (root, t, d) => [0, 3, 7, 12].forEach((s) => { tone(c, o, { type: 'sawtooth', f: N(root + s), t, a: 0.02, d, v: 0.09, lp: 1200 }); tone(c, rv, { type: 'sawtooth', f: N(root + s), t, a: 0.02, d, v: 0.06, lp: 1200 }); });
      chord(45, 0, 0.35); chord(44, 0.45, 0.35); chord(43, 0.9, 2.2); kick(c, o, 0); kick(c, o, 0.45); kick(c, o, 0.9, 1);
    } },
    { id: 'bonk', name: 'Bonk', emoji: '🔨', dur: 0.6, tags: 'hit head horny jail', make(c, o) {
      tone(c, o, { type: 'square', f: 520, f2: 140, d: 0.25, v: 0.3, lp: 2500, glide: 0.12 }); noise(c, o, { d: 0.03, v: 0.6, f: 4000 }); tone(c, o, { f: 900, d: 0.3, v: 0.12 });
    } },
    { id: 'boing', name: 'Boing', emoji: '🤸', dur: 1, tags: 'spring jump cartoon', make(c, o) { tone(c, o, { f: 180, f2: 420, d: 0.8, v: 0.4, vib: 60, vibRate: 14, glide: 0.5 }); } },
    { id: 'slide', name: 'Slide Whistle', emoji: '🪈', dur: 1.5, tags: 'cartoon fall', make(c, o) { tone(c, o, { f: 500, f2: 1800, d: 0.6, v: 0.25, vib: 8 }); tone(c, o, { f: 1800, f2: 350, t: 0.65, d: 0.7, v: 0.25, vib: 8 }); } },
    { id: 'riser', name: 'Suspense Riser', emoji: '🚀', dur: 4, tags: 'build up tension', make(c, o) {
      noise(c, o, { a: 3.2, d: 0.3, v: 0.35, type: 'bandpass', f: 300, f2: 9000, q: 2 });
      tone(c, o, { type: 'sawtooth', f: 110, f2: 880, a: 3.2, d: 0.3, v: 0.12, lp: 3000, glide: 3.4 });
    } },
    { id: 'explosion', name: 'Explosion', emoji: '💣', dur: 3, tags: 'blast boom nuke', make(c, o) {
      const ws = shaper(c, 30); ws.connect(o);
      noise(c, ws, { a: 0.01, d: 2.6, v: 0.9, f: 900, f2: 80 }); tone(c, ws, { f: 70, f2: 28, d: 1.5, v: 0.8 });
    } },
    { id: 'applause', name: 'Applause', emoji: '👏', dur: 3.5, tags: 'clap crowd cheer', make(c, o) {
      for (let i = 0; i < 160; i++) { const t = Math.random() * 3; noise(c, o, { t, d: 0.03 + Math.random() * 0.04, v: 0.12 + Math.random() * 0.18 * (1 - t / 4), type: 'bandpass', f: 900 + Math.random() * 2500, q: 1.2 }); }
    } },
    { id: 'chaching', name: 'Cha-Ching', emoji: '💰', dur: 1.5, tags: 'money cash paisa', make(c, o) {
      noise(c, o, { d: 0.08, v: 0.5, type: 'bandpass', f: 3000, q: 2 }); noise(c, o, { t: 0.12, d: 0.1, v: 0.4, type: 'highpass', f: 5000 });
      [2093, 2637, 3136, 4186].forEach((f, i) => tone(c, o, { f, t: 0.2 + i * 0.02, d: 1.1, v: 0.18 }));
    } },
    { id: 'error', name: 'System Error', emoji: '🤖', dur: 0.8, tags: 'computer beep fail', make(c, o) { tone(c, o, { type: 'square', f: 440, d: 0.15, v: 0.2, lp: 3000 }); tone(c, o, { type: 'square', f: 330, t: 0.2, d: 0.35, v: 0.2, lp: 3000 }); } },
    { id: 'heartbeat', name: 'Heartbeat', emoji: '💓', dur: 2.6, tags: 'nervous tension love', make(c, o) { [0, 0.8, 1.6].forEach((t) => { kick(c, o, t, 0.8); kick(c, o, t + 0.22, 0.55); }); } },
    { id: 'tada', name: 'Ta-Da!', emoji: '🎉', dur: 2, tags: 'win reveal party', make(c, o) {
      [60, 64, 67].forEach((n, i) => tone(c, o, { type: 'triangle', f: N(n + 12), t: i * 0.09, d: 0.12, v: 0.25 }));
      [60, 64, 67, 72].forEach((n) => tone(c, o, { type: 'sawtooth', f: N(n + 12), t: 0.3, a: 0.02, d: 1.4, v: 0.07, lp: 4000, vib: 4 }));
      hat(c, o, 0.3, 0.3, 1.2);
    } },
    { id: 'whoosh', name: 'Whoosh', emoji: '💨', dur: 0.9, tags: 'swipe fast transition', make(c, o) { noise(c, o, { a: 0.3, d: 0.45, v: 0.6, type: 'bandpass', f: 400, f2: 5000, q: 1.5 }); } },
    { id: 'pop', name: 'Pop', emoji: '🫧', dur: 0.3, tags: 'bubble click', make(c, o) { tone(c, o, { f: 600, f2: 1400, d: 0.08, v: 0.5, glide: 0.05 }); } },
    { id: 'drumroll', name: 'Drum Roll', emoji: '🪘', dur: 3.4, tags: 'suspense reveal', make(c, o) {
      for (let t = 0, i = 0; t < 2.4; i++) { snare(c, o, t, 0.12 + (t / 2.4) * 0.25); t += Math.max(0.035, 0.09 - i * 0.002); }
      kick(c, o, 2.45, 1); hat(c, o, 2.45, 0.4, 0.9); noise(c, o, { t: 2.45, d: 0.9, v: 0.3, type: 'bandpass', f: 6000, q: 0.5 });
    } },
    { id: 'beep', name: 'Censor Beep', emoji: '🤬', dur: 0.9, tags: 'gaali bleep swear abusive', make(c, o) { tone(c, o, { f: 1000, a: 0.005, d: 0.8, v: 0.35, type: 'sine' }); } },
    { id: 'honk', name: 'Clown Honk', emoji: '🤡', dur: 0.9, tags: 'circus joke', make(c, o) {
      [[0, 0.25], [0.35, 0.35]].forEach(([t, d]) => { tone(c, o, { type: 'sawtooth', f: 340, f2: 300, t, d, v: 0.3, lp: 1600, q: 6 }); tone(c, o, { type: 'square', f: 680, t, d, v: 0.06, lp: 2000 }); });
    } },
    { id: 'spooky', name: 'Spooky Theremin', emoji: '👻', dur: 3, tags: 'ghost halloween horror', make(c, o) { tone(c, o, { f: 600, f2: 900, a: 0.3, d: 1.2, v: 0.25, vib: 30, vibRate: 6 }); tone(c, o, { f: 900, f2: 420, t: 1.4, a: 0.1, d: 1.4, v: 0.25, vib: 30, vibRate: 6 }); } },
    { id: 'glitch', name: 'Glitch', emoji: '📺', dur: 1.2, tags: 'error static broken', make(c, o) {
      for (let i = 0; i < 18; i++) { const t = Math.random() * 1; Math.random() > 0.5 ? tone(c, o, { type: 'square', f: 80 + Math.random() * 2000, t, d: 0.03 + Math.random() * 0.05, v: 0.15 }) : noise(c, o, { t, d: 0.04, v: 0.3, type: 'bandpass', f: 500 + Math.random() * 5000, q: 4 }); }
    } },
    { id: 'laser', name: 'Pew Pew', emoji: '🔫', dur: 0.9, tags: 'laser shoot space', make(c, o) { [0, 0.22, 0.44].forEach((t) => tone(c, o, { type: 'square', f: 1600, f2: 120, t, d: 0.18, v: 0.15, lp: 4000, glide: 0.16 })); } },
    { id: 'toot', name: 'Toot', emoji: '💨', dur: 1.1, tags: 'fart funny', make(c, o) {
      const ws = shaper(c, 20); ws.connect(o);
      tone(c, ws, { type: 'sawtooth', f: 95, f2: 70, a: 0.02, d: 0.7, v: 0.35, lp: 600, q: 4, vib: 18, vibRate: 22 }); noise(c, o, { a: 0.02, d: 0.6, v: 0.1, f: 500 });
    } },
    { id: 'coin', name: 'Coin', emoji: '🪙', dur: 0.6, tags: '8bit game retro', make(c, o) { tone(c, o, { type: 'square', f: 988, d: 0.07, v: 0.15 }); tone(c, o, { type: 'square', f: 1319, t: 0.07, d: 0.4, v: 0.15 }); } },
    { id: 'powerup', name: 'Power Up', emoji: '🍄', dur: 1, tags: '8bit game level', make(c, o) { for (let i = 0; i < 12; i++) tone(c, o, { type: 'square', f: N(60 + i * 2 + (i % 3) * 3), t: i * 0.06, d: 0.06, v: 0.12 }); } },
    { id: 'gameover', name: 'Game Over', emoji: '👾', dur: 2, tags: '8bit lose dead', make(c, o) { [67, 64, 60, 55, 52, 48].forEach((n, i) => tone(c, o, { type: 'square', f: N(n), t: i * 0.22, d: 0.2 + (i === 5 ? 0.6 : 0), v: 0.13 })); } },
    { id: 'knock', name: 'Knock Knock', emoji: '🚪', dur: 1.3, tags: 'door who', make(c, o) { [0, 0.18, 0.6, 0.78].forEach((t) => { tone(c, o, { f: 180, f2: 90, t, d: 0.09, v: 0.6, type: 'triangle' }); noise(c, o, { t, d: 0.04, v: 0.3, f: 1500 }); }); } },
    { id: 'siren', name: 'Police Siren', emoji: '🚨', dur: 3, tags: 'police alarm caught', make(c, o) {
      const osc = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      osc.type = 'sawtooth'; osc.frequency.value = 900; lfo.frequency.value = 0.8; lg.gain.value = 350;
      lfo.connect(lg).connect(osc.frequency); env(g, 0, 0.05, 0.12, 2.8);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2500;
      osc.connect(f).connect(g).connect(o); osc.start(0); lfo.start(0); osc.stop(3); lfo.stop(3);
    } },
    { id: 'alarm', name: 'Alarm Clock', emoji: '⏰', dur: 2, tags: 'wake up morning', make(c, o) { for (let i = 0; i < 8; i++) tone(c, o, { type: 'square', f: 2000, t: i * 0.25 - (i % 2) * 0.12 + 0.1, d: 0.08, v: 0.12 }); } },
    { id: 'bell', name: 'Temple Bell', emoji: '🔔', dur: 4, tags: 'mandir desi ghanti', make(c, o) { [523, 1219, 1631, 2400, 3150].forEach((f, i) => tone(c, o, { f, d: 3.6 - i * 0.5, v: 0.3 / (i + 1), vib: 2, vibRate: 3 })); noise(c, o, { d: 0.02, v: 0.3, f: 5000, type: 'highpass' }); } },
    { id: 'dhol', name: 'Dhol Beat', emoji: '🥁', dur: 3.3, tags: 'desi bhangra shaadi', make(c, o) {
      const dha = (t) => { tone(c, o, { f: 90, f2: 60, t, d: 0.3, v: 0.8 }); noise(c, o, { t, d: 0.03, v: 0.25, f: 2500 }); };
      const tik = (t) => { tone(c, o, { f: 420, f2: 380, t, d: 0.06, v: 0.3, type: 'triangle' }); noise(c, o, { t, d: 0.05, v: 0.35, type: 'highpass', f: 2500 }); };
      const beat = 0.2;
      for (let bar = 0; bar < 4; bar++) { const b = bar * beat * 4; dha(b); tik(b + beat); tik(b + beat * 1.5); dha(b + beat * 2); tik(b + beat * 3); tik(b + beat * 3.5); }
    } },
    { id: 'victory', name: 'Victory Fanfare', emoji: '🏆', dur: 2.2, tags: 'win champion', make(c, o) {
      [[67, 0, 0.12], [67, 0.14, 0.12], [67, 0.28, 0.12], [72, 0.42, 1.2]].forEach(([n, t, d]) => { tone(c, o, { type: 'sawtooth', f: N(n), t, d, v: 0.12, lp: 3500 }); tone(c, o, { type: 'sawtooth', f: N(n - 5), t, d, v: 0.08, lp: 3500 }); });
      hat(c, o, 0.42, 0.25, 1);
    } },
  ];
  M.SOUNDS = S;

  /* ---------- rendering & playback ---------- */
  const cache = new Map();
  let actx;
  M.audioCtx = () => {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  };

  M.renderSound = async (id) => {
    if (cache.has(id)) return cache.get(id);
    const def = S.find((s) => s.id === id);
    if (!def) return null;
    const ctx = new OfflineAudioContext(2, Math.ceil(SR * def.dur), SR);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.ratio.value = 6;
    const g = ctx.createGain(); g.gain.value = 0.9;
    comp.connect(g).connect(ctx.destination);
    def.make(ctx, comp);
    const buf = await ctx.startRendering();
    cache.set(id, buf);
    return buf;
  };

  /* user sounds (recorded/uploaded) are decoded on demand */
  M.userSounds = [];
  M.loadUserSounds = async () => { M.userSounds = (await M.idb.all('sounds')).sort((a, b) => b.created - a.created); return M.userSounds; };
  M.soundBuffer = async (ref) => {
    if (!ref) return null;
    if (ref.kind !== 'user') return M.renderSound(ref.id);
    const key = 'u:' + ref.id;
    if (cache.has(key)) return cache.get(key);
    const rec = M.userSounds.find((s) => s.id === ref.id) || (await M.loadUserSounds()).find((s) => s.id === ref.id);
    if (!rec) return null;
    const buf = await M.audioCtx().decodeAudioData(await rec.blob.arrayBuffer());
    cache.set(key, buf);
    return buf;
  };
  M.soundInfo = (ref) => {
    if (!ref) return null;
    if (ref.kind === 'user') { const u = M.userSounds.find((s) => s.id === ref.id); return u ? { name: u.name, emoji: u.emoji || '🎙️' } : null; }
    return S.find((s) => s.id === ref.id);
  };

  let playing = null;
  M.playSound = async (ref, onEnd) => {
    M.stopSound();
    const buf = await M.soundBuffer(typeof ref === 'string' ? { id: ref } : ref);
    if (!buf) return;
    const ctx = M.audioCtx();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start();
    const p = (playing = { src, ref, onEnd });
    src.onended = () => { if (playing === p) playing = null; onEnd && onEnd(); };
    return p;
  };
  M.stopSound = () => { if (playing) { const p = playing; playing = null; try { p.src.stop(); } catch {} p.onEnd && p.onEnd(); } };

  /* ---------- WAV encoder (for "share as audio") ---------- */
  M.toWav = (buf) => {
    const ch = Math.min(2, buf.numberOfChannels), len = buf.length, sr = buf.sampleRate;
    const data = new DataView(new ArrayBuffer(44 + len * ch * 2));
    const w = (o, s) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); data.setUint32(4, 36 + len * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true);
    data.setUint32(24, sr, true); data.setUint32(28, sr * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true);
    w(36, 'data'); data.setUint32(40, len * ch * 2, true);
    const chans = [...Array(ch)].map((_, i) => buf.getChannelData(i));
    let off = 44;
    for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, chans[c][i])); data.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true); off += 2; }
    return new Blob([data], { type: 'audio/wav' });
  };

  /* ---------- microphone recorder ---------- */
  M.Recorder = class {
    async start() {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const types = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
      const mimeType = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
      this.rec = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined);
      this.chunks = [];
      this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
      this.rec.start();
      this.t0 = Date.now();
      const ctx = M.audioCtx();
      this.an = ctx.createAnalyser(); this.an.fftSize = 256;
      ctx.createMediaStreamSource(this.stream).connect(this.an);
    }
    level() { if (!this.an) return 0; const d = new Uint8Array(this.an.fftSize); this.an.getByteTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v - 128)); return m / 128; }
    stop() {
      return new Promise((res) => {
        this.rec.onstop = () => { this.stream.getTracks().forEach((t) => t.stop()); res(new Blob(this.chunks, { type: this.rec.mimeType || 'audio/webm' })); };
        this.rec.stop();
      });
    }
  };
})();
