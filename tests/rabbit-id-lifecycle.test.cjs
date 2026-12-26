const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.js', 'utf8');

test('temporary B identifiers are sequential and normalize padded adult IDs for lookup', () => {
  const start = app.indexOf('const idWasUsed=');
  const end = app.indexOf('\nfunction render()', start);
  assert.ok(start >= 0 && end > start);
  const context = { db: { rabbits: [{id:'M011',previousIds:['B1']}, {id:'B2'}, {id:'M001'}], matings:[], litters:[], sales:[], expenses:[] } };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.api={idWasUsed,normalizeRabbitLookup};', context);
  assert.equal(context.api.idWasUsed('B1'), true);
  assert.equal(context.api.idWasUsed('M001'), true);
  assert.equal(context.api.normalizeRabbitLookup('m001'), 'M1');
});

test('voice-created rabbits receive assignment timestamps for the latest-used serial display', () => {
  const start = app.indexOf("notes:'أُضيف بالصوت'");
  assert.ok(start >= 0);
  assert.match(app.slice(start, start + 300), /createdAt,idAssignedAt:createdAt/);
});

test('sex-converted offspring leave the weaning register but keep lineage', () => {
  const start = app.indexOf('const idWasUsed=');
  const end = app.indexOf('\nfunction render()', start);
  const context = { db: { rabbits: [] } };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.isKitRecord=isKitRecord;this.isOffspringRecord=isOffspringRecord;', context);
  const isKitRecord=context.isKitRecord, isOffspringRecord=context.isOffspringRecord;
  assert.equal(isKitRecord({id:'B5'}), true);
  assert.equal(isOffspringRecord({id:'B5'}), true);
  const converted={id:'M021',sex:'ذكر',previousIds:['B5'],litterId:'L1',parentIds:{mother:'F001',father:'M001'}};
  assert.equal(isKitRecord(converted), false);
  assert.equal(isOffspringRecord(converted), false);
  assert.deepEqual(converted.parentIds,{mother:'F001',father:'M001'});
  assert.equal(converted.litterId,'L1');
  assert.ok(app.includes("if(wasOffspring&&['ذكر','أنثى'].includes(data.sex)){delete r.weaningDate;delete r.weaningWeight}"));
  assert.ok(app.includes('${isOffspringRecord(r)?`<form id="weanForm"'));
  assert.equal(isOffspringRecord({id:'F014',sex:'أنثى',parentIds:{mother:'F001',father:'M001'}}), false);
  assert.equal(isOffspringRecord({id:'M001',sex:'ذكر'}), false);
  assert.match(app,/active\.filter\(isKitRecord\)\.length/);
  assert.match(app,/db\.rabbits\.filter\(r=>isOffspringRecord\(r\)&&!r\.archived\)/);
});

test('sales resolve shortened IDs to one canonical active rabbit ID', () => {
  const start = app.indexOf('const idWasUsed=');
  const end = app.indexOf('\nfunction render()', start);
  const context = { db: { rabbits: [
    {id:'M001'}, {id:'F003'}, {id:'B4'},
    {id:'M002'}, {id:'M02'}
  ] } };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.find=findRabbitByInputId;', context);
  assert.equal(context.find('m1').id, 'M001');
  assert.equal(context.find('F3').id, 'F003');
  assert.equal(context.find('b04').id, 'B4');
  assert.equal(context.find('M2'), null);
});

test('changing a kit gender updates the same rabbit references and preserves its old B ID', () => {
  const start = app.indexOf('function replaceRabbitId(');
  const end = app.indexOf('\nconst normalizeRabbitLookup', start);
  const context = { db: {
    rabbits: [{id:'B1',parentIds:{}}, {id:'child',parentIds:{mother:'B1',father:'B1'}}],
    matings:[{female:'B1',male:'B1'}], litters:[{mother:'B1',father:'B1'}],
    sales:[{rabbitId:'B1',rabbitIds:['B1']}], expenses:[{rabbitId:'B1',rabbitIds:['B1','F002']}]
  }};
  require('node:vm').runInNewContext(app.slice(start,end)+';this.replace=replaceRabbitId;',context);
  context.replace('B1','M011');
  assert.equal(context.db.rabbits[1].parentIds.mother,'M011');
  assert.equal(context.db.rabbits[0].id,'B1');
  assert.equal(context.db.rabbits[0].parentIds?.mother,undefined);
  assert.equal(context.db.matings[0].female,'M011');
  assert.equal(context.db.litters[0].father,'M011');
  assert.equal(context.db.sales[0].rabbitId,'M011');
  assert.deepEqual(Array.from(context.db.sales[0].rabbitIds),['M011']);
  assert.equal(context.db.expenses[0].rabbitId,'M011');
  assert.deepEqual(Array.from(context.db.expenses[0].rabbitIds),['M011','F002']);
  const rabbit=context.db.rabbits[0]; rabbit.previousIds=[...(rabbit.previousIds||[]),'B1']; rabbit.id='M011';
  assert.deepEqual(Array.from(rabbit.previousIds),['B1']);
});

