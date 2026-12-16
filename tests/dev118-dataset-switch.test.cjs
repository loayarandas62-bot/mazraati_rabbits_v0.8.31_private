const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('dev154 has an explicit independent demo dataset switch',()=>{
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8');
 assert.match(app,/const IS_DEMO_MODE=DATA_MODE\\.readMode\\(localStorage\\)==='demo'/);assert.match(app,/const KEY=IS_DEMO_MODE\\?DEMO_DATA_KEY:REAL_DATA_KEY/);
 assert.match(app,/switchFarmDataMode/);assert.match(html,/id="dataModeToggle"/);
});
undefinedtest('demo fixture remains only as a read-only contamination safeguard',()=>{
 const app=fs.readFileSync('app.js','utf8'),sync=fs.readFileSync('scripts/sync-www.cjs','utf8'),fixture=JSON.parse(fs.readFileSync('test-data/herd-50-demo.json','utf8'));
 assert.match(app,/hasDemoMarkers\(db\)/);assert.match(app,/quarantineDemoContaminationOnly/);
 assert.match(sync,/'test-data\/herd-50-demo\.json'/);
 assert.equal(fixture.rabbits.length,50);assert.equal(fixture.matings.length,11);assert.equal(fixture.litters.length,6);
 assert.doesNotMatch(app,/localStorage\.setItem\(DEMO_DATA_KEY/);
});
