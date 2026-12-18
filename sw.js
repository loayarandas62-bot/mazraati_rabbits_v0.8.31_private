'use strict';

// Keep this cache namespace specific to Mazraati; never delete another app's caches.
const CACHE_PREFIX = 'mazraati-rabbits-';
const CACHE_NAME = `${CACHE_PREFIX}v197-dev157-sync-hotfix`;
// dev145 assistant update: reinstall changed app assets.
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js','./shared-sync.js',
  './data-mode.js',
  './real-herd-seed.js',
  './voice-bridge.js',
  './floot-migration.js',
  './manifest.webmanifest',
  './icons/loay-palestine-rabbit.svg',
  './test-data/herd-50-demo.json',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    // Always check the network first for the app document and executable code.
    // The previous cache-first policy could keep serving an older app.js/shared-sync.js
    // even when index.html requested a newer query-string version.
    const isAppCode = request.mode === 'navigate' || /\\.(?:html|js)$/.test(url.pathname);

    if (isAppCode) {
      try {
        const response = await fetch(request);
        if (response && response.ok && response.type === 'basic') {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        if (request.mode === 'navigate') {
          const shell = await caches.match('./index.html');
          if (shell) return shell;
        }
        return new Response('غير متصل بالإنترنت. هذا المورد غير محفوظ على الجهاز.', {
          status: 503,
          statusText: 'Offline',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    }

    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      return new Response('غير متصل بالإنترنت. هذا المورد غير محفوظ على الجهاز.', {
        status: 503,
        statusText: 'Offline',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
