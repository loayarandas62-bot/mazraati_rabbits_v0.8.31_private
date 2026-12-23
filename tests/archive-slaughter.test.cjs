const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');

const start = app.indexOf('function archiveRabbitWithReason(');
const end = app.indexOf('\nconst idWasUsed=', start);
assert.ok(start >= 0 && end > start, 'shared archive helper exists');
const calls = [];
const context = {
  today: () => '2026-12-19',
  cancelPendingMatingsForRabbit: (rabbit, reason, date) => calls.push({id:rabbit.id,reason,date})
};
vm.createContext(context);
vm.runInContext(app.slice(start, end) + '\nthis.archive=archiveRabbitWithReason;', context);

test('manual archive helper supports sold, deceased, and slaughtered without changing other records', () => {
  for (const reason of ['تم بيعه', 'نافق', 'تم ذبحه']) {
    const rabbit = {id:'F1', archived:false, status:'سليم', cage:'C3'};
    assert.equal(context.archive(rabbit, reason), true);
    assert.equal(rabbit.archived, true);
    assert.equal(rabbit.archiveReason, reason);
    assert.equal(rabbit.status, reason);
    assert.equal(rabbit.statusBeforeArchive, 'سليم');
    assert.equal(rabbit.archiveDate, '2026-12-19');
    assert.equal(rabbit.cageBeforeArchive, 'C3');
    assert.equal(rabbit.cage, '');
  }
  assert.deepEqual(calls.map(x=>x.reason), ['تم بيعه','نافق','تم ذبحه']);
});

test('archive helper rejects unsupported reasons and already archived rabbits', () => {
  const active = {id:'M1', archived:false, status:'سليم', cage:'C1'};
  assert.equal(context.archive(active, 'مريض'), false);
  assert.equal(active.archived, false);
  assert.equal(context.archive({...active, archived:true}, 'تم ذبحه'), false);
});

test('manual and voice archive paths support slaughter and keep sale handling separate', () => {
  assert.match(app, /اكتب سبب الأرشفة فقط: تم بيعه أو نافق أو تم ذبحه/);
  assert.match(app, /\['تم بيعه','نافق','تم ذبحه'\]/);
  assert.match(app, /(?:ذبح|مذبوح|مذبوحة)/);
  assert.match(app, /archiveRabbitWithReason\(rabbit,reason,today\(\)\)/);
  assert.match(app, /تم تسجيل البيع|تسجيل البيع/);
});

test('voice archive answers distinguish slaughtered rabbits', () => {
  assert.match(app, /slaughtered=archived\.filter\(r=>r\.archiveReason==='تم ذبحه'\)/);
  assert.match(app, /عدد الأرانب المذبوحة في الأرشيف/);
});

test('Gemini receives archived reasons and rabbit identifiers for accurate answers', () => {
  assert.match(app, /archiveCounts:/);
  assert.match(app, /slaughtered:/);
  assert.match(app, /archivedRabbits:/);
  assert.match(app, /archiveReason:r\.archiveReason/);
});
