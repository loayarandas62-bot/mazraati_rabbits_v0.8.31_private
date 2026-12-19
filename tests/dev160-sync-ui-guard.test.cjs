'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const sw=fs.readFileSync('sw.js','utf8');
const syncAssets=fs.readFileSync('scripts/sync-www.cjs','utf8');
const guard=fs.readFileSync('sync-ui-guard.js','utf8');

test('dev160 sync controls mark their primary handlers before the fallback guard loads',()=>{
  assert.ok(app.includes("button.dataset.syncHandlerBound='true'"));
  assert.ok(app.includes('globalThis.__mazraatiSharedSyncClient=sharedSyncClient'));
  assert.ok(guard.includes('const sync=root.__mazraatiSharedSyncClient;if(!sync)'));
  assert.doesNotMatch(guard,/root\.MazraatiSharedSync\.create\(root\.localStorage\)/);
  assert.ok(html.includes('sync-ui-guard.js?v=0.8.47-dev.161-sexfix2') || html.includes('sync-ui-guard.js?v=0.8.48-dev.161-sexfix2-sexfix2'));
});

test('dev160 sync fallback is packaged and cached for Android',()=>{
  assert.ok(syncAssets.includes("'sync-ui-guard.js'"));
  assert.ok(sw.includes("'./sync-ui-guard.js'"));
});

test('dev160 fallback delegates clicks for all four sync controls',()=>{
  assert.ok(guard.includes("addEventListener('click'"));
  assert.ok(guard.includes('event.stopImmediatePropagation()'));
  assert.ok(guard.includes('},true)'));
  for(const id of ['sharedSyncConnectBtn','sharedSyncTestBtn','sharedSyncPreviewBtn','sharedSyncNowBtn']) assert.ok(guard.includes(id));
});
