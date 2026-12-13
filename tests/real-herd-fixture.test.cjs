'use strict';
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const sync=fs.readFileSync(path.join(root,'scripts/sync-www.cjs'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const workflow=fs.readFileSync(path.join(root,'.github/workflows/dev119-android-apk.yml'),'utf8');

test('real farm data is not bundled or restored automatically by a fresh APK',()=>{
 assert.equal(fs.existsSync(path.join(root,'data/loay-real-herd-2026.json')),false);
 assert.doesNotMatch(app,/seedEmptyRealRegistry|loay-real-herd-2026/);
 assert.doesNotMatch(sw,/data\\/loay-real-herd-2026\\.json/);
 assert.match(sw,/v180-dev122-empty-real/);
 assert.match(workflow,/APK must not bundle or restore real farm data/);
});

test('demo fixture remains separately packaged and real/demo storage keys stay isolated',()=>{
 assert.equal(fs.existsSync(path.join(root,'test-data/herd-50-demo.json')),true);
 assert.match(app,/localStorage\\.getItem\\(REAL_DATA_KEY\\)/);
 assert.match(app,/localStorage\\.getItem\\(DEMO_DATA_KEY\\)/);
 assert.match(sync,/test-data\\/herd-50-demo\\.json/);
 assert.doesNotMatch(sync,/['"]data\\/loay-real-herd-2026\\.json['"]/);
});
