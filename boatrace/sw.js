/**
 * sw.js (v2.3 - GitHub Pages サブディレクトリ公開対応)
 * Service Worker（Cache-First 完全オフライン配信）
 */

const CACHE_NAME = 'boatrace-pwa-v2.6';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './app.js',
  './core/combinations.js',
  './core/shorthand.js',
  './core/allocator.js',
  './core/ledger.js',
  './core/storage.js',
  './ui/styles.css',
  './ui/motion.js',
  './ui/header.js',
  './ui/commentaryCard.js',
  './ui/marksheet.js',
  './ui/ticketList.js',
  './ui/resultPanel.js',
  './ui/ledgerView.js',
  './ui/bottomNav.js',
  './ui/modal.js',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (!request.url.startsWith(self.registration.scope)) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(request)
        .then((response) => {
          if (
            response &&
            response.status === 200 &&
            (response.type === 'basic' || response.type === 'cors')
          ) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        });
    })
  );
});
