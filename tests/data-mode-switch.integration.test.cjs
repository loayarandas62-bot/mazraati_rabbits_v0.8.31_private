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

test('app loads the selected dataset at startup and confirms before switching', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  const html = fs.readFileSync('index.html', 'utf8');
  const sw = fs.readFileSync('sw.js', 'utf8');
  assert.match(app, /const IS_DEMO_MODE=DATA_MODE\.readMode\(localStorage\)==='demo'/);
  assert.match(app, /const KEY=IS_DEMO_MODE\?DEMO_DATA_KEY:REAL_DATA_KEY/);
  assert.match(app, /DATA_MODE\.switchMode\(localStorage,targetMode\)/);
  assert.match(app, /location\.reload\(\)/);
  assert.match(html, /<script src="data-mode\.js/);
  assert.match(html, /<script src="real-herd-seed\.js/);
  assert.match(html, /id="dataModeStatus"/);
  assert.match(sw, /v192-dev140-real-records-restored/);
  assert.match(sw, /data-mode\.js/);
  assert.match(sw, /real-herd-seed\.js/);
});

test('the single visible dataset control switches only the selector and never writes the real dataset', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  const start = app.indexOf('async function switchFarmDataMode()');
  const end = app.indexOf("setDateFieldValue($('farmWeightDate'),today());", start);
  assert.ok(start >= 0 && end > start, 'shared safe switch handler must exist');
  const handler = app.slice(start, end);
  assert.match(handler, /DATA_MODE\.switchMode\(localStorage,targetMode\)/);
  assert.match(handler, /localStorage\.getItem\(REAL_DATA_KEY\)/);
  assert.match(handler, /localStorage\.getItem\(DEMO_DATA_KEY\)/);
  assert.match(handler, /\$\('demoHerdBtn'\)\.onclick=switchFarmDataMode/);
  assert.match(handler, /\$\('seedDemoBtn'\)\.onclick=switchFarmDataMode/);
  assert.doesNotMatch(handler, /migrateLegacyDemo|setItem\(REAL_DATA_KEY/);
  assert.doesNotMatch(handler, /loay-real-herd-2026|candidate\.rabbits/);
  assert.match(app, /quarantineDemoContaminationOnly/);
  assert.match(app, /saveRealQuarantineSnapshot/);
  assert.match(app, /indexedDB\.open\('mazraati-rabbits-protected-backups-v1'/);
  assert.doesNotMatch(app, /const restoredRaw=JSON\.stringify\(approvedReal\)/);
  assert.doesNotMatch(app, /هل توافق على الاستعادة\؟/);
  assert.match(app, /لم أستعد الملف المعتمد ولم أغيّر السجل الحالي/);
  assert.match(app, /mazraati_rabbits_real_quarantine_v1/);
  assert.ok(app.includes('hasDemoMarkers(db)'));
  assert.ok(app.includes('quarantinedReal&&!manual'));
  assert.ok(app.includes('quarantinedReal&&manual&&!confirm'));
});

test('the data-mode API cannot migrate or overwrite either dataset', () => {
  const { api, storage, values } = loadDataMode({ mazraati_rabbits_v1: '{"rabbits":[{"id":"F1"}]}' });
  assert.equal(api.migrateLegacyDemo, undefined);
  assert.equal(values.get('mazraati_rabbits_v1'), '{"rabbits":[{"id":"F1"}]}');
  assert.equal(storage.getItem('mazraati_rabbits_demo_v1'), null);
});

test('dev106 exposes the real/demo switch in the always-visible app header', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const app = fs.readFileSync('app.js', 'utf8');
  const sync = fs.readFileSync('scripts/sync-www.cjs', 'utf8');
  const sw = fs.readFileSync('sw.js', 'utf8');
  assert.match(html, /id="dataModeToggleTop"/);
  assert.match(app, /\$\('dataModeToggleTop'\)\.onclick=\(\)=>\$\('demoHerdBtn'\)\.click\(\)/);
  assert.match(app, /new URL\('\.\/test-data\/herd-50-demo\.json',document\.baseURI\)/);
  assert.match(sync, /'test-data\/herd-50-demo\.json'/);
  assert.equal(sync.includes("'data/loay-real-herd-2026.json'"), false);
  assert.doesNotMatch(app, /seedEmptyRealRegistry|loay-real-herd-2026/);
  assert.match(sw, /v192-dev140-real-records-restored/);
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
