const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.js', 'utf8');
const androidApp = fs.readFileSync('www/app.js', 'utf8');

test('Android web asset is exactly synchronized with the reviewed source', () => {
  assert.equal(androidApp, app);
});

test('weaning inputs remain visible for converted B rabbits through previousIds', () => {
  assert.match(app, /function isWeaningRecord\(r\)[\s\S]*?previousIds[\s\S]*?weaningDate/);
  assert.match(app, /\$\{isWeaningRecord\(r\)\?\`<form id="weanForm"/);
  assert.match(app, /id="weanDate"[^>]*required/);
  assert.match(app, /id="weanAge"[^>]*readonly/);
  assert.match(app, /id="weanWeight"/);
  assert.match(app, /id="weanGrowthRate"/);
  assert.match(app, /const weaningSummary=isWeaningRecord\(r\)/);
});

test('sex conversion preserves the original B identifier so weaning history stays visible', () => {\n  assert.match(app, /r\\.previousIds=\\[\\.\\.\\.\\(r\\.previousIds\\|\\|\\[\\]\\)\\.filter\\(id=>id!==nextId\\)\\]/);\n  assert.match(app, /Boolean\\(r\\?\\.litterId\\)\\|\\|isKitRecord\\(r\\)/);\n});\n\ntest('weaning save persists date, calculated age, and positive weight', () => {
  assert.match(app, /r\.weaningDate=date\|\|null;r\.weaningAge=days/);
  assert.match(app, /r\.weaningWeight=Number\(weight\)/);
  assert.match(app, /weaningAgeDays\(r\.birth,date\)/);
});

test('cage transfer still records the new cage and transfer date', () => {
  assert.match(app, /r\.cageHistory\s*\|\|=\s*\[\]/);
  assert.match(app, /r\.cageHistory\.push\(\{from:r\.cage\|\|'',to:next,date\}\)/);
  assert.match(app, /r\.cage=next/);
});
