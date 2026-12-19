'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.js', 'utf8');

test('changing female to male or male to female changes only the sex field', () => {
  const start = app.indexOf('function applyRabbitSexChange(');
  const end = app.indexOf('function replaceRabbitId(', start);
  assert.ok(start >= 0 && end > start, 'sex-change helper exists');
  const context = {};
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.change=applyRabbitSexChange;', context);
  const rabbit = { id: 'F12', name: 'F12', sex: 'أنثى', previousIds: ['B7'], weights: [{value: 1200}], parentIds: {mother:'F2', father:'M3'} };
  const result = context.change(rabbit, 'ذكر');
  assert.equal(result, rabbit);
  assert.equal(rabbit.sex, 'ذكر');
  assert.equal(rabbit.id, 'F12');
  assert.equal(rabbit.name, 'F12');
  assert.deepEqual(JSON.parse(JSON.stringify(rabbit.previousIds)), ['B7']);
  assert.equal(rabbit.weights[0].value, 1200);
  context.change(rabbit, 'أنثى');
  assert.equal(rabbit.sex, 'أنثى');
  assert.equal(rabbit.id, 'F12');
});

test('edit form applies sex directly and does not reserve a new shared ID', () => {
  const handler = app.split('\n').find(line => line.includes("$('rabbitForm').onsubmit=")) || '';
  assert.ok(handler, 'rabbit form submit handler exists');
  assert.match(handler, /applyRabbitSexChange\(r,data\.sex\)/);
  assert.doesNotMatch(handler, /allocateRabbitIds\(desiredPrefix,1\)/);
  assert.match(handler, /Object\.assign\(r,data\)/);
});
