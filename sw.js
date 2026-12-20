const CACHE_NAME = 'garage-pro-v37';
const ASSETS = [
  './',
  './index.html',
  './privacy.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './css/style.css',
  './data/brands.js',
  './data/brand-logos.js',
  './data/georgia-districts.js',
  './data/stations.json',
  './data/ev-stations.json',
  './data/cameras.json',
  './data/cars/sedan.jpg',
  './data/cars/crossover.jpg',
  './data/cars/suv.jpg',
  './data/cars/hatchback.jpg',
  './data/cars/coupe.jpg',
  './data/cars/ev_fastback.jpg',
  './data/cars/minivan.jpg',
  './data/cars/pickup.jpg',
  './data/obd.js',
  './data/guide.js',
  './data/prices.json',
  './data/version.json',
  './js/icons.js',
  './js/i18n.js',
  './js/prices-config.js',
  './js/utils.js',
  './js/vin.js',
  './js/storage.js',
  './js/gps.js',
  './js/charts.js',
  './js/prices.js',
  './js/radar.js',
  './js/updater.js',
  './js/pdf.js',
  './js/qrcode.min.js',
  './js/qr-card.js',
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

  // Never intercept cross-origin requests (remote prices.json, version.json, or NHTSA VIN API)
  if (url.origin !== self.location.origin) {
    return;
  }

  // Keep Network-First strictly for live daily prices and version checks
  const isNetworkFirst = /\/data\/(prices|version)\.json$/i.test(url.pathname);
  if (isNetworkFirst) {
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
          caches.match(event.request, { ignoreSearch: true }).then((cached) =>
            cached || new Response('', { status: 503, statusText: 'Offline' })
          )
        )
    );
    return;
  }

  // Stale-While-Revalidate for static HTML/CSS/JS assets and data/stations.json / data/ev-stations.json
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(event.request, { ignoreSearch: true }).then((cached) => {
        const networkPromise = fetch(event.request)
          .then((res) => {
            if (res && res.ok) {
              cache.put(event.request, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        return networkPromise.then((netRes) => {
          if (netRes) return netRes;
          if (event.request.mode === 'navigate') {
            return cache.match('./index.html');
          }
          return new Response('', { status: 503, statusText: 'Offline' });
        });
      })
    )
  );
});
