'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('an unrecorded overdue mating for an active female remains in upcoming births', () => {
  const source = fs.readFileSync('app.js', 'utf8');
  const activeSource = source.match(/function activePendingMatings\([^\n]+/);
  const countSource = source.match(/function countUpcomingBirths\([^\n]+/);
  assert.ok(activeSource, 'activePendingMatings must exist');
  assert.ok(countSource, 'countUpcomingBirths must exist');
  const context = {};
  vm.runInNewContext(activeSource[0] + '\n' + countSource[0] + '\nthis.result={activePendingMatings,countUpcomingBirths};', context);
  const rabbits = [
    { id: 'F3', sex: 'أنثى', archived: false },
    { id: 'F4', sex: 'أنثى', archived: true }
  ];
  const matings = [
    { id: 'T-F3-23FEB', female: 'F3', date: '2026-02-23', due: '2026-03-25', done: false },
    { id: 'T-DONE', female: 'F3', due: '2026-04-01', done: true },
    { id: 'T-ARCHIVED', female: 'F4', due: '2026-04-01', done: false },
    { id: 'T-CANCELLED', female: 'F3', due: '2026-04-01', done: false, cancelledAt: '2026-01-01' }
  ];
  const pending = context.result.activePendingMatings(matings, rabbits);
  assert.deepEqual(Array.from(pending, item => item.id), ['T-F3-23FEB']);
  assert.equal(context.result.countUpcomingBirths(pending), 1);
});

test('shared sync merge preserves a newly added F3 mating when the other device has no change', () => {
  const source = fs.readFileSync('shared-sync.js', 'utf8');
  const storage = new Map();
  const localStorage = {
    getItem: key => storage.has(key) ? storage.get(key) : null,
    setItem: (key, value) => storage.set(key, String(value))
  };
  const context = { globalThis: null, TextEncoder, Uint8Array, Map, Set, JSON, Error, Object, Array, String, Number, Promise, RegExp };
  context.globalThis = context;
  vm.runInNewContext(source, context);
  const client = context.MazraatiSharedSync.create(localStorage, async () => { throw new Error('network not expected'); });
  const female = { id: 'F3', syncId: '11111111-1111-4111-8111-111111111111', sex: 'أنثى' };
  const male = { id: 'M1', syncId: '22222222-2222-4222-8222-222222222222', sex: 'ذكر' };
  const base = { rabbits: [female, male], matings: [], litters: [], reminders: [], alerts: [], expenses: [], sales: [] };
  const local = JSON.parse(JSON.stringify(base));
  local.matings.push({ id: 'T-F3-23FEB', female: 'F3', male: 'M1', date: '2026-02-23', due: '2026-03-25', done: false });
  const remote = JSON.parse(JSON.stringify(base));
  const merged = client.mergeSnapshots(base, local, remote);
  assert.equal(merged.ok, true);
  assert.equal(merged.state.matings.length, 1);
  assert.equal(merged.state.matings[0].id, 'T-F3-23FEB');
});
