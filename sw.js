const CACHE_NAME = 'pb2-coach-v3';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];
const CDN_ASSETS = [
  'https://cdn.tailwindcss.com/3.4.17',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
  'https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_ASSETS);
    // Best-effort cache for CDN scripts so app works offline in the gym
    await Promise.allSettled(CDN_ASSETS.map(url => cache.add(new Request(url, { mode: 'cors' }))));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)));
    self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = event.request.url;
  // Don't cache live Open Food Facts search queries
  if (url.includes('openfoodfacts.org') || url.includes('generativelanguage.googleapis.com')) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    if (cached) {
      // Refresh in background when online
      fetch(event.request).then(res => {
        if (res && res.ok) cache.put(event.request, res.clone());
      }).catch(() => {});
      return cached;
    }
    try {
      const res = await fetch(event.request);
      if (res && (res.ok || res.type === 'opaque')) {
        cache.put(event.request, res.clone());
      }
      return res;
    } catch (err) {
      if (event.request.mode === 'navigate') {
        return cache.match('./index.html');
      }
      return new Response('', { status: 503, statusText: 'Offline' });
    }
  })());
});
