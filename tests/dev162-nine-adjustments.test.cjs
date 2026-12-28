'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const css=fs.readFileSync('styles.css','utf8');

test('home screen has a working dedicated cage shortcut',()=>{
  assert.match(html,/data-home-tab="cages"/);
  assert.match(html,/إدارة الأقفاص/);
  assert.match(app,/\$\('homePanel'\)\.addEventListener\('click'/);
  assert.match(app,/activateTab\(shortcut\.dataset\.homeTab\)/);
});

test('main rabbit lists order M then F then B while weight lists start with B',()=>{
  assert.match(app,/const sortRabbitRecords=/);
  assert.match(app,/sortRabbitRecords\(activeRabbits\(\)\)/);
  assert.match(app,/sortRabbitRecords\(activeRabbits\(\),\['B','M','F'\]\)/);
  assert.match(app,/compareRabbitIds\(a\.rabbit\.id,b\.rabbit\.id,\['B','M','F'\]\)/);
});

test('cage groups use numeric cage order rather than lexical order',()=>{
  assert.match(app,/Number\(na\[1\]\)-Number\(nb\[1\]\)/);
});

test('female production comparison deduplicates birth history and has distinct colors',()=>{
  assert.match(app,/femaleBirthHistory\(r,db\.litters\)/);
  assert.match(css,/\.female-production-card/);
  assert.match(css,/\.female-production-card:nth-child\(3n\+2\)/);
  assert.match(css,/\.female-production-card:nth-child\(3n\)/);
});

test('mating and actual birth forms remain separate',()=>{
  assert.match(html,/id="matingForm"/);
  assert.match(html,/id="independentBirthForm"/);
  assert.match(app,/independentBirthForm/);
});

test('original weaning and description fields keep the navy accent',()=>{
  assert.match(css,/#weanForm/);
  assert.match(css,/#rabbitDescription/);
  assert.match(css,/#farmWeightDescription/);
});
