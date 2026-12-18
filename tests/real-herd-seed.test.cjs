'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const KEY='mazraati_rabbits_v1';
const BACKUP_KEY='mazraati_rabbits_pre_dev157_seed_merge_backup_v1';
function runSeed(initial=null){
 const values=new Map(initial===null?[]:[[KEY,initial]]);
 const storage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
 const context={globalThis:{localStorage:storage}};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),context);
 return {result:context.globalThis.MazraatiRealSeedResult,error:context.globalThis.MazraatiRealSeedError,values};
}
function assertReviewedRealData(state){
 assert.equal(state.rabbits.length,41);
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
test('fresh real registry receives the complete reviewed real-farm records',()=>{
 const {result,values,error}=runSeed();
 assert.equal(error,undefined);
 assert.equal(result.status,'seeded');
 assertReviewedRealData(JSON.parse(values.get(KEY)));
});
test('partial existing registry is backed up and merged without replacing user fields',()=>{
 const partial={rabbits:[{id:'F1',name:'F1',sex:'أنثى',cage:'C99',notes:'تعديل المستخدم'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const original=JSON.stringify(partial);
 const {result,values,error}=runSeed(original);
 assert.equal(error,undefined);
 assert.equal(result.status,'merged-reviewed-real-data');
 assert.equal(values.get(BACKUP_KEY),original);
 const restored=JSON.parse(values.get(KEY));
 assertReviewedRealData(restored);
 assert.equal(restored.rabbits.find(r=>r.id==='F1').cage,'C99');
 assert.equal(restored.rabbits.find(r=>r.id==='F1').notes,'تعديل المستخدم');
 assert.equal(restored.rabbits.find(r=>r.id==='F1').weights.length,3);
});
test('existing archived rabbit is corrected to reviewed archive state and other edits survive',()=>{
 const partial={rabbits:[{id:'B1',name:'B1',sex:'غير محدد',archived:false,notes:'ملاحظة المستخدم'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const {result,values,error}=runSeed(JSON.stringify(partial));
 assert.equal(error,undefined);
 assert.equal(result.status,'merged-reviewed-real-data');
 const restored=JSON.parse(values.get(KEY));
 const b1=restored.rabbits.find(r=>r.id==='B1');
 assert.equal(b1.archived,true);
 assert.equal(b1.archiveReason,'تم بيعه');
 assert.equal(b1.notes,'ملاحظة المستخدم');
 assertReviewedRealData(restored);
});
test('complete reviewed registry is preserved on subsequent launch',()=>{
 const first=runSeed();
 const serialized=first.values.get(KEY);
 const second=runSeed(serialized);
 assert.equal(second.error,undefined);
 assert.equal(second.result.status,'preserved-complete-registry');
 assert.equal(second.values.get(KEY),serialized);
});
test('unreadable existing registry is not overwritten',()=>{
 const original='{not-json';
 const {values,error}=runSeed(original);
 assert.match(error,/unreadable/);
 assert.equal(values.get(KEY),original);
});
