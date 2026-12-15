'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../shared-sync.js');
function storageMock(){const map=new Map();return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}}
const valid={url:'https://example.supabase.co',anonKey:'a'.repeat(40),farmId:'123e4567-e89b-42d3-a456-426614174000'};
test('shared sync config validates HTTPS, public key and farm UUID',()=>{
 const api=MazraatiSharedSync.create(storageMock(),async()=>{throw Error('network should not be called')});
 assert.throws(()=>api.saveConfig({...valid,url:'http://example.supabase.co'}),/https/);
 assert.throws(()=>api.saveConfig({...valid,farmId:'not-a-uuid'}),/معرّف/);
 assert.equal(api.saveConfig(valid),true);
});
test('sign in stores refreshable session but never stores the password',async()=>{
 const storage=storageMock(),api=MazraatiSharedSync.create(storage,async(url,opts)=>({ok:true,status:200,json:async()=>({access_token:'access',refresh_token:'refresh',expires_in:3600,user:{id:'user-1',email:'loay@example.com'}})}));
 api.saveConfig(valid);const user=await api.signIn('loay@example.com','secret-password');
 assert.equal(user.userId,'user-1');
 assert.equal(JSON.parse(storage.getItem(MazraatiSharedSync.SESSION_KEY)).refresh_token,'refresh');
 assert.equal([...['mazraati_shared_sync_config_v1','mazraati_shared_sync_session_v1']].some(k=>storage.getItem(k)?.includes('secret-password')),false);
});
test('shared read stores server revision and writes use optimistic revision plus operation UUID',async()=>{
 const storage=storageMock(),calls=[];
 const api=MazraatiSharedSync.create(storage,async(url,opts)=>{calls.push({url,body:opts.body});return {ok:true,status:200,json:async()=>url.includes('get_shared')?{farm_id:valid.farmId,revision:4,state:{rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]}}:{ok:true,duplicate:false,revision:5}}});
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token',refresh_token:'refresh'}));
 const snapshot=await api.getState();assert.equal(snapshot.revision,4);assert.equal(api.revision(),4);
 const operation='123e4567-e89b-42d3-a456-426614174001';
 const result=await api.putState(snapshot.state,4,operation);assert.equal(result.revision,5);assert.equal(api.revision(),5);
 assert.equal(JSON.parse(calls[1].body).p_expected_revision,4);assert.equal(JSON.parse(calls[1].body).p_operation_id,operation);
});
test('expired access token refreshes once and retries authenticated RPC',async()=>{
 const storage=storageMock(),seen=[];
 const api=MazraatiSharedSync.create(storage,async(url,opts)=>{seen.push(url);if(url.includes('rpc/'))return seen.filter(x=>x.includes('rpc/')).length===1?{ok:false,status:401,json:async()=>({message:'expired'})}:{ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:0,state:{rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]}})};return {ok:true,status:200,json:async()=>({access_token:'new-access',refresh_token:'new-refresh',expires_in:3600})}});
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'old',refresh_token:'refresh'}));
 const value=await api.getState();assert.equal(value.revision,0);assert.equal(seen.filter(x=>x.includes('rpc/')).length,2);
});

test('revision conflict is surfaced without advancing local revision',async()=>{
 const storage=storageMock(),api=MazraatiSharedSync.create(storage,async()=>({ok:true,status:200,json:async()=>({ok:false,conflict:true,current:{revision:9,state:{rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]}}})}));
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));storage.setItem(MazraatiSharedSync.REVISION_KEY,'8');
 const result=await api.putState({rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]},8,'123e4567-e89b-42d3-a456-426614174002');
 assert.equal(result.conflict,true);assert.equal(result.current.revision,9);assert.equal(api.revision(),8);
});
test('sign out clears credentials and revision from local session storage',()=>{
 const storage=storageMock(),api=MazraatiSharedSync.create(storage,async()=>{throw Error('unexpected')});
 storage.setItem(MazraatiSharedSync.SESSION_KEY,'{}');storage.setItem(MazraatiSharedSync.REVISION_KEY,'3');api.clearSession();
 assert.equal(storage.getItem(MazraatiSharedSync.SESSION_KEY),null);assert.equal(storage.getItem(MazraatiSharedSync.REVISION_KEY),null);
});

