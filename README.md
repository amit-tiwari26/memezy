# 😂 MEMEZY — मीम जी

**Desi memes ka adda.** A free, open-source meme app with a liquid-glass look: browse fresh Hindi, Bollywood, TMKOC and cricket memes, make your own, add meme sounds, and send them straight to WhatsApp, Instagram, Snapchat and Facebook.

Works in any browser and installs like an app on Android, iPhone, Windows and Mac (PWA). No sign-up, no ads, no tracking.

## ⬇️ Download

| Device | How |
|---|---|
| 🤖 **Android** | [**Download MEMEZY.apk**](https://github.com/amit-tiwari26/memezy/releases/latest/download/MEMEZY.apk) → open it → allow “Install unknown apps” for Chrome/Files → Install |
| 💻 **Windows / Mac** | Open [the web app](https://amit-tiwari26.github.io/memezy/) in Chrome or Edge → click the install icon in the address bar |
| 🍎 **iPhone / iPad** | Open [the web app](https://amit-tiwari26.github.io/memezy/) in Safari → Share → “Add to Home Screen” |
| 🌐 **Any browser** | Just use it: https://amit-tiwari26.github.io/memezy/ |

All versions: [Releases](https://github.com/amit-tiwari26/memezy/releases).
The Android app sends memes straight to WhatsApp, Instagram, Snapchat, Facebook and Telegram, and saves them to your gallery (Pictures/MEMEZY).

## Features

**Memes feed**
- Sections: 🔥 Trending · 🏆 Top Rated · 😈 Below the Belt · 🌶️ 18+ (age-gated)
- Desi categories: Sab Desi, Hindi, Bollywood, TMKOC & Serials, Hollywood, Cricket, Desi Life, Desi Templates
- Endless scroll, search, favourites, full-screen viewer with swipe
- NSFW posts are always filtered out. The 18+ section is adult *language* and dark humour only — never nudity.

**Create mode** (the toggle in the top bar)
- 350+ templates: live Desi templates, classic formats, blank/story/tweet canvases, or your own photo
- Text styles (Classic, Caption, Subtitle, Label, Comic, Neon), 7 fonts, colours, outline, box, glow
- Emojis, stickers, images, freehand drawing, filters (deep-fry, vintage, B&W…), caption bar
- Drag, pinch, rotate, snap guides, layers, undo/redo
- Add a meme sound → exports as an **MP4 video meme** with animation (punch, shake, zoom…)

**Sounds** — 37 meme sound effects (airhorn, bruh-style boom, sad trombone, dhol, ba-dum-tss…), record your own voice, upload your own clips, send any sound as a video.

**Stickers** — Desi, Filmy Dialogues, TMKOC, Wishes and Spicy 18+ packs in 5 styles; exported as 512×512 WebP, ready for WhatsApp sticker apps.

**Share** — WhatsApp, Instagram, Snapchat, Facebook, Telegram, X, system share, download, copy image, copy link, remix.

**Make it yours** — 10 themes (Glass, Dark, Light, Orange, Halloween, Anime, Meme/Comic, Matrix, Ocean, Desi), accent colours, icon styles, backgrounds, glass blur/tint/corner radius, navigation layout, card layout, fonts, motion and haptics.

## Run it locally

No build step. Any static server works:

```bash
cd memezy
python3 -m http.server 8080
```

Open http://localhost:8080.

## Publish free on GitHub Pages

1. Create a new public repository on GitHub, e.g. `memezy`.
2. Upload everything inside this `memezy` folder to the repository root (or `git push` it).
3. In the repository go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
4. After a minute your app is live at `https://<your-username>.github.io/memezy/`. Share that link — people can open it and tap **Install** (Settings → Install app) or "Add to Home Screen".

When you push an update, bump `VERSION` in `sw.js` so installed copies refresh.

## Where the content comes from

- **Live memes:** public Reddit communities, fetched through the open-source [meme-api](https://github.com/D3vd/Meme_Api). Images are streamed from their original host and belong to their creators.
- **Templates:** [Imgflip API](https://imgflip.com/api) and [Memegen](https://memegen.link) (open source), plus Desi template communities.
- **Image proxy for download/share:** [wsrv.nl](https://wsrv.nl) (open source).
- **Sounds:** synthesized in the browser with the Web Audio API — no copyrighted clips are bundled.
- **Fonts:** Google Fonts (Anton, Bangers, Nunito, Permanent Marker).

If you are a creator and want a post removed, report it on its original Reddit post; MEMEZY only shows what is publicly available there.

## Project structure

```
index.html            app shell
css/app.css           liquid-glass design system and themes
js/core.js            helpers, storage, themes, settings
js/ui.js              sheets, toggles, sliders, segmented controls
js/sources.js         meme feeds, templates, sticker packs, emoji
js/sounds.js          synthesized meme sounds, recorder
js/share.js           export, video recording, share sheet
js/editor.js          the meme creator
js/app.js             screens and navigation
sw.js                 offline cache
manifest.webmanifest  install info
```

## License

[MIT](LICENSE) — free to use, change and share.
