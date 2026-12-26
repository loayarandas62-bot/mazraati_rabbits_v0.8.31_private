'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('weights screen exposes rabbit description and editable inline weaning records',()=>{
  assert.match(html,/id="farmWeightDescription"/);
  const weightFormStart=html.indexOf('<form id="farmWeightForm"');
  const weightFormEnd=html.indexOf("</form>",weightFormStart);
  const descriptionField=html.indexOf('id="farmWeightDescription"');
  assert.ok(weightFormStart>=0&&weightFormEnd>weightFormStart&&descriptionField>weightFormEnd,"description must be outside the weight-entry form");
  const descriptionBlockStart=html.indexOf('<div class="form-card rabbit-description-card">');
  assert.ok(descriptionBlockStart>=0&&html.indexOf('id="farmWeightDescription"',descriptionBlockStart)>descriptionBlockStart,"description has its own card outside the weight form");
  assert.match(html,/id="farmWeaningList"/);
  assert.doesNotMatch(html,/data-tab="weaning"|id="weaningPanel"/);
  assert.match(app,/\$\('farmWeightDescription'\)\.onchange/);
  assert.match(app,/rabbit-id-description/);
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

test('rabbit description is edited only from weights and remains visible in the rabbit record',()=>{
  assert.doesNotMatch(html,/id="rabbitDescription"/);
  assert.doesNotMatch(app,/\$\('rabbitDescription'\)/);
  assert.doesNotMatch(app,/description:\$\('rabbitDescription'\)\.value\.trim\(\)/);
  assert.match(app,/وصف الأرنب:<\/b> \$\{esc\(r\.description\|\|'—'\)\}/);
  assert.match(app,/\$\('farmWeightDescription'\)\.value=selectedRecord\?\.description\|\|''/);
});
