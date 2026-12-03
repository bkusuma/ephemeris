/**
 * EPHEMERIS — Subpath-Aware Offline-First Service Worker for GitHub Pages
 * Resolves all precached paths relative to self.registration.scope so it functions identically
 * at https://<user>.github.io/ and https://<user>.github.io/<repo>/.
 */

const CACHE_NAME = 'ephemeris-static-v1';

const RELATIVE_ASSETS = [
  './',
  './index.html',
  './404.html',
  './manifest.webmanifest',
  './styles/tokens.css',
  './styles/base.css',
  './styles/layout.css',
  './styles/components.css',
  './src/main.js',
  './src/core/astronomy.js',
  './src/core/physics.js',
  './src/core/audio.js',
  './src/core/store.js',
  './src/data/solar-system.js',
  './src/data/stars.js',
  './src/data/constellations.js',
  './src/data/deep-sky.js',
  './src/data/observatories.js',
  './src/modules/orrery.js',
  './src/modules/planisphere.js',
  './src/modules/gravity-lab.js',
  './src/modules/ephemeris-almanac.js',
  './src/modules/field-journal.js',
  './src/modules/command-palette.js',
  './src/modules/static-ledger.js',
  './assets/icons/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/plates/celestial-sphere.webp',
  './assets/plates/lunar-disk.webp',
  './assets/plates/astrolabe-plate.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      const urls = RELATIVE_ASSETS.map((p) => new URL(p, self.registration.scope).href);
      return cache.addAll(urls);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Only cache same-origin requests within this GitHub Pages scope
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first with cached index.html fallback when offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(new URL('./index.html', self.registration.scope).href))
    );
    return;
  }

  // Static assets: stale-while-revalidate for instantaneous load + seamless updates
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(request, copy));
        }
        return res;
      }).catch(() => cached);

      return cached || networkFetch;
    })
  );
});
