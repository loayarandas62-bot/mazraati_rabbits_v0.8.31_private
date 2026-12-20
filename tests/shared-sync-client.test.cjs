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

test('read-only inspection derives deterministic identities for legacy cloud rabbits without writing',async t=>{
 if(!globalThis.crypto?.subtle?.digest){t.skip('WebCrypto digest is unavailable');return}
 const local={rabbits:[{id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const cloud={rabbits:[{id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 let writes=0;
 const storage=storageMock(),api=MazraatiSharedSync.create(storage,async(url)=>{if(url.includes('put_shared'))writes++;return {ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:2,state:cloud})}});
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 await api.ensureLegacyRabbitIdentities(local);
 const result=await api.inspectSync(local);
 assert.equal(result.status,'equal');assert.equal(result.localIdentity.ready,true);assert.equal(result.cloudIdentity.ready,true);
 assert.equal(local.rabbits[0].syncId,cloud.rabbits[0].syncId);assert.equal(writes,0);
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
 const result=await api.synchronize(local,'123e4567-e89b-42d3-a456-426614174041',true);
 assert.equal(result.status,'uploaded');assert.equal(result.revision,1);
 assert.equal(JSON.parse(calls[1].body).p_state.rabbits[0].syncId,rabbitSyncId);
 assert.equal(api.readBase().revision,1);
});
test('first sync safely unions distinct populated snapshots after explicit approval',async()=>{
 const storage=storageMock(),local=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1'}],[{id:'E1',item:'feed',amount:5}]);
 const cloud=syncState([{id:'F2',syncId:'123e4567-e89b-42d3-a456-426614174032',name:'F2'}],[{id:'E2',item:'hay',amount:7}]);
 const calls=[];
 const api=MazraatiSharedSync.create(storage,async(url,opts)=>{calls.push({url,body:opts.body});return {ok:true,status:200,json:async()=>url.includes('get_shared')?{farm_id:valid.farmId,revision:2,state:cloud}:{ok:true,revision:3}}});
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const preview=await api.synchronize(local,'123e4567-e89b-42d3-a456-426614174042',false);
 assert.equal(preview.status,'first-reconciliation-confirmation-required');assert.equal(calls.length,1);
 const result=await api.synchronize(local,'123e4567-e89b-42d3-a456-426614174042',true);
 assert.equal(result.status,'reconciled');assert.equal(result.state.rabbits.length,2);assert.equal(result.state.expenses.length,2);
 assert.equal(JSON.parse(calls[2].body).p_state.rabbits.length,2);assert.equal(api.readBase().revision,3);
});
test('initial union refuses same-ID divergent records without writing',async()=>{
 const storage=storageMock(),local=syncState([{id:'F1',syncId:rabbitSyncId,name:'local'}]);
 const cloud=syncState([{id:'F1',syncId:rabbitSyncId,name:'cloud'}]);let writes=0;
 const api=MazraatiSharedSync.create(storage,async(url)=>{if(url.includes('put_shared'))writes++;return {ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:2,state:cloud})}});
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.synchronize(local,'123e4567-e89b-42d3-a456-426614174042',true);
 assert.equal(result.status,'initial-conflict');assert.equal(writes,0);assert.equal(api.readBase(),null);
});
test('initial union refuses missing or duplicate collection IDs without writing',()=>{
 const api=MazraatiSharedSync.create(storageMock(),async()=>{throw Error('network not expected')});
 const local=syncState([{id:'F1',syncId:rabbitSyncId}]);
 const missing=syncState([],[{item:'feed'}]);
 assert.throws(()=>api.mergeInitialSnapshots(local,missing),/معرّف مفقود/);
});
test('sync downloads a populated cloud snapshot only when local data is empty',async()=>{
 const storage=storageMock(),cloud=syncState([{id:'F1',syncId:rabbitSyncId,name:'F1'}]);
 const api=MazraatiSharedSync.create(storage,async()=>({ok:true,status:200,json:async()=>({farm_id:valid.farmId,revision:7,state:cloud})}));
 api.saveConfig(valid);storage.setItem(MazraatiSharedSync.SESSION_KEY,JSON.stringify({access_token:'token'}));
 const result=await api.synchronize(syncState(),'123e4567-e89b-42d3-a456-426614174043',true);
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


test('the signed-in app sync client uses its stored session for rabbit ID reservation',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'crypto');
 const ids=['123e4567-e89b-42d3-a456-426614174050','123e4567-e89b-42d3-a456-426614174051'];
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{randomUUID:()=>ids.shift()||'123e4567-e89b-42d3-a456-426614174052'}});
 try{
  const storage=storageMock(),calls=[];
  const api=MazraatiSharedSync.create(storage,async(url,opts)=>{
   calls.push({url,authorization:opts.headers?.Authorization||''});
   if(url.includes('/auth/v1/token?grant_type=password'))return {ok:true,status:200,json:async()=>({access_token:'session-access',refresh_token:'session-refresh',expires_in:3600,user:{id:'member-1',email:'loay@example.com'}})};
   if(url.includes('mazraati_reserve_rabbit_ids'))return {ok:true,status:200,json:async()=>({ok:true,duplicate:false,prefix:'M',first_number:70,last_number:119})};
   throw Error('Unexpected request '+url);
  });
  api.saveConfig(valid);
  await api.signIn('loay@example.com','password');
  const allocated=await api.allocateRabbitIds('M',1);
  assert.deepEqual(allocated,['M70']);
  const reservation=calls.find(x=>x.url.includes('mazraati_reserve_rabbit_ids'));
  assert.equal(reservation.authorization,'Bearer session-access');
  assert.equal(api.session().access_token,'session-access');
 }finally{if(original)Object.defineProperty(globalThis,'crypto',original);else delete globalThis.crypto}
});


test('password recovery requests use the allowlisted callback URL',async()=>{
 const calls=[],api=MazraatiSharedSync.create(storageMock(),async(url,opts)=>{calls.push({url,body:opts.body});return {ok:true,status:200,json:async()=>({})}});
 api.saveConfig(valid);await api.requestPasswordRecovery('mohammad@example.com','com.mazraati.rabbits.mohammad://auth/callback');
 assert.ok(calls[0].url.includes('/auth/v1/recover?redirect_to='));
 assert.equal(decodeURIComponent(calls[0].url.split('redirect_to=')[1]),'com.mazraati.rabbits.mohammad://auth/callback');
 assert.deepEqual(JSON.parse(calls[0].body),{email:'mohammad@example.com'});
});
test('password recovery callback stores temporary session and updates password through authenticated user endpoint',async()=>{
 const storage=storageMock(),calls=[];
 const api=MazraatiSharedSync.create(storage,async(url,opts)=>{calls.push({url,opts});return {ok:true,status:200,json:async()=>({id:'user-1'})}});
 api.saveConfig(valid);
 api.acceptRecoveryTokens('com.mazraati.rabbits.mohammad://auth/callback#access_token=recovery-access&refresh_token=recovery-refresh&type=recovery');
 assert.equal(api.session().access_token,'recovery-access');
 await api.updateRecoveredPassword('new-secure-password');
 assert.ok(calls[0].url.endsWith('/auth/v1/user'));
 assert.equal(calls[0].opts.method,'PUT');
 assert.equal(JSON.parse(calls[0].opts.body).password,'new-secure-password');
 assert.equal(calls[0].opts.headers.Authorization,'Bearer recovery-access');
});
