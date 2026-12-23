/**
 * Service worker: what has been opened once loads at once, and without a connection.
 *   address with a version (?v=...): never changes, so from the cache; a newer version replaces the older one
 *   everything else (pages, manifest, wasm): from the network, the cache only when there is none
 */
'use strict';
const CACHE = 'cubetree-1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('cubetree-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));

async function keep(request, response) {
  if (!response.ok || response.type !== 'basic') return;
  const cache = await caches.open(CACHE);
  try {
    if (new URL(request.url).searchParams.has('v')) {
      for (const old of await cache.keys(request, { ignoreSearch: true })) if (old.url !== request.url) await cache.delete(old);
    }
    await cache.put(request, response);
  } catch (e) { /* storage full: not kept */ }
}

self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('range')) return;
  const versioned = url.searchParams.has('v');
  e.respondWith((async () => {
    if (versioned) {
      const hit = await caches.match(request, { cacheName: CACHE });
      if (hit) return hit;
    }
    try {
      const response = await fetch(request);
      e.waitUntil(keep(request, response.clone()));
      return response;
    } catch (err) {
      const hit = await caches.match(request, { cacheName: CACHE, ignoreSearch: request.mode === 'navigate' });
      if (hit) return hit;
      throw err;
    }
  })());
});
