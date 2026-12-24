'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const fixture=JSON.parse(fs.readFileSync(path.join(root,'data/loay-real-herd-2026-12-24.json'),'utf8'));
const seed=fs.readFileSync(path.join(root,'real-herd-seed.js'),'utf8');
const sync=fs.readFileSync(path.join(root,'scripts/sync-www.cjs'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const workflow=fs.readFileSync(path.join(root,'.github/workflows/dev160-android.yml'),'utf8');
function runSeed(initial){const values=new Map(Object.entries(initial||{}));const storage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v))};const context={globalThis:{localStorage:storage}};vm.runInNewContext(seed,context);return {values,result:context.globalThis.MazraatiRealSeedResult,error:context.globalThis.MazraatiRealSeedError};}
test('24-12 real farm backup has exact record counts, unique IDs, and archive reasons',()=>{
 assert.equal(fixture.rabbits.length,58);assert.equal(fixture.rabbits.find(r=>r.id==='M1').birth,'2026-03-05');assert.equal(new Set(fixture.rabbits.map(r=>r.id)).size,58);
 const active=fixture.rabbits.filter(r=>!r.archived),archived=fixture.rabbits.filter(r=>r.archived);
 assert.equal(active.length,37);assert.equal(archived.length,21);
 assert.equal(active.filter(r=>r.sex==='أنثى').length,12);assert.equal(active.filter(r=>r.sex==='ذكر').length,3);assert.equal(active.filter(r=>r.sex==='غير محدد').length,22);
 assert.equal(archived.filter(r=>r.archiveReason==='تم بيعه').length,8);assert.equal(archived.filter(r=>r.archiveReason==='نافق').length,8);assert.equal(archived.filter(r=>r.archiveReason==='تم ذبحه').length,5);
 assert.equal(fixture.expenses.length,23);assert.equal(fixture.sales.length,8);
 assert.equal(fixture.expenses.reduce((n,x)=>n+Number(x.amount),0),4374);assert.equal(fixture.sales.reduce((n,x)=>n+Number(x.amount),0),400);
 assert.equal(fixture.matings.length,9);assert.equal(fixture.litters.length,7);
 assert.equal(fixture.rabbits.reduce((n,r)=>n+(r.weights?.length||0),0),119);
 assert.equal(fixture.rabbits.filter(r=>r.weaningDate&&Number(r.weaningWeight)>0).length,8);
 assert.equal(fixture.litters.some(l=>l.mother==='F1'&&l.date==='2026-12-17'),true);
 assert.equal(fixture.litters.some(l=>l.mother==='F2'&&l.date==='2026-12-23'),true);
});
test('fresh dev160 install seeds the complete 24-12 backup without overwriting existing data',()=>{
 const fresh=runSeed();assert.equal(fresh.error,undefined);assert.equal(fresh.result.status,'seeded');
 const saved=JSON.parse(fresh.values.get('mazraati_rabbits_v1'));
 assert.equal(saved.rabbits.length,58);assert.equal(saved.rabbits.find(r=>r.id==='M1').birth,'2026-02-05');assert.equal(saved.matings.length,9);assert.equal(saved.litters.length,7);
 assert.equal(saved.expenses.length,23);assert.equal(saved.sales.length,8);
 assert.equal(saved.rabbits.reduce((n,r)=>n+(r.weights?.length||0),0),119);
 const existing=JSON.stringify({rabbits:[{id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const existingRun=runSeed({'mazraati_rabbits_v1':existing});assert.equal(existingRun.result.status,'preserved');assert.equal(existingRun.values.get('mazraati_rabbits_v1'),existing);
});
test('real and demo datasets remain separate and real seed loads before app',()=>{
 assert.match(html,/<script src="data-mode\.js/);assert.match(html,/<script src="real-herd-seed\.js/);assert.match(html,/<script src="app\.js/);
 assert.ok(html.indexOf('real-herd-seed.js')<html.indexOf('app.js'));
 assert.ok(sync.includes("'real-herd-seed.js'"));assert.ok(sync.includes("'test-data/herd-50-demo.json'"));
 assert.ok(sw.includes('real-herd-seed.js'));assert.ok(sw.includes('test-data/herd-50-demo.json'));
 assert.equal(sync.includes("'data/loay-real-herd-2026.json'"),false);
 assert.equal(sync.includes("'data/loay-real-herd-2026-12-24.json'"),false);
 assert.ok(workflow.includes('dev160-android.yml'));assert.ok(workflow.includes('npm run check'));assert.ok(workflow.includes('assembleDebug'));
});
