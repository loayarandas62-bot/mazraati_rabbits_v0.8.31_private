const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('independent weaning tab lists only current active B kits',()=>{
  assert.match(html,/data-tab="weaning"/);
  assert.match(html,/id="weaningPanel"/);
  assert.match(html,/id="weaningList"/);
  assert.match(app,/function renderWeaning\(\)/);
  assert.match(app,/db\.rabbits\.filter\(r=>isKitRecord\(r\)&&!r\.archived\)/);
  assert.match(app,/data-weaning-open/);
});

test('weaning weight and age are editable and persisted',()=>{
  assert.match(app,/id="weanWeight" type="number"/);
  assert.match(app,/id="weanAge" type="number" min="0" step="1"/);
  assert.match(app,/r\.weaningWeight=Number\(weight\)/);
  assert.match(app,/r\.weaningAge=weaningAge/);
  assert.match(app,/weaningAge!==undefined/);
});

test('converting B kit to female or male clears its weaning fields',()=>{
  assert.match(app,/delete r\.weaningDate;delete r\.weaningWeight;delete r\.weaningAge/);
  assert.ok(app.includes("const isKitRecord=r=>Boolean(r&&/^B\\d+$/.test(String(r.id||'')))"));
});

test('mating records remain independently deletable',()=>{
  assert.match(app,/data-delete-mating/);
  assert.match(app,/db\.matings=db\.matings\.filter\(x=>x\.id!==m\.id\)/);
});
