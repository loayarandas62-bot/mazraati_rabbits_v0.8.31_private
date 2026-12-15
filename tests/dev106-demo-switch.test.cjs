'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

test('demo fixture is retained only for contamination detection and cannot be selected',()=>{
 const app=fs.readFileSync('app.js','utf8');
 const html=fs.readFileSync('index.html','utf8');
 const sw=fs.readFileSync('sw.js','utf8');
 const sync=fs.readFileSync('scripts/sync-www.cjs','utf8');
 assert.ok(sync.includes('test-data/herd-50-demo.json'));
 assert.ok(sw.includes('./test-data/herd-50-demo.json'));
 assert.ok(app.includes('DATA_MODE.looksLikeDemoDataset(current,demo)'));
 assert.equal(app.includes('switchFarmDataMode'),false);
 assert.equal(app.includes('DEMO_DATA_KEY'),false);
 assert.equal(html.includes('dataModeToggleTop'),false);
 assert.equal(html.includes('فتح السجل التجريبي'),false);
});
