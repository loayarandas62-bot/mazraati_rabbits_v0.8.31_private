const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const validDate = app.match(/const validDate=date=>\{[^\n]+?\};/);
const match = app.match(/const formatDate=date=>\{[^\n]+?\};/);
assert.ok(validDate && match, 'date validator and formatter exist');
const context = {};
vm.createContext(context);
vm.runInContext(validDate[0] + '\n' + match[0] + '\nthis.formatDate=formatDate;', context);

test('date formatter uses January-to-December Arabic month names without changing stored date values', () => {
  assert.equal(context.formatDate('2026-01-05'), '5 يناير 2026');
  assert.equal(context.formatDate('2026-02-05'), '5 فبراير 2026');
  assert.equal(context.formatDate('2026-03-05'), '5 مارس 2026');
  assert.equal(context.formatDate('2026-12-05'), '5 ديسمبر 2026');
});

test('all native date controls explicitly request Egyptian Arabic Gregorian month names', () => {
  const index = fs.readFileSync('index.html', 'utf8');
  const dynamicApp = fs.readFileSync('app.js', 'utf8');
  const controls = [...index.matchAll(/<input\b[^>]*type="(?:date|datetime-local)"[^>]*>/g)].map(x => x[0]);
  const dynamicControls = [...dynamicApp.matchAll(/<input\b[^>]*type="date"[^>]*>/g)].map(x => x[0]);
  assert.ok(controls.length >= 8, 'all static date controls are covered');
  assert.ok(dynamicControls.length >= 3, 'all dynamically created date controls are covered');
  for (const control of [...controls, ...dynamicControls]) assert.match(control, /lang="ar-EG"/);
});

test('Android date fields use the in-app Arabic Gregorian calendar while preserving ISO values', () => {
  assert.match(app, /function enhanceDateInputs\(root=document\)/);
  assert.match(app, /input\.type='hidden';input\.required=false/);
  assert.match(app, /function displayArabicDate\(value\)/);
  assert.match(app, /const AR_MONTHS=\['يناير','فبراير','مارس'/);
  assert.match(app, /data-date-value/);
  assert.match(app, /activeDateInput\.value=day\.dataset\.dateValue/);
  assert.match(app, /new MutationObserver/);
  assert.match(app, /root\.matches\?\.\('input\[type="date"\]'\)/, 'newly inserted date input nodes are enhanced even when the input itself is the added node');
  assert.match(app, /inputs\.push\(\.\.\.root\.querySelectorAll\('input\[type="date"\]'\)\)/, 'nested date controls are enhanced too');
});

test('purchase rabbit IDs accept valid M/F numbers and reject malformed IDs', () => {
  const validator = app.match(/ids\.some\(id=>! (\/\^\[MF\].+?\/)\.test\(id\)\)/);
  assert.ok(validator, 'purchase ID validation pattern exists');
  const pattern = vm.runInNewContext(validator[1]);
  assert.equal(pattern.test('M021'), true);
  assert.equal(pattern.test('F011'), true);
  assert.equal(pattern.test('M1'), true);
  assert.equal(pattern.test('M'), false);
  assert.equal(pattern.test('X021'), false);
  assert.equal(pattern.test('M021x'), false);
});
