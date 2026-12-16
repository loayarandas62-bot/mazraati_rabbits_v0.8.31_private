'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..');
test('approved demo fixture is available as a separate offline dataset',()=>{
 const fixture=JSON.parse(fs.readFileSync(path.join(root,'test-data/herd-50-demo.json'),'utf8'));
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.equal(fixture.rabbits.length,50);assert.equal(fixture.matings.length,11);assert.equal(fixture.litters.length,6);
 assert.ok(app.includes("const IS_DEMO_MODE=DATA_MODE.readMode(localStorage)==='demo'"));
 assert.ok(app.includes('const KEY=IS_DEMO_MODE?DEMO_DATA_KEY:REAL_DATA_KEY'));
 assert.ok(app.includes('switchFarmDataMode'));assert.ok(app.includes('quarantineDemoContaminationOnly'));
 assert.ok(html.includes('id="dataModeToggle"'));assert.ok(html.includes('id="dataModeStatus"'));
});
test('Android sync and service worker bundle the demo fixture for offline use',()=>{
 const sync=fs.readFileSync(path.join(root,'scripts/sync-www.cjs'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
 assert.ok(sync.includes("'test-data/herd-50-demo.json'"));assert.ok(sync.includes('dataModeToggle'));
 assert.ok(sw.includes('v195-dev154-loay-demo-switch'));assert.ok(sw.includes('./test-data/herd-50-demo.json'));
});
