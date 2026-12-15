'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadDataMode(initial = {}) {
  const values = new Map(Object.entries(initial));
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
  const context = { globalThis: {}, Map };
  vm.runInNewContext(fs.readFileSync('data-mode.js', 'utf8'), context);
  return { api: context.globalThis.MazraatiDataMode, storage, values };
}

test('fresh installs default to real data without changing either dataset', () => {
  const { api, storage, values } = loadDataMode();
  assert.equal(api.readMode(storage), 'real');
  assert.equal(api.dataKey(api.readMode(storage)), 'mazraati_rabbits_v1');
  assert.equal(values.size, 0);
  assert.equal(api.dataKey('demo'), 'mazraati_rabbits_demo_v1');
});

test('switching real/demo mode changes only the selector and preserves both datasets', () => {
  const { api, storage, values } = loadDataMode({
    mazraati_rabbits_v1: JSON.stringify({rabbits:[{id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]}),
    mazraati_rabbits_demo_v1: JSON.stringify({rabbits:[{id:'B1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]})
  });
  const realBefore = values.get('mazraati_rabbits_v1');
  const demoBefore = values.get('mazraati_rabbits_demo_v1');

  const demoSwitch = api.switchMode(storage, 'demo');
  assert.equal(demoSwitch.mode, 'demo');
  assert.equal(demoSwitch.key, 'mazraati_rabbits_demo_v1');
  assert.equal(api.readMode(storage), 'demo');
  assert.equal(api.dataKey(api.readMode(storage)), 'mazraati_rabbits_demo_v1');
  const realSwitch = api.switchMode(storage, 'real');
  assert.equal(realSwitch.mode, 'real');
  assert.equal(realSwitch.key, 'mazraati_rabbits_v1');
  assert.equal(api.readMode(storage), 'real');
  assert.equal(api.dataKey(api.readMode(storage)), 'mazraati_rabbits_v1');
  assert.equal(values.get('mazraati_rabbits_v1'), realBefore);
  assert.equal(values.get('mazraati_rabbits_demo_v1'), demoBefore);
});

test('invalid mode is rejected without changing the active dataset selector', () => {
  const { api, storage, values } = loadDataMode({ mazraati_rabbits_data_mode_v1: 'real' });
  assert.throws(() => api.setMode(storage, 'partner'), /وضع بيانات غير معروف/);
  assert.equal(api.readMode(storage), 'real');
  assert.equal(values.get('mazraati_rabbits_data_mode_v1'), 'real');
});

test('dev143 always loads the real dataset and retires the demo selector', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  const html = fs.readFileSync('index.html', 'utf8');
  const sw = fs.readFileSync('sw.js', 'utf8');
  assert.match(app, /const IS_DEMO_MODE=false/);
  assert.match(app, /const KEY=REAL_DATA_KEY/);
  assert.match(app, /const BACKUP_KEY='mazraati_rabbits_backups_v1'/);
  assert.match(app, /dataModeToggleTop.*hidden=true/);
  assert.match(app, /dataModeToggleTop.*disabled=true/);
  assert.doesNotMatch(app, /dataModeToggleTop.*onclick=switchFarmDataMode/);
  assert.match(html, /id="dataModeStatus"/);
  assert.match(sw, /v193-dev142-multilingual-voice/);
  assert.match(sw, /real-herd-seed\.js/);
});
test('retired demo selector cannot redirect records away from the real farm registry', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  assert.match(app, /const IS_DEMO_MODE=false/);
  assert.match(app, /const KEY=REAL_DATA_KEY/);
  assert.match(app, /mazraati_rabbits_backups_v1/);
  assert.match(app, /quarantineDemoContaminationOnly/);
  assert.match(app, /saveRealQuarantineSnapshot/);
  assert.match(app, /indexedDB\.open\('mazraati-rabbits-protected-backups-v1'/);
  assert.match(app, /mazraati_rabbits_real_quarantine_v1/);
  assert.match(app, /dataModeToggleTop.*hidden=true/);
  assert.match(app, /dataModeToggleTop.*disabled=true/);
});
test('the data-mode API cannot migrate or overwrite either dataset', () => {
  const { api, storage, values } = loadDataMode({ mazraati_rabbits_v1: '{"rabbits":[{"id":"F1"}]}' });
  assert.equal(api.migrateLegacyDemo, undefined);
  assert.equal(values.get('mazraati_rabbits_v1'), '{"rabbits":[{"id":"F1"}]}');
  assert.equal(storage.getItem('mazraati_rabbits_demo_v1'), null);
});

test('dev143 keeps the retired demo control hidden and keeps real fixture out of runtime seeding', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const app = fs.readFileSync('app.js', 'utf8');
  const sync = fs.readFileSync('scripts/sync-www.cjs', 'utf8');
  const sw = fs.readFileSync('sw.js', 'utf8');
  assert.match(html, /id="dataModeToggleTop"/);
  assert.match(app, /dataModeToggleTop.*hidden=true/);
  assert.match(app, /const KEY=REAL_DATA_KEY/);
  assert.equal(sync.includes("'data/loay-real-herd-2026.json'"), false);
  assert.match(sw, /v193-dev142-multilingual-voice/);
});
test('switchMode refuses incomplete datasets and leaves the selected mode unchanged', () => {
  const { api, storage, values } = loadDataMode({
    mazraati_rabbits_data_mode_v1: 'real',
    mazraati_rabbits_demo_v1: JSON.stringify({rabbits:[],matings:[]})
  });
  assert.throws(() => api.switchMode(storage, 'demo'), /غير مكتمل/);
  assert.equal(api.readMode(storage), 'real');
  assert.equal(values.get('mazraati_rabbits_data_mode_v1'), 'real');
});
