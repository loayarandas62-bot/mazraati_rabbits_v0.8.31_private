'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const activeLine = app.split('\n').find(line => line.startsWith('function activePendingMatings('));
const countLine = app.split('\n').find(line => line.startsWith('function countUpcomingBirths('));
assert.ok(activeLine, 'activePendingMatings must remain present');
assert.ok(countLine, 'countUpcomingBirths must remain present');

const context = {
  today: () => '2026-12-13',
  db: { matings: [], rabbits: [] },
};
vm.createContext(context);
vm.runInContext(
  activeLine + '\n' + countLine +
  '\nthis.getPending = activePendingMatings; this.getCount = countUpcomingBirths;',
  context
);

test('dev140: overdue unrecorded expected births remain visible with today and future dates', () => {
  const rabbits = [{ id: 'F1', sex: 'أنثى' }, { id: 'F2', sex: 'أنثى' }, { id: 'F3', sex: 'أنثى' }];
  const matings = [
    { id: 'old', female: 'F1', due: '2026-12-12', done: false },
    { id: 'today', female: 'F2', due: '2026-12-13', done: false },
    { id: 'future', female: 'F3', due: '2026-12-14', done: false },
  ];
  assert.deepEqual(Array.from(context.getPending(matings, rabbits), m => m.id), ['old', 'today', 'future']);
});

test('dev128: completed, cancelled, invalid-date, and archived-female records never reappear', () => {
  const rabbits = [
    { id: 'F1', sex: 'أنثى' },
    { id: 'F2', sex: 'أنثى', archived: true },
  ];
  const matings = [
    { id: 'done', female: 'F1', due: '2026-12-14', done: true },
    { id: 'cancelled', female: 'F1', due: '2026-12-14', done: false, cancelledAt: '2026-12-12' },
    { id: 'invalid', female: 'F1', due: 'not-a-date', done: false },
    { id: 'archived-female', female: 'F2', due: '2026-12-14', done: false },
  ];
  assert.equal(context.getPending(matings, rabbits).length, 0);
});

test('dev140: dashboard count includes overdue unrecorded births, today, and future dates', () => {
  const rabbits = [{ id: 'F1', sex: 'أنثى' }, { id: 'F2', sex: 'أنثى' }];
  const matings = [
    { id: 'old', female: 'F1', due: '2026-12-12', done: false },
    { id: 'today', female: 'F1', due: '2026-12-13', done: false },
    { id: 'future', female: 'F2', due: '2026-12-20', done: false },
  ];
  const pending = context.getPending(matings, rabbits);
  assert.equal(context.getCount(pending), pending.length);
  assert.equal(context.getCount(pending), 3);
});

test('dev128: dashboard and statistics continue to use the same filtered pending set', () => {
  assert.match(app, /\$\('dueCount'\)\.textContent=countUpcomingBirths\(pending\)/);
  assert.match(app, /\['الولادات المتوقعة',countUpcomingBirths\(pending\)\]/);
  assert.match(app, /const active=activeRabbits\(\),pending=activePendingMatings\(\)/);
});
