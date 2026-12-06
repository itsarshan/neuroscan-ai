/* Service worker: makes NeuroScan AI work with no internet after the first visit.
   - On install it saves the app, the model weights and the samples (list in js/precache.js).
   - Requests for those files are answered from the cache first.
   - Bump NS_CACHE_VERSION in js/precache.js to ship an update; old caches are deleted on activate.
   - The optional /api/ask assistant is never cached and simply fails offline. */
importScripts('js/precache.js');
const CACHE = self.NS_CACHE_VERSION, FONT_CACHE = 'neuroscan-fonts';

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(self.NS_PRECACHE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('neuroscan-') && k !== CACHE && k !== FONT_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    if (url.pathname.includes('/api/')) return;                                   // online-only feature
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res;
    }).catch(() => req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {            // fonts: use the saved copy, refresh in the background
    e.respondWith(caches.open(FONT_CACHE).then(c => c.match(req).then(hit => { const net = fetch(req).then(res => { c.put(req, res.clone()); return res; }).catch(() => hit); return hit || net; })));
  }
});
