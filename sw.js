const CACHE_NAME = 'garage-pro-v10';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './css/style.css',
  './data/brands.js',
  './data/obd.js',
  './data/prices.json',
  './data/version.json',
  './js/prices-config.js',
  './js/utils.js',
  './js/vin.js',
  './js/storage.js',
  './js/gps.js',
  './js/charts.js',
  './js/prices.js',
  './js/updater.js',
  './js/pdf.js',
  './js/wizard.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Never intercept cross-origin requests (remote prices.json or future map tiles)
  if (url.origin !== self.location.origin) {
    return;
  }

  // Network-first with automatic cache update & instant offline fallback:
  // guarantees HTML/JS/CSS and prices.json always stay in sync when online,
  // while remaining 100% functional offline!
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(event.request, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('', { status: 503, statusText: 'Offline' });
        })
      )
  );
});
