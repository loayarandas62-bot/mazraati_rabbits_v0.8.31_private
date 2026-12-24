'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const KEY='mazraati_rabbits_v1';
const BACKUP_KEY='mazraati_rabbits_dev139_empty_registry_backup_v1';
function runSeed(initial=null){
 const values=new Map(initial===null?[]:[[KEY,initial]]);
 const storage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
 const context={globalThis:{localStorage:storage}};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),context);
 return {result:context.globalThis.MazraatiRealSeedResult,error:context.globalThis.MazraatiRealSeedError,values};
}
function assertReviewedRealData(state){
 assert.equal(state.rabbits.length,58);
 assert.equal(state.metadata.asOf,'2026-12-24');assert.equal(state.metadata.activeRabbitCountExpected,37);assert.equal(state.metadata.birthKitCountExpected,22);
 assert.equal(state.rabbits.find(r=>r.id==='M1').birth,'2026-02-05');
 const maleIds=state.rabbits.filter(r=>r.sex==='ذكر').map(r=>r.id).sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)));
 assert.deepEqual(maleIds,['M1','M2','M3','M4','M5','M6','M7','M8']);
 assert.equal(state.rabbits.filter(r=>!r.archived).length,37);
 assert.equal(state.rabbits.filter(r=>r.archived).length,21);
 assert.equal(state.rabbits.filter(r=>!r.archived&&r.sex==='أنثى').length,12);
 assert.equal(state.rabbits.filter(r=>!r.archived&&r.sex==='ذكر').length,3);
 assert.equal(state.rabbits.filter(r=>!r.archived&&r.sex==='غير محدد').length,22);
 assert.equal(state.matings.length,9);
 assert.equal(state.litters.length,7);
 assert.equal(state.litters.filter(l=>!l.matingId).length,7);
 assert.equal(state.litters.some(l=>l.mother==='F1'&&l.date==='2026-12-17'),true);
 assert.equal(state.litters.some(l=>l.mother==='F2'&&l.date==='2026-12-23'),true);
 assert.equal(state.expenses.length,23);
 assert.equal(state.sales.length,8);
 assert.equal(state.rabbits.reduce((n,r)=>n+(r.weights?.length||0),0),119);
 assert.equal(state.rabbits.filter(r=>r.weaningDate&&Number(r.weaningWeight)>0).length,8);
 assert.equal(state.expenses.reduce((n,x)=>n+Number(x.amount),0),4374);
 assert.equal(state.sales.reduce((n,x)=>n+Number(x.amount),0),400);
}
test('fresh real registry receives all records from the verified 24-12 farm backup',()=>{
 const {result,values,error}=runSeed();
 assert.equal(error,undefined);
 assert.equal(result.status,'seeded');
 assertReviewedRealData(JSON.parse(values.get(KEY)));
});
test('known empty registry is preserved and never replaced by the seed',()=>{
 const empty=JSON.stringify({rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const {result,values,error}=runSeed(empty);
 assert.equal(error,undefined);
 assert.equal(result.status,'preserved-empty-placeholder');
 assert.equal(values.get(KEY),empty);
 assert.equal(values.get(BACKUP_KEY),empty);
});
test('any existing non-empty real registry is preserved byte-for-byte',()=>{
 const original=JSON.stringify({rabbits:[{id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const {result,values,error}=runSeed(original);
 assert.equal(error,undefined);
 assert.equal(result.status,'preserved');
 assert.equal(values.get(KEY),original);
 assert.equal(values.has(BACKUP_KEY),false);
});
test('unreadable existing registry is not overwritten',()=>{
 const original='{not-json';
 const {values,error}=runSeed(original);
 assert.match(error,/unreadable/);
 assert.equal(values.get(KEY),original);
});
