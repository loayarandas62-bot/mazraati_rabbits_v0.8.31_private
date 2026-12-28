'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('original weaning editor remains in rabbit details without a standalone screen',()=>{
  assert.doesNotMatch(html,/id="weaningPanel"/);
  assert.doesNotMatch(html,/id="weaningList"/);
  assert.doesNotMatch(html,/data-tab="weaning"/);
  assert.doesNotMatch(html,/id="weaningRecordForm"/);
  assert.doesNotMatch(html,/id="weaningRabbitSelect"/);
  assert.match(app,/id="weanForm"/);
  for(const id of ['weanDate','weanWeight','weanAge','weanGrowthRate'])assert.ok(app.includes('id="'+id+'"'),id);
  assert.match(app,/r\.weaningDate=date\|\|null/);
  assert.match(app,/r\.weaningWeight=Number\(weight\)/);
});

test('converted F and M records stay excluded from offspring weaning classification',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&r\.sex!=='ذكر'&&r\.sex!=='أنثى'&&\(/);
  assert.match(app,/delete r\.weaningDate;delete r\.weaningWeight/);
});

test('rabbit description is entered and edited in rabbit and weight records with navy label',()=>{
  assert.match(html,/id="rabbitDescription"/);
  assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
  assert.match(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.match(app,/rabbit-id-description/);
  assert.match(html,/id="farmWeightDescription"/);
  assert.match(app,/\$\('farmWeightDescription'\)\.value=r\?String\(r\.description\|\|''\):''/);
  assert.match(app,/r\.description=description/);
});

test('weights screen has no duplicate cage-transfer form; transfer remains in the rabbit record',()=>{
  assert.doesNotMatch(html,/farmWeightTransferForm|farmWeightTransferDate|farmWeightTransferBtn/);
  assert.match(html,/id="farmWeightCage"/);
  assert.ok(app.includes('<h3>نقل القفص</h3><form id="cageForm"'));
  assert.match(app,/\$\('cageForm'\)\.onsubmit/);
  assert.match(app,/function applyRabbitCageTransfer\(/);
  assert.doesNotMatch(app,/farmWeightTransferDate|farmWeightTransferBtn/);
});
