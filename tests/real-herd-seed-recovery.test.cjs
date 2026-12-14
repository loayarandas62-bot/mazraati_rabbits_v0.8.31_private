'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('real-herd-seed.js', 'utf8');
const empty = () => ({rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
function run(initial = {}) {
  const values = new Map(Object.entries(initial));
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
  const context = { localStorage: storage, console };
  vm.runInNewContext(source, context);
  return { values, result: context.MazraatiRealSeedResult, error: context.MazraatiRealSeedError };
}

test('real herd seed restores a verified empty registry despite a different existing backup', () => {
  const current = JSON.stringify(empty());
  const older = JSON.stringify({...empty(), reminders:[{id:'old-backup'}]});
  const state = run({
    mazraati_rabbits_v1: current,
    mazraati_rabbits_dev139_empty_registry_backup_v1: older
  });
  assert.equal(state.error, undefined);
  assert.equal(state.result.status, 'restored-empty-placeholder');
  assert.equal(JSON.parse(state.values.get('mazraati_rabbits_v1')).rabbits.length, 41);
  assert.equal(state.values.get('mazraati_rabbits_dev139_empty_registry_backup_v1'), older);
  assert.equal(state.values.get('mazraati_rabbits_dev139_empty_registry_backup_v1_conflict_1'), current);
});

test('real herd seed preserves any non-empty existing real registry', () => {
  const existing = JSON.stringify({...empty(), rabbits:[{id:'KEEP-ME'}]});
  const state = run({mazraati_rabbits_v1: existing});
  assert.equal(state.error, undefined);
  assert.equal(state.result.status, 'preserved');
  assert.equal(state.values.get('mazraati_rabbits_v1'), existing);
});
