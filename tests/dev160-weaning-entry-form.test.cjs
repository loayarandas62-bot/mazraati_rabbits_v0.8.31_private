'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('weaning register is embedded under weights with two editable fields per eligible B rabbit',()=>{
  assert.match(html,/id="farmWeaningList"/);
  assert.doesNotMatch(html,/data-tab="weaning"|id="weaningPanel"|id="weaningRecordForm"/);
  assert.match(app,/active\.filter\(isWeaningListRecord\)/);
  assert.match(app,/data-weaning-weight/);
  assert.match(app,/data-weaning-age/);
  assert.match(app,/r\.weaningWeight=nextWeight;r\.weaningAge=nextAge/);
  assert.match(app,/farmWeaningList'\)\.addEventListener\('submit'/);
  assert.match(app,/toFixed\(2\)/);
});
