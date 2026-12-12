const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const app = fs.readFileSync('app.js', 'utf8');

function serialHelpers(rabbits) {
  const start = app.indexOf('const allRabbitIdentifiers=');
  const end = app.indexOf('async function allocateRabbitIds', start);
  assert.ok(start >= 0 && end > start, 'serial allocation helpers must exist');
  const sandbox = { db: { rabbits }, IS_DEMO_MODE: false, localStorage: { values:new Map(), getItem(key){return this.values.get(key)??null;}, setItem(key,value){this.values.set(key,String(value));} } };
  vm.runInNewContext(app.slice(start, end) + '\nglobalThis.serialTest={latestUsedSerial,nextLocalRabbitIds};', sandbox);
  return sandbox.serialTest;
}

test('M, F, and B serials advance independently from their own last-used IDs', () => {
  const helpers = serialHelpers([
    { id: 'M1' }, { id: 'M3', archived: true },
    { id: 'F1' }, { id: 'B1' }
  ]);
  assert.equal(helpers.latestUsedSerial('M'), 3);
  assert.equal(helpers.latestUsedSerial('F'), 1);
  assert.equal(helpers.latestUsedSerial('B'), 1);
  assert.deepEqual(Array.from(helpers.nextLocalRabbitIds('M', 2)), ['M4', 'M5']);
  assert.deepEqual(Array.from(helpers.nextLocalRabbitIds('F', 1)), ['F2']);
  assert.deepEqual(Array.from(helpers.nextLocalRabbitIds('B', 1)), ['B2']);
});

test('previous IDs remain reserved after gender conversion and are never reused', () => {
  const helpers = serialHelpers([
    { id: 'M1' },
    { id: 'F2', previousIds: ['B7'] },
    { id: 'B3', archived: true }
  ]);
  assert.deepEqual(Array.from(helpers.nextLocalRabbitIds('B', 1)), ['B8']);
  assert.deepEqual(Array.from(helpers.nextLocalRabbitIds('F', 1)), ['F3']);
  assert.deepEqual(Array.from(helpers.nextLocalRabbitIds('M', 1)), ['M2']);
});
