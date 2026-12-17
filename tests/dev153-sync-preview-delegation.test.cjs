const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('Loay dev153 sync preview is delegated at document level', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  assert.match(app, /document\.addEventListener\('click',async event=>/);
  assert.match(app, /closest\?\.\('#sharedSyncPreviewBtn'\)/);
  assert.match(app, /inspectSync\(localState\)/);
  assert.match(app, /لم تُنقل أو تُحذف أي بيانات/);
});

test('Loay dev153 preview refreshes only the Mazraati cache namespace', () => {
  const sw = fs.readFileSync('sw.js', 'utf8');
  assert.match(sw, /CACHE_PREFIX = 'mazraati-rabbits-'/);
  assert.match(sw, /v196-dev153-sync-preview/);
});
