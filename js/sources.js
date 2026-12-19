/* MEMEZY — meme sources: live feeds, templates, sticker captions
 * Live memes come from public Reddit communities through the open-source meme-api.com.
 * Nothing copyrighted is bundled in this repo: images are streamed from their original hosts.
 * Posts flagged NSFW (nudity/gore) are ALWAYS filtered out — even in the 18+ section.
 */
(() => {
  const M = window.M;
  const API = 'https://meme-api.com/gimme';

  /* ---------- feed definitions ---------- */
  // Desi-first: every community below was live-tested (Dec 2026) to return image memes.
  const CH = {
    all:       { label: 'Sab Desi',        emoji: '🇮🇳' },
    hindi:     { label: 'Hindi',           emoji: '🗣️', subs: ['HindiMemes', 'dankinindia', 'bakchodi', 'indianmemer', 'IndianDankMemes'] },
    bolly:     { label: 'Bollywood',       emoji: '🎬', subs: ['BollywoodMemes'] },
    tmkoc:     { label: 'TMKOC & Serials', emoji: '📺', subs: ['TMKOC'] },
    hollywood: { label: 'Hollywood',       emoji: '🍿', subs: ['moviememes'] },
    cricket:   { label: 'Cricket',         emoji: '🏏', subs: ['CricketShitpost'] },
    desi:      { label: 'Desi Life',       emoji: '🪔', subs: ['indiameme', 'desimemes', 'IndianMeyMeys', 'SaimanSays'] },
    templates: { label: 'Desi Templates',  emoji: '🧩', subs: ['IndianDankTemplates', 'IndianMemeTemplates'] },
  };
  CH.all.subs = ['IndianDankMemes', 'indiameme', 'desimemes', 'BollywoodMemes', 'TMKOC', 'HindiMemes', 'bakchodi', 'SaimanSays', 'IndianMeyMeys', 'dankinindia', 'indianmemer', 'CricketShitpost'];

  M.FEEDS = {
    trending: { label: 'Trending',       emoji: '🔥', chips: CH, sort: 'fresh' },
    top:      { label: 'Top Rated',      emoji: '🏆', chips: CH, sort: 'ups' },
    btb:      { label: 'Below the Belt', emoji: '😈', chips: null, subs: ['dankindianmemes', 'IndianDankMemes', 'bakchodi', 'SaimanSays', 'indianmemer', 'dankinindia'] },
    adult:    { label: '18+',            emoji: '🌶️', chips: null, adult: true, subs: ['dankindianmemes', 'bakchodi', 'IndianDankMemes', 'indianmemer', 'dankinindia'] },
  };

  /* live desi templates (blank formats people post on Indian template communities) */
  M.loadDesiTemplates = async () => {
    const out = [];
    const res = await Promise.allSettled(['IndianDankTemplates', 'IndianMemeTemplates'].map((s) => fetch(`${API}/${s}/40`).then((r) => r.json())));
    const seen = new Set();
    res.forEach((r) => r.status === 'fulfilled' && (r.value.memes || []).forEach((m) => {
      const key = (m.title || '').toLowerCase().trim();
      if (m.nsfw || !isImg(m.url) || /\.gif/i.test(m.url) || seen.has(m.url) || seen.has(key)) return;
      seen.add(m.url); seen.add(key);
      out.push({ id: 'dt:' + m.url.split('/').pop(), name: m.title || 'Desi template', url: m.url, thumb: pickPreview(m.preview, m.url), boxes: 2, desi: true, pop: m.ups || 0 });
    }));
    return out;
  };

  const isImg = (u) => /\.(jpe?g|png|gif|webp)(\?|$)/i.test(u);
  const pickPreview = (p, url) => {
    if (!p || !p.length) return url;
    const m = p.find((x) => /width=640/.test(x)) || p.find((x) => /width=960/.test(x)) || p[p.length - 1];
    return m || url;
  };

  /* ---------- image proxy (adds CORS so we can download / share / remix) ---------- */
  M.proxy = (url, { gif = false, w } = {}) => {
    if (!url || url.startsWith('blob:') || url.startsWith('data:')) return url;
    if (/^https:\/\/(i\.imgflip\.com|api\.memegen\.link)\//.test(url)) return url; // already CORS-enabled
    let q = 'https://wsrv.nl/?url=' + encodeURIComponent(url.replace(/^https?:\/\//, ''));
    if (gif || /\.gif(\?|$)/i.test(url)) q += '&n=-1';
    else q += '&output=jpg&q=92';
    if (w) q += '&w=' + w;
    return q;
  };

  /* ---------- feed loader ---------- */
  class Feed {
    constructor(key, chip = 'all') {
      this.key = key;
      this.def = M.FEEDS[key];
      this.chip = chip;
      this.items = [];
      this.seen = new Set();
      this.cursor = 0;
      this.loading = false;
      this.fails = 0;
    }
    get subs() { return this.def.chips ? (this.def.chips[this.chip] || this.def.chips.all).subs : this.def.subs; }
    async more() {
      if (this.loading) return [];
      this.loading = true;
      const subs = this.subs;
      const n = Math.min(subs.length, this.key === 'top' ? 4 : 3);
      const pick = [];
      for (let i = 0; i < n; i++) pick.push(subs[(this.cursor + i) % subs.length]);
      this.cursor += n;
      const per = this.key === 'top' ? 40 : 25;
      const results = await Promise.allSettled(pick.map((s) => fetch(`${API}/${s}/${per}`).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))));
      let fresh = [];
      for (const r of results) {
        if (r.status !== 'fulfilled' || !r.value.memes) continue;
        for (const m of r.value.memes) {
          if (m.nsfw || !isImg(m.url) || this.seen.has(m.url)) continue; // never show nudity/gore
          this.seen.add(m.url);
          fresh.push({
            id: 'r:' + (m.postLink || m.url).split('/').pop(),
            kind: 'reddit',
            title: m.title || 'Meme',
            sub: m.subreddit,
            url: m.url,
            thumb: pickPreview(m.preview, m.url),
            ups: m.ups || 0,
            link: m.postLink,
            author: m.author,
            gif: /\.gif/i.test(m.url),
            adult: !!this.def.adult,
          });
        }
      }
      if (this.def.sort === 'ups') fresh.sort((a, b) => b.ups - a.ups);
      else fresh = M.shuffle(fresh);
      this.fails = fresh.length ? 0 : this.fails + 1;
      this.items.push(...fresh);
      this.loading = false;
      return fresh;
    }
  }
  M.Feed = Feed;

  /* ---------- templates (Imgflip top 100 + Memegen 255, cached for a day) ---------- */
  const BUILTIN = [
    { id: 'b:white', name: 'Blank — White', color: '#ffffff', w: 1080, h: 1080, builtin: true },
    { id: 'b:black', name: 'Blank — Black', color: '#000000', w: 1080, h: 1080, builtin: true },
    { id: 'b:story', name: 'Story 9:16', color: '#14141c', w: 1080, h: 1920, builtin: true },
    { id: 'b:grad', name: 'Gradient Pop', gradient: ['#ff3cac', '#784ba0', '#2b86c5'], w: 1080, h: 1080, builtin: true },
    { id: 'b:sun', name: 'Sunset Gradient', gradient: ['#ffb347', '#ff5f6d'], w: 1080, h: 1080, builtin: true },
    { id: 'b:twitter', name: 'Tweet-style Caption', color: '#ffffff', w: 1080, h: 600, builtin: true, layout: 'tweet' },
  ];
  M.templates = { list: [], loaded: false };
  M.loadTemplates = async (force) => {
    const cached = M.store.get('tpl', null);
    if (!force && cached && Date.now() - cached.t < 864e5 && cached.list.length) {
      M.templates.list = BUILTIN.concat(cached.list); M.templates.loaded = true; return M.templates.list;
    }
    const out = [];
    const seen = new Set();
    const add = (t) => { const k = M.norm(t.name).replace(/[^a-z0-9]/g, ''); if (!k || seen.has(k)) return; seen.add(k); out.push(t); };
    const [a, b] = await Promise.allSettled([
      fetch('https://api.imgflip.com/get_memes').then((r) => r.json()),
      fetch('https://api.memegen.link/templates/').then((r) => r.json()),
    ]);
    if (a.status === 'fulfilled' && a.value.success)
      a.value.data.memes.forEach((m) => add({ id: 'if:' + m.id, name: m.name, url: m.url, w: m.width, h: m.height, boxes: m.box_count, pop: m.captions || 0 }));
    if (b.status === 'fulfilled' && Array.isArray(b.value))
      b.value.forEach((m) => {
        const name = m.name || m.id.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
        add({ id: 'mg:' + m.id, name, url: m.blank, boxes: m.lines || 2, keywords: (m.keywords || []).join(' ') });
      });
    if (out.length) M.store.set('tpl', { t: Date.now(), list: out });
    M.templates.list = BUILTIN.concat(out.length ? out : cached?.list || []);
    M.templates.loaded = true;
    return M.templates.list;
  };

  /* ---------- sticker caption packs (original short phrases; rendered locally) ---------- */
  const pack = (s) => s.trim().split('\n').map((l) => { const m = l.trim().match(/^(.*?)\s*(\p{Extended_Pictographic}[\p{Extended_Pictographic}️‍]*)$/u); return m ? { text: m[1], emoji: m[2] } : { text: l.trim(), emoji: '😂' }; });
  M.STICKER_PACKS = {
    desi: { label: 'Desi', emoji: '🇮🇳', items: pack(`
      Bhai kya kar raha hai tu 😭
      Moye moye 🥲
      Ye toh hona hi tha 🤷
      Kuch bhi 🙄
      Bas kar pagle 😂
      Rulayega kya 🥹
      Mast hai bhai 🔥
      Main toh gaya 💀
      Aaj nahi kal 😴
      Paisa hi paisa 🤑
      Thoda sharam karo 😤
      Chal nikal 👋
      Bhai pe bharosa rakh 😎
      Ek number 👌
      Hawa tight 😰
      Jalwa hai hamara 😎
      Kya scene hai 👀
      Khatam tata bye bye 👋
      Shaadi kab hai? 💍
      Padhai kar le 📚
      Mummy aa gayi 😱
      Bill tu dega 💸
      Chai pe chalein? ☕
      Overacting ke paise kaat 😒
      Aise kaise 😳
      Dimag kharab 🤯
      Sab moh maya hai 🧘
      Zinda hai tu? 👻
      Kuch nahi ho sakta tera 🤦
      Arre bhai bhai bhai 🙌
      Sahi pakde hain 🎯
      Kaand ho gaya 💥
      Bhai sahab ye kya tha 😳
      Light le 😌
      Mera mann nahi hai 🫠
      Tension nahi lene ka 😎
      Kal se pakka 🤞
      Jugaad laga 🔧
      Pura din barbaad 🫠
      Sona hai mujhe 😴
      Bhook lagi hai 🍕
      Party kab hai? 🥳
      Haan bhai haan 🙂
      Nahi chahiye 🙅
      Jai ho 🙏
      Bhaukaal 😤
      Ghar pe sab theek? 🏠
      Ab kya hi bolun 😶
      Wah kya baat hai 👏
      Pakka? 🤨`) },
    filmy: { label: 'Filmy Dialogues', emoji: '🎬', items: pack(`
      Utha le re baba 🙏
      Ye Baburao ka style hai 😎
      Paisa hi paisa hoga 🤑
      Tera kya hoga Kaalia 😈
      Mogambo khush hua 😁
      Kitne aadmi the? 🔫
      Rishte mein toh hum tumhare baap lagte hain 😎
      Picture abhi baaki hai mere dost 🎬
      Bade bade deshon mein aisi chhoti chhoti baatein 🌍
      Mere paas maa hai 🥹
      Don ko pakadna namumkin hai 🕶️
      All is well 🙌
      Khamosh! 🤫
      Thappad se darr nahi lagta sahab 😬
      Main apni favourite hoon 💁
      Jhukega nahi 😤
      How's the josh? 🔥
      Ek chutki sindoor ki keemat 😭
      Ye dukh kaahe khatam nahi hota 😩
      Rasode mein kaun tha? 🍳
      Kehna kya chahte ho? 🤨
      Aap chronology samajhiye 🧐
      Hum toh aise hi hain 😌
      Ye toh bada toing hai 🤯
      Daru peeke dance 🕺
      Bhai ne bola karne ka toh karne ka 💪
      Shaana ban raha hai? 😏
      Mujhe toh sab pata hai 🧠
      Itni khushi mein mar na jaun 🥳
      Control Uday control 😤`) },
    tmkoc: { label: 'TMKOC', emoji: '📺', items: pack(`
      Ae Halo! 📞
      Hey Maa Mataji 🙏
      Tapu ke papa! 👨
      Babita ji 😍
      Bapuji ki jai ho 🙏
      Gokuldham ki jai ho 🏘️
      Jethalal ka dimag kharab 🤯
      Sundar, tu toh gaya 😤
      Iyer, tu beech mein mat bol 😒
      Popatlal ki shaadi kab? 💍
      Kya baat hai Jethiya 👏
      Society meeting kab hai? 📋
      Tapu sena zindabad 🚩
      Champak chacha naraaz 😤
      Dukaan pe chalte hain 🏪
      Mehta saab, kuch toh karo 🙏
      Abdul, soda dena 🥤
      Jethalal in trouble again 😰
      Daya, garba karo 💃
      Bhide ki scooter 🛵`) },
    wishes: { label: 'Wishes', emoji: '🎉', items: pack(`
      Suprabhat ☀️
      Shubh ratri 🌙
      Janamdin mubarak ho 🎂
      Dhanyavaad 🙏
      Maaf kar do yaar 🥺
      Teri yaad aa rahi hai 🥺
      Pyaar ❤️
      Raste mein hoon 🏃
      Abhi aaya 🚽
      Hahaha 😂
      Arey baap re 😱
      Pata nahi 🤷
      Badhai ho 🎉
      Jaldi theek ho jao 🤒
      Happy Diwali 🪔
      Happy Holi 🎨
      Eid Mubarak 🌙
      Merry Christmas 🎄
      Naya saal mubarak 🎆
      All the best 🍀
      Proud of you bhai 🥇
      Jhappi 🤗
      Namaste 🙏
      Ram Ram 🙏
      Sat Sri Akal 🙏
      Chalo bye 👋`) },
    spicy: { label: 'Spicy 18+', emoji: '🌶️', adult: true, items: pack(`
      Abe saale 😤
      Bakchodi band kar 🤐
      BC kya scene hai 🤬
      Teri toh 🤬
      Gaand phat gayi 😱
      Kamine 😏
      Harami 😈
      Ullu ka pattha 🦉
      Chal be 🖕
      Dimag ki dahi mat kar 🤬
      Chal hatt 😤
      Bhaad mein jaa 🔥
      Kutte kamine 🐕
      Tu toh gaya beta 💀
      Chup kar be 🤐
      Abe chomu 🤡
      Gadhe 🫏
      Nalla kahin ka 😴
      Saala kutta 🐕
      Bewakoof 🤦`) },
  };
  M.STICKER_STYLES = {
    outline: 'Outline',
    bubble: 'Bubble',
    neon: 'Neon',
    comic: 'Comic',
    pill: 'Pill',
  };

  /* emoji palette for the creator */
  M.EMOJI = {
    'Faces': '😂 🤣 😭 💀 😱 😳 🥲 🥹 😤 😡 🤬 🤡 🗿 😎 🤓 🧐 🤨 😏 😒 🙄 😬 🫠 😵‍💫 🤯 🥵 🥶 😈 👻 🤖 👽 😇 🥳 😴 🤤 🤢 🤮 🫡 🤫 🤭 🫣 😶 🙃 😌 😍 🥰 😘 🤩 😜 🤪 😐 😑 🫥 😮‍💨 🤥 😷 🤠 🥸 😺 🙈 🙉 🙊',
    'Hands': '👍 👎 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👋 🤚 🖐️ ✋ 👏 🙌 🫶 👐 🤲 🙏 💪 🦾 🖕 ✍️ 💅 🤳 👀 👁️ 👅 👄 🧠 🫀 🦷',
    'Hype': '🔥 💯 ✨ ⭐ 🌟 💥 💫 💢 💦 💨 🎉 🎊 🏆 🥇 👑 💎 💰 💸 🤑 📈 📉 🚀 ⚡ 🌈 ❤️ 💔 💖 🖤 💚 💙 💜 🧡 💛 🤍 ❓ ❗ ‼️ ⁉️ 🚫 ⛔ ✅ ❌ ⚠️ 🆗 🆒 🆕 🔞',
    'Things': '📱 💻 🎮 🕹️ 🎧 📸 🎥 📺 🔊 📢 📣 🎤 🎸 🥁 🎺 🪘 🏏 ⚽ 🏀 🎯 🎲 🧨 💣 🔫 🗡️ 🪓 🔨 🔧 🧲 💊 🩹 🧻 🚽 🛏️ 🪑 🚗 🏍️ ✈️ 🚀 🛸 ⏰ 💡 📚 📝 ✏️ 📌 🧸 🎁 🪔 🕯️ 💍',
    'Food': '🍕 🍔 🍟 🌭 🍿 🥤 🧋 ☕ 🍵 🍺 🍻 🥂 🍷 🍾 🍩 🍪 🎂 🍰 🧁 🍫 🍬 🍭 🍦 🍉 🍌 🍎 🍋 🥭 🌶️ 🧅 🧄 🥔 🍆 🍑 🥥 🍜 🍛 🍚 🍙 🥟',
    'Animals': '🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🐛 🦋 🐌 🐞 🐜 🕷️ 🦂 🐢 🐍 🦖 🐙 🦑 🦀 🐠 🐬 🐳 🦈 🐊 🐘 🦒 🐄 🐐 🐒',
    'Flags': '🇮🇳 🇺🇸 🇬🇧 🇵🇰 🇧🇩 🇳🇵 🇱🇰 🇦🇪 🇸🇦 🇯🇵 🇰🇷 🇨🇳 🇧🇷 🇲🇽 🇫🇷 🇩🇪 🇮🇹 🇪🇸 🇷🇺 🇨🇦 🇦🇺 🇳🇬 🇿🇦 🏳️‍🌈 🏴‍☠️ 🏁',
  };
})();
