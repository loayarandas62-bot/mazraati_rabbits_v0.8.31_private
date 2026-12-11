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

test('invalid dataset names are rejected and failed persistence is surfaced', () => {
  const s = storage();
  assert.throws(() => mode.setMode(s, 'mixed'), /وضع بيانات غير معروف/);
  const broken = { getItem() { return 'real'; }, setItem() {} };
  assert.throws(() => mode.setMode(broken, 'demo'), /لم يتم حفظ وضع البيانات المطلوب/);
});

test('data mode is read defensively when storage is unavailable', () => {
  assert.equal(mode.readMode({ getItem() { throw Error('blocked'); } }), 'real');
});
