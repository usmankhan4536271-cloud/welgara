// Welgara service worker — v248 video pause, cache-first shell.
// Shell loads from cache instantly, refreshes from network behind it. Old caches are cleared.
const CACHE = 'welgara-v250';
const SHELL = ['./index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon.png', './welgara-coin.webp'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; /* API responses are never cached */
  if (e.request.mode === 'navigate' &&
      (url.pathname === '/' || url.pathname === '/index.html')) {
    /* v245: sirf app shell ( / aur /index.html ) cache se khulta hai.
       /terms.html, /privacy.html jaisay asal page network se aayen ge,
       warna un par bhi app khul jata tha.
       Shell opens from cache instantly and refreshes from network behind it.
       A new version is already fresh from the install precache reload. */
    e.respondWith(
      caches.match('./index.html').then((hit) => {
        const net = fetch(e.request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('./index.html', copy));
          }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then((hit) => {
      const net = fetch(e.request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
