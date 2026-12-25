'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..');
test('demo fixture is retained only as a read-only contamination reference, not an app mode',()=>{
 const fixture=JSON.parse(fs.readFileSync(path.join(root,'test-data/herd-50-demo.json'),'utf8'));
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.equal(fixture.rabbits.length,50);assert.equal(fixture.matings.length,11);assert.equal(fixture.litters.length,6);
 assert.match(app,/const IS_DEMO_MODE=false/);assert.match(app,/const KEY=REAL_DATA_KEY/);
 assert.match(app,/hasDemoMarkers\(db\)/);assert.match(app,/quarantineDemoContaminationOnly/);
 assert.doesNotMatch(app,/switchFarmDataMode|dataModeToggleTop|localStorage\.setItem\(DEMO_DATA_KEY/);
 assert.doesNotMatch(html,/dataModeToggleTop|dataModeStatus|demoHerdBtn|seedDemoBtn/);
});
test('Android sync keeps the safety fixture but exposes no demo switching UI',()=>{
 const sync=fs.readFileSync(path.join(root,'scripts/sync-www.cjs'),'utf8'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.match(sync,/'test-data\/herd-50-demo\.json'/);assert.match(sync,/const KEY=REAL_DATA_KEY/);
 assert.match(sw,/v215-dev160-preserve-description-weaning-current-cage/);assert.match(sw,/\.\/real-herd-seed\.js/);assert.match(sw,/\.\/test-data\/herd-50-demo\.json/);
 assert.doesNotMatch(html,/dataModeToggleTop|demoHerdBtn|seedDemoBtn/);
});
