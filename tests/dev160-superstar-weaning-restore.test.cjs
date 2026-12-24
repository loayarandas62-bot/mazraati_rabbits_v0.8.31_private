'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('dev160 keeps the original independent weaning register and one-time entry form',()=>{
  assert.match(html,/data-tab="weaning"/);
  assert.match(html,/id="weaningPanel"/);
  assert.match(html,/id="weaningList"/);
  assert.match(html,/id="weaningRecordForm"/);
  assert.match(html,/id="weaningRabbitSelect"/);
  assert.match(html,/id="weaningEntryDate"/);
  assert.match(html,/id="weaningEntryWeight"/);
});

test('saved weaning date, weight and age remain visible from the stored rabbit record',()=>{
  const start=app.indexOf('function renderWeaning(){');
  const end=app.indexOf('function renderCages(){',start);
  assert.ok(start>=0&&end>start);
  const render=app.slice(start,end);
  assert.ok(render.includes('db.rabbits.filter(isOffspringRecord)'));
  assert.ok(render.includes('r.weaningDate'));
  assert.ok(render.includes('r.weaningWeight'));
  assert.ok(render.includes('r.weaningAge'));
  assert.ok(render.includes('function loadWeaningEntryFields(){'));
});

test('saving the weaning form persists all three values on the selected rabbit',()=>{
  const start=app.indexOf("$('weaningRecordForm').onsubmit=");
  const end=app.indexOf("$('cageHistoryList')",start);
  assert.ok(start>=0&&end>start);
  const save=app.slice(start,end);
  assert.ok(save.includes('r.weaningDate=date'));
  assert.ok(save.includes('r.weaningWeight=weight'));
  assert.ok(save.includes('r.weaningAge='));
  assert.ok(save.includes('save()'));
});

test('converted male and female rabbits are excluded from the active offspring/weaning register',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&r\.sex!=='ذكر'&&r\.sex!=='أنثى'&&\(/);
});

test('main render refreshes the original weaning register without creating duplicate entry fields',()=>{
  assert.ok(app.includes('renderCages();renderWeaning();renderStats();'));
  assert.equal((html.match(/id="weaningRecordForm"/g)||[]).length,1);
});
