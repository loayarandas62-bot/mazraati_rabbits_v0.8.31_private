const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('dev152 has no selectable demo dataset or switching code',()=>{
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8');
 assert.match(app,/const IS_DEMO_MODE=false/);assert.match(app,/const KEY=REAL_DATA_KEY/);
 assert.doesNotMatch(app,/switchFarmDataMode|new URL\('\.\/test-data\/herd-50-demo\.json'/);
 assert.doesNotMatch(html,/dataModeToggleTop|dataModeStatus|demoHerdBtn|seedDemoBtn/);
});
test('demo fixture remains only as a read-only contamination safeguard',()=>{
 const app=fs.readFileSync('app.js','utf8'),sync=fs.readFileSync('scripts/sync-www.cjs','utf8'),fixture=JSON.parse(fs.readFileSync('test-data/herd-50-demo.json','utf8'));
 assert.match(app,/hasDemoMarkers\(db\)/);assert.match(app,/quarantineDemoContaminationOnly/);
 assert.match(sync,/'test-data\/herd-50-demo\.json'/);
 assert.equal(fixture.rabbits.length,50);assert.equal(fixture.matings.length,11);assert.equal(fixture.litters.length,6);
 assert.doesNotMatch(app,/localStorage\.setItem\(DEMO_DATA_KEY/);
});
