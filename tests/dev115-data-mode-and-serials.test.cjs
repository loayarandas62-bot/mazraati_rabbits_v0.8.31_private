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
 assert.match(sync,/await reserveRabbitIds\(prefix,remaining\)/);
 assert.doesNotMatch(sync,/reserveRabbitIds\(prefix,Math\.max\(50,count\)\)/);
});

test('server migration reconciles current and historical IDs and supports padded IDs',()=>{
 const sql=fs.readFileSync('supabase/migrations/202612120001_repair_rabbit_id_reservations.sql','utf8');
 assert.ok(sql.includes('previousIds'));
 assert.ok(sql.includes('when upper(ids.rabbit_id) ~'));
 assert.ok(sql.includes('else null'));
 assert.ok(sql.includes("'0*[0-9]+$'"));
 assert.ok(sql.includes('create or replace function public.mazraati_reserve_rabbit_ids'));
 assert.ok(!/\\[0-9\\]\\+\\s*\\n\\s*insert into/.test(sql));
});


test('cloud allocator consumes a partial reserved block then reserves only the deficit', async()=>{
 const syncSource=fs.readFileSync('shared-sync.js','utf8');
 const storage={
  values:new Map([['mazraati_shared_sync_config_v1',JSON.stringify({url:'https://example.supabase.co',anonKey:'x'.repeat(30),farmId:'11111111-1111-4111-8111-111111111111'})],
   ['mazraati_shared_sync_session_v1',JSON.stringify({access_token:'test-access-token'})],
   ['mazraati_shared_sync_id_blocks_v1',JSON.stringify({'11111111-1111-4111-8111-111111111111':{F:{next:5,last:5,reservationId:'old'}}})]]),
  getItem(key){return this.values.has(key)?this.values.get(key):null;},
  setItem(key,value){this.values.set(key,String(value));},
  removeItem(key){this.values.delete(key);}
 };
 let requestBody=null;
 const fetcher=async(url,options)=>{
  requestBody=JSON.parse(options.body);
  return {ok:true,status:200,json:async()=>({ok:true,duplicate:false,prefix:'F',first_number:20,last_number:20})};
 };
 const crypto={randomUUID:(()=>{let n=0;return ()=>{n++;return '22222222-2222-4222-8222-'+String(n).padStart(12,'0')}})()};
 const sandbox={crypto,TextEncoder,Uint8Array,Array,Map,Set,JSON,Math,Number,String,Object,Error,Promise};
 sandbox.globalThis=sandbox;
 vm.runInNewContext(syncSource,sandbox);
 const client=sandbox.MazraatiSharedSync.create(storage,fetcher);
 assert.deepEqual(Array.from(await client.allocateRabbitIds('F',2)),['F5','F20']);
 assert.equal(requestBody.p_count,1,'only the missing ID should be reserved');
 assert.equal(client.reservedRabbitIdCounts().F,0);
});

test('cloud allocator does not reserve a new block when the current block is sufficient',async()=>{
 const syncSource=fs.readFileSync('shared-sync.js','utf8');
 const farmId='11111111-1111-4111-8111-111111111111';
 const storage={values:new Map([
  ['mazraati_shared_sync_config_v1',JSON.stringify({url:'https://example.supabase.co',anonKey:'x'.repeat(30),farmId})],
  ['mazraati_shared_sync_session_v1',JSON.stringify({access_token:'test-access-token'})],
  ['mazraati_shared_sync_id_blocks_v1',JSON.stringify({[farmId]:{F:{next:6,last:8,reservationId:'old'}}})]
 ]),getItem(key){return this.values.get(key)??null;},setItem(key,value){this.values.set(key,String(value));},removeItem(key){this.values.delete(key)}};
 let calls=0;
 const sandbox={crypto:{randomUUID:()=> '22222222-2222-4222-8222-222222222222'},TextEncoder,Uint8Array,Array,Map,Set,JSON,Math,Number,String,Object,Error,Promise,globalThis:null};
 sandbox.globalThis=sandbox;
 vm.runInNewContext(syncSource,sandbox);
 const client=sandbox.MazraatiSharedSync.create(storage,async()=>{calls++;throw Error('unexpected network request')});
 assert.deepEqual(Array.from(await client.allocateRabbitIds('F',2)),['F6','F7']);
 assert.equal(calls,0);
});