test('write rejects malformed local state before any network request',async()=>{
 let calls=0;const api=MazraatiSharedSync.create(storageMock(),async()=>{calls++;throw Error('network must not be called')});
 api.saveConfig(valid);
 const storage=storageMock();storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const authenticated=MazraatiSharedSync.create(storage,async()=>{calls++;throw Error('network must not be called')});
 authenticated.saveConfig(valid);
 await assert.rejects(()=>authenticated.putState({rabbits:[]},0,'123e4567-e89b-42d3-a456-426614174003'),/بنية سجل/);
 assert.equal(calls,0);
});
test('read rejects a different farm identity and does not advance revision',async()=>{
 const storage=storageMock(),api=MazraatiSharedSync.create(storage,async()=>({ok:true,status:200,json:async()=>({farm_id:'123e4567-e89b-42d3-a456-426614174099',revision:12,state:{rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]}})}));
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 await assert.rejects(()=>api.getState(),/هوية المزرعة/);
 assert.equal(api.revision(),0);
});
test('write rejects an oversized payload before network transmission',async()=>{
 let calls=0;const storage=storageMock(),api=MazraatiSharedSync.create(storage,async()=>{calls++;throw Error('network must not be called')});
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const state={rabbits:[{syncId:'123e4567-e89b-42d3-a456-426614174020',notes:'x'.repeat(1050000)}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 await assert.rejects(()=>api.putState(state,0,'123e4567-e89b-42d3-a456-426614174004'),/1 ميغابايت/);
 assert.equal(calls,0);
});

test('read-only inspection classifies equal snapshots without writing',async()=>{
 const state={rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const storage=storageMock(),api=MazraatiSharedSync.create(storage,async()=>({ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:3,state})}));
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.inspectSync(state);
 assert.equal(result.status,'equal');assert.equal(result.revision,3);assert.equal(result.localCounts.rabbits,0);
});
test('read-only inspection distinguishes an empty local record from populated cloud data',async()=>{
 const local={rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const remote={...local,rabbits:[{id:'F1',syncId:'123e4567-e89b-42d3-a456-426614174010'}]};
 const storage=storageMock(),api=MazraatiSharedSync.create(storage,async()=>({ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:5,state:remote})}));
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.inspectSync(local);
 assert.equal(result.status,'local-empty');assert.equal(result.cloudCounts.rabbits,1);
});
test('read-only inspection reports differing populated snapshots instead of merging them',async()=>{
 const local={rabbits:[{id:'F1',syncId:'123e4567-e89b-42d3-a456-426614174011'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const remote={...local,rabbits:[{id:'F2',syncId:'123e4567-e89b-42d3-a456-426614174012'}]};
 const storage=storageMock(),api=MazraatiSharedSync.create(storage,async()=>({ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:6,state:remote})}));
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.inspectSync(local);
 assert.equal(result.status,'different');
});

test('read-only inspection treats reordered JSON object keys as the same data',async()=>{
 const local={rabbits:[{id:'F1',syncId:'123e4567-e89b-42d3-a456-426614174013',name:'A'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const remote={rabbits:[{name:'A',syncId:'123e4567-e89b-42d3-a456-426614174013',id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const storage=storageMock(),api=MazraatiSharedSync.create(storage,async()=>({ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:7,state:remote})}));
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.inspectSync(local);
 assert.equal(result.status,'equal');
});

test('legacy rabbit records without stable UUIDs require explicit identity reconciliation',async()=>{
 const state={rabbits:[{id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const storage=storageMock(),api=MazraatiSharedSync.create(storage,async()=>({ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:2,state})}));
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.inspectSync(state);
 assert.equal(result.status,'identity-required');assert.equal(result.localIdentity.missing,1);assert.equal(result.cloudIdentity.missing,1);
});
test('write rejects missing or duplicate stable rabbit UUIDs before network transmission',async()=>{
 let calls=0;const storage=storageMock(),api=MazraatiSharedSync.create(storage,async()=>{calls++;throw Error('network must not be called')});
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const base={matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 await assert.rejects(()=>api.putState({...base,rabbits:[{id:'F1'}]},0,'123e4567-e89b-42d3-a456-426614174014'),/هوية الأرانب/);
 const duplicate='123e4567-e89b-42d3-a456-426614174015';
 await assert.rejects(()=>api.putState({...base,rabbits:[{id:'F1',syncId:duplicate},{id:'F2',syncId:duplicate}]},0,'123e4567-e89b-42d3-a456-426614174016'),/هوية الأرانب/);
 assert.equal(calls,0);
});

test('central ID reservations persist a device identity and consume reserved numbers exactly once',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'crypto');
 const ids=['123e4567-e89b-42d3-a456-426614174020','123e4567-e89b-42d3-a456-426614174021'];
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{randomUUID:()=>ids.shift()}});
 try{
  const storage=storageMock(),calls=[];
  const api=MazraatiSharedSync.create(storage,async(url,opts)=>{calls.push({url,body:JSON.parse(opts.body)});return {ok:true,status:200,json:async()=>({ok:true,duplicate:false,prefix:'M',first_number:31,last_number:33})}});
  api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
  const block=await api.reserveRabbitIds('M',3);
  assert.deepEqual(block,{prefix:'M',first:31,last:33,duplicate:false});
  assert.equal(calls[0].body.p_device_id,'123e4567-e89b-42d3-a456-426614174020');
  assert.equal(calls[0].body.p_reservation_id,'123e4567-e89b-42d3-a456-426614174021');
  assert.equal(api.deviceId(),'123e4567-e89b-42d3-a456-426614174020');
  assert.deepEqual(api.reservedRabbitIdCounts(),{M:3,F:0,B:0});
  assert.equal(api.takeReservedRabbitId('M'),'M31');
  assert.equal(api.takeReservedRabbitId('M'),'M32');
  assert.equal(api.takeReservedRabbitId('M'),'M33');
  assert.deepEqual(api.reservedRabbitIdCounts(),{M:0,F:0,B:0});
  assert.throws(()=>api.takeReservedRabbitId('M'),/لا توجد أرقام/);
 }finally{if(original)Object.defineProperty(globalThis,'crypto',original);else delete globalThis.crypto}
});

test('central ID reservations reject overwriting an unused local block and malformed server ranges',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'crypto');
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{randomUUID:()=> '123e4567-e89b-42d3-a456-426614174022'}});
 try{
  const storage=storageMock();let calls=0;
  const api=MazraatiSharedSync.create(storage,async()=>{calls++;return {ok:true,status:200,json:async()=>({ok:true,duplicate:false,prefix:'F',first_number:8,last_number:8})}});
  api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
  await api.reserveRabbitIds('F',1);
  await assert.rejects(()=>api.reserveRabbitIds('F',1),/استهلكه/);
  assert.equal(calls,1);
 }finally{if(original)Object.defineProperty(globalThis,'crypto',original);else delete globalThis.crypto}
});

