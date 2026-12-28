'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('standalone weaning tab and entry forms are removed; the two fields live in weight entry',()=>{
  assert.doesNotMatch(html,/data-tab="weaning"|id="weaningPanel"|id="weaningRecordForm"|id="weaningList"/);
  for(const id of ['weaningRabbitSelect','weaningEntryDate','weaningEntryWeight','weaningEntryAge','weaningEntryGrowth'])assert.doesNotMatch(html,new RegExp('id="'+id+'"'));
  assert.match(html,/id="farmWeightWeaningWeight"/);
  assert.match(html,/id="farmWeightWeaningAge"/);
  assert.match(html,/id="farmWeightWeaningDate"/);
  assert.match(app,/\$\('farmWeightWeaningDate'\)\.value=r\?\.weaningDate\|\|''/);
  assert.match(app,/r\.weaningDate=weaningDate/);
  assert.match(app,/weaningAge=Math.floor/);
  assert.match(app,/معدل النمو/);
  assert.doesNotMatch(app,/function renderWeaning\(\)|function loadWeaningEntryFields\(\)|weaningRecordForm|weanForm/);
  assert.match(app,/farmWeightWeaningWeight/);
  assert.match(app,/farmWeightWeaningAge/);
  assert.match(app,/r\.weaningWeight=weaningWeight/);
  assert.match(app,/r\.weaningAge=weaningAge/);
});

test('converted F and M records stay excluded from the active weaning register',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&r\.sex!=='ذكر'&&r\.sex!=='أنثى'&&\(/);
  assert.match(app,/delete r\.weaningDate;delete r\.weaningWeight/);
});

test('rabbit description is editable from rabbit and weights screens',()=>{
  assert.match(html,/id="rabbitDescription"/);
  assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
  assert.match(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.match(app,/rabbit-id-description/);
  assert.match(html,/id="farmWeightDescription"/);
  assert.match(html,/id="farmWeightDescriptionSave"/);
  assert.ok(app.includes("$('farmWeightDescriptionSave').onclick=()=>"));
  assert.match(app,/\$\('farmWeightDescription'\)\.value=r\?\.description\|\|''/);
  assert.match(app,/const description=\$\('farmWeightDescription'\)\.value\.trim\(\)/);
  assert.match(app,/r\.description=description/);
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
