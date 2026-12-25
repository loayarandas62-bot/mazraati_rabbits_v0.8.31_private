'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const serviceWorker = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');

test('dev160 uses a fresh independent cache namespace', () => {
  assert.ok(serviceWorker.includes('v216-dev160-visible-ui-fix'));
});

test('HTML, CSS, and JavaScript refresh from network before offline cache fallback', () => {
  assert.match(serviceWorker, /const isAppCode = request\.mode[\s\S]*?html\|js\|css/);
  const networkFetch = serviceWorker.indexOf('const response = await fetch(request)');
  assert.notEqual(networkFetch, -1);
  const offlineFallback = serviceWorker.indexOf(
    'const cached = await caches.match(request, { ignoreSearch: true })',
    networkFetch
  );
  assert.notEqual(offlineFallback, -1);
  assert.ok(networkFetch < offlineFallback);
});
