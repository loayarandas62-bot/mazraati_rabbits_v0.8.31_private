'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '..', 'app.js'), 'utf8');
const match = { 0: source.split('\n').find(line => line.startsWith('function countUpcomingBirths(')) };
assert.ok(match, 'countUpcomingBirths helper must exist');
const countUpcomingBirths = vm.runInNewContext('(' + match[0].replace('function countUpcomingBirths', 'function') + ')', { today: () => '2026-12-13' });
test('pending birth count includes overdue unrecorded dates and excludes failed matings', () => {
  const matings = [
    { due: '2026-12-01', outcome: '' },
    { due: '2026-12-05', outcome: '' },
    { due: '2026-12-20', outcome: '' },
    { due: '2026-12-25', outcome: '' },
    { due: '2026-12-26', outcome: 'لم يحدث حمل' },
  ];
  assert.equal(countUpcomingBirths(matings), 4);
});
