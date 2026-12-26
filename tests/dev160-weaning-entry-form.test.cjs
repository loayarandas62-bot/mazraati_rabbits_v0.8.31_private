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

test('offspring lineage remains broad while only unsexed kits appear in the active weaning register',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&\(r\.litterId\|\|isKitRecord\(r\)\|\|/);
  assert.match(app,/const isWeaningListRecord=r=>Boolean\(isOffspringRecord\(r\)&&!\/\^\[FM\]\\d\+\$\/i\.test/);
  assert.match(app,/db\.rabbits\.filter\(isWeaningListRecord\)/);
});

test('rabbit description is editable and saved in its record, never in the weights form',()=>{
  assert.match(html,/id="rabbitDescription"/);
  assert.doesNotMatch(html,/id="farmWeightDescription"/);
  assert.doesNotMatch(app,/farmWeightDescription/);
  assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
  assert.match(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.match(app,/وصف الأرنب:<\/b> \$\{esc\(r\.description\|\|'—'\)\}/);
});
