'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

test('Android production shell retains read-only contamination detection but no demo switch',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const sync=fs.readFileSync('scripts/sync-www.cjs','utf8');
 const sw=fs.readFileSync('sw.js','utf8');
 const app=fs.readFileSync('app.js','utf8');
 assert.ok(html.includes('data-mode.js'));
 assert.equal(html.includes('dataModeToggleTop'),false);
 assert.ok(sync.includes('real-herd-seed.js'));
 assert.ok(sync.includes('test-data/herd-50-demo.json'));
 assert.ok(sw.includes('./real-herd-seed.js'));
 assert.ok(sw.includes('./test-data/herd-50-demo.json'));
 assert.equal(app.includes('switchFarmDataMode'),false);
 assert.equal(app.includes('DEMO_DATA_KEY'),false);
 assert.ok(app.includes('DATA_MODE.hasDemoMarkers(db)'));
});

test('real registry key remains stable and seed does not overwrite non-empty data',()=>{
 const app=fs.readFileSync('app.js','utf8');
 const seed=fs.readFileSync('real-herd-seed.js','utf8');
 assert.ok(app.includes("const REAL_DATA_KEY=DATA_MODE.REAL_DATA_KEY"));
 assert.ok(app.includes('const KEY=REAL_DATA_KEY'));
 assert.ok(seed.includes("const KEY='mazraati_rabbits_v1'"));
 assert.ok(seed.includes("if(arrays.some(name=>current[name].length>0))return {status:'preserved'"));
});
