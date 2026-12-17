'use strict';

// Keep this cache namespace specific to Mazraati; never delete another app's caches.
// dev153 cache refresh
const CACHE_PREFIX = 'mazraati-rabbits-';
const CACHE_NAME = `${CACHE_PREFIX}v195-dev153-loay-real-only`;
// dev145 assistant update: reinstall changed app assets.
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js','./shared-sync.js',
  './data-mode.js',