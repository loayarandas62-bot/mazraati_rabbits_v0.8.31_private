'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('weaning section exposes a dedicated editable registration form',()=>{
  assert.match(html,/id="weaningRecordForm"/);
  assert.match(html,/id="weaningRabbitSelect"/);
  assert.match(html,/id="weaningEntryDate"/);
  assert.match(html,/id="weaningEntryWeight"/);
  assert.match(app,/function loadWeaningEntryFields\(\)/);
  assert.match(app,/function updateWeaningEntryMetrics\(\)/);
  assert.match(app,/r\.weaningDate=date;r\.weaningWeight=weight;r\.weaningAge=/);
  assert.match(app,/if\(save\(\)\)alert\('تم حفظ بيانات الفطام/);
});

test('weaning list includes offspring even when they have previous B identifiers',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&\(r\.litterId\|\|isKitRecord\(r\)\|\|/);
  assert.match(app,/db\.rabbits\.filter\(isOffspringRecord\)/);
});
