'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const fixture=JSON.parse(fs.readFileSync(path.join(root,'data/loay-real-herd-2026.json'),'utf8'));
const seed=fs.readFileSync(path.join(root,'real-herd-seed.js'),'utf8');
const sync=fs.readFileSync(path.join(root,'scripts/sync-www.cjs'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const workflow=fs.readFileSync(path.join(root,'.github/workflows/dev129-android-apk.yml'),'utf8');
function runSeed(initial){const values=new Map(Object.entries(initial||{}));const storage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v))};const context={localStorage:storage};vm.runInNewContext(seed,context);return {values,result:context.MazraatiRealSeedResult,error:context.MazraatiRealSeedError};}
test('reviewed Loay real fixture has exact approved record counts and unique IDs',()=>{
 assert.equal(fixture.rabbits.length,28);assert.equal(new Set(fixture.rabbits.map(r=>r.id)).size,28);
 assert.equal(fixture.matings.length,7);assert.equal(fixture.litters.length,5);
 assert.equal(fixture.rabbits.reduce((n,r)=>n+(r.weights?.length||0),0),73);
});
test('dev129 seeds the real dataset only when its local key is absent',()=>{
 const fresh=runSeed();assert.equal(fresh.error,undefined);assert.equal(fresh.result.status,'seeded');
 const saved=JSON.parse(fresh.values.get('mazraati_rabbits_v1'));
 assert.equal(saved.rabbits.length,28);assert.equal(saved.matings.length,7);assert.equal(saved.litters.length,5);
 const existing='{"rabbits":[],"matings":[],"litters":[],"reminders":[],"alerts":[],"expenses":[],"sales":[]}';
 const existingRun=runSeed({mazraati_rabbits_v1:existing});assert.equal(existingRun.result.status,'preserved');assert.equal(existingRun.values.get('mazraati_rabbits_v1'),existing);
});
test('real and demo datasets remain separate and real seed loads before app',()=>{
 assert.match(html,/<script src="data-mode\.js/);assert.match(html,/<script src="real-herd-seed\.js/);assert.match(html,/<script src="app\.js/);
 assert.ok(html.indexOf('real-herd-seed.js')<html.indexOf('app.js'));
 assert.ok(sync.includes("'real-herd-seed.js'"));assert.ok(sync.includes("'test-data/herd-50-demo.json'"));
 assert.ok(sw.includes('real-herd-seed.js'));assert.ok(sw.includes('test-data/herd-50-demo.json'));
 assert.equal(sync.includes("'data/loay-real-herd-2026.json'"),false);
 assert.ok(workflow.includes('real-herd-seed.js'));assert.ok(workflow.includes('28'));
});
