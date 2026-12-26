'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('weaning section exposes an editable registration form and calculated metrics',()=>{
  assert.match(html,/data-tab="weaning"/);
  assert.match(html,/id="weaningPanel"/);
  assert.match(html,/id="weaningRecordForm"/);
  assert.match(html,/id="weaningRabbitSelect"/);
  assert.match(html,/id="weaningEntryDate"/);
  assert.match(html,/id="weaningEntryWeight"/);
  assert.match(html,/id="weaningEntryAge"/);
  assert.match(html,/id="weaningEntryGrowth"/);
  assert.match(app,/function loadWeaningEntryFields\(\)/);
  assert.match(app,/function updateWeaningEntryMetrics\(\)/);
  assert.match(app,/r\.weaningDate=date;r\.weaningWeight=weight;r\.weaningAge=/);
  assert.match(app,/if\(save\(\)\)alert\('تم حفظ بيانات الفطام/);
});

test('converted male and female offspring are excluded from the active weaning register',()=>{
  assert.match(app,/db\.rabbits\.filter\(r=>isOffspringRecord\(r\)&&r\.sex!=='ذكر'&&r\.sex!=='أنثى'\)/);
});
