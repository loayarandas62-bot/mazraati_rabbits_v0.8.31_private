const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('preserve the original four weaning fields and Arabic labels', () => {
  for (const field of ['id="weanDate"', 'id="weanWeight"', 'id="weanAge"', 'id="weanGrowthRate"'])
    assert.ok(app.includes(field), 'missing original field: ' + field);
  for (const label of ['تاريخ الفطام الفعلي', 'وزن الفطام (غرام)', 'العمر عند الفطام (بالأيام)', 'معدل النمو (غرام/يوم)'])
    assert.ok(app.includes(label), 'missing original label: ' + label);
});

test('weaning age and growth rate remain calculated and saved', () => {
  assert.match(app, /const refreshMetrics=\(\)=>\{const d=dateInput\.value/);
  assert.match(app, /ageInput\.value=days\?String\(days\):''/);
  assert.match(app, /growthRateInput\.value=days>0&&Number\.isFinite\(weight\)&&weight>0\?\(weight\/days\)\.toFixed\(2\):''/);
  assert.match(app, /r\.weaningDate=date\|\|null/);
  assert.match(app, /r\.weaningWeight=Number\(weight\)/);
});

test('weaning form remains limited to individual offspring records', () => {
  assert.ok(app.includes('isOffspringRecord(r)?`<form id="weanForm"'));
});
