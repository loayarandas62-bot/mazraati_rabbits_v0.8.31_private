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
  const real = { rabbits: [{ id: 'F1' }], matings: [], litters: [], reminders: [], alerts: [], expenses: [], sales: [] };
  const demo = { rabbits: [{ id: 'B1' }], matings: [], litters: [], reminders: [], alerts: [], expenses: [], sales: [] };
  s.setItem(mode.REAL_DATA_KEY, JSON.stringify(real));
  s.setItem(mode.DEMO_DATA_KEY, JSON.stringify(demo));
  mode.switchMode(s, 'demo');
  assert.equal(mode.readMode(s), 'demo');
  assert.equal(mode.dataKey(mode.readMode(s)), mode.DEMO_DATA_KEY);
  mode.switchMode(s, 'real');
  assert.equal(mode.readMode(s), 'real');
  assert.equal(JSON.parse(s.getItem(mode.REAL_DATA_KEY)).rabbits[0].id, 'F1');
  assert.equal(JSON.parse(s.getItem(mode.DEMO_DATA_KEY)).rabbits[0].id, 'B1');
});

test('mode switch accepts legacy datasets with only core rabbit collections', () => {
  const s = storage();
  s.setItem(mode.REAL_DATA_KEY, JSON.stringify({rabbits:[],matings:[],litters:[]}));
  s.setItem(mode.DEMO_DATA_KEY, JSON.stringify({rabbits:[{id:'B1'}],matings:[],litters:[]}));
  assert.equal(mode.switchMode(s,'demo').mode,'demo');
  assert.equal(mode.switchMode(s,'real').mode,'real');
});

test('cloud sync is blocked until a valid local real dataset exists', () => {
  const s = storage();
  assert.equal(mode.hasStoredDataset(s, 'real'), false);
  s.setItem(mode.REAL_DATA_KEY, '{broken');
  assert.equal(mode.hasStoredDataset(s, 'real'), false);
  s.setItem(mode.REAL_DATA_KEY, JSON.stringify({ rabbits: [{ id: 'M1' }], matings: [], litters: [], reminders: [], alerts: [], expenses: [], sales: [] }));
  assert.equal(mode.hasStoredDataset(s, 'real'), true);
  assert.equal(mode.hasStoredDataset(s, 'demo'), false);
  s.setItem(mode.DEMO_DATA_KEY, JSON.stringify({ rabbits: [{ id: 'B1' }], matings: [], litters: [], reminders: [], alerts: [], expenses: [], sales: [] }));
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
test('production app always selects the real registry', () => {
 const fs=require('node:fs'),app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8');
 assert.match(app,/const IS_DEMO_MODE=false/);assert.match(app,/const KEY=REAL_DATA_KEY/);
 assert.doesNotMatch(app,/switchFarmDataMode|dataModeToggleTop/);assert.doesNotMatch(html,/dataModeToggleTop/);
});

test('production app has no dataset-switch handler that can redirect storage', () => {
 const fs=require('node:fs'),app=fs.readFileSync('app.js','utf8');
 assert.doesNotMatch(app,/async function switchFarmDataMode/);
 assert.match(app,/const REAL_DATA_KEY=DATA_MODE\.REAL_DATA_KEY/);assert.match(app,/const KEY=REAL_DATA_KEY/);
});

test('demo contamination is detected by explicit markers and by a close fixture fingerprint', () => {
  const demo = { rabbits: [{id:'M1',notes:'بيانات تجريبية فقط'}, {id:'F1',notes:'بيانات تجريبية فقط'}], matings:[{}], litters:[{}] };
  assert.equal(mode.hasDemoMarkers(demo), true);
  assert.equal(mode.looksLikeDemoDataset(demo, demo), true);
  const clean = { rabbits: [{id:'M1',notes:'سجل حقيقي'}, {id:'F1',notes:'سجل حقيقي'}], matings:[], litters:[] };
  assert.equal(mode.hasDemoMarkers(clean), false);
  assert.equal(mode.looksLikeDemoDataset(clean, demo), false);
});
