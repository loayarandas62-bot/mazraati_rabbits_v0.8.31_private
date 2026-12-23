const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('dev160 exposes editable and persistent weaning age and weight',()=>{
  const field=app.indexOf('id="weanAge"');
  assert.notEqual(field,-1,'weaning age input exists');
  assert.match(app.slice(field,field+300),/type="number"/);
  assert.doesNotMatch(app.slice(field,field+300),/readonly/i);
  assert.match(app,/r\.weaningAge=Number\(ageValue\)/);
  assert.match(app,/r\.weaningWeight=Number\(weight\)/);
  assert.match(app,/Number\(r\.weaningAge\)>0\?Number\(r\.weaningAge\):calculatedDays/);
});

test('dev160 renders the saved weaning record details',()=>{
  assert.match(app,/function renderWeaning\(\)/);
  assert.match(app,/const ageText=days>0\?String\(days\)\+' يوم':'غير مسجل'/);
  assert.match(app,/const weightText=Number\.isFinite\(weight\)&&weight>0/);
  assert.match(app,/const growthText=days>0&&Number\.isFinite\(weight\)&&weight>0/);
  assert.match(html,/id="weaningList"/);
  assert.match(html,/data-tab="weaning"/);
});

test('dev160 preserves cage movement history and navigation',()=>{
  assert.match(app,/function applyRabbitCageTransfer\(/);
  assert.match(app,/function getWeightCageAtDate\(/);
  assert.match(app,/function renderCages\(\)/);
  assert.match(app,/cageHistory/);
  for(const id of ['farmWeightTransferBtn','farmWeightTransferDate','cageHistoryList']) assert.ok(html.includes('id="'+id+'"'),id+' exists');
  assert.match(html,/data-tab="cages"/);
});
