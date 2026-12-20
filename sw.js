/* MEMEZY service worker — app shell offline, images cached as you browse */
const VERSION = 'memezy-v4';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/core.js', './js/ui.js', './js/sources.js', './js/sounds.js', './js/share.js', './js/editor.js', './js/app.js',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
];
const IMG_CACHE = 'memezy-img';
const IMG_LIMIT = 300;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== IMG_CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trim() {
  const c = await caches.open(IMG_CACHE);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - IMG_LIMIT; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // own files: network first (so updates land), fall back to cache offline
  if (url.origin === location.origin) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); return res; }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))));
    return;
  }
  // fonts + images: cache first
  if (/fonts\.(googleapis|gstatic)\.com|wsrv\.nl|i\.imgflip\.com|api\.memegen\.link\/images|preview\.redd\.it|i\.redd\.it/.test(url.host + url.pathname)) {
    e.respondWith(caches.open(IMG_CACHE).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') { c.put(req, res.clone()); trim(); }
        return res;
      } catch (err) { return hit || Response.error(); }
    }));
  }
});
