'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');

test('every rabbit creation path assigns a stable internal UUID',()=>{
 const creations=[...app.matchAll(/db\.rabbits\.push\(\{/g)];
 const identities=[...app.matchAll(/(?:syncId:(?:MazraatiSharedSync\.createRabbitSyncId|createSafeRabbitSyncId)\(\)|db\.rabbits\.push\(\{id,syncId,\.\.\.data)/g)];
 assert.equal(creations.length,8,'update this assertion only when a new rabbit creation path is reviewed');
 assert.equal(identities.length,creations.length,'every newly created rabbit must receive one stable UUID');
});

test('rabbit gender conversion keeps the same internal identity',()=>{
 const start=app.indexOf("const desiredPrefix=data.sex==='ذكر'?'M':data.sex==='أنثى'?'F':'B',currentPrefix=");
 const end=app.indexOf("}else data.name=r.name||r.id",start);
 assert.ok(start>=0&&end>start);
 const conversion=app.slice(start,end);
 assert.match(conversion,/r\.id=nextId/);
 assert.doesNotMatch(conversion,/syncId\s*=/,'gender conversion must not replace the internal UUID');
});

test('manual rabbit creation allocates a reserved ID and never falls back to a local counter',()=>{
 const start=app.indexOf("$('rabbitForm').onsubmit=async e=>");
 const end=app.indexOf("$('rabbitList').onclick",start);
 assert.ok(start>=0&&end>start);
 const handler=app.slice(start,end);
 assert.match(handler,/await allocateRabbitIds\(prefix,1\)/);
 assert.match(handler,/تعذر حجز رقم أرنب آمن/);
});

test('registered birth allocates the complete reserved kit batch before writing the litter',()=>{
 const start=app.indexOf("$('birthForm').onsubmit=async e=>");
 const end=app.indexOf("function parseFinanceRabbitIds",start);
 assert.ok(start>=0&&end>start);
 const handler=app.slice(start,end);
 assert.match(handler,/await allocateRabbitIds\('B',count\)/);
 assert.ok(handler.indexOf("allocateRabbitIds('B',count)")<handler.indexOf("db.litters.push(litter)"));
 assert.match(handler,/const kitId=kitIds\[i-1\]/);
});

test('rabbit sex conversion and finance purchase allocate reserved IDs',()=>{
  assert.match(app,/await allocateRabbitIdForSexConversion\(desiredPrefix\)/);
 assert.match(app,/\$\('financeForm'\)\.noValidate=true;\$\('financeForm'\)\.onsubmit=async e=>[\s\S]*?await allocateRabbitIds\(prefix,1\)/);
});

test('adding kits to an existing litter allocates all missing IDs before changing its count',()=>{
 const allocation=app.indexOf("allocateRabbitIds('B',count-kits.length)");
 const countUpdate=app.indexOf("l.count=count",allocation);
 assert.ok(allocation>=0&&countUpdate>allocation);
});

test('voice rabbit addition and voice birth use reserved ID allocation',()=>{
 assert.match(app,/async function handleVoiceRabbitCommand\(transcript\)/);
 assert.match(app,/async function handleVoiceBirthCommand\(transcript\)/);
 assert.match(app,/await allocateRabbitIds\(sex==='ذكر'\?'M':'F',1\)/);
 assert.match(app,/await allocateRabbitIds\('B',parsed\.count\)/);
 assert.match(app,/if\(parseVoiceBirthCommand\(raw\)\)\{void handleVoiceBirthCommand\(raw\);return;\}/);
 assert.match(app,/if\(parseVoiceRabbitCommand\(raw\)\)\{void handleVoiceRabbitCommand\(raw\);return;\}/);
});

test('voice purchase uses reserved IDs and all legacy local ID generators are removed',()=>{
 assert.match(app,/async function handleVoiceFinance\(transcript\)/);
 assert.match(app,/await allocateRabbitIds\(prefix,1\)/);
 assert.match(app,/if\(parseVoiceFinanceCommand\(raw\)\)\{void handleVoiceFinance\(raw\);return;\}/);
 assert.doesNotMatch(app,/nextKitId\(|nextSequentialId\(/);
});

test('local numbering remains available before shared-sync setup, but partial setup cannot fall back',async()=>{
 const start=app.indexOf('const idWasUsed='),end=app.indexOf('const isKitRecord=',start);
 const db={rabbits:[{id:'M1'}]};
 let config={url:'',anonKey:'',farmId:''};
 const client={config:()=>config,session:()=>null,allocateRabbitIds:async()=>{throw Error('unexpected shared call')}};
 const allocate=new Function('db','sharedSyncClient',app.slice(start,end)+';return allocateRabbitIds;')(db,client);
 assert.deepEqual(await allocate('F',2),['F1','F2']);
 config={url:'https://example.supabase.co',anonKey:'',farmId:'123e4567-e89b-42d3-a456-426614174000'};
 await assert.rejects(()=>allocate('F',1),/إعداد المزامنة غير مكتمل/);
});
test('finance purchases create a safe sync identity before adding the rabbit',()=>{
 const start=app.indexOf("$('financeForm').noValidate=true;$('financeForm').onsubmit=async e=>");
 const end=app.indexOf("$('reminderForm').onsubmit",start);
 assert.ok(start>=0&&end>start);
 const handler=app.slice(start,end);
 assert.match(handler,/db\.rabbits\.push\(\{id,syncId:createSafeRabbitSyncId\(\),name:id,sex,status/, 'finance purchase must use the safe identity helper');
 assert.match(app,/function createSafeRabbitSyncId\(\)[\s\S]*?if\(hasSync\)throw Error[\s\S]*?return createLocalRabbitSyncId\(\)/);
});
test('safe sync identity falls back only when shared sync is not configured',()=>{
 const start=app.indexOf('function createSafeRabbitSyncId()');
 const end=app.indexOf('\nconst esc=',start);
 assert.ok(start>=0&&end>start);
 const factory=new Function('MazraatiSharedSync','sharedSyncClient','createLocalRabbitSyncId',app.slice(start,end)+';return createSafeRabbitSyncId;');
 const offline=factory({createRabbitSyncId(){throw Error('WebView UUID unavailable')}},{config(){return {url:'',anonKey:'',farmId:''}}},()=> 'offline-uuid');
 assert.equal(offline(),'offline-uuid');
 const online=factory({createRabbitSyncId(){throw Error('WebView UUID unavailable')}},{config(){return {url:'https://example.test',anonKey:'key',farmId:'farm'}}},()=> 'offline-uuid');
 assert.throws(()=>online(),/هوية المزامنة الآمنة/);
});

test('rabbit edit snapshots previous IDs before sex conversion',()=>{
 const formStart=app.indexOf("$('rabbitForm').onsubmit=");
 const snapshot=app.indexOf('const oldIds=(r.previousIds||[]).slice();',formStart);
 const conversion=app.indexOf('const desiredPrefix=data.sex',formStart);
 assert.ok(formStart>=0&&snapshot>formStart&&conversion>snapshot);
 assert.ok(app.slice(conversion,conversion+900).includes('oldIds.filter(id=>id!==nextId)'));
});

test('sex conversion restores the previous ID when changing back from M or F to B',()=>{
 const start=app.indexOf('function findPreviousRabbitIdForPrefix(');
 const end=app.indexOf('async function allocateRabbitIdForSexConversion(',start);
 assert.ok(start>=0&&end>start);
 const sandbox={};
 new Function('sandbox',app.slice(start,end)+';sandbox.findPreviousRabbitIdForPrefix=findPreviousRabbitIdForPrefix;')(sandbox);
 const rabbit={id:'B30',previousIds:[]};
 const male=sandbox.findPreviousRabbitIdForPrefix(rabbit,'M');
 assert.equal(male,null);
 rabbit.previousIds.push(rabbit.id);
 rabbit.id='M7';
 assert.equal(sandbox.findPreviousRabbitIdForPrefix(rabbit,'B'),'B30');
 rabbit.previousIds=rabbit.previousIds.filter(id=>id!=='B30');
 rabbit.previousIds.push(rabbit.id);
 rabbit.id='B30';
 assert.equal(sandbox.findPreviousRabbitIdForPrefix(rabbit,'M'),'M7');
});

test('sex conversion restores the previous ID when changing back from M or F to B',()=>{
 const start=app.indexOf('function findPreviousRabbitIdForPrefix(');
 const end=app.indexOf('async function allocateRabbitIdForSexConversion(',start);
 assert.ok(start>=0&&end>start);
 const sandbox={};
 new Function('sandbox',app.slice(start,end)+';sandbox.findPreviousRabbitIdForPrefix=findPreviousRabbitIdForPrefix;')(sandbox);
 const rabbit={id:'B30',previousIds:[]};
 const male=sandbox.findPreviousRabbitIdForPrefix(rabbit,'M');
 assert.equal(male,null);
 rabbit.previousIds.push(rabbit.id);
 rabbit.id='M7';
 assert.equal(sandbox.findPreviousRabbitIdForPrefix(rabbit,'B'),'B30');
 rabbit.previousIds=rabbit.previousIds.filter(id=>id!=='B30');
 rabbit.previousIds.push(rabbit.id);
 rabbit.id='B30';
 assert.equal(sandbox.findPreviousRabbitIdForPrefix(rabbit,'M'),'M7');
});

test('sex conversion falls back to a unique local ID when shared sync is incomplete',async()=>{
 const start=app.indexOf('async function allocateRabbitIdForSexConversion(');
 const end=app.indexOf('\nconst isKitRecord',start);
 assert.ok(start>=0&&end>start);
 const factory=new Function('sharedSyncClient','nextLocalRabbitIds',app.slice(start,end)+';return allocateRabbitIdForSexConversion;');
 const offline=factory({
  config:()=>({url:'https://example.supabase.co',anonKey:'',farmId:'farm'}),
  session:()=>null,
  allocateRabbitIds:async()=>{throw Error('must not call shared allocation')}
 },(prefix,count)=>Array.from({length:count},(_,i)=>prefix+(7+i)));
 assert.equal(await offline('M'),'M7');
});
