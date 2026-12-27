'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
test('the removed 50-rabbit sample is absent from source and Android assets',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 const sync=fs.readFileSync(path.join(root,'scripts/sync-www.cjs'),'utf8');
 const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
 assert.equal(fs.existsSync(path.join(root,'test-data/herd-50-demo.json')),false);
 assert.equal(fs.existsSync(path.join(root,'www/test-data/herd-50-demo.json')),false);
 assert.doesNotMatch(app,/herd-50-demo\.json|looksLikeDemoDataset\(current/);
 assert.doesNotMatch(sync,/herd-50-demo\.json/);
 assert.doesNotMatch(sw,/herd-50-demo\.json/);
 assert.match(app,/DATA_MODE\.hasDemoMarkers\(current\)/);
});
