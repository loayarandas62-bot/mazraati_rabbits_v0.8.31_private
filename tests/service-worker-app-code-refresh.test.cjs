'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const serviceWorker = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');

test('Mohammad dev157 uses a fresh independent cache namespace', () => {
  assert.match(serviceWorker, /CACHE_NAME\\s*=\\s*`\\$\\{CACHE_PREFIX\\}v198-dev157-mohammad-sync-hotfix`/);
});

test('HTML and JavaScript refresh from network before offline cache fallback', () => {
  const appCodeBranch = serviceWorker.indexOf('if (isAppCode)');
  assert.notEqual(appCodeBranch, -1);
  const networkFetch = serviceWorker.indexOf('const response = await fetch(request)', appCodeBranch);
  const offlineFallback = serviceWorker.indexOf('const cached = await caches.match(request, { ignoreSearch: true })', appCodeBranch);
  assert.notEqual(networkFetch, -1);
  assert.notEqual(offlineFallback, -1);
  assert.ok(networkFetch < offlineFallback);
  assert.match(serviceWorker, /\\/\\.\\(\\?:html\\|js\\)\\$/);
});
