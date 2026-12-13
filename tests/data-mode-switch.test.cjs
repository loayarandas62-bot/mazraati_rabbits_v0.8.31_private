const test = require('node:test');
const assert = require('node:assert/strict');
require('../data-mode.js');

const mode = globalThis.MazraatiDataMode;
function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    values
  };
}

test('fresh install defaults to the real dataset without creating demo data', () => {
  const s = storage();
  assert.equal(mode.readMode(s), 'real');
  assert.equal(mode.dataKey(mode.readMode(s)), mode.REAL_DATA_KEY);
  assert.equal(s.getItem(mode.DEMO_DATA_KEY), null);
});

test('switching real to demo and back preserves both independent storage keys', () => {
  const s = storage();
  s.setItem(mode.REAL_DATA_KEY, JSON.stringify({ rabbits: [{ id: 'F1' }] }));
  mode.setMode(s, 'demo');
  s.setItem(mode.DEMO_DATA_KEY, JSON.stringify({ rabbits: [{ id: 'B1' }] }));
  assert.equal(mode.readMode(s), 'demo');
  assert.equal(mode.dataKey(mode.readMode(s)), mode.DEMO_DATA_KEY);
  mode.setMode(s, 'real');
  assert.equal(mode.readMode(s), 'real');
  assert.equal(JSON.parse(s.getItem(mode.REAL_DATA_KEY)).rabbits[0].id, 'F1');
  assert.equal(JSON.parse(s.getItem(mode.DEMO_DATA_KEY)).rabbits[0].id, 'B1');
});

test('cloud sync is blocked until a valid local real dataset exists', () => {
  const s = storage();
  assert.equal(mode.hasStoredDataset(s, 'real'), false);
  s.setItem(mode.REAL_DATA_KEY, '{broken');
  assert.equal(mode.hasStoredDataset(s, 'real'), false);
  s.setItem(mode.REAL_DATA_KEY, JSON.stringify({ rabbits: [{ id: 'M1' }], matings: [], litters: [] }));
  assert.equal(mode.hasStoredDataset(s, 'real'), true);
  assert.equal(mode.hasStoredDataset(s, 'demo'), false);
  s.setItem(mode.DEMO_DATA_KEY, JSON.stringify({ rabbits: [{ id: 'B1' }], matings: [], litters: [] }));
  assert.equal(mode.hasStoredDataset(s, 'real'), true);
  assert.equal(mode.hasStoredDataset(s, 'demo'), true);
});

test('invalid dataset names are rejected and failed persistence is surfaced', () => {
  const s = storage();
  assert.throws(() => mode.setMode(s, 'mixed'), /وضع بيانات غير معروف/);
  const broken = { getItem() { return 'real'; }, setItem() {} };
  assert.throws(() => mode.setMode(broken, 'demo'), /لم يتم حفظ وضع البيانات المطلوب/);
});

test('data mode is read defensively when storage is unavailable', () => {
  assert.equal(mode.readMode({ getItem() { throw Error('blocked'); } }), 'real');
});


// Integration regression: execute the actual app switch handler, not only the mode helper.
test('app switch preserves an edited demo dataset with a changed record count', async () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');
  const start = app.indexOf('async function switchFarmDataMode(){');
  const end = app.indexOf('\nconst switchButtonLabel=', start);
  assert.ok(start >= 0 && end > start, 'switch handler must remain discoverable for regression testing');
  const handler = app.slice(start, end);
  const values = new Map();
  const real = { rabbits: [{ id: 'F1' }], matings: [], litters: [], expenses: [], sales: [] };
  const demo = { rabbits: Array.from({ length: 51 }, (_, i) => ({ id: 'B' + (i + 1) })), matings: [], litters: [], expenses: [], sales: [] };
  values.set(mode.REAL_DATA_KEY, JSON.stringify(real));
  values.set(mode.DEMO_DATA_KEY, JSON.stringify(demo));
  const events = [];
  const s = { getItem(k) { return values.has(k) ? values.get(k) : null; }, setItem(k,v) { values.set(k,String(v)); } };
  const context = {
    IS_DEMO_MODE: false, REAL_DATA_KEY: mode.REAL_DATA_KEY, DEMO_DATA_KEY: mode.DEMO_DATA_KEY,
    switchingDataMode: false, sharedSyncQueue: Promise.resolve(), localStorage: s, DATA_MODE: mode, save() { events.push('save'); return true; },
    location: { reload() { events.push('reload'); } }, alert(message) { throw Error(message); },
    console: { error() {} }, document: { baseURI: 'https://example.test/' },
    URL, fetch: async () => { throw Error('fetch must not run when an editable demo dataset already exists'); },
    normalizeImported(value) { return value; }
  };
  const switchHandler = vm.runInNewContext('(' + handler + ')', context);
  await switchHandler();
  assert.deepEqual(events, ['save', 'reload']);
  assert.equal(mode.readMode(s), 'demo');
  assert.equal(JSON.parse(s.getItem(mode.DEMO_DATA_KEY)).rabbits.length, 51);
  assert.equal(JSON.parse(s.getItem(mode.REAL_DATA_KEY)).rabbits[0].id, 'F1');
});

