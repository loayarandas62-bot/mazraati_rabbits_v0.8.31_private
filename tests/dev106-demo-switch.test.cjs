'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..');
test('demo fixture is bundled for a separate offline demo mode',()=>{
 const fixture=JSON.parse(fs.readFileSync(path.join(root,'test-data/herd-50-demo.json'),'utf8'));
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.equal(fixture.rabbits.length,50);assert.equal(fixture.matings.length,11);assert.equal(fixture.litters.length,6);
 assert.match(app,/const IS_DEMO_MODE=DATA_MODE\\.readMode\\(localStorage\\)==='demo'/);assert.match(app,/const KEY=IS_DEMO_MODE\\?DEMO_DATA_KEY:REAL_DATA_KEY/);
 assert.match(app,/switchFarmDataMode/);assert.match(app,/quarantineDemoContaminationOnly/);
 assert.match(html,/id="dataModeToggle"/);assert.match(html,/id="dataModeStatus"/);
});
undefinedtest('Android sync keeps the safety fixture but exposes no demo switching UI',()=>{
 const sync=fs.readFileSync(path.join(root,'scripts/sync-www.cjs'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.match(sync,/'test-data\/herd-50-demo\.json'/);assert.match(sync,/const KEY=REAL_DATA_KEY/);
 assert.match(sw,/v194-dev152-loay-real-only/);assert.match(sw,/\.\/real-herd-seed\.js/);assert.match(sw,/\.\/test-data\/herd-50-demo\.json/);
 assert.doesNotMatch(html,/dataModeToggleTop|demoHerdBtn|seedDemoBtn/);
});
