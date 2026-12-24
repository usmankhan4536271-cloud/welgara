// Welgara service worker — v263 full-audit, cache-first shell.
// Shell loads from cache instantly, refreshes from network behind it. Old caches are cleared.
const CACHE = 'welgara-v298';
const GIFT_CACHE = 'welgara-giftfx-v1'; /* gift animations, version badalne par bhi rahen */
const SHELL = ['./index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon.png', './welgara-coin.webp'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then(async (c) => {
        /* wg263: har asset alag try/catch — ek missing file poora
           precache (aur nayi version) nahi rokegi. */
        for (const u of SHELL) {
          try { await c.add(new Request(u, { cache: 'reload' })); }
          catch (err) { /* asset reh gaya, baaki shell phir bhi tayyar */ }
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== GIFT_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  /* v272: gift animation (R2 videos.welgara.com/gifts/*.webm) cache-first,
     taake slow internet par gift atakay nahi. Range request seedha network.
     File badlo to naya naam/URL rakho, warna purani cache chalegi. */
  if (url.hostname === 'videos.welgara.com' &&
      url.pathname.startsWith('/gifts/') &&
      /\.(webm|mp4|mov)$/i.test(url.pathname) &&
      !e.request.headers.has('range')) {
    e.respondWith(
      caches.open(GIFT_CACHE).then(async (c) => {
        const hit = await c.match(e.request);
        if (hit) return hit;
        const res = await fetch(e.request);
        if (res.ok) c.put(e.request, res.clone());
        return res;
      })
    );
    return;
  }
  if (url.origin !== self.location.origin) return; /* videos.welgara.com waghera seedha network */
  if (url.pathname.startsWith('/api/')) return; /* API responses are never cached */
  if (e.request.headers.has('range') || e.request.destination === 'video' ||
      e.request.destination === 'audio' || /\.(mp4|webm|mov|m4v|mp3|m4a)$/i.test(url.pathname)) return; /* media/range kabhi cache nahi */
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
        return net.catch(() => hit); /* wg277: navigation network-first,
           warna deploy ke baad pehli reopen purana shell deti thi */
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
