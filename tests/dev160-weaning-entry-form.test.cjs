'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('weights screen exposes description and the two-field inline one-time weaning register',()=>{
  assert.doesNotMatch(html,/id="farmWeightDescription"/);
  assert.match(html,/id="rabbitDescription"/);
  assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
  assert.match(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.match(html,/id="farmWeaningList"/);
  assert.doesNotMatch(html,/data-tab="weaning"|id="weaningPanel"/);
  assert.doesNotMatch(app,/farmWeightDescription/);
  assert.match(app,/rabbit-id-description/);
  assert.match(app,/active\.filter\(isWeaningListRecord\)/);
  assert.match(app,/data-weaning-weight/);
  assert.match(app,/data-weaning-age/);
  assert.doesNotMatch(app,/data-weaning-date|data-weaning-cage/);
  assert.match(app,/r\.weaningWeight=nextWeight;r\.weaningAge=nextAge/);
  assert.match(app,/بيانات الفطام مسجلة مسبقاً ولا يمكن إدخالها مرة ثانية/);
});

test('only active unsexed offspring remain in the weaning register after sex conversion',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&\(r\.litterId\|\|isKitRecord\(r\)\|\|/);
  assert.match(app,/const isWeaningListRecord=r=>Boolean\(isOffspringRecord\(r\)&&!\/\^\[FM\]\\d\+\$\/i\.test/);
  assert.match(app,/active\.filter\(isWeaningListRecord\)/);
});

test('rabbit description is added, edited and saved in the rabbit record, not in weights',()=>{
  assert.match(html,/id="rabbitDescription"/);
  assert.doesNotMatch(html,/id="farmWeightDescription"/);
  assert.match(app,/\$\('rabbitDescription'\)\.value=r\?\.description\|\|''/);
  assert.match(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.doesNotMatch(app,/farmWeightDescription/);
  assert.match(app,/rabbit-id-description/);
});
