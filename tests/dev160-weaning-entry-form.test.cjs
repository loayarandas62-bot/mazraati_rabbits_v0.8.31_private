'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('weaning section exposes an editable registration form and calculated metrics',()=>{
  assert.match(html,/id="weaningRecordForm"/);
  assert.match(html,/id="weaningRabbitSelect"/);
  assert.match(html,/id="weaningEntryDate"/);
  assert.match(html,/id="weaningEntryWeight"/);
  assert.match(app,/function loadWeaningEntryFields\(\)/);
  assert.match(app,/function updateWeaningEntryMetrics\(\)/);
  assert.match(app,/r\.weaningDate=date;r\.weaningWeight=weight;r\.weaningAge=/);
  assert.match(app,/if\(save\(\)\)alert\('تم حفظ بيانات الفطام/);
});

test('converted F and M records stay excluded from the active weaning register',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&r\.sex!=='ذكر'&&r\.sex!=='أنثى'&&\(/);
  assert.match(app,/delete r\.weaningDate;delete r\.weaningWeight/);
});

test('rabbit description is entered and edited in the rabbit record and shown beside its number',()=>{
  assert.match(html,/id="rabbitDescription"/);
  assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
  assert.match(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.match(app,/rabbit-id-description/);
  assert.doesNotMatch(html,/id="farmWeightDescription"/);
  assert.doesNotMatch(app,/farmWeightDescription/);
});

test('weights screen has no duplicate cage-transfer form; transfer remains in the rabbit record',()=>{
  assert.doesNotMatch(html,/farmWeightTransferForm|farmWeightTransferDate|farmWeightTransferBtn/);
  assert.match(html,/id="farmWeightCage"/);
  assert.ok(app.includes('<h3>نقل القفص</h3><form id="cageForm"'));
  assert.match(app,/\$\('cageForm'\)\.onsubmit/);
  assert.match(app,/function applyRabbitCageTransfer\(/);
  assert.doesNotMatch(app,/farmWeightTransferDate|farmWeightTransferBtn/);
});
