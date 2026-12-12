'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('all rabbit creation paths call the client instance UUID factory, not the static namespace',()=>{
 const app=fs.readFileSync('app.js','utf8');
 assert.doesNotMatch(app,/MazraatiSharedSync\\.createRabbitSyncId\\s*\\(/);
 assert.ok((app.match(/sharedSyncClient\\.createRabbitSyncId\\s*\\(/g)||[]).length>=8);
});

test('shared sync client exposes a callable createRabbitSyncId method',()=>{
 const source=fs.readFileSync('shared-sync.js','utf8');
 const sandbox={crypto:{randomUUID:()=>'11111111-1111-4111-8111-111111111111'},fetch:()=>{},TextEncoder,Uint8Array,Array,Map,Set,JSON,Math,Number,String,Object,Error,Promise};
 sandbox.globalThis=sandbox;
 vm.runInNewContext(source,sandbox);
 const storage={getItem(){return null},setItem(){},removeItem(){}};
 const client=sandbox.MazraatiSharedSync.create(storage,async()=>({ok:true,json:async()=>({})}));
 assert.equal(typeof sandbox.MazraatiSharedSync.createRabbitSyncId,'undefined');
 assert.equal(typeof client.createRabbitSyncId,'function');
 assert.match(client.createRabbitSyncId(),/^[0-9a-f-]{36}$/i);
});