test('rabbit search accepts numeric-only IDs, current IDs, and previous IDs without partial matches', () => {
  const start=app.indexOf('const normalizeRabbitLookup='),end=app.indexOf('\nfunction render()',start);
  assert.ok(start>=0&&end>start);
  const context={};
  require('node:vm').runInNewContext(app.slice(start,end)+';this.normalize=normalizeRabbitLookup;this.matches=rabbitIdMatchesQuery;',context);
  assert.equal(context.matches('M015','15'),true);
  assert.equal(context.matches('F015','15'),true);
  assert.equal(context.matches('B015','15'),true);
  assert.equal(context.matches('M015','M015'),true);
  assert.equal(context.matches('M015','M01'),false);
  assert.equal(context.matches('M015','5'),false);
  assert.match(app,/const rabbitMatches=q\?active\.filter\(r=>rabbitIdMatchesQuery\(r\.id,q\)/);
  assert.match(app,/\(r\.previousIds\|\|\[\]\)\.some\(id=>rabbitIdMatchesQuery\(id,q\)\)/);
});

test('weight history search uses canonical numeric and previous rabbit ID matching', () => {
  const start=app.indexOf('function renderWeights(){');
  const end=app.indexOf('\nfunction ',start+20);
  assert.ok(start>=0&&end>start);
  const section=app.slice(start,end);
  assert.match(section,/rabbitIdMatchesQuery\(r\.id,query\)/);
  assert.ok(section.includes('(r.previousIds||[]).some(id=>rabbitIdMatchesQuery(id,query))'));
  assert.match(section,/searchMatches\.length===1\?searchMatches\[0\]:null/);
});

test('serial display reports latest category serial including archived records', () => {
  const start = app.indexOf('const idWasUsed=');
  const end = app.indexOf('\nfunction render()', start);
  const context = { db: { rabbits: [
    {id:'M998',createdAt:'2026-12-01T08:00:00.000Z'},
    {id:'F1000',createdAt:'2026-12-02T08:00:00.000Z',archived:true},
    {id:'M999',idAssignedAt:'2026-12-03T08:00:00.000Z',createdAt:'2026-11-30T08:00:00.000Z'}
  ] } };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.latest=latestAssignedRabbitId;', context);
  assert.equal(context.latest(context.db.rabbits), 'M999');
});

test('archived and historical IDs remain reserved beyond 999', () => {
  const start = app.indexOf('const idWasUsed=');
  const end = app.indexOf('\nfunction render()', start);
  const context = { db: { rabbits: [
    {id:'M999',archived:true},
    {id:'M1000',previousIds:['M1001']},
    {id:'F004',previousIds:['M1002']}
  ] } };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.api={idWasUsed,latestAssignedRabbitId};', context);
  assert.equal(context.api.idWasUsed('M999'), true);
  assert.equal(context.api.idWasUsed('M1001'), true);
  assert.equal(context.api.idWasUsed('M1002'), true);
  assert.match(app,/await allocateRabbitIdForSexConversion\(desiredPrefix\)/);
});

test('last used serial is calculated independently for each rabbit prefix', () => {
  const start=app.indexOf('const idWasUsed='),end=app.indexOf('\nfunction render()',start);
  const context={db:{rabbits:Array.from({length:41},(_,i)=>({id:i===40?'B30':(i%2?'M':'F')+String(i+1).padStart(3,'0'),archived:i===0}))}};
  require('node:vm').runInNewContext(app.slice(start,end)+';this.api={latestAssignedRabbitId};',context);
  assert.equal(context.api.latestAssignedRabbitId(context.db.rabbits),'B30');
});


test('new male and female IDs and the last-used display omit leading zeroes',()=>{
 const start=app.indexOf('const idWasUsed='),end=app.indexOf('\nfunction render()',start);
 const context={db:{rabbits:[{id:'M5'},{id:'F8'},{id:'B9'}]}};
 require('node:vm').runInNewContext(app.slice(start,end)+';this.api={latestAssignedRabbitId};',context);
 assert.equal(context.api.latestAssignedRabbitId(context.db.rabbits),'B9');
});

test('offspring gender assignment keeps mother and father links while changing B ID to M or F',()=>{
 const start=app.indexOf('function replaceRabbitId('),end=app.indexOf('\nconst normalizeRabbitLookup',start);
 const context={db:{rabbits:[{id:'F5',sex:'أنثى'},{id:'M4',sex:'ذكر'},{id:'B1',sex:'غير محدد',parentIds:{mother:'F5',father:'M4'}}],matings:[],litters:[],sales:[],expenses:[]}};
 require('node:vm').runInNewContext(app.slice(start,end)+';this.replace=replaceRabbitId;',context);
 context.db.rabbits[2].previousIds=['B1'];context.replace('B1','M6');context.db.rabbits[2].id='M6';context.db.rabbits[2].sex='ذكر';
 assert.equal(context.db.rabbits[2].parentIds.mother,'F5');
 assert.equal(context.db.rabbits[2].parentIds.father,'M4');
 assert.deepEqual(Array.from(context.db.rabbits[2].previousIds),['B1']);
 const handler=app.split('\n').find(line=>line.includes("$('rabbitForm').onsubmit="))||'';
 assert.match(handler,/replaceRabbitId\(r\.id,nextId\)/);
  assert.match(handler,/r\.previousIds=\(oldIds\.filter\(id=>id!==nextId\)\)/);
});


test('migrate padded historical rabbit IDs and preserve every linked reference without collisions',()=>{
 const start=app.indexOf('function replaceRabbitId('),end=app.indexOf('\nconst normalizeRabbitLookup',start);
 const context={db:{
  rabbits:[
   {id:'F004',name:'F004',parentIds:{}},
   {id:'M002',name:'M002',parentIds:{}},
   {id:'B003',name:'B003',parentIds:{mother:'F004',father:'M002'}},
   {id:'F4',name:'F4',parentIds:{}}
  ],
  matings:[{female:'F004',male:'M002'}],
  litters:[{mother:'F004',father:'M002'}],
  sales:[{rabbitId:'B003',rabbitIds:['B003']}],
  expenses:[{rabbitId:'M002',rabbitIds:['M002']}]
 }};
 context.idWasUsed=id=>context.db.rabbits.some(r=>[r.id,...(r.previousIds||[])].includes(id));
 let saves=0;context.save=()=>{saves++;return true};
 require('node:vm').runInNewContext(app.slice(start,end)+';this.migrate=migratePaddedRabbitIds;',context);
 assert.equal(context.migrate(),true);
 assert.deepEqual(context.db.rabbits.map(r=>r.id),['F004','M2','B3','F4']);
 assert.deepEqual(Array.from(context.db.rabbits[1].previousIds),['M002']);
 assert.deepEqual(Array.from(context.db.rabbits[2].previousIds),['B003']);
 assert.equal(context.db.rabbits[2].parentIds.mother,'F004');
 assert.equal(context.db.rabbits[2].parentIds.father,'M2');
 assert.equal(context.db.matings[0].female,'F004');
 assert.equal(context.db.matings[0].male,'M2');
 assert.equal(context.db.litters[0].father,'M2');
 assert.equal(context.db.sales[0].rabbitId,'B3');
 assert.deepEqual(Array.from(context.db.sales[0].rabbitIds),['B3']);
 assert.equal(context.db.expenses[0].rabbitId,'M2');
 assert.equal(saves,1);
});

test('local rabbit serial allocation remains independent across male female and kit prefixes',()=>{
 const start=app.indexOf('const idWasUsed='),end=app.indexOf('\nfunction render()',start);
 assert.ok(start>=0&&end>start);
 const context={db:{rabbits:[{id:'M3',previousIds:['M5']},{id:'F12',archived:true},{id:'B15',previousIds:['B16']},{id:'F2'}]}};
 require('node:vm').runInNewContext(app.slice(start,end)+';this.api={nextLocalRabbitIds};',context);
 assert.deepEqual(Array.from(context.api.nextLocalRabbitIds('M',2)),['M6','M7']);
 assert.deepEqual(Array.from(context.api.nextLocalRabbitIds('F',2)),['F13','F14']);
 assert.deepEqual(Array.from(context.api.nextLocalRabbitIds('B',2)),['B17','B18']);
});

test('B to M and back to B restores the original rabbit identifier and kit classification',async()=>{
 const marker="closeAppDialog($('rabbitDialog'))};";
 const handlerStart=app.indexOf("$('rabbitForm').onsubmit=");
 const handlerEnd=app.indexOf(marker,handlerStart);
 assert.ok(handlerStart>=0&&handlerEnd>handlerStart);
 const handler=app.slice(handlerStart,handlerEnd+marker.length);
 const replaceStart=app.indexOf('function replaceRabbitId(');
 const replaceEnd=app.indexOf('function migratePaddedRabbitIds',replaceStart);
 assert.ok(replaceStart>=0&&replaceEnd>replaceStart);
 const identityStart=app.indexOf('const isKitRecord=');
 const identityEnd=app.indexOf('const latestAssignedRabbitId',identityStart);
 assert.ok(identityStart>=0&&identityEnd>identityStart);
 const previousStart=app.indexOf('function findPreviousRabbitIdForPrefix(');
 const previousEnd=app.indexOf('\n',previousStart);
 assert.ok(previousStart>=0&&previousEnd>previousStart);
 const elements={
  rabbitForm:{},rabbitId:{value:'B1'},rabbitDisplayId:{value:'B1'},rabbitDescription:{value:''},rabbitSex:{value:'ذكر'},rabbitBreed:{value:'سلاله'},rabbitCage:{value:'C1'},
  rabbitBirth:{value:''},rabbitNotes:{value:''},rabbitDescription:{value:''},rabbitDialog:{}
 };
 const context={
  db:{rabbits:[
   {id:'B1',name:'B1',sex:'غير محدد',litterId:'L1',previousIds:[],parentIds:{mother:'F1',father:'M1'},weights:[],cageHistory:[],weaningDate:'2026-12-10',weaningWeight:900},
   {id:'F1',name:'F1',sex:'أنثى',parentIds:{}},
   {id:'M1',name:'M1',sex:'ذكر',parentIds:{}}
  ],matings:[],litters:[{id:'L1',mother:'F1',father:'M1'}],sales:[],expenses:[]},
  $:id=>elements[id],normalizeCageId:value=>value,normalizeDateInput:value=>value,
  normalizeRabbitLookup:value=>String(value||'').trim().toUpperCase(),
  validDate:value=>!value,today:()=>'2026-12-21',
  closeAppDialog:()=>{},save:()=>true,alert:()=>{},
  allocateRabbitIdForSexConversion:async prefix=>prefix+'4'
 };
 const vm=require('node:vm');
 vm.runInNewContext(
  app.slice(previousStart,previousEnd)+'\n'+app.slice(replaceStart,replaceEnd)+'\n'+app.slice(identityStart,identityEnd)+'\n'+handler+
  ';this.handler=$("rabbitForm").onsubmit;this.isKitRecord=isKitRecord;this.isOffspringRecord=isOffspringRecord;',
  context
 );
 const event={preventDefault(){}};
 const rabbit=context.db.rabbits[0];
 await context.handler(event);
 assert.equal(rabbit.id,'M4');assert.equal(rabbit.sex,'ذكر');
 assert.deepEqual(Array.from(rabbit.previousIds),['B1']);
 assert.equal(context.isKitRecord(rabbit),false);
 assert.equal(context.isOffspringRecord(rabbit),false);
 assert.equal(rabbit.weaningDate,undefined);assert.equal(rabbit.weaningWeight,undefined);
 assert.equal(rabbit.litterId,'L1');assert.deepEqual(JSON.parse(JSON.stringify(rabbit.parentIds)),{mother:'F1',father:'M1'});
 elements.rabbitId.value='M4';elements.rabbitDisplayId.value='M4';elements.rabbitSex.value='غير محدد';
 await context.handler(event);
 assert.equal(rabbit.id,'B1');assert.equal(rabbit.sex,'غير محدد');
 assert.deepEqual(Array.from(rabbit.previousIds),['M4']);
 assert.equal(context.isKitRecord(rabbit),true);
 assert.equal(context.isOffspringRecord(rabbit),true);
 assert.equal(rabbit.weaningDate,undefined);assert.equal(rabbit.weaningWeight,undefined);
 assert.deepEqual(JSON.parse(JSON.stringify(rabbit.parentIds)),{mother:'F1',father:'M1'});
});


test('rabbit register and weight selector order male IDs, then female IDs, then offspring IDs numerically',()=>{
 const start=app.indexOf('const rabbitPrefixOrder='),end=app.indexOf('const isKitRecord=',start);
 assert.ok(start>=0&&end>start);
 const context={};
 require('node:vm').runInNewContext(app.slice(start,end)+';this.compare=compareRabbitDisplayOrder;',context);
 const rabbits=[{id:'B10'},{id:'F10'},{id:'M2'},{id:'F2'},{id:'B2'},{id:'M10'}];
 rabbits.sort(context.compare);
 assert.deepEqual(rabbits.map(r=>r.id),['M2','M10','F2','F10','B2','B10']);
 assert.match(app,/const list=active\.filter\([\s\S]*?\)\.sort\(compareRabbitDisplayOrder\)/);
 assert.match(app,/active\.slice\(\)\.sort\(compareRabbitDisplayOrder\)\.map\(/);
});
