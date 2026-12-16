const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('dev154 has an explicit independent demo dataset switch',()=>{
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8');
 assert.ok(app.includes("const IS_DEMO_MODE=DATA_MODE.readMode(localStorage)==='demo'"));
 assert.ok(app.includes('const KEY=IS_DEMO_MODE?DEMO_DATA_KEY:REAL_DATA_KEY'));
 assert.ok(app.includes('switchFarmDataMode'));assert.ok(html.includes('id="dataModeToggle"'));
});
test('demo fixture stays separate from the real registry',()=>{
 const app=fs.readFileSync('app.js','utf8'),fixture=JSON.parse(fs.readFileSync('test-data/herd-50-demo.json','utf8'));
 assert.ok(app.includes('looksLikeDemoDataset(current,demo)'));assert.ok(app.includes('quarantineDemoContaminationOnly'));
 assert.ok(app.includes('localStorage.setItem(DEMO_DATA_KEY,serialized)'));
 assert.equal(fixture.rabbits.length,50);assert.equal(fixture.matings.length,11);assert.equal(fixture.litters.length,6);
});
