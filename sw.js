/* Service worker: makes NeuroScan AI installable and lets it work with no internet after the first visit.
   - On install it saves the app, the model weights, the inference engine, the samples and the icons (list in js/precache.js).
   - Those files are answered from the saved copy first. Every page address (/analyze, /team…) is answered with the saved index.html.
   - To ship an update, change NS_CACHE_VERSION in js/precache.js. The browser notices, saves the new files beside the old ones,
     switches over, deletes the old copy and the open page offers "refresh now". Nothing is half-updated.
   Never saved: anything under /api/ (Nora's online answers, voice clips, tokens), requests that are not GET, and anything a visitor
   opens from their own device. An uploaded scan is read by the page itself and never passes through here. */
importScripts('js/precache.js');
const CACHE = self.NS_CACHE_VERSION, FONT_CACHE = 'neuroscan-fonts';
const ROUTES = ['/', '/analyze', '/research', '/technology', '/about', '/team', '/privacy'];

self.addEventListener('install', e => {
  /* cache: 'reload' asks the network for each file, so a new version never saves stale copies from the browser's own cache */
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(self.NS_PRECACHE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('neuroscan-') && k !== CACHE && k !== FONT_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    if (url.pathname.includes('/api/')) return;                                   // online-only feature
    if (req.mode === 'navigate' && ROUTES.includes(url.pathname.replace(/\/+$/, '') || '/')) {      // every page address is the same file: answer from the saved copy, also offline
      return e.respondWith(caches.match('index.html').then(hit => hit || fetch('index.html')).catch(() => fetch(req)));
    }
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok && res.type === 'basic' && !url.search) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res;      // plain site files only
    }).catch(() => req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {            // fonts: use the saved copy, refresh in the background
    e.respondWith(caches.open(FONT_CACHE).then(c => c.match(req).then(hit => { const net = fetch(req).then(res => { c.put(req, res.clone()); return res; }).catch(() => hit); return hit || net; })));
  }
});