test('reserved rabbit numbers are isolated by shared farm ID',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'crypto');
 const ids=['123e4567-e89b-42d3-a456-426614174030','123e4567-e89b-42d3-a456-426614174031'];
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{randomUUID:()=>ids.shift()}});
 try{
  const storage=storageMock(),api=MazraatiSharedSync.create(storage,async()=>({ok:true,status:200,json:async()=>({ok:true,duplicate:false,prefix:'F',first_number:4,last_number:5})}));
  api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
  await api.reserveRabbitIds('F',2);
  api.saveConfig({...valid,farmId:'123e4567-e89b-42d3-a456-426614174099'});
  assert.deepEqual(api.reservedRabbitIdCounts(),{M:0,F:0,B:0});
  assert.throws(()=>api.takeReservedRabbitId('F'),/لا توجد أرقام/);
 }finally{if(original)Object.defineProperty(globalThis,'crypto',original);else delete globalThis.crypto}
});

test('a lost reservation response is retried with the same persisted reservation UUID',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'crypto');
 const ids=['123e4567-e89b-42d3-a456-426614174023','123e4567-e89b-42d3-a456-426614174024'];
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{randomUUID:()=>ids.shift()}});
 try{
  const storage=storageMock(),calls=[];let attempts=0;
  const api=MazraatiSharedSync.create(storage,async(url,opts)=>{
   calls.push(JSON.parse(opts.body));attempts++;
   if(attempts===1)throw Error('network dropped after server commit');
   return {ok:true,status:200,json:async()=>({ok:true,duplicate:true,prefix:'F',first_number:41,last_number:42})};
  });
  api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
  await assert.rejects(()=>api.reserveRabbitIds('F',2),/network dropped/);
  const result=await api.reserveRabbitIds('F',2);
  assert.equal(result.duplicate,true);
  assert.equal(calls.length,2);
  assert.equal(calls[0].p_reservation_id,calls[1].p_reservation_id);
  assert.equal(calls[0].p_device_id,calls[1].p_device_id);
  assert.deepEqual(api.reservedRabbitIdCounts(),{M:0,F:2,B:0});
 }finally{if(original)Object.defineProperty(globalThis,'crypto',original);else delete globalThis.crypto}
});