test('app switch refuses to change mode when saving the active dataset fails', async () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');
  const start = app.indexOf('async function switchFarmDataMode(){');
  const end = app.indexOf('\nconst switchButtonLabel=', start);
  const handler = app.slice(start, end);
  const s = storage({ [mode.REAL_DATA_KEY]: JSON.stringify({ rabbits: [], matings: [], litters: [] }) });
  let reloaded = false;
  const context = {
    IS_DEMO_MODE: false, REAL_DATA_KEY: mode.REAL_DATA_KEY, DEMO_DATA_KEY: mode.DEMO_DATA_KEY,
    switchingDataMode: false, sharedSyncQueue: Promise.resolve(), localStorage: s, DATA_MODE: mode, save() { return false; },
    location: { reload() { reloaded = true; } }, alert() {}, console: { error() {} },
    document: { baseURI: 'https://example.test/' }, URL, fetch: async () => { throw Error('unexpected'); },
    normalizeImported(value) { return value; }
  };
  await vm.runInNewContext('(' + handler + ')', context)();
  assert.equal(mode.readMode(s), 'real');
  assert.equal(reloaded, false);
});

test('demo contamination is detected by explicit markers and by a close fixture fingerprint', () => {
  const demo = { rabbits: [{id:'M1',notes:'بيانات تجريبية فقط'}, {id:'F1',notes:'بيانات تجريبية فقط'}], matings:[{}], litters:[{}] };
  assert.equal(mode.hasDemoMarkers(demo), true);
  assert.equal(mode.looksLikeDemoDataset(demo, demo), true);
  const clean = { rabbits: [{id:'M1',notes:'سجل حقيقي'}, {id:'F1',notes:'سجل حقيقي'}], matings:[], litters:[] };
  assert.equal(mode.hasDemoMarkers(clean), false);
  assert.equal(mode.looksLikeDemoDataset(clean, demo), false);
});

test('app switch waits for an in-flight shared sync before saving and changing mode', async () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');
  const start = app.indexOf('async function switchFarmDataMode(){');
  const end = app.indexOf('\\nconst switchButtonLabel=', start);
  const handler = app.slice(start, end);
  const s = storage({
    [mode.REAL_DATA_KEY]: JSON.stringify({ rabbits: [{ id: 'F1' }], matings: [], litters: [] }),
    [mode.DEMO_DATA_KEY]: JSON.stringify({ rabbits: [{ id: 'B1' }], matings: [], litters: [], expenses: [], sales: [] })
  });
  let releaseSync;
  const pendingSync = new Promise(resolve => { releaseSync = resolve; });
  const events = [];
  const context = {
    IS_DEMO_MODE: false, REAL_DATA_KEY: mode.REAL_DATA_KEY, DEMO_DATA_KEY: mode.DEMO_DATA_KEY,
    switchingDataMode: false, sharedSyncQueue: pendingSync, localStorage: s, DATA_MODE: mode,
    save() { events.push('save'); return true; },
    location: { reload() { events.push('reload'); } }, alert(message) { throw Error(message); },
    console: { error() {} }, document: { baseURI: 'https://example.test/' }, URL,
    fetch: async () => { throw Error('unexpected fetch'); }, normalizeImported(value) { return value; }
  };
  const switchHandler = vm.runInNewContext('(' + handler + ')', context);
  const switching = switchHandler();
  await Promise.resolve();
  assert.deepEqual(events, [], 'save and reload must wait until the in-flight sync settles');
  releaseSync();
  await switching;
  assert.deepEqual(events, ['save', 'reload']);
  assert.equal(mode.readMode(s), 'demo');
});
