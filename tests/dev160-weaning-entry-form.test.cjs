'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('description is edited in the rabbit record, shown beside its number, and kept out of weights',()=>{
  assert.match(html,/id="rabbitDescription"/);
  assert.doesNotMatch(html,/id="farmWeightDescription"/);
  assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
  assert.match(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.doesNotMatch(app,/farmWeightDescription/);
  assert.match(app,/rabbit-id-description/);
  assert.match(html,/id="farmWeaningList"/);
  assert.match(app,/active\.filter\(isWeaningListRecord\)/);
  assert.match(app,/class="form-card inline-weaning-form"/);
  assert.match(app,/\$\('farmWeaningList'\)\.addEventListener\('submit'/);
  assert.match(app,/r\.weaningDate=date;r\.weaningWeight=weight;r\.weaningAge=/);
  assert.match(app,/r\.weaningCage=cage/);
  assert.match(app,/value="\$\{esc\(r\.weaningDate\|\|''\)\}"/);
  assert.match(app,/يمكن تعديل بيانات الفطام المسجلة/);
  assert.doesNotMatch(app,/بيانات الفطام مسجلة مسبقاً ولا يمكن إدخالها مرة ثانية/);
});

test('only unsexed offspring remain in the active weaning register after sex conversion',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&\(r\.litterId\|\|isKitRecord\(r\)\|\|/);
  assert.match(app,/const isWeaningListRecord=r=>Boolean\(isOffspringRecord\(r\)&&!\/\^\[FM\]\\d\+\$\/i\.test/);
  assert.match(app,/active\.filter\(isWeaningListRecord\)/);
});

test('description can be edited independently of weight entry and appears beside rabbit number',()=>{
  assert.match(html,/id="rabbitDescription"/);
  assert.doesNotMatch(html,/id="farmWeightDescription"/);
  assert.match(app,/rabbit-id-description/);
  assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
  assert.match(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.doesNotMatch(app,/farmWeightDescription/);
});
