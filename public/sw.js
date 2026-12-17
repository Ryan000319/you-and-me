const CACHE_NAME = 'you-and-me-shell-v4';
const APP_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/images/brand-emblem.png',
  '/images/date-seal.png',
  '/images/foods/matcha.jpg',
  '/images/foods/ramen.jpg',
  '/images/foods/pasta.jpg',
  '/images/foods/bistro.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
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
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const cachedType = cached?.headers?.get('content-type') || '';
      const validCached =
        cached && !(url.pathname.startsWith('/assets/') && cachedType.includes('text/html'));
      if (validCached) return cached;
      return fetch(request)
        .then((response) => {
          const respType = response?.headers?.get('content-type') || '';
          const isHtmlForAsset =
            url.pathname.startsWith('/assets/') && respType.includes('text/html');
          if (response && response.status === 200 && response.type === 'basic' && !isHtmlForAsset) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => cached);
    })
  );
});