function syncState(rabbits=[],expenses=[]){return {rabbits,matings:[],litters:[],reminders:[],alerts:[],expenses,sales:[]}}
const rabbitSyncId='123e4567-e89b-42d3-a456-426614174031';
test('three-way merge combines independent local and cloud edits without losing either',()=>{
 const base=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'old'}],[]);
 const local=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'local edit'}],[]);
 const remote=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'old'}],[{id:'E1',item:'feed',amount:10,date:'2026-12-11'}]);
 const api=MazraatiSharedSync.create(storageMock(),async()=>{throw Error('network not expected')});
 const merged=api.mergeSnapshots(base,local,remote);
 assert.equal(merged.ok,true);
 assert.equal(merged.state.rabbits[0].notes,'local edit');
 assert.equal(merged.state.expenses[0].id,'E1');
});
test('three-way merge stops when both devices changed the same record differently',()=>{
 const base=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'old'}]);
 const local=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'local'}]);
 const remote=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'cloud'}]);
 const api=MazraatiSharedSync.create(storageMock(),async()=>{throw Error('network not expected')});
 const merged=api.mergeSnapshots(base,local,remote);
 assert.equal(merged.ok,false);
 assert.equal(merged.reason,'conflict');
 assert.equal(merged.conflicts.length,1);
});
test('first sync uploads local data only when the cloud snapshot is empty',async()=>{
 const storage=storageMock(),calls=[];
 const local=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1'}]);
 const api=MazraatiSharedSync.create(storage,async(url,opts)=>{
  calls.push({url,body:opts.body});
  return {ok:true,status:200,json:async()=>url.includes('get_shared')?{farm_id:valid.farmId,revision:0,state:syncState()}:{ok:true,revision:1}};
 });
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.synchronize(local,'123e4567-e89b-42d3-a456-426614174041');
 assert.equal(result.status,'uploaded');assert.equal(result.revision,1);
 assert.equal(JSON.parse(calls[1].body).p_state.rabbits[0].syncId,rabbitSyncId);
 assert.equal(api.readBase().revision,1);
});
test('first sync never overwrites two different populated snapshots',async()=>{
 const storage=storageMock(),local=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1'}]);
 const cloud=syncState([{id:'F2',syncId:'123e4567-e89b-42d3-a456-426614174032',name:'F2'}]);
 let writes=0;
 const api=MazraatiSharedSync.create(storage,async(url)=>{if(url.includes('get_shared'))return {ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:2,state:cloud})};writes++;return {ok:true,status:200,json:async()=>({ok:true,revision:3})}});
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.synchronize(local,'123e4567-e89b-42d3-a456-426614174042');
 assert.equal(result.status,'synced');assert.equal(writes,1);assert.deepEqual(result.state.rabbits.map(r=>r.id).sort(),['F1','F2']);
});
test('sync downloads a populated cloud snapshot only when local data is empty',async()=>{
 const storage=storageMock(),cloud=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1'}]);
 const api=MazraatiSharedSync.create(storage,async()=>({ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:7,state:cloud})}));
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.synchronize(syncState(),'123e4567-e89b-42d3-a456-426614174043');
 assert.equal(result.status,'download');assert.equal(result.state.rabbits[0].id,'F1');
 assert.equal(api.readBase().revision,7);
});
test('sync refuses local rabbits without stable UUID identity',async()=>{
 let calls=0;const api=MazraatiSharedSync.create(storageMock(),async()=>{calls++;throw Error('network not expected')});
 const result=await api.synchronize(syncState([{id:'F1'}]),'123e4567-e89b-42d3-a456-426614174044');
 assert.equal(result.status,'identity-required');assert.equal(calls,0);
});

test('legacy rabbit IDs produce the same deterministic sync identity on both devices',async t=>{
 if(!globalThis.crypto?.subtle?.digest){t.skip('WebCrypto digest is unavailable');return}
 const first=MazraatiSharedSync.create(storageMock(),async()=>{throw Error('network not expected')});
 const second=MazraatiSharedSync.create(storageMock(),async()=>{throw Error('network not expected')});
 first.saveConfig(valid);second.saveConfig(valid);
 const a=syncState([{id:'F17',name:'F17'}]),b=syncState([{id:'F17',name:'F17'}]);
 const ra=await first.ensureLegacyRabbitIdentities(a),rb=await second.ensureLegacyRabbitIdentities(b);
 assert.equal(ra.assigned,1);assert.equal(rb.assigned,1);
 assert.equal(a.rabbits[0].syncId,b.rabbits[0].syncId);
 assert.match(a.rabbits[0].syncId,/^[0-9a-f-]{36}$/i);
});

