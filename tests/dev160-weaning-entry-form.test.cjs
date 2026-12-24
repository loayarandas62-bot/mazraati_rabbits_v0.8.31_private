'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('weaning section exposes per-kit date, weight, cage, and save fields',()=>{
  assert.match(html,/id="weaningRecordForm"/);
  assert.match(html,/id="weaningRabbitSelect"/);
  assert.match(html,/id="weaningEntryDate"/);
  assert.match(html,/id="weaningEntryWeight"/);
  assert.match(html,/id="weaningEntryCage"/);
  assert.match(app,/function loadWeaningEntryFields\(\)/);
  assert.match(app,/function updateWeaningEntryMetrics\(\)/);
  assert.match(app,/r\.weaningDate=date;r\.weaningWeight=weight;r\.weaningAge=/);
  assert.match(app,/r\.cage=cage/);
});

test('saved weaning age is derived from the entered date and shown with weight on the rabbit record',()=>{
  assert.match(app,/r\.weaningAge=Math\.round\(\(Date\.parse\(date\+'T00:00:00Z'\)-Date\.parse\(r\.birth\+'T00:00:00Z'\)\)\/86400000\)/);
  assert.match(app,/بيانات الفطام/);
  assert.match(app,/r\.weaningWeight/);
  assert.doesNotMatch(app,/id="weanForm"/);
});

test('weaning list includes offspring records with previous B identifiers',()=>{
  assert.match(app,/const isOffspringRecord=r=>Boolean\(r&&\(r\.litterId\|\|isKitRecord\(r\)\|\|/);
  assert.match(app,/db\.rabbits\.filter\(isKitRecord\)/);
});
