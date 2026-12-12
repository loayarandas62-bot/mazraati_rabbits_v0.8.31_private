'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');

function allocatorHarness({demo,rabbits,cloudIds=['F150']}){
 const start=app.indexOf('const idWasUsed=');
 const end=app.indexOf('const isKitRecord=',start);
 assert.ok(start>=0&&end>start,'rabbit ID allocation block must exist');
 const sandbox={
  db:{rabbits},
  IS_DEMO_MODE:demo,
  sharedSyncClient:{
   config(){return {url:'https://configured',anonKey:'key',farmId:'farm'}},
   session(){return {access_token:'token'}},
   async allocateRabbitIds(){sandbox.cloudCalls++;return cloudIds}
  },
  cloudCalls:0,
  localStorage:{values:new Map(),getItem(key){return this.values.get(key)??null;},setItem(key,value){this.values.set(key,String(value));}}
 };
 vm.runInNewContext(app.slice(start,end)+'\nglobalThis.api={nextLocalRabbitIds,allocateRabbitIds,latestUsedSerial};',sandbox);
 return {api:sandbox.api,sandbox};
}

test('demo rabbit IDs are allocated from the selected demo records, not the shared cloud counter',async()=>{
 const {api,sandbox}=allocatorHarness({demo:true,rabbits:[
  {id:'F1'},{id:'F3',archived:true},{id:'M2'},{id:'B4'}
 ]});
 assert.deepEqual(Array.from(await api.allocateRabbitIds('F',1)),['F4']);
 assert.equal(sandbox.cloudCalls,0);
});

test('demo numbering respects archived and previous IDs without reusing numbers',async()=>{
 const {api,sandbox}=allocatorHarness({demo:true,rabbits:[
  {id:'F2',previousIds:['F8']},{id:'F5',archived:true},{id:'M1'}
 ]});
 assert.deepEqual(Array.from(await api.allocateRabbitIds('F',2)),['F9','F10']);
 sandbox.db.rabbits=[];
 assert.deepEqual(Array.from(await api.allocateRabbitIds('F',1)),['F11']);
});

test('real farm numbering continues to use the shared atomic allocator',async()=>{
 const {api,sandbox}=allocatorHarness({demo:false,rabbits:[{id:'F1'}],cloudIds:['F150']});
 assert.deepEqual(Array.from(await api.allocateRabbitIds('F',1)),['F150']);
 assert.equal(sandbox.cloudCalls,1);
});

test('saved demo switch validates data structure but does not demand original fixture counts',()=>{
 const start=app.indexOf('async function switchFarmDataMode()');
 const end=app.indexOf('const switchButtonLabel=',start);
 assert.ok(start>=0&&end>start,'dataset switch handler must exist');
 const handler=app.slice(start,end);
 assert.match(handler,/!Array\.isArray\(existing\.rabbits\)/);
 assert.match(handler,/!Array\.isArray\(existing\.sales\)/);
 assert.doesNotMatch(handler,/existing\.rabbits\.length!==50/);
 assert.doesNotMatch(handler,/existing\.matings\.length!==11/);
});

test('cloud allocator reserves only the requested count, preventing abandoned 50-ID blocks',()=>{
 const sync=fs.readFileSync('shared-sync.js','utf8');
 assert.match(sync,/await reserveRabbitIds\(prefix,count\)/);
 assert.doesNotMatch(sync,/reserveRabbitIds\(prefix,Math\.max\(50,count\)\)/);
});

test('server migration reconciles current and historical IDs and supports padded IDs',()=>{
 const sql=fs.readFileSync('supabase/migrations/202612120001_repair_rabbit_id_reservations.sql','utf8');
 assert.match(sql,/previousIds/);
 assert.match(sql,/\^'\|\|p_prefix\|\|'0\*\[0-9\]\+\$'/);
 assert.match(sql,/create or replace function public\.mazraati_reserve_rabbit_ids/);
 assert.doesNotMatch(sql,/\[0-9\]\+\s*\n\s*insert into/);
});
