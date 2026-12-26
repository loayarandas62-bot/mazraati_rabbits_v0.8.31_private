'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('Mohammad dev157 blocks first transfer during automatic sync and asks for manual approval', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  assert.match(app, /if\(!sharedSyncClient\.readBase\(\)\)/);
  assert.match(app, /if\(!manual\)\{status\.textContent='السجل المحلي يحتوي بيانات والسحابة فارغة/);
  assert.match(app, /if\(!manual\)\{status\.textContent='السجل المحلي فارغ والسجل السحابي يحتوي بيانات/);
  assert.match(app, /if\(!localEmpty&&!remoteEmpty&&\(firstCheck\.status==='different'\|\|firstCheck\.status==='identity-required'\)\)\{/);
  assert.match(app, /تأكيد الدمج الأولي/);
  const sync = fs.readFileSync('shared-sync.js', 'utf8');
  assert.match(sync, /function mergeInitialSnapshots\(local,remote\)/);
  assert.match(app, /synchronize\(JSON\.parse\(localSnapshot\),undefined,allowFirstTransfer\)/);
  assert.match(app, /!firstCheck\.localIdentity\?\.ready/);
  assert.match(app, /firstCheck\.cloudIdentity\?\.duplicates/);
});

test('Mohammad dev160 sync preview is strictly read-only and never creates legacy rabbit identities', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  const start = app.indexOf('async function handleSharedSyncPreviewEarly()');
  const end = app.indexOf('async function handleSharedSyncConnectEarly()', start);
  const preview = app.slice(start, end);
  assert.ok(preview.includes('inspectSync(db)'));
  assert.doesNotMatch(preview, /ensureLegacyRabbitIdentities/);
  assert.doesNotMatch(preview, /localStorage\.setItem/);
  assert.doesNotMatch(preview, /makeBackup/);
  assert.doesNotMatch(preview, /lastSavedDb\s*=/);
  assert.match(preview, /لم تُعدّل بيانات الهاتف أو السحابة/);
});

test('Mohammad dev157 engine blocks both first-transfer directions without explicit approval', () => {
  const sync = fs.readFileSync('shared-sync.js', 'utf8');
  assert.match(sync, /async function synchronize\(localState,operationId,allowFirstTransfer=false\)/);
  assert.match(sync, /localEmpty&&!remoteEmpty&&!allowFirstTransfer/);
  assert.match(sync, /remoteEmpty&&!localEmpty&&!allowFirstTransfer/);
  assert.match(sync, /first-transfer-confirmation-required/);
});

test('Mohammad dev157 makes no cloud write before explicit first-upload approval', async () => {
  const source = fs.readFileSync('shared-sync.js', 'utf8');
  const farmId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const userId = '11111111-1111-4111-8111-111111111111';
  const operationId = '33333333-3333-4333-8333-333333333333';
  const remote = { farm_id: farmId, revision: 0, state: {
    rabbits: [], matings: [], litters: [], reminders: [], alerts: [], expenses: [], sales: []
  }};
  let writes = 0;
  const map = new Map();
  const storage = { getItem:k=>map.has(k)?map.get(k):null, setItem:(k,v)=>map.set(k,String(v)), removeItem:k=>map.delete(k) };
  const context = {
    TextEncoder, Uint8Array, Map, Set, JSON, Error, Object, Array, String, Number, Promise, RegExp,
    crypto: { randomUUID:()=>operationId, subtle:{digest:async()=>new Uint8Array(32).buffer} }
  };
  context.globalThis=context;
  vm.runInNewContext(source,context);
  const client=context.MazraatiSharedSync.create(storage,async(url)=>{
    if(url.includes('/auth/v1/token?grant_type=password')) return {ok:true,status:200,json:async()=>({
      access_token:'token',refresh_token:'refresh',expires_in:3600,user:{id:userId,email:'test@example.com'}
    })};
    if(url.includes('mazraati_get_shared_state')) return {ok:true,status:200,json:async()=>remote};
    if(url.includes('mazraati_put_shared_state')) {writes++;return {ok:true,status:200,json:async()=>({ok:true,revision:1})};}
    throw Error('Unexpected request '+url);
  });
  client.saveConfig({url:'https://example.supabase.co',anonKey:'abcdefghijklmnopqrstuvwx',farmId});
  await client.signIn('test@example.com','test-password');
  const local={rabbits:[{id:'F1',syncId:userId}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
  const blocked=await client.synchronize(local,operationId);
  assert.equal(blocked.status,'first-transfer-confirmation-required');
  assert.equal(blocked.direction,'upload');
  assert.equal(writes,0);
  const approved=await client.synchronize(local,operationId,true);
  assert.equal(approved.status,'uploaded');
  assert.equal(writes,1);
});

test('Mohammad dev157 keeps records from all seven farm collections in a three-way merge', () => {
  const source=fs.readFileSync('shared-sync.js','utf8');
  const storage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
  const context={TextEncoder,Uint8Array,Map,Set,JSON,Error,Object,Array,String,Number,Promise,RegExp};
  context.globalThis=context;
  vm.runInNewContext(source,context);
  const api=context.MazraatiSharedSync.create(storage,async()=>{throw Error('network not expected')});
  const base={rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
  const local={
    rabbits:[{id:'F1',syncId:'11111111-1111-4111-8111-111111111111'}],
    matings:[{id:'T1'}],litters:[{id:'L1'}],reminders:[{id:'R1'}],
    alerts:[{id:'A1'}],expenses:[{id:'E1'}],sales:[{id:'S1'}]
  };
  const merged=api.mergeSnapshots(base,local,base);
  assert.equal(merged.ok,true);
  for(const key of Object.keys(base)) assert.equal(merged.state[key][0].id,local[key][0].id,key);
});

test('Mohammad dev157 saves locally before queueing shared sync and binds all four sync controls', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  const saveStart = app.indexOf('function save(){');
  const saveEnd = app.indexOf('\n}', saveStart);
  const saveBody = app.slice(saveStart, saveEnd);
  assert.ok(saveBody.indexOf('localStorage.setItem(KEY,raw)') < saveBody.indexOf('queueSharedSync(false)'));
  assert.match(app, /\['sharedSyncTestBtn',handleSharedSyncTestEarly\]/);
  assert.match(app, /\['sharedSyncPreviewBtn',handleSharedSyncPreviewEarly\]/);
  assert.match(app, /\['sharedSyncNowBtn',\(\)=>queueSharedSync\(true\)\]/);
  assert.match(app, /\['sharedSyncConnectBtn',handleSharedSyncConnectEarly\]/);
});

test('Mohammad dev160 packages and loads the sync UI guard without overriding app click handlers', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const sw = fs.readFileSync('sw.js', 'utf8');
  const syncBuild = fs.readFileSync('scripts/sync-www.cjs', 'utf8');
  const app = fs.readFileSync('app.js', 'utf8');
  const guard = fs.readFileSync('sync-ui-guard.js', 'utf8');
  assert.ok(html.indexOf('app.js?v=0.8.48-dev.160') < html.indexOf('sync-ui-guard.js'), 'guard loads after the app has bound its click handlers');
  assert.match(sw, /\.\/sync-ui-guard\.js/);
  assert.match(syncBuild, /'sync-ui-guard\.js'/);
  assert.match(syncBuild, /html\.includes\('sync-ui-guard\.js'\)/);
  assert.match(guard, /!button\.dataset\.syncHandlerBound/);
  assert.match(app, /button\.addEventListener\('click'[\s\S]*?button&&button\.dataset\)button\.dataset\.syncHandlerBound='true'/);
  assert.match(guard, /root\.MazraatiSharedSync/);
  assert.match(guard, /root\.MazraatiDataMode/);
});
