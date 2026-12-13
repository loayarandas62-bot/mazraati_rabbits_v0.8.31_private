'use strict';
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const sync=fs.readFileSync(path.join(root,'scripts/sync-www.cjs'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const workflow=fs.readFileSync(path.join(root,'.github/workflows/dev125-android-apk.yml'),'utf8');
test('real farm fixture is absent from a fresh APK and never auto-restored',()=>{
 assert.equal(fs.existsSync(path.join(root,'data/loay-real-herd-2026.json')),false);
 assert.equal(app.includes('loay-real-herd-2026'),false);
 assert.equal(app.includes('seedEmptyRealRegistry'),false);
 assert.equal(sw.includes('loay-real-herd-2026'),false);
 assert.ok(sw.includes('v184-dev127-five-approved-rabbit-record-repairs'));
 assert.ok(workflow.includes('APK must not bundle or restore real farm data'));
});
test('demo fixture remains packaged and the real/demo storage keys are separate',()=>{
 assert.equal(fs.existsSync(path.join(root,'test-data/herd-50-demo.json')),true);
 assert.ok(app.includes('REAL_DATA_KEY'));
 assert.ok(app.includes('DEMO_DATA_KEY'));
 assert.ok(sync.includes("'test-data/herd-50-demo.json'"));
 assert.equal(sync.includes("'data/loay-real-herd-2026.json'"),false);
});
test('stale copied web assets cannot leak real farm data into Android',()=>{
 assert.equal(fs.existsSync(path.join(root,'www/data/loay-real-herd-2026.json')),false);
 assert.ok(sync.includes('Stale real farm data must never be included in Android web assets.'));
 assert.ok(workflow.includes("'www/data/**'"));
});
