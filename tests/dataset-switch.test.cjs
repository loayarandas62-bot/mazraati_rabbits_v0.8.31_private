const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('data-mode.js', 'utf8');
function makeStorage(seed = {}) {
  const values = new Map(Object.entries(seed));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
}
function loadModule() {
  const context = { globalThis: {} };
  vm.runInNewContext(source, context);
  return context.globalThis.MazraatiDataMode;
}
const valid = rabbits => JSON.stringify({ rabbits, matings: [], litters: [], expenses: [], sales: [] });

test('dataset selector defaults to real and changes without changing either dataset', () => {
  const api = loadModule();
  const storage = makeStorage({
    [api.REAL_DATA_KEY]: valid([{ id: 'M1' }]),
    [api.DEMO_DATA_KEY]: valid([{ id: 'B1' }, { id: 'B2' }])
  });
  const realBefore = storage.getItem(api.REAL_DATA_KEY);
  const demoBefore = storage.getItem(api.DEMO_DATA_KEY);
  assert.equal(api.readMode(storage), 'real');
  api.setMode(storage, 'demo');
  assert.equal(api.readMode(storage), 'demo');
  assert.equal(storage.getItem(api.REAL_DATA_KEY), realBefore);
  assert.equal(storage.getItem(api.DEMO_DATA_KEY), demoBefore);
  api.setMode(storage, 'real');
  assert.equal(api.readMode(storage), 'real');
  assert.equal(storage.getItem(api.REAL_DATA_KEY), realBefore);
  assert.equal(storage.getItem(api.DEMO_DATA_KEY), demoBefore);
});

test('invalid mode is rejected without changing the active selector', () => {
  const api = loadModule();
  const storage = makeStorage();
  assert.throws(() => api.setMode(storage, 'fixture'), /وضع بيانات غير معروف/);
  assert.equal(api.readMode(storage), 'real');
});

test('stored datasets are validated independently', () => {
  const api = loadModule();
  const storage = makeStorage({
    [api.REAL_DATA_KEY]: valid([{ id: 'M1' }]),
    [api.DEMO_DATA_KEY]: JSON.stringify({ rabbits: 'broken' })
  });
  assert.equal(api.hasStoredDataset(storage, 'real'), true);
  assert.equal(api.hasStoredDataset(storage, 'demo'), false);
});

test('app blocks queued cloud sync while a dataset transition is in progress', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  assert.match(app, /let switchingDataMode=false/);
  assert.match(app, /if\(switchingDataMode\)\{if\(manual\)/);
  assert.match(app, /if\(switchingDataMode\)\{status\.textContent=.*return\}/);
  assert.match(app, /async function switchFarmDataMode\(\)\{\s*if\(switchingDataMode\)return;\s*switchingDataMode=true;/);
  assert.match(app, /switchingDataMode=false;\s*console\.error\('data-mode-switch'/);
});
