'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const sw=fs.readFileSync('sw.js','utf8');
const syncScript=fs.readFileSync('scripts/sync-www.cjs','utf8');
const mode=fs.readFileSync('data-mode.js','utf8');
const seed=fs.readFileSync('real-herd-seed.js','utf8');
const cap=JSON.parse(fs.readFileSync('capacitor.config.json','utf8'));
test('preview APK has a distinct Android application identity',()=>{
 assert.equal(cap.appId,'com.mazraati.rabbits.loay.preview');
 assert.notEqual(cap.appId,'com.mazraati.rabbits.loay');
});
test('preview uses a unique local registry and seed namespace',()=>{
 assert.match(mode,/mazraati_loay_preview_registry_v1/);
 assert.match(seed,/const KEY='mazraati_loay_preview_registry_v1'/);
 assert.match(seed,/mazraati_loay_preview_backups_v1/);
 assert.match(app,/const KEY=REAL_DATA_KEY/);
 assert.match(app,/mazraati_loay_preview_rabbits_backups_v1/);
});
test('preview UI and runtime contain no cloud sync controls or client',()=>{
 assert.doesNotMatch(html,/sharedSync|shared-sync|sync-ui-guard|Supabase/);
 assert.doesNotMatch(app,/MazraatiSharedSync|fetch\(['"]https:\/\//);
 assert.match(app,/Preview build is local-only/);
 assert.doesNotMatch(sw,/shared-sync\.js|sync-ui-guard\.js/);
 assert.equal(fs.existsSync('www/shared-sync.js'),false);
 assert.equal(fs.existsSync('www/sync-ui-guard.js'),false);
 assert.match(syncScript,/fs\.rmSync\(path\.join\(target, retired\), \{ force: true \}\)/);
});
test('50-rabbit demo fixture is absent from source packaging and offline cache',()=>{
 assert.equal(fs.existsSync('test-data/herd-50-demo.json'),false);
 assert.equal(fs.existsSync('test-data/herd-100-demo.json'),false);
 assert.equal(fs.existsSync('www/test-data/herd-50-demo.json'),false);
 assert.equal(fs.existsSync('mazraati-rabbits-0.8.32-dev.7-demo-50-rabbits.zip'),false);
 assert.doesNotMatch(sw,/herd-50-demo/);
 assert.doesNotMatch(syncScript,/herd-50-demo\.json/);
});
test('preview service worker has its own cache namespace',()=>{
 assert.match(sw,/mazraati-loay-preview-isolated-/);
});
