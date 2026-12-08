/* Pickle's Plan service worker.
   Bump VERSION on every deploy. Each version caches the whole app at once,
   so the page and its scripts always come from the same release. */
const VERSION = 'pp-v2';
const ASSETS = ['./', './index.html', './logic.js', './app.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Same-origin requests: serve from this version's cache, fall back to network.
   Updates arrive when the browser sees a changed sw.js; the new version is
   used the next time the app is opened. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.open(VERSION).then(c => c.match('./index.html'))
        .then(hit => hit || fetch(req))
    );
    return;
  }
  e.respondWith(
    caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }))
      .then(hit => hit || fetch(req))
  );
});
