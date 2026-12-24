'use strict';

// Keep this cache namespace specific to Mazraati; never delete another app's caches.
const CACHE_PREFIX = 'mazraati-rabbits-';
// dev160: refresh cache for rabbit-only cage transfers and visible weaning fields.
const CACHE_NAME = `${CACHE_PREFIX}v217-dev160-independent-birth-weaning-cage-fix`;
// dev160 Gemini assistant update: reinstall changed app assets.
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js','./shared-sync.js','./sync-ui-guard.js',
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

  const isAppCode = request.mode === 'navigate' || /\\.(?:html|js)$/.test(url.pathname);
  event.respondWith((async () => {
    // App HTML/JS must prefer the APK's current bundled files; stale cached code can hide new UI.
    if (!isAppCode) {
      const cached = await caches.match(request, { ignoreSearch: true });
      if (cached) return cached;
    }

    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      if (isAppCode) {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
      }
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
  })());
});
