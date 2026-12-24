const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('dev160 exposes reachable weaning and cage-history registers', () => {
  assert.ok(html.includes('data-tab="weaning"'));
  assert.ok(html.includes('id="weaningPanel"'));
  assert.ok(html.includes('id="weaningList"'));
  assert.ok(html.includes('data-tab="cages"'));
  assert.ok(html.includes('id="cagesPanel"'));
  assert.ok(html.includes('id="cageHistoryList"'));
});

test('weaning register reads offspring records and never writes farm data while rendering', () => {
  const start = app.indexOf('function renderWeaning(){');
  const end = app.indexOf('function loadWeaningEntryFields(){', start);
  assert.ok(start >= 0 && end > start);
  const section = app.slice(start, end);
  assert.ok(section.includes('db.rabbits.filter(isOffspringRecord)'));
  assert.ok(section.includes('weaningDate'));
  assert.ok(section.includes('weaningWeight'));
  assert.ok(!/\\bsave\\s*\\(/.test(section));
});

test('cage register shows historical movements without writing farm data', () => {
  const start = app.indexOf('function renderCages(){');
  const end = app.indexOf('function renderStats(){', start);
  assert.ok(start >= 0 && end > start);
  const section = app.slice(start, end);
  assert.ok(section.includes('cageHistory'));
  assert.ok(section.includes('cageHistoryList'));
  assert.ok(!/\\bsave\\s*\\(/.test(section));
});

test('main render refreshes both registers and their rows open the original rabbit record', () => {
  assert.ok(app.includes('renderCages();renderWeaning();renderStats();'));
  assert.ok(app.includes('data-weaning-detail'));
  assert.ok(app.includes('data-cage-detail'));
  assert.ok(app.includes("$('weaningList').addEventListener"));
  assert.ok(app.includes("$('cageHistoryList').addEventListener"));
});
