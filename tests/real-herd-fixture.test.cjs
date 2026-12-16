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
const workflow=fs.readFileSync(path.join(root,'.github/workflows/dev140-android.yml'),'utf8');
function runSeed(initial){const values=new Map(Object.entries(initial||{}));const storage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v))};const context={localStorage:storage};vm.runInNewContext(seed,context);return {values,result:context.MazraatiRealSeedResult,error:context.MazraatiRealSeedError};}
test('reviewed Loay real fixture has exact approved record counts and unique IDs',()=>{
 assert.equal(fixture.rabbits.length,41);assert.equal(new Set(fixture.rabbits.map(r=>r.id)).size,41);
 const active=fixture.rabbits.filter(r=>!r.archived),archived=fixture.rabbits.filter(r=>r.archived);
 assert.equal(active.length,28);assert.equal(archived.length,13);
 assert.equal(active.filter(r=>r.sex==='أنثى').length,14);assert.equal(active.filter(r=>r.sex==='ذكر').length,6);assert.equal(active.filter(r=>r.sex==='غير محدد').length,8);
 assert.equal(archived.filter(r=>r.archiveReason==='تم بيعه').length,8);assert.equal(archived.filter(r=>r.archiveReason==='نافق').length,5);
 assert.equal(fixture.expenses.length,23);assert.equal(fixture.sales.length,8);
 assert.equal(fixture.expenses.reduce((n,x)=>n+Number(x.amount),0),4374);assert.equal(fixture.sales.reduce((n,x)=>n+Number(x.amount),0),400);
 assert.equal(fixture.matings.length,7);assert.equal(fixture.litters.length,5);
 assert.equal(fixture.rabbits.reduce((n,r)=>n+(r.weights?.length||0),0),73);
});
test('dev140 restores the full reviewed real dataset on fresh install',()=>{
 const fresh=runSeed();assert.equal(fresh.error,undefined);assert.equal(fresh.result.status,'seeded');
 const saved=JSON.parse(fresh.values.get('mazraati_rabbits_v1'));
 assert.equal(saved.rabbits.length,41);assert.equal(saved.matings.length,7);assert.equal(saved.litters.length,5);
 assert.equal(saved.expenses.length,23);assert.equal(saved.sales.length,8);
 assert.equal(saved.rabbits.reduce((n,r)=>n+(r.weights?.length||0),0),73);
 const existing=JSON.stringify({rabbits:[{id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const existingRun=runSeed({'mazraati_rabbits_v1':existing});assert.equal(existingRun.result.status,'preserved');assert.equal(existingRun.values.get('mazraati_rabbits_v1'),existing);
});
test('real seed loads before app and demo resources are excluded from packaging',()=>{
 assert.ok(html.includes('<script src="real-herd-seed.js'));
 assert.ok(html.includes('<script src="app.js'));
 assert.ok(html.indexOf('real-herd-seed.js')<html.indexOf('app.js'));
 assert.ok(sync.includes("'real-herd-seed.js'"));
 const packagedFiles=sync.slice(sync.indexOf('const files ='),sync.indexOf('];',sync.indexOf('const files =')));
 assert.equal(packagedFiles.includes('data-mode.js'),false);
 assert.equal(packagedFiles.includes('test-data/herd-50-demo.json'),false);
 assert.equal(sw.includes('real-herd-seed.js'),true);
 assert.equal(sw.includes('test-data/herd-50-demo.json'),false);
 assert.equal(sync.includes("'data/loay-real-herd-2026.json'"),false);
 assert.ok(workflow.includes('npm run check'));assert.ok(workflow.includes('npm run android:sync'));assert.ok(workflow.includes('assembleDebug'));
});
