'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const seedSource = fs.readFileSync(path.join(root, 'real-herd-seed.js'), 'utf8');
const appSource = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const modeSource = fs.readFileSync(path.join(root, 'data-mode.js'), 'utf8');
const DATA_KEY = 'mazraati_rabbits_v1';
const BACKUP_KEYS = ['mazraati_rabbits_dev139_empty_registry_backup_v1', 'mazraati_rabbits_dev141_premerge_backup_v1'];


function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
    snapshot() { return Object.fromEntries(values); }
  };
}

function runSeed(storage) {
  const sandbox = { localStorage: storage };
  vm.runInNewContext(seedSource, sandbox, { filename: 'real-herd-seed.js' });
  if (sandbox.MazraatiRealSeedError) throw new Error(sandbox.MazraatiRealSeedError);
  return sandbox.MazraatiRealSeedResult;
}

test('dev143 keeps user-entered rabbit and mating records through seed reconciliation and a later update', () => {
  const userRabbit = {
    id: 'F3', name: 'F3', sex: 'أنثى', status: 'سليم', breed: 'بلدي', cage: 'C4',
    notes: 'سجل أدخله المستخدم بعد dev142', weights: [{ date: '2026-12-15', value: 3880 }],
    cageHistory: [], healthHistory: [], statusHistory: [], parentIds: {}
  };
  const userMating = {
    id: 'USER-MATING-F3', female: 'F3', male: 'M1', date: '2026-12-14',
    due: '2027-01-13', done: false, outcome: 'بانتظار الفحص'
  };
  const initial = {
    rabbits: [userRabbit], matings: [userMating], litters: [],
    reminders: [], alerts: [], expenses: [], sales: []
  };
  const original = JSON.stringify(initial);
  const storage = createStorage({ [DATA_KEY]: original });

  const first = runSeed(storage);
  assert.ok(['preserved', 'completed-missing-records'].includes(first.status));
  let saved = JSON.parse(storage.getItem(DATA_KEY));
  assert.deepEqual(saved.rabbits.find(row => row.id === 'F3'), userRabbit);
  assert.deepEqual(saved.matings.find(row => row.id === 'USER-MATING-F3'), userMating);
  if (first.status === 'preserved') assert.equal(storage.getItem(DATA_KEY), original);
  if (first.status === 'completed-missing-records') assert.ok(BACKUP_KEYS.some(key => storage.getItem(key) === original));

  const laterRabbit = { ...userRabbit, id: 'F99', name: 'F99', notes: 'سجل جديد أضيف بعد التحديث' };
  const laterMating = { ...userMating, id: 'USER-MATING-F99', female: 'F99' };
  saved.rabbits.push(laterRabbit);
  saved.matings.push(laterMating);
  storage.setItem(DATA_KEY, JSON.stringify(saved));

  const second = runSeed(storage);
  assert.ok(['preserved', 'already-reconciled'].includes(second.status));
  saved = JSON.parse(storage.getItem(DATA_KEY));
  assert.deepEqual(saved.rabbits.find(row => row.id === 'F99'), laterRabbit);
  assert.deepEqual(saved.matings.find(row => row.id === 'USER-MATING-F99'), laterMating);
});

test('dev143 keeps the established real-registry key and never clears local app storage', () => {
  assert.match(modeSource, /const REAL_DATA_KEY='mazraati_rabbits_v1'/);
  assert.match(appSource, /const REAL_DATA_KEY=DATA_MODE\.REAL_DATA_KEY/);
  assert.doesNotMatch(appSource, /localStorage\.clear\s*\(/);
});
