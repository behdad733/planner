const CACHE_NAME = 'behdad-planner-v7.0.0';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './Behdad_Vault.json',
  './icon-192.png',
  './icon-512.png',
  './css/theme.css?v=7.0.0',
  './css/components.css?v=7.0.0',
  './js/core.js?v=7.0.0',
  './js/icons.js?v=7.0.0',
  './js/dict.js?v=7.0.0',
  './js/sync.js?v=7.0.0',
  './js/study.js?v=7.0.0',
  './js/workout.js?v=7.0.0',
  './js/planner.js?v=7.0.0',
  './js/ui.js?v=7.0.0',
  './js/app.js?v=7.0.0'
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

  // Network-First with 2s timeout for app launches (instant updates online, fast offline fallback!)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetchWithTimeout(event.request, 2000)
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

  // Cache-First with exact URL match first (keeps versioned ?v=7.0.0 modules in sync), then ignoreSearch fallback
  event.respondWith(
    caches.match(event.request).then((exactCached) =>
      exactCached || caches.match(event.request, { ignoreSearch: true })
    ).then((cached) => {
      const netFetch = fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
          }
          return res;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(netFetch);
        return cached;
      }
      return netFetch.then(
        (res) => res || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
      );
    })
  );
});
