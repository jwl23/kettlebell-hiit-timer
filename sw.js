// Offline support. App files are network-first (so a new deploy shows up on
// the next load) with the cache as the offline fallback. Google Fonts are
// cache-first since their URLs are versioned.

const VERSION = 'v7';
const APP_CACHE = `kbhiit-app-${VERSION}`;
const FONT_CACHE = 'kbhiit-fonts';

const APP_FILES = [
  './',
  './index.html',
  './css/app.css',
  './js/app.js',
  './js/audio.js',
  './js/model.js',
  './js/player.js',
  './js/wakelock.js',
  './js/workouts.js',
  './js/type.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Lato:ital,wght@0,400;0,700;1,400&family=Figtree:wght@400;600&family=DM+Sans:opsz,wght@9..40,400;9..40,600&family=Source+Sans+3:wght@400;600&family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=IM+Fell+French+Canon&family=IM+Fell+English&family=IM+Fell+Double+Pica&family=IM+Fell+Great+Primer&family=IM+Fell+DW+Pica&display=swap';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const app = await caches.open(APP_CACHE);
      // cache: 'reload' skips the browser's HTTP cache, which GitHub Pages
      // fills for 10 minutes, so a new version never precaches old files.
      await app.addAll(APP_FILES.map((u) => new Request(u, { cache: 'reload' })));
      // Best effort: pre-cache the fonts so the first offline run looks right.
      try {
        const fonts = await caches.open(FONT_CACHE);
        const res = await fetch(FONT_CSS);
        if (res.ok) {
          const css = await res.clone().text();
          await fonts.put(FONT_CSS, res);
          // Only the default fonts' latin files: the rest are cached the first
          // time they are used (cache-first, below), so pre-caching stays small.
          const DEFAULT_FAMILIES = ['Lato', 'IM Fell French Canon'];
          const urls = [...css.matchAll(/\/\* latin \*\/\s*@font-face\s*{([^}]*)}/g)]
            .filter((m) => DEFAULT_FAMILIES.some((f) => m[1].includes(`'${f}'`)))
            .map((m) => m[1].match(/url\((https:[^)]+)\)/)?.[1])
            .filter(Boolean);
          await Promise.all(urls.map((u) => fetch(u, { mode: 'cors' }).then((r) => r.ok && fonts.put(u, r)).catch(() => {})));
        }
      } catch {}
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('kbhiit-app-') && k !== APP_CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(FONT_CACHE);
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      })(),
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(APP_CACHE);
      try {
        // 'no-cache' revalidates with GitHub (cheap 304 when unchanged)
        // instead of trusting its max-age=600, so a deploy shows on the next load.
        const res = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        return (await cache.match(req, { ignoreSearch: true })) ||
          (req.mode === 'navigate' ? await cache.match('./index.html') : Response.error());
      }
    })(),
  );
});
