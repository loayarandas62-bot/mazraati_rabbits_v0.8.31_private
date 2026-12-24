'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('weaning registration remains editable inside the rabbit detail record, not a standalone section',()=>{
  assert.doesNotMatch(html,/id="weaningRecordForm"|id="weaningPanel"|data-tab="weaning"/);
  assert.match(app,/id="weanForm"/);
  assert.match(app,/id="weanDate"/);
  assert.match(app,/id="weanWeight"/);
  assert.match(app,/id="weanAge"/);
  assert.match(app,/تاريخ الفطام الفعلي/);
  assert.match(app,/وزن الفطام/);
  assert.match(app,/العمر عند الفطام/);
  assert.match(app,/r\.weaningDate=date\|\|null/);
  assert.match(app,/r\.weaningWeight=Number\(weight\)/);
  assert.match(app,/refreshMetrics/);
});

test('historical offspring records keep their weaning details, including converted identifiers',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&\(r\.litterId\|\|isKitRecord\(r\)\|\|/);
  assert.ok(app.includes('id="weanForm"'));
});
