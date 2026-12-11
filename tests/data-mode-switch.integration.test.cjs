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
  assert.match(app, /DATA_MODE\.setMode\(localStorage,'demo'\)/);
  assert.match(app, /DATA_MODE\.setMode\(localStorage,'real'\)/);
  assert.match(app, /location\.reload\(\)/);
  assert.match(html, /<script src="data-mode\.js/);
  assert.match(html, /id="dataModeStatus"/);
  assert.match(sw, /v151-dev103-isolated-data-mode/);
  assert.match(sw, /data-mode\.js/);
});
