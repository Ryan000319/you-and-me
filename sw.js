const CACHE_NAME = 'you-and-me-shell-v9';
const MAX_CACHE_ENTRIES = 80;
const SCOPE_BASE = new URL('./', self.location.href);

function resolveScoped(relPath) {
  return new URL(relPath, SCOPE_BASE).toString();
}

const APP_SHELL = [
  resolveScoped('./'),
  resolveScoped('manifest.webmanifest'),
  resolveScoped('images/icon-192.png'),
  resolveScoped('images/icon-512.png'),
  resolveScoped('images/date-seal.png'),
];
const APP_SHELL_SET = new Set(APP_SHELL);
const SHELL_ROOT_URL = resolveScoped('./');

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;

    const removable = keys.filter((req) => !APP_SHELL_SET.has(req.url));
    const excess = keys.length - maxEntries;
    const toDelete = removable.slice(0, excess);
    await Promise.all(toDelete.map((req) => cache.delete(req)));
  } catch {
    // Ignore transient CacheStorage errors on iOS Safari
  }
}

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
  if (url.pathname.includes('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(SHELL_ROOT_URL, copy)).catch(() => {});
          return response;
        })
        .catch(() => caches.match(SHELL_ROOT_URL))
    );
    return;
  }

  const isAssetPath = url.pathname.includes('/assets/');
  event.respondWith(
    caches.match(request).then((cached) => {
      const cachedType = cached?.headers?.get('content-type') || '';
      const validCached = cached && !(isAssetPath && cachedType.includes('text/html'));
      if (validCached) return cached;
      return fetch(request)
        .then((response) => {
          const respType = response?.headers?.get('content-type') || '';
          const isHtmlForAsset = isAssetPath && respType.includes('text/html');
          if (response && response.status === 200 && response.type === 'basic' && !isHtmlForAsset) {
            const copy = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .then(() => trimCache(CACHE_NAME, MAX_CACHE_ENTRIES))
              .catch(() => {});
          }
          return response;
        })
        .catch(() => cached);
    })
  );
});
