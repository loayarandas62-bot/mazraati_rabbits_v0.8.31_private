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
    mazraati_rabbits_v1: '{"rabbits":[{"id":"F1"}]}',
    mazraati_rabbits_demo_v1: '{"rabbits":[{"id":"B1"}]}'
  });
  const realBefore = values.get('mazraati_rabbits_v1');
  const demoBefore = values.get('mazraati_rabbits_demo_v1');

  assert.equal(api.setMode(storage, 'demo'), 'demo');
  assert.equal(api.readMode(storage), 'demo');
  assert.equal(api.dataKey(api.readMode(storage)), 'mazraati_rabbits_demo_v1');
  assert.equal(api.setMode(storage, 'real'), 'real');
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
  assert.match(app, /DATA_MODE\.setMode\(localStorage,targetMode\)/);
  assert.match(app, /location\.reload\(\)/);
  assert.match(html, /<script src="data-mode\.js/);
  assert.match(html, /id="dataModeStatus"/);
  assert.match(sw, /v172-dev115-real-demo-switch-and-serials/);
  assert.match(sw, /data-mode\.js/);
});

test('both visible dataset controls switch the active mode without importing or replacing either saved dataset', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  const start = app.indexOf('async function switchFarmDataMode()');
  const end = app.indexOf("setDateFieldValue($('farmWeightDate'),today());", start);
  assert.ok(start >= 0 && end > start, 'shared safe switch handler must exist');
  const handler = app.slice(start, end);
  assert.match(handler, /DATA_MODE\.setMode\(localStorage,targetMode\)/);
  assert.match(handler, /localStorage\.getItem\(REAL_DATA_KEY\)/);
  assert.match(handler, /localStorage\.getItem\(DEMO_DATA_KEY\)/);
  assert.match(handler, /\$\('demoHerdBtn'\)\.onclick=switchFarmDataMode/);
  assert.match(handler, /\$\('seedDemoBtn'\)\.onclick=switchFarmDataMode/);
  assert.doesNotMatch(handler, /migrateLegacyDemo|loay-real-herd-2026\.json|استيراد يدوي/);
});

test('legacy 50-rabbit trial data migrates intact into demo without losing the real fixture', () => {
  const legacy = { rabbits:Array(50).fill({id:'B1'}), matings:Array(11).fill({}), litters:Array(6).fill({}), expenses:Array(8).fill({}), sales:Array(9).fill({}) };
  const real = { rabbits:Array(28).fill({id:'F1'}), matings:Array(9).fill({}), litters:Array(7).fill({}) };
  const legacyRaw = JSON.stringify(legacy);
  const { api, storage } = loadDataMode({ mazraati_rabbits_v1: legacyRaw });
  assert.equal(api.migrateLegacyDemo(storage, legacy, real), true);
  assert.equal(storage.getItem('mazraati_rabbits_demo_v1'), legacyRaw);
  assert.equal(JSON.parse(storage.getItem('mazraati_rabbits_v1')).rabbits.length, 28);
  assert.equal(api.readMode(storage), 'real');
});

test('legacy migration refuses to overwrite an existing demo dataset or an unrecognized legacy record', () => {
  const real = { rabbits:Array(28).fill({id:'F1'}), matings:Array(9).fill({}), litters:Array(7).fill({}) };
  const legacy = { rabbits:Array(50).fill({}), matings:Array(11).fill({}), litters:Array(6).fill({}), expenses:Array(8).fill({}), sales:Array(9).fill({}) };
  const { api, storage } = loadDataMode({ mazraati_rabbits_v1: JSON.stringify(legacy), mazraati_rabbits_demo_v1:'preserve-me' });
  assert.throws(() => api.migrateLegacyDemo(storage, legacy, real), /مساحة التجربة موجودة/);
  assert.equal(storage.getItem('mazraati_rabbits_demo_v1'), 'preserve-me');
  const { api: api2, storage: storage2 } = loadDataMode({ mazraati_rabbits_v1: JSON.stringify({rabbits:[{}]}) });
  assert.throws(() => api2.migrateLegacyDemo(storage2, legacy, real), /بصمة سجل التجربة/);
});

test('dev106 exposes the real/demo switch in the always-visible app header', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const app = fs.readFileSync('app.js', 'utf8');
  const sync = fs.readFileSync('scripts/sync-www.cjs', 'utf8');
  assert.match(html, /id="dataModeToggleTop"/);
  assert.match(app, /\$\('dataModeToggleTop'\)\.onclick=\(\)=>\$\('demoHerdBtn'\)\.click\(\)/);
  assert.match(app, /new URL\('\.\/test-data\/herd-50-demo\.json',document\.baseURI\)/);
  assert.match(sync, /'test-data\/herd-50-demo\.json'/);
  assert.match(sync, /'data\/loay-real-herd-2026\.json'/);
});


test('actual app switch handler changes real/demo datasets in both directions without overwriting either', async () => {
  const app = fs.readFileSync('app.js', 'utf8');
  const start = app.indexOf('async function switchFarmDataMode()');
  const end = app.indexOf('const switchButtonLabel=', start);
  assert.ok(start >= 0 && end > start, 'actual app switch handler must exist');
  const handler = app.slice(start, end);

  const values = new Map([
    ['mazraati_rabbits_v1', JSON.stringify({ rabbits:[{id:'F-real'}], matings:[], litters:[], reminders:[], alerts:[], expenses:[], sales:[] })],
    ['mazraati_rabbits_demo_v1', JSON.stringify({ rabbits:[{id:'B-demo'}], matings:[], litters:[], reminders:[], alerts:[], expenses:[], sales:[] })]
  ]);
  const realBefore = values.get('mazraati_rabbits_v1');
  const demoBefore = values.get('mazraati_rabbits_demo_v1');
  const storage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
  const { api } = loadDataMode();
  const invoke = async (isDemo) => {
    let reloads = 0;
    const context = {
      DATA_MODE: api,
      IS_DEMO_MODE: isDemo,
      REAL_DATA_KEY: api.REAL_DATA_KEY,
      DEMO_DATA_KEY: api.DEMO_DATA_KEY,
      localStorage: storage,
      location: { reload() { reloads++; } },
      alert(message) { throw new Error('Unexpected switch failure: ' + message); },
      console
    };
    vm.runInNewContext(handler + '\n switchFarmDataMode();', context);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(reloads, 1, 'successful switch must reload the app exactly once');
  };

  await invoke(false);
  assert.equal(api.readMode(storage), 'demo');
  assert.equal(api.dataKey(api.readMode(storage)), api.DEMO_DATA_KEY);
  assert.equal(values.get(api.REAL_DATA_KEY), realBefore);
  assert.equal(values.get(api.DEMO_DATA_KEY), demoBefore);

  await invoke(true);
  assert.equal(api.readMode(storage), 'real');
  assert.equal(api.dataKey(api.readMode(storage)), api.REAL_DATA_KEY);
  assert.equal(values.get(api.REAL_DATA_KEY), realBefore);
  assert.equal(values.get(api.DEMO_DATA_KEY), demoBefore);
});
