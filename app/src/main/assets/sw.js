const CACHE_NAME = 'thronearz-pwa-v1';
const CORE_SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './web-ai-config.js',
  './update-notice-modal.js',
  './app-core.js',
  './history-manager.js',
  './brand-logo.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          CORE_SHELL_ASSETS.map((assetUrl) =>
            fetch(new Request(assetUrl, { cache: 'reload' }))
              .then((response) => {
                if (response && response.ok && response.type === 'basic') {
                  return cache.put(assetUrl, response.clone());
                }
                return null;
              })
              .catch(() => null)
          )
        )
      )
      .catch(() => null)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('thronearz-pwa-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .catch(() => null)
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Only handle same-origin HTTP(S) GET requests; let external APIs/CDNs/APK downloads go direct.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.toLowerCase().endsWith('.apk')) return;
  if (req.headers && req.headers.get('range')) return;

  // Skip host redirect / anti-bot query parameter requests like ?i=1 so browser handles them directly.
  if (url.searchParams.has('i')) return;

  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.ok && networkRes.type === 'basic') {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return networkRes;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return caches.match('./index.html', { ignoreSearch: true }) || caches.match('./', { ignoreSearch: true });
          }
          return Response.error();
        })
      )
  );
});
