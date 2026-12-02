const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const match = app.match(/const formatDate=date=>\{[^\n]+?\};/);
assert.ok(match, 'date formatter exists');
const context = {};
vm.createContext(context);
vm.runInContext(match[0] + '\nthis.formatDate=formatDate;', context);

test('date formatter uses January-to-December Arabic month names without changing stored date values', () => {
  assert.equal(context.formatDate('2026-01-05'), '5 يناير 2026');
  assert.equal(context.formatDate('2026-02-05'), '5 فبراير 2026');
  assert.equal(context.formatDate('2026-03-05'), '5 مارس 2026');
  assert.equal(context.formatDate('2026-12-05'), '5 ديسمبر 2026');
});
