const CACHE_NAME = 'ohenro-connector-v2';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/app.js',
  './js/dataStore.js',
  './js/i18n.js',
  './data/sendatsu.csv',
  './data/users.csv',
  './data/road_info.csv',
  './data/bookings.csv',
  './data/temples.csv',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/icon.svg',
  './assets/images/sendatsu_01.svg',
  './assets/images/sendatsu_02.svg',
  './assets/images/sendatsu_03.svg',
  './assets/images/sendatsu_04.svg',
  './assets/images/sendatsu_05.svg',
  './assets/images/sendatsu_06.svg',
  './assets/images/sendatsu_07.svg',
  './assets/images/sendatsu_08.svg',
  './assets/images/sendatsu_09.svg',
  './assets/images/sendatsu_default.svg',
  './assets/images/road_rockfall.svg',
  './assets/images/road_ropeway.svg',
  './assets/images/road_flood.svg',
  './assets/images/road_osettai.svg',
  './assets/images/road_steps.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) {
    // External resources (Leaflet CDN, OpenStreetMap tiles): network first, fallback to cache if cached
    event.respondWith(
      fetch(event.request)
        .then((response) => response)
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Same-origin assets: Network-first with cache update & fallback
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});
