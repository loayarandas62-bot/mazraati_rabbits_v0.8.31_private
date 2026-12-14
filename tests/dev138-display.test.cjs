const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');

test('home kits summary opens the rabbit list and filters kit records', () => {
  assert.match(app, /summaryFilter==='kits'&&isOffspringRecord\(r\)/);
  assert.match(app, /if\(kind==='due'\)\{activateTab\('breeding'\);return\}/);
  assert.doesNotMatch(app, /if\(kind==='due'\|\|kind==='kits'\)/);
});

test('finance ledger uses English numeric dates and shows each amount in entry details', () => {
  assert.match(app, /const formatFinanceDate=date=>[\s\S]{0,180}return \$\{d\}\/\$\{m\}\/\$\{y\}/);
  assert.match(app, /formatFinanceDate\(x\._financeDate\|\|x\.date\)/);
  assert.match(app, /class="finance-entry-amount" dir="ltr"/);
});

test('app uses guarded dataset switching', () => {
  assert.match(app, /DATA_MODE\.switchMode\(localStorage,targetMode\)/);
});

test('weight ledger supports an independent cage-number search', () => {
  assert.match(app, /farmWeightCageSearch/);
  assert.match(app, /normalizeCageId\(normalizeRabbitLookup\(w\.cage\|\|''\)\)===cageQuery/);
  assert.match(app, /farmWeightCageSearch'\)\.oninput=renderWeights/);
});
