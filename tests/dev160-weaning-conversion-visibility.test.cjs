'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');

test('converted offspring keep the upper weaning summary but hide the lower entry form', () => {
  assert.match(app, /const isKitRecord=r=>Boolean\(r&&\/\^B\\d\+\$\/\.test\(String\(r\.id\|\|''\)\)\);/);
  assert.match(app, /const isOffspringRecord=r=>Boolean\(r&&\(r\.litterId\|\|isKitRecord\(r\)\|\|\(Array\.isArray\(r\.previousIds\)&&r\.previousIds\.some\(id=>\/\^B\\d\+\$\/i\.test\(String\(id\|\|''\)\.trim\(\)\)\)\)\)\);/);

  const detailStart = app.indexOf('function detail(r)');
  const detailEnd = app.indexOf("showAppDialog($('detailDialog'))", detailStart);
  assert.ok(detailStart >= 0 && detailEnd > detailStart, 'rabbit detail renderer must exist');
  const detail = app.slice(detailStart, detailEnd);

  assert.ok(detail.includes('${isOffspringRecord(r)?`<div class="detail-row"><b>العمر عند الفطام:</b>'),
    'upper weaning age/weight summary must remain visible for converted offspring');
  assert.ok(detail.includes('${offspring}${isKitRecord(r)?`<form id="weanForm"'),
    'lower weaning data-entry form must appear only while the current ID is B');
  assert.ok(!detail.includes('${offspring}${isOffspringRecord(r)?`<form id="weanForm"'),
    'lower entry form must not follow the historical offspring predicate');

  assert.ok(detail.includes('r.weaningDate=date||null;if(weight)r.weaningWeight=Number(weight)'),
    'weaning date and weight must continue to save to the rabbit record');
  assert.ok(detail.includes('ageInput.value=days?String(days):'),
    'weaning age must remain calculated from the selected calendar date');
});

test('B-to-F/M conversion retains the B alias so returning to B restores the entry form', () => {
  assert.ok(app.includes('findPreviousRabbitIdForPrefix(r,desiredPrefix)'),
    'conversion must reuse a previous identifier when switching back');
  assert.ok(app.includes('if(!r.previousIds.includes(r.id))r.previousIds.push(r.id)'),
    'conversion must preserve the prior B identifier');
  assert.ok(app.includes("id=>String(id||'').trim().toUpperCase().charAt(0)===String(prefix||'').toUpperCase()"),
    'previous B identifiers must remain discoverable');
});
