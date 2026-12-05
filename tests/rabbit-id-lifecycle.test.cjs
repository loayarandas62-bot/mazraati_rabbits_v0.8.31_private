const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.js', 'utf8');

test('temporary B identifiers are sequential and normalize padded adult IDs for lookup', () => {
  const start = app.indexOf('const idWasUsed=');
  const end = app.indexOf('\nfunction render()', start);
  assert.ok(start >= 0 && end > start);
  const context = { db: { rabbits: [{id:'M011',previousIds:['B1']}, {id:'B2'}, {id:'M001'}], matings:[], litters:[], sales:[], expenses:[] } };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.api={nextSequentialId,nextKitId,normalizeRabbitLookup};', context);
  assert.equal(context.api.nextKitId(), 'B12');
  assert.equal(context.api.nextSequentialId('M'), 'M012');
  assert.equal(context.api.normalizeRabbitLookup('m001'), 'M1');
});

test('voice-created rabbits receive assignment timestamps for the latest-used serial display', () => {
  const start = app.indexOf("notes:'أُضيف بالصوت'");
  assert.ok(start >= 0);
  assert.match(app.slice(start, start + 300), /createdAt,idAssignedAt:createdAt/);
});

test('offspring history retains converted rabbits while the dashboard counts only unsexed kits', () => {
  const start = app.indexOf('const idWasUsed=');
  const end = app.indexOf('\nfunction render()', start);
  const context = { db: { rabbits: [] } };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.isKitRecord=isKitRecord;this.isOffspringRecord=isOffspringRecord;', context);
  const isKitRecord=context.isKitRecord, isOffspringRecord=context.isOffspringRecord;
  assert.equal(isKitRecord({id:'B5'}), true);
  assert.equal(isOffspringRecord({id:'B5'}), true);
  assert.equal(isKitRecord({id:'M021',sex:'ذكر',previousIds:['B5'],litterId:'L1',parentIds:{mother:'F001',father:'M001'}}), false);
  assert.equal(isOffspringRecord({id:'M021',sex:'ذكر',previousIds:['B5'],litterId:'L1',parentIds:{mother:'F001',father:'M001'}}), true);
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

test('ordinary search matches one exact current or previous ID, not partial multi-results', () => {
  assert.match(app,/normalizeRabbitLookup\(r\.id\)===lookup\|\|\(r\.previousIds\|\|\[\]\)\.some/);
  assert.match(app,/const rabbitMatches=q\?active\.filter\(r=>normalizeRabbitLookup\(r\.id\)===lookup\|\|\(r\.previousIds\|\|\[\]\)\.some/);
  assert.doesNotMatch(app,/String\(r\.name\|\|''\)\.toLocaleLowerCase\(\)\.includes\(q\)/);
});

test('serial display reports the global serial count including archived records', () => {
  const start = app.indexOf('const idWasUsed=');
  const end = app.indexOf('\nfunction render()', start);
  const context = { db: { rabbits: [
    {id:'M998',createdAt:'2026-12-01T08:00:00.000Z'},
    {id:'F1000',createdAt:'2026-12-02T08:00:00.000Z',archived:true},
    {id:'M999',idAssignedAt:'2026-12-03T08:00:00.000Z',createdAt:'2026-11-30T08:00:00.000Z'}
  ] } };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.latest=latestAssignedRabbitId;', context);
  assert.equal(context.latest(context.db.rabbits), 'M1000');
});

test('sequential IDs continue beyond 999 and never reuse archived or historical IDs', () => {
  const start = app.indexOf('const idWasUsed=');
  const end = app.indexOf('\nfunction render()', start);
  const context = { db: { rabbits: [
    {id:'M999',archived:true},
    {id:'M1000',previousIds:['M1001']},
    {id:'F004',previousIds:['M1002']}
  ] } };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.next=nextSequentialId;', context);
  assert.equal(context.next('M'), 'M1003');
});

test('global serial number includes all rabbit prefixes and archived records', () => {
  const start=app.indexOf('const idWasUsed='),end=app.indexOf('\nfunction render()',start);
  const context={db:{rabbits:Array.from({length:41},(_,i)=>({id:i===40?'B30':(i%2?'M':'F')+String(i+1).padStart(3,'0'),archived:i===0}))}};
  require('node:vm').runInNewContext(app.slice(start,end)+';this.api={latestAssignedRabbitId,nextSequentialId,nextKitId};',context);
  assert.equal(context.api.latestAssignedRabbitId(context.db.rabbits),'B041');
  assert.equal(context.api.nextSequentialId('M'),'M042');
  assert.equal(context.api.nextKitId(),'B42');
});


test('a mother live-offspring count follows archive and restoration without deleting pedigree', () => {
  const start = app.indexOf('const idWasUsed=');
  const end = app.indexOf('\nfunction render()', start);
  assert.ok(start >= 0 && end > start);
  const context = { db: { rabbits: [
    {id:'F004',sex:'أنثى'},
    {id:'B1',litterId:'L1',parentIds:{mother:'F004',father:'M001'}},
    {id:'M021',sex:'ذكر',litterId:'L1',previousIds:['B1'],parentIds:{mother:'F004',father:'M001'}},
    {id:'F022',sex:'أنثى',litterId:'L1',parentIds:{mother:'F004',father:'M001'},archived:true}
  ] } };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.count=liveOffspringCount;', context);
  assert.equal(context.count('F004', context.db.rabbits), 2);
  context.db.rabbits[1].archived = true;
  assert.equal(context.count('F004', context.db.rabbits), 1);
  context.db.rabbits[1].archived = false;
  assert.equal(context.count('F004', context.db.rabbits), 2);
  assert.equal(context.db.rabbits[2].parentIds.mother, 'F004');
  assert.equal(context.db.rabbits[2].previousIds[0], 'B1');
});

test('mother production and profile display the live offspring count and preserve archived offspring history', () => {
  assert.match(app, /liveKits=liveOffspringCount\(x\.rabbit\.id,db\.rabbits\)/);
  assert.match(app, /الخلفة الحية: \$\{liveKits\}/);
  assert.match(app, /الخلفة الحية المرتبطة بهذه الأم:/);
  assert.match(app, /x\.archived\?'في الأرشيف':'حي في القطيع'/);
});


test('offspring cards show the temporary rabbit ID beside its mother ID', () => {
  assert.match(app, /<h3>\$\{esc\(r\.id\)\} · \$\{esc\(mother\?\.id\|\|'F؟'\)\} · \$\{esc\(r\.sex\)\}<\/h3>/);
});

test('finance form has no item field and birth history cannot edit date or litter count', () => {
 const html=fs.readFileSync('index.html','utf8');
 assert.doesNotMatch(html,/id="financeItem"|id="financeItemLabel"/);
 assert.doesNotMatch(app,/function openLitterDateEditor|function applyLitterBirthDate/);
 assert.match(app,/if\(!target\|\|target\.type!=='mating'\)/);
 assert.doesNotMatch(app,/openDateEditor\(l\?\{type:'birth'/);
});
