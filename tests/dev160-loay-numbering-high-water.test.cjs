'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');

test('Loay keeps B30-B63 history and rejects stale shared numbers such as B38',async()=>{
 const rabbits=[...Array.from({length:34},(_,i)=>({id:'B'+(i+30)})),{id:'M7',previousIds:['F10'],archived:true},{id:'M8',previousIds:['F11']},{id:'F15'}];
 const start=app.indexOf('const idWasUsed='),end=app.indexOf('const isKitRecord=',start);
 assert.ok(start>=0&&end>start);
 const sandbox={db:{rabbits},sharedSyncClient:{config:()=>({url:'https://farm.invalid',anonKey:'test',farmId:'farm'}),session:()=>({access_token:'token'}),allocateRabbitIds:async(prefix)=>prefix==='B'?['B38']:['M7']}};
 vm.runInNewContext(app.slice(start,end)+';globalThis.api={allocateRabbitIds,allocateBirthKitIds,allocateRabbitIdForSexConversion};',sandbox);
 assert.deepEqual(Array.from(await sandbox.api.allocateBirthKitIds(1)),['B64']);
 assert.deepEqual(Array.from(await sandbox.api.allocateRabbitIds('M',1)),['M9']);
 assert.equal(await sandbox.api.allocateRabbitIdForSexConversion('M'),'M9');
});

test('Loay accepts fresh shared reservations only above the local last-used serial',async()=>{
 const rabbits=[...Array.from({length:34},(_,i)=>({id:'B'+(i+30)})),{id:'M7',previousIds:['F10'],archived:true},{id:'M8',previousIds:['F11']},{id:'F15'}];
 const start=app.indexOf('const idWasUsed='),end=app.indexOf('const isKitRecord=',start);
 const sandbox={db:{rabbits},sharedSyncClient:{config:()=>({url:'https://farm.invalid',anonKey:'test',farmId:'farm'}),session:()=>({access_token:'token'}),allocateRabbitIds:async(prefix)=>prefix==='B'?['B64']:['M9']}};
 vm.runInNewContext(app.slice(start,end)+';globalThis.api={allocateRabbitIds,allocateBirthKitIds,allocateRabbitIdForSexConversion};',sandbox);
 assert.deepEqual(Array.from(await sandbox.api.allocateBirthKitIds(1)),['B64']);
 assert.equal(await sandbox.api.allocateRabbitIdForSexConversion('M'),'M9');
});