test('offline real and demo datasets keep independent monotonic counters across switching',()=>{
 const {api,sandbox}=allocatorHarness({demo:false,rabbits:[]});
 assert.deepEqual(Array.from(api.nextLocalRabbitIds('F',1)),['F1']);
 sandbox.IS_DEMO_MODE=true;
 assert.deepEqual(Array.from(api.nextLocalRabbitIds('F',1)),['F1']);
 sandbox.IS_DEMO_MODE=false;
 sandbox.db.rabbits=[];
 assert.deepEqual(Array.from(api.nextLocalRabbitIds('F',1)),['F2']);
 sandbox.IS_DEMO_MODE=true;
 sandbox.db.rabbits=[];
 assert.deepEqual(Array.from(api.nextLocalRabbitIds('F',1)),['F2']);
});
/);
 assert.match(sql,/create or replace function public\.mazraati_reserve_rabbit_ids/);
 assert.doesNotMatch(sql,/\[0-9\]\+\s*\n\s*insert into/);
});


test('cloud allocator consumes a partial reserved block then reserves only the deficit', async()=>{
 const syncSource=fs.readFileSync('shared-sync.js','utf8');
 const storage={
  values:new Map([['mazraati_shared_sync_config_v1',JSON.stringify({url:'https://example.supabase.co',anonKey:'x'.repeat(30),farmId:'11111111-1111-4111-8111-111111111111'})],
   ['mazraati_shared_sync_session_v1',JSON.stringify({access_token:'test-access-token'})],
   ['mazraati_shared_sync_id_blocks_v1',JSON.stringify({'11111111-1111-4111-8111-111111111111':{F:{next:5,last:5,reservationId:'old'}}})]]),
  getItem(key){return this.values.has(key)?this.values.get(key):null;},
  setItem(key,value){this.values.set(key,String(value));},
  removeItem(key){this.values.delete(key);}
 };
 let requestBody=null;
 const fetcher=async(url,options)=>{
  requestBody=JSON.parse(options.body);
  return {ok:true,status:200,json:async()=>({ok:true,duplicate:false,prefix:'F',first_number:20,last_number:20})};
 };
 const crypto={randomUUID:(()=>{let n=0;return ()=>{n++;return '22222222-2222-4222-8222-'+String(n).padStart(12,'0')}})()};
 const sandbox={crypto,TextEncoder,Uint8Array,Array,Map,Set,JSON,Math,Number,String,Object,Error,Promise};
 sandbox.globalThis=sandbox;
 vm.runInNewContext(syncSource,sandbox);
 const client=sandbox.MazraatiSharedSync.create(storage,fetcher);
 assert.deepEqual(Array.from(await client.allocateRabbitIds('F',2)),['F5','F20']);
 assert.equal(requestBody.p_count,1,'only the missing ID should be reserved');
 assert.equal(client.reservedRabbitIdCounts().F,0);
});

test('cloud allocator does not reserve a new block when the current block is sufficient',async()=>{
 const syncSource=fs.readFileSync('shared-sync.js','utf8');
 const farmId='11111111-1111-4111-8111-111111111111';
 const storage={values:new Map([
  ['mazraati_shared_sync_config_v1',JSON.stringify({url:'https://example.supabase.co',anonKey:'x'.repeat(30),farmId})],
  ['mazraati_shared_sync_session_v1',JSON.stringify({access_token:'test-access-token'})],
  ['mazraati_shared_sync_id_blocks_v1',JSON.stringify({[farmId]:{F:{next:6,last:8,reservationId:'old'}}})]
 ]),getItem(key){return this.values.get(key)??null;},setItem(key,value){this.values.set(key,String(value));},removeItem(key){this.values.delete(key)}};
 let calls=0;
 const sandbox={crypto:{randomUUID:()=> '22222222-2222-4222-8222-222222222222'},TextEncoder,Uint8Array,Array,Map,Set,JSON,Math,Number,String,Object,Error,Promise,globalThis:null};
 sandbox.globalThis=sandbox;
 vm.runInNewContext(syncSource,sandbox);
 const client=sandbox.MazraatiSharedSync.create(storage,async()=>{calls++;throw Error('unexpected network request')});
 assert.deepEqual(Array.from(await client.allocateRabbitIds('F',2)),['F6','F7']);
 assert.equal(calls,0);
});


test('offline real and demo datasets keep independent monotonic counters across switching',()=>{
 const {api,sandbox}=allocatorHarness({demo:false,rabbits:[]});
 assert.deepEqual(Array.from(api.nextLocalRabbitIds('F',1)),['F1']);
 sandbox.IS_DEMO_MODE=true;
 assert.deepEqual(Array.from(api.nextLocalRabbitIds('F',1)),['F1']);
 sandbox.IS_DEMO_MODE=false;
 sandbox.db.rabbits=[];
 assert.deepEqual(Array.from(api.nextLocalRabbitIds('F',1)),['F2']);
 sandbox.IS_DEMO_MODE=true;
 sandbox.db.rabbits=[];
 assert.deepEqual(Array.from(api.nextLocalRabbitIds('F',1)),['F2']);
});
