'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');

test('rabbit list and weight register use B then F then M and numeric IDs',()=>{
  assert.match(app,/\.sort\(\(a,b\)=>compareRabbitIds\(a\.id,b\.id\)\)/);
  assert.match(app,/rows\.sort\(\(a,b\)=>compareRabbitIds\(a\.rabbit\.id,b\.rabbit\.id\)/);
  const start=app.indexOf('const rabbitIdGroupRank=');
  const end=app.indexOf('function render()',start);
  assert.ok(start>=0&&end>start);
  const helpers=new Function('normalizeCageId',app.slice(start,end)+';return {compareRabbitIds,compareCageIds};')(value=>String(value||'').toUpperCase());
  assert.deepEqual(['M8','F2','B10','F1','M3','B2'].sort(helpers.compareRabbitIds),['B2','B10','F1','F2','M3','M8']);
  assert.deepEqual(['C10','C2','C1','C11','C3'].sort(helpers.compareCageIds),['C1','C2','C3','C10','C11']);
});

test('female production comparison merges litter records and birth history',()=>{
  assert.match(app,/const history=femaleBirthHistory\(r,db\.litters\)/);
  assert.match(app,/births:history\.length,kits:history\.reduce/);
  assert.match(app,/data-female-edit=/);
  assert.ok(app.includes("$('femaleProduction').onclick=async e=>{const edit=e.target.closest('[data-female-edit]')"));
  assert.ok(app.includes('function applyLitterBirthDate(l,date)'));
  assert.ok(app.includes('litter.count=count'));
  assert.match(app,/history\.date=date;history\.count=count/);
});

test('female production edits preserve litter and individual kit consistency',()=>{
  assert.ok(app.includes('if(litter&&count<kits.length)'));
  assert.ok(app.includes("await allocateRabbitIds('B',count-kits.length)"));
  assert.ok(app.includes('applyLitterBirthDate(litter,date)'));
  assert.ok(app.includes('db.rabbits.push(...additions)'));
});

test('cage summary sorting is numeric, so C10 follows C9 rather than C1',()=>{
  assert.match(app,/\.sort\(\(a,b\)=>compareCageIds\(a\[0\],b\[0\]\)\)/);
});

test('sex conversion always reserves the next fresh ID in the target sex group',()=>{
  assert.ok(app.includes('if(currentPrefix!==desiredPrefix){let nextId;try{nextId=await allocateRabbitIdForSexConversion(desiredPrefix)}'));
  assert.ok(!app.includes('nextId=previousMatchingId||'));
});
