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
  assert.match(app,/button\\.dataset\\.syncHandlerBound='true'/);
  assert.match(html,/<script src="sync-ui-guard\\.js\\?v=0\\.8\\.(?:47|48)-dev\\.160"><\\/script>/);
});

test('dev160 sync fallback is packaged and cached for Android',()=>{
  assert.match(syncAssets,/'sync-ui-guard\\.js'/);
  assert.match(sw,/'\\.\\/sync-ui-guard\\.js'/);
});

test('dev160 fallback delegates clicks for all four sync controls',()=>{
  assert.match(guard,/addEventListener\\('click',[\\s\\S]*?\\},true\\)/);
  assert.match(guard,/event\\.stopImmediatePropagation\\(\\)/);
  for(const id of ['sharedSyncConnectBtn','sharedSyncTestBtn','sharedSyncPreviewBtn','sharedSyncNowBtn']) assert.ok(guard.includes(id));
});
