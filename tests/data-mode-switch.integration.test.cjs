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

test('production app is pinned to the real registry and never exposes demo switching', () => {
 const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
 assert.match(app,/const IS_DEMO_MODE=false/);assert.match(app,/const KEY=REAL_DATA_KEY/);
 assert.doesNotMatch(html,/dataModeToggleTop|dataModeStatus/);assert.doesNotMatch(app,/switchFarmDataMode|dataModeToggleTop/);
 assert.match(app,/quarantineDemoContaminationOnly/);assert.match(app,/saveRealQuarantineSnapshot/);
 assert.match(sw,/v197-dev146-mohammad-build-parity/);
});

test('real registry protection retains quarantine and blocks sync when contamination is detected', () => {
 const app=fs.readFileSync('app.js','utf8');
 assert.match(app,/quarantineDemoContaminationOnly/);assert.match(app,/saveRealQuarantineSnapshot/);
 assert.match(app,/indexedDB\.open\('mazraati-rabbits-protected-backups-v1'/);
 assert.match(app,/quarantinedReal&&!manual/);assert.match(app,/hasDemoMarkers\(db\)/);
 assert.doesNotMatch(app,/const restoredRaw=JSON\.stringify\(approvedReal\)/);
});

test('the data-mode API cannot migrate or overwrite either dataset', () => {
  const { api, storage, values } = loadDataMode({ mazraati_rabbits_v1: '{"rabbits":[{"id":"F1"}]}' });
  assert.equal(api.migrateLegacyDemo, undefined);
  assert.equal(values.get('mazraati_rabbits_v1'), '{"rabbits":[{"id":"F1"}]}');
  assert.equal(storage.getItem('mazraati_rabbits_demo_v1'), null);
});

test('production header contains no demo switch and uses Mohammad identity', () => {
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/مزرعة محمد/);assert.doesNotMatch(html,/dataModeToggleTop|dataModeStatus/);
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
