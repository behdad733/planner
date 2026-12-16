const CACHE_NAME = 'behdad-planner-v7.1.0a';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './Behdad_Vault.json',
  './icon-192.png',
  './icon-512.png',
  './css/theme.css?v=7.1.0',
  './css/components.css?v=7.1.0a',
  './js/core.js?v=7.1.0',
  './js/icons.js?v=7.1.0',
  './js/dict.js?v=7.1.0',
  './js/sync.js?v=7.1.0',
  './js/study.js?v=7.1.0a',
  './js/workout.js?v=7.1.0',
  './js/planner.js?v=7.1.0',
  './js/ui.js?v=7.1.0',
  './js/app.js?v=7.1.0'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        ASSETS.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((res) => {
              if (res && res.ok) return cache.put(url, res);
            })
            .catch(() => {})
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(request).then(
      (res) => { clearTimeout(timer); resolve(res); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.protocol !== 'http:' && reqUrl.protocol !== 'https:') return;
  if (reqUrl.origin !== self.location.origin) return;

  // Network-First with 4.5s timeout for app launches (reliable on mobile networks, fast offline fallback)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetchWithTimeout(new Request(event.request, { cache: 'no-cache' }), 4500)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((c) => c.put('./index.html', clone)));
            return res;
          }
          return caches.match('./index.html', { ignoreSearch: true }).then((c) => c || res);
        })
        .catch(() =>
          caches.match('./index.html', { ignoreSearch: true }).then(
            (cached) => cached || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
          )
        )
    );
    return;
  }

  // Exact-version Cache-First: if exact ?v=X.Y.Z is cached, serve it;
  // otherwise FETCH FROM NETWORK FIRST (never serve stale version via ignoreSearch while online!),
  // and only fall back to ignoreSearch if offline.
  event.respondWith(
    caches.match(event.request).then((exactCached) => {
      if (exactCached) return exactCached;
      return fetch(new Request(event.request, { cache: 'no-cache' }))
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)));
          }
          return res;
        })
        .catch(() =>
          caches.match(event.request, { ignoreSearch: true }).then(
            (fallback) => fallback || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
          )
        );
    })
  );
});
