const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('weaning form keeps the four agreed fields and their original labels', () => {
  for (const id of ['weanDate', 'weanWeight', 'weanAge', 'weanGrowthRate']) {
    assert.match(app, new RegExp('id="' + id + '"'), 'missing weaning field: ' + id);
  }
  assert.match(app, /تاريخ الفطام الفعلي/);
  assert.match(app, /وزن الفطام \(غرام\)/);
  assert.match(app, /العمر عند الفطام \(بالأيام\)/);
  assert.match(app, /معدل النمو \(غرام\/يوم\)/);
});

test('weaning age and growth rate remain calculated, not manually editable', () => {
  assert.match(app, /id="weanAge" type="number" readonly/);
  assert.match(app, /id="weanGrowthRate" type="number" readonly/);
  assert.match(app, /Date\.parse\(d\+'T00:00:00Z'\)/);
  assert.match(app, /\(weight\/days\)\.toFixed\(2\)/);
});

test('weaning date and weight are saved on the rabbit record', () => {
  assert.match(app, /r\.weaningDate=date\|\|null/);
  assert.match(app, /r\.weaningWeight=Number\(weight\)/);
  assert.match(app, /save\(\)\)detail\(r\)/);
});