test('established sync pushes a safe three-way merge of local and cloud edits',async()=>{
 const storage=storageMock(),base=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'old'}],[]);
 const local=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'local edit'}],[]);
 const cloud=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'old'}],[{id:'E1',item:'feed',amount:10,date:'2026-12-11'}]);
 storage.setItem('mazraati_shared_sync_base_v1:'+valid.farmId,JSON.stringify({state:base,revision:4}));
 const calls=[];
 const api=MazraatiSharedSync.create(storage,async(url,opts)=>{
  calls.push({url,body:opts.body});
  return {ok:true,status:200,json:async()=>url.includes('get_shared')?{farm_id:valid.farmId,revision:5,state:cloud}:{ok:true,revision:6}};
 });
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.synchronize(local,'123e4567-e89b-42d3-a456-426614174051');
 assert.equal(result.status,'synced');assert.equal(result.revision,6);
 const sent=JSON.parse(calls[1].body).p_state;
 assert.equal(sent.rabbits[0].notes,'local edit');assert.equal(sent.expenses[0].id,'E1');
 assert.equal(api.readBase().revision,6);
});
test('established sync does not write when both devices changed the same rabbit differently',async()=>{
 const storage=storageMock(),base=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'old'}]);
 const local=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'local'}]);
 const cloud=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1',notes:'cloud'}]);
 storage.setItem('mazraati_shared_sync_base_v1:'+valid.farmId,JSON.stringify({state:base,revision:9}));
 let writes=0;
 const api=MazraatiSharedSync.create(storage,async(url)=>{if(url.includes('put_shared'))writes++;return {ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:10,state:cloud})}});
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.synchronize(local,'123e4567-e89b-42d3-a456-426614174052');
 assert.equal(result.status,'conflict');assert.equal(writes,0);assert.equal(api.readBase().revision,9);
});

test('first sync reconciles legacy rabbit identities in both local and cloud snapshots',async t=>{
 if(!globalThis.crypto?.subtle?.digest){t.skip('WebCrypto digest is unavailable');return}
 const storage=storageMock(),local=syncState([{id:'F17',name:'F17'}]),cloud=syncState([{id:'F17',name:'F17'}]);
 const api=MazraatiSharedSync.create(storage,async()=>({ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:3,state:cloud})}));
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 await api.ensureLegacyRabbitIdentities(local);
 const result=await api.synchronize(local,'123e4567-e89b-42d3-a456-426614174061');
 assert.equal(result.status,'equal');
 assert.equal(local.rabbits[0].syncId,cloud.rabbits[0].syncId);
 assert.equal(api.readBase().state.rabbits[0].syncId,local.rabbits[0].syncId);
});

