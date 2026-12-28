const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('app.js', 'utf8');
const start = source.indexOf('function normalizeCageId(');
const end = source.indexOf('function normalizeRabbitCageFields(', start);
assert.ok(start >= 0 && end > start, 'numbering helpers must exist');
const helpers = source.slice(start, end);
const context = {};
vm.runInNewContext(helpers + '\nthis.api={compareCageIds,compareRabbitIds,sortRabbitRegistry};', context);

test('cages use numeric order: C1, C2, C3, C10, C11', () => {
  const values = ['C10', 'C2', 'C1', 'C11', 'C3'];
  values.sort(context.api.compareCageIds);
  assert.deepEqual(values, ['C1', 'C2', 'C3', 'C10', 'C11']);
});

test('rabbit registry groups M then F then B and sorts each serial numerically', () => {
  const rows = ['B10', 'F10', 'M10', 'B2', 'F2', 'M2'].map(id => ({id}));
  assert.deepEqual(context.api.sortRabbitRegistry(rows).map(x => x.id),
    ['M2', 'M10', 'F2', 'F10', 'B2', 'B10']);
});

test('main registry and weights views use the shared numeric rabbit comparator', () => {
  assert.match(source, /const list=sortRabbitRegistry\(active\)\.filter/);
  assert.match(source, /compareRabbitIds\(a\.rabbit\.id,b\.rabbit\.id\)/);
  assert.match(source, /sort\(\(a,b\)=>compareCageIds\(a\[0\],b\[0\]\)\)/);
});
