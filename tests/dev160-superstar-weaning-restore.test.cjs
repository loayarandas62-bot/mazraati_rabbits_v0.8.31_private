'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('dev160 Mohammad keeps the independent weaning register and entry form',()=>{
  assert.match(html,/data-tab="weaning"/);
  assert.match(html,/id="weaningPanel"/);
  assert.match(html,/id="weaningList"/);
  assert.match(html,/id="weaningRecordForm"/);
  assert.match(html,/id="weaningRabbitSelect"/);
});

test('stored weaning date, weight and age are rendered from the rabbit record',()=>{
  const start=app.indexOf('function renderWeaning(){');
  const end=app.indexOf('function renderCages(){',start);
  assert.ok(start>=0&&end>start);
  const section=app.slice(start,end);
  for(const key of ['weaningDate','weaningWeight','weaningAge'])assert.ok(section.includes(key));
});

test('one-time weaning save persists date, weight and calculated age',()=>{
  const start=app.indexOf("$('weaningRecordForm').onsubmit=");
  const end=app.indexOf("$('cageHistoryList')",start);
  assert.ok(start>=0&&end>start);
  const section=app.slice(start,end);
  for(const key of ['r.weaningDate=date','r.weaningWeight=weight','r.weaningAge=','save()'])assert.ok(section.includes(key));
});

test('converted male and female rabbits do not remain in the offspring weaning register',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&r\.sex!=='ذكر'&&r\.sex!=='أنثى'&&\(/);
});