test('first shared sync safely unions distinct records from both populated devices',async()=>{
 const storage=storageMock(),writes=[];
 const local={rabbits:[{id:'F1',syncId:'123e4567-e89b-42d3-a456-426614174101',name:'Loay'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const remote={rabbits:[{id:'M1',syncId:'123e4567-e89b-42d3-a456-426614174102',name:'Mohammad'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const api=MazraatiSharedSync.create(storage,async(url,opts)=>{
  if(url.includes('get_shared'))return {ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:7,state:remote})};
  writes.push(JSON.parse(opts.body));
  return {ok:true,status:200,json:async()=>({ok:true,duplicate:false,revision:8})};
 });
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.synchronize(local,'123e4567-e89b-42d3-a456-426614174103');
 assert.equal(result.status,'synced');assert.equal(result.initialMerge,true);assert.equal(result.revision,8);
 assert.deepEqual(result.state.rabbits.map(r=>r.id).sort(),['F1','M1']);
 assert.equal(writes.length,1);assert.equal(writes[0].p_expected_revision,7);
 assert.equal(JSON.parse(storage.getItem('mazraati_shared_sync_base_v1:'+valid.farmId)).state.rabbits.length,2);
});
test('first shared sync stops on overlapping different rabbit records without writing',async()=>{
 const storage=storageMock();let writes=0;
 const id='123e4567-e89b-42d3-a456-426614174104';
 const local={rabbits:[{id:'F1',syncId:id,name:'Local'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const remote={rabbits:[{id:'F1',syncId:id,name:'Cloud'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const api=MazraatiSharedSync.create(storage,async(url)=>{if(url.includes('get_shared'))return {ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:9,state:remote})};writes++;throw Error('must not write conflicting records')});
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.synchronize(local,'123e4567-e89b-42d3-a456-426614174105');
 assert.equal(result.status,'conflict');assert.equal(result.conflicts.length,1);assert.equal(writes,0);
 assert.equal(api.readBase(),null);
});


test('archived rabbits survive when one device or both devices omit the row',()=>{
 const archived={id:'B24',syncId:rabbitSyncId,name:'B24',archived:true,archiveReason:'تم بيعه'};
 const base=syncState([archived]);
 const api=MazraatiSharedSync.create(storageMock(),async()=>{throw Error('network not expected')});
 const bothMissing=api.mergeSnapshots(base,syncState([]),syncState([]));
 assert.equal(bothMissing.ok,true);
 assert.deepEqual(bothMissing.state.rabbits,[archived]);
 const oneMissing=api.mergeSnapshots(base,syncState([]),syncState([archived]));
 assert.equal(oneMissing.ok,true);
 assert.deepEqual(oneMissing.state.rabbits,[archived]);
});

test('an archived rabbit created on one device is retained if the other device deleted its copy',()=>{
 const archived={id:'B25',syncId:rabbitSyncId,name:'B25',archived:true,archiveReason:'نافق'};
 const base=syncState([{id:'B25',syncId:rabbitSyncId,name:'B25',archived:false}]);
 const api=MazraatiSharedSync.create(storageMock(),async()=>{throw Error('network not expected')});
 const merged=api.mergeSnapshots(base,syncState([archived]),syncState([]));
 assert.equal(merged.ok,true);
 assert.deepEqual(merged.state.rabbits,[archived]);
});

test('restoring an archived rabbit conflicts with a deletion instead of silently losing the restore',()=>{
 const archived={id:'B26',syncId:rabbitSyncId,name:'B26',archived:true};
 const restored={...archived,archived:false,archiveReason:''};
 const base=syncState([archived]);
 const api=MazraatiSharedSync.create(storageMock(),async()=>{throw Error('network not expected')});
 const merged=api.mergeSnapshots(base,syncState([restored]),syncState([]));
 assert.equal(merged.ok,false);
 assert.equal(merged.reason,'conflict');
 assert.equal(merged.conflicts[0].reason,'archived-record-restore-vs-delete');
});


test('archive state is monotonic when a stale device still marks an archived rabbit active',()=>{
 const archived={id:'F90',syncId:rabbitSyncId,name:'F90',archived:true,archiveReason:'تم بيعه'};
 const active={...archived,archived:false,archiveReason:''};
 const api=MazraatiSharedSync.create(storageMock(),async()=>{throw Error('network not expected')});
 const staleLocal=api.mergeSnapshots(syncState([archived]),syncState([active]),syncState([archived]));
 assert.equal(staleLocal.ok,true);
 assert.equal(staleLocal.state.rabbits[0].archived,true);
 const staleCloud=api.mergeSnapshots(syncState([archived]),syncState([archived]),syncState([active]));
 assert.equal(staleCloud.ok,true);
 assert.equal(staleCloud.state.rabbits[0].archived,true);
 const concurrentArchive=api.mergeSnapshots(syncState([active]),syncState([archived]),syncState([active]));
 assert.equal(concurrentArchive.ok,true);
 assert.equal(concurrentArchive.state.rabbits[0].archived,true);
 const revertedOnBothDevices=api.mergeSnapshots(syncState([archived]),syncState([active]),syncState([active]));
 assert.equal(revertedOnBothDevices.ok,true);
 assert.equal(revertedOnBothDevices.state.rabbits[0].archived,true);
});


test('explicit later restore event wins over an archived snapshot while stale active copies do not',()=>{
 const archived={id:'F91',syncId:rabbitSyncId,name:'F91',archived:true,archiveEventAt:'2026-12-15T10:00:00.000Z'};
 const restored={...archived,archived:false,restoreEventAt:'2026-12-15T11:00:00.000Z'};
 const stale={...archived,archived:false,restoreEventAt:undefined};
 const api=MazraatiSharedSync.create(storageMock(),async()=>{throw Error('network not expected')});
 const intentional=api.mergeSnapshots(syncState([archived]),syncState([restored]),syncState([archived]));
 assert.equal(intentional.ok,true);
 assert.equal(intentional.state.rabbits[0].archived,false);
 const staleCopy=api.mergeSnapshots(syncState([archived]),syncState([stale]),syncState([archived]));
 assert.equal(staleCopy.ok,true);
 assert.equal(staleCopy.state.rabbits[0].archived,true);
});
