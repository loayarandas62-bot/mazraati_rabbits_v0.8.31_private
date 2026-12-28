'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const KEY='mazraati_rabbits_loay_independent_v1';
const BACKUP_KEY='mazraati_rabbits_loay_independent_backups_v1';
function runSeed(initial=null,backups=null){
 const values=new Map();
 if(initial!==null)values.set(KEY,initial);
 if(backups!==null)values.set(BACKUP_KEY,JSON.stringify(backups));
 const storage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
 const root={localStorage:storage};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),{globalThis:root});
 return {result:root.MazraatiRealSeedResult,error:root.MazraatiRealSeedError,values};
}
test('first launch seeds the exact reviewed 27 December farm data',()=>{
 const {result,values,error}=runSeed();
 assert.equal(error,undefined);
 assert.equal(result.status,'seeded');
 const data=JSON.parse(values.get(KEY));
 assert.equal(data.rabbits.length,67);
 assert.equal(data.matings.length,9);
 assert.equal(data.litters.length,8);
 assert.equal(data.expenses.length,23);
 assert.equal(data.sales.length,10);
 assert.equal(data.rabbits.filter(r=>r.status==='سليم').length,42);
 assert.equal(data.metadata.activeRabbitCountExpected,28);
});
test('existing non-empty registry is preserved byte-for-byte on every launch',()=>{
 const original=JSON.stringify({rabbits:[{id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const {result,values,error}=runSeed(original);
 assert.equal(error,undefined);
 assert.equal(result.status,'preserved');
 assert.equal(values.get(KEY),original);
});
test('existing empty registry is preserved and backed up rather than overwritten by seed',()=>{
 const empty=JSON.stringify({rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const {result,values,error}=runSeed(empty);
 assert.equal(error,undefined);
 assert.equal(result.status,'preserved-empty-placeholder');
 assert.equal(values.get(KEY),empty);
 assert.equal(values.get('mazraati_rabbits_loay_independent_empty_registry_backup_v1'),empty);
});
test('most recent valid user backup is restored over an empty placeholder',()=>{
 const empty=JSON.stringify({rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const saved=JSON.stringify({rabbits:[{id:'F9'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const backups=[{id:'backup-1',at:'2026-12-20T12:00:00Z',data:saved}];
 const {result,values,error}=runSeed(empty,backups);
 assert.equal(error,undefined);
 assert.equal(result.status,'restored-recent-user-backup');
 assert.equal(values.get(KEY),saved);
});
test('a valid recent user backup is restored when the primary key is absent',()=>{
 const saved=JSON.stringify({rabbits:[{id:'M8'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const backups=[{id:'backup-2',at:'2026-12-21T12:00:00Z',data:saved}];
 const {result,values,error}=runSeed(null,backups);
 assert.equal(error,undefined);
 assert.equal(result.status,'restored-recent-user-backup');
 assert.equal(values.get(KEY),saved);
});
test('unreadable existing registry is never overwritten',()=>{
 const original='{not-json';
 const {values,error}=runSeed(original);
 assert.match(error,/unreadable/);
 assert.equal(values.get(KEY),original);
});
