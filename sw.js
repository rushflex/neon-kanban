/* ==========================================================================
   Neon Kanban — service worker
   Uygulama kabuğunu önbelleğe alır; çevrimdışıyken panoyu açar.
   ========================================================================== */
'use strict';

const CACHE_NAME = 'neon-kanban-v1.0.0';
const APP_SHELL = [
  './',
  './index.html',
  './assets/css/style.css',
  './assets/js/store.js',
  './assets/js/app.js',
  './manifest.webmanifest',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('neon-kanban-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Yalnızca kendi kaynağımızdaki isteklerle ilgilen; fontlar gibi dış istekler doğrudan ağa gider.
  if (url.origin !== self.location.origin) return;

  // Sayfa gezinmeleri: önce ağ, olmazsa önbellekteki kabuk
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  // Diğer aynı kaynak istekleri: önce önbellek, yoksa ağ (ve önbelleğe ekle)
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      });
    })
  );
});
