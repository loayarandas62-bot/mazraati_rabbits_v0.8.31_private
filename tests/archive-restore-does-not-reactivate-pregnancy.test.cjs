const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const activeHelper = app.match(/^function activePendingMatings\(matings=db\.matings,rabbits=db\.rabbits\)\{[^\n]*\}/m)?.[0];
const cancelHelper = app.match(/^function cancelPendingMatingsForRabbit\(rabbit,reason,date,matings=db\.matings\)\{[^\n]*\}/m)?.[0];
assert.ok(activeHelper, 'active pending mating filter exists');
assert.ok(cancelHelper, 'archive cancellation helper exists');

const context = { db: { matings: [], rabbits: [] }, today: () => '2026-12-11', validDate: value => /^\\d{4}-\\d{2}-\\d{2}$/.test(value || '') };
vm.createContext(context);
vm.runInContext(
  activeHelper + '\n' + cancelHelper +
  '\nthis.active=activePendingMatings;this.cancel=cancelPendingMatingsForRabbit;',
  context
);

test('restoring a sold female does not reactivate the cancelled pregnancy or old due date', () => {
  const female = { id: 'F1', sex: 'أنثى', archived: false, status: 'حامل' };
  const rabbits = [female];
  const matings = [{ id: 'M1', female: 'F1', done: false, due: '2027-01-10', outcome: 'حامل' }];

  assert.equal(context.cancel(female, 'تم بيعه', '2026-12-11', matings), 1);
  female.archived = true;
  assert.equal(context.active(matings, rabbits).length, 0);

  // Match the archive restore behavior: restore the rabbit record only.
  female.archived = false;
  female.archivedAt = null;
  female.archiveReason = '';
  female.status = female.statusBeforeArchive || 'سليم';
  assert.equal(context.active(matings, rabbits).length, 0);
  assert.equal(matings[0].done, true);
  assert.equal(matings[0].cancelledAt, '2026-12-11');
  assert.equal(matings[0].cancelledDue, '2027-01-10');
});

test('a genuinely new mating after restoration is the only one counted as upcoming', () => {
  const female = { id: 'F1', sex: 'أنثى', archived: false };
  const oldMating = { id: 'old', female: 'F1', done: true, cancelledAt: '2026-12-11', due: '2027-01-10' };
  const newMating = { id: 'new', female: 'F1', done: false, due: '2027-02-10', outcome: 'بانتظار الفحص' };
  assert.deepEqual(
    Array.from(context.active([oldMating, newMating], [female]), item => item.id),
    ['new']
  );
});

test('archive restore handler restores rabbit state without reopening cancelled matings', () => {
  const handler = app.match(/\$\('archiveList'\)\.onclick=e=>\{[\s\S]*?save\(\)\};/)?.[0];
  assert.ok(handler, 'archive restore handler exists');
  assert.match(handler, /item\.archived=false/);
  assert.doesNotMatch(handler, /cancelledAt\s*=\s*null|mating\.done\s*=\s*false|\.done=false/);
});
