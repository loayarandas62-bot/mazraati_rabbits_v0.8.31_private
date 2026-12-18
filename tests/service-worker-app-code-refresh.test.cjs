'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const serviceWorker = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');

test('service worker cache namespace is advanced for the dev157 sync hotfix', () => {
  assert.match(serviceWorker, /CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}v197-dev157-sync-hotfix`/);
});

test('HTML and JavaScript use network-first with cached offline fallback', () => {
  const appCodeBranch = serviceWorker.indexOf('if (isAppCode)');
  assert.notEqual(appCodeBranch, -1, 'app-code fetch branch exists');

  const networkFetch = serviceWorker.indexOf('const response = await fetch(request)', appCodeBranch);
  const offlineFallback = serviceWorker.indexOf('const cached = await caches.match(request, { ignoreSearch: true })', appCodeBranch);

  assert.notEqual(networkFetch, -1, 'network fetch exists for app code');
  assert.notEqual(offlineFallback, -1, 'cached offline fallback exists for app code');
  assert.ok(networkFetch < offlineFallback, 'network is attempted before cached app code');
  assert.match(serviceWorker, /request\.mode === 'navigate'/);
  assert.match(serviceWorker, /\/\\\.\(\?:html\|js\)\$/);
});
