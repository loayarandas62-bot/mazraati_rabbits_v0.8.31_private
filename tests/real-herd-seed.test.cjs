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
 return {result:context.globalThis.MazraatiRealSeedResult,error:context.globalThis.MazraatiRealSeedError,values,seed:context.globalThis.MazraatiRealSeed};
}
function assertReviewedRealData(state){
 assert.equal(state.rabbits.length,41);
 const maleIds=state.rabbits.filter(r=>r.sex==='ذكر').map(r=>r.id).sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)));
 assert.deepEqual(maleIds,['M1','M2','M3','M4','M5','M6']);
 assert.equal(state.rabbits.filter(r=>!r.archived).length,28);
 assert.equal(state.rabbits.filter(r=>r.archived).length,13);
 assert.equal(state.matings.length,7);
 assert.equal(state.litters.length,5);
 assert.equal(state.expenses.length,23);
 assert.equal(state.sales.length,8);
 assert.equal(state.rabbits.reduce((n,r)=>n+(r.weights?.length||0),0),73);
 assert.equal(state.expenses.reduce((n,x)=>n+Number(x.amount),0),4374);
 assert.equal(state.sales.reduce((n,x)=>n+Number(x.amount),0),400);
}
test('fresh real registry receives the complete reviewed dev133 real-farm records',()=>{
 const {result,values,error}=runSeed();
 assert.equal(error,undefined);
 assert.equal(result.status,'seeded');
 assertReviewedRealData(JSON.parse(values.get(KEY)));
});
test('known dev139 empty placeholder is backed up byte-for-byte then restored from dev133',()=>{
 const empty=JSON.stringify({rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const {result,values,error}=runSeed(empty);
 assert.equal(error,undefined);
 assert.equal(result.status,'restored-empty-placeholder');
 assert.equal(values.get(BACKUP_KEY),empty);
 assertReviewedRealData(JSON.parse(values.get(KEY)));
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


test('reviewed archived rabbits can be recovered only when all baseline active records match',()=>{
 const {result,values,error,seed}=runSeed();
 assert.equal(error,undefined);
 const state=JSON.parse(values.get(KEY));
 state.rabbits=state.rabbits.filter(r=>!r.archived);
 const before=JSON.stringify(state);
 const recovered=seed.recoverMissingArchivedRabbits(state);
 assert.equal(recovered.length,13);
 assert.deepEqual(Array.from(recovered,r=>r.id).sort(),['B1','B2','B6','B7','B8','B13','B14','B15','B16','B17','B18','B19','B20'].sort());
 assert.equal(JSON.stringify(state),before,'recovery returns copies and does not mutate the existing registry');
});

test('reviewed seed recovery refuses a partial or different active registry',()=>{
 const {values,seed}=runSeed();
 const state=JSON.parse(values.get(KEY));
 state.rabbits=state.rabbits.filter(r=>!r.archived&&r.id!=='F1');
 assert.deepEqual(Array.from(seed.recoverMissingArchivedRabbits(state)),[]);
});
