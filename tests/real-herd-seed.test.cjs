'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const KEY='mazraati_rabbits_v1';
const BACKUP_KEY='mazraati_rabbits_dev139_empty_registry_backup_v1';
const PRE_MERGE_BACKUP_KEY='mazraati_rabbits_dev141_premerge_backup_v1';
function runSeed(initial=null){
 const values=initial instanceof Map?new Map(initial):new Map(initial===null?[]:[[KEY,initial]]);
 const storage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
 const context={globalThis:{localStorage:storage}};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),context);
 return {result:context.globalThis.MazraatiRealSeedResult,error:context.globalThis.MazraatiRealSeedError,values};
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
test('an existing partial real registry is backed up and completed additively without overwriting existing records',()=>{
 const original=JSON.stringify({rabbits:[{id:'CUSTOM',notes:'keep unchanged'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const {result,values,error}=runSeed(original);
 assert.equal(error,undefined);
 assert.equal(result.status,'completed-missing-records');
 assert.equal(values.get(PRE_MERGE_BACKUP_KEY),original);
 const merged=JSON.parse(values.get(KEY));
 assert.equal(merged.rabbits.length,42);
 assert.deepEqual(merged.rabbits.find(r=>r.id==='CUSTOM'),{id:'CUSTOM',notes:'keep unchanged'});
 assertReviewedRealData({...merged,rabbits:merged.rabbits.filter(r=>r.id!=='CUSTOM')});
 assert.equal(merged.rabbits.filter(r=>r.id==='F1').length,1);
});
test('running completion again does not duplicate any record',()=>{
 const original=JSON.stringify({rabbits:[{id:'CUSTOM'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const first=runSeed(original);
 const second=runSeed(first.values);
 assert.equal(first.error,undefined);
 assert.equal(second.error,undefined);
 assert.equal(second.result.status,'already-reconciled');
 assert.equal(JSON.parse(second.values.get(KEY)).rabbits.length,42);
});
test('records intentionally deleted after one-time completion are not re-added on later launches',()=>{
 const first=runSeed();
 assert.equal(first.error,undefined);
 const state=JSON.parse(first.values.get(KEY));
 state.rabbits=state.rabbits.filter(r=>r.id!=='B30');
 first.values.set(KEY,JSON.stringify(state));
 const second=runSeed(first.values);
 assert.equal(second.error,undefined);
 assert.equal(second.result.status,'already-reconciled');
 assert.equal(JSON.parse(second.values.get(KEY)).rabbits.some(r=>r.id==='B30'),false);
});
test('unreadable existing registry is not overwritten',()=>{
 const original='{not-json';
 const {values,error}=runSeed(original);
 assert.match(error,/unreadable/);
 assert.equal(values.get(KEY),original);
});

test('dev143 repairs legacy sold/dead status rows missing archive metadata without re-archiving restored rabbits',()=>{
 const seeded=runSeed();
 assert.equal(seeded.error,undefined);
 const legacy=JSON.parse(seeded.values.get(KEY));
 for(const rabbit of legacy.rabbits.filter(r=>r.archived)){
  rabbit.archived=false;
  delete rabbit.archiveReason;delete rabbit.statusBeforeArchive;delete rabbit.archivedAt;
  delete rabbit.archiveDate;delete rabbit.archiveSaleId;delete rabbit.cageBeforeArchive;
 }
 const restored=legacy.rabbits.find(r=>r.id==='B20');
 restored.status='سليم';
 const original=JSON.stringify(legacy);
 const values=new Map([[KEY,original]]);
 const migrated=runSeed(values);
 assert.equal(migrated.error,undefined);
 const state=JSON.parse(migrated.values.get(KEY));
 assert.equal(state.rabbits.filter(r=>r.archived).length,12);
 assert.equal(state.rabbits.find(r=>r.id==='B1').archived,true);
 assert.equal(state.rabbits.find(r=>r.id==='B6').archiveReason,'نافق');
 assert.equal(state.rabbits.find(r=>r.id==='B20').archived,false);
 assert.equal(migrated.values.get('mazraati_rabbits_dev143_prearchive_reconcile_backup_v1'),original);
});
