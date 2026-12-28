'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('classic weaning register and top-level saved entry form are both available',()=>{
  assert.match(html,/id="weaningPanel"/);
  assert.match(html,/id="weaningList"/);
  assert.match(html,/id="weaningRecordForm"/);
  assert.match(html,/id="weaningRabbitSelect"/);
  assert.match(html,/id="weaningEntryDate"/);
  assert.match(html,/id="weaningEntryWeight"/);
  assert.match(html,/id="weaningEntryAge"/);
  assert.match(html,/id="weaningEntryGrowth"/);
  assert.match(app,/function loadWeaningEntryFields\(\)/);
  assert.match(app,/function updateWeaningEntryMetrics\(\)/);
  assert.match(app,/\$\('weaningRecordForm'\)\.onsubmit/);
  assert.match(app,/r\.weaningDate=date;r\.weaningWeight=weight;r\.weaningAge=/);
  assert.match(app,/function renderWeaning\(\)/);
  assert.match(app,/data-weaning-detail=/);
  assert.match(app,/id="weanForm"/);
  for(const id of ['weanDate','weanWeight','weanAge','weanGrowthRate'])assert.ok(app.includes('id="'+id+'"'),id);
  assert.match(app,/r\.weaningDate=date\|\|null/);
  assert.match(app,/r\.weaningWeight=Number\(weight\)/);
});

test('converted F and M records stay excluded from the active weaning register',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&r\.sex!=='ذكر'&&r\.sex!=='أنثى'&&\(/);
  assert.match(app,/delete r\.weaningDate;delete r\.weaningWeight/);
});

test('rabbit description is entered and edited independently from weight records',()=>{
  assert.match(html,/id="rabbitDescription"/);
  assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
  assert.match(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.match(app,/rabbit-id-description/);
  assert.doesNotMatch(html,/id="farmWeightDescription"/);
  assert.doesNotMatch(app,/farmWeightDescription/);
  assert.match(app,/id="editRabbitDescription"/);
  assert.match(app,/\$\('editRabbitDescription'\)\.onclick/);
  assert.match(app,/r\.description=next\.trim\(\)/);
});

test('weights screen has no duplicate cage-transfer form; transfer remains in the rabbit record',()=>{
  assert.doesNotMatch(html,/farmWeightTransferForm|farmWeightTransferDate|farmWeightTransferBtn/);
  assert.match(html,/id="farmWeightCage"/);
  assert.ok(app.includes('<h3>نقل القفص</h3><form id="cageForm"'));
  assert.match(app,/\$\('cageForm'\)\.onsubmit/);
  assert.match(app,/function applyRabbitCageTransfer\(/);
  assert.doesNotMatch(app,/farmWeightTransferDate|farmWeightTransferBtn/);
});
