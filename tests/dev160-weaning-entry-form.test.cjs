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

test('converted sex records leave the active weaning register',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&r\.sex!=='ذكر'&&r\.sex!=='أنثى'&&\(/);
  assert.match(app,/db\.rabbits\.filter\(isOffspringRecord\)/);
});

test('rabbit description is editable, saved, and shown in its record',()=>{
  assert.match(html,/id="rabbitDescription"/);
  assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
  assert.match(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.match(app,/وصف الأرنب:<\/b> \$\{esc\(r\.description\|\|'—'\)\}/);
});
