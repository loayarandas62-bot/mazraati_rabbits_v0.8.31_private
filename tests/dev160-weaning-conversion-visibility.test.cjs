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

  assert.ok(detail.includes('${isOffspringRecord(r)?`<div class="detail-row weaning-summary-fields">'),
    'upper weaning age/weight value fields must remain visible for converted offspring');
  assert.ok(detail.includes('<b>العمر عند الفطام:</b><input type="text"') && detail.includes('<b>الوزن عند الفطام:</b><input type="text"'),
    'upper weaning summary must render separate read-only value fields');
  assert.ok(detail.includes('${offspring}${isKitRecord(r)?`<form id="weanForm"'),
    'lower weaning data-entry form must appear only while the current ID is B');
  assert.ok(!detail.includes('${offspring}${isOffspringRecord(r)?`<form id="weanForm"'),
    'lower entry form must not follow the historical offspring predicate');

  assert.ok(app.includes('r.weaningDate=date||null;if(weight)r.weaningWeight=Number(weight)'),
    'weaning date and weight must continue to save to the rabbit record');
  assert.ok(app.includes('ageInput.value=days?String(days):'),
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

test('open rabbit detail refreshes after saving a sex conversion', () => {
  assert.ok(app.includes('let activeDetailRabbitKey=null;'),
    'the currently open rabbit detail must be tracked by stable identity');
  assert.ok(app.includes('activeDetailRabbitKey=r.syncId||r.id;'),
    'opening a rabbit detail must remember its stable identity');
  assert.ok(app.includes("if(detailDialog?.open&&activeDetailRabbitKey){const currentDetailRabbit=db.rabbits.find(r=>r.syncId===activeDetailRabbitKey||r.id===activeDetailRabbitKey);if(currentDetailRabbit)detail(currentDetailRabbit);"),
    'saving a conversion must redraw the open detail from the updated rabbit record');
  assert.ok(app.includes("$('closeDetail').onclick=()=>{closeAppDialog($('detailDialog'));activeDetailRabbitKey=null};"),
    'closing the detail must clear its active identity');
});
