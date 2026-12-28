'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');

test('converting an offspring to F or M detaches weaning data but preserves birth and parent lineage',()=>{
  const marker="const wasOffspring=isOffspringRecord(r);";
  assert.ok(app.includes(marker));
  assert.ok(app.includes("if(wasOffspring&&['ذكر','أنثى'].includes(data.sex)){delete r.weaningDate;delete r.weaningWeight;delete r.weaningAge}"));
  const conversion=app.slice(app.indexOf(marker),app.indexOf("}else{const prefix=data.sex",app.indexOf(marker)));
  assert.match(conversion,/delete r\.weaningDate/);
  assert.match(conversion,/delete r\.weaningWeight/);
  assert.doesNotMatch(conversion,/delete r\.litterId|delete r\.parentIds|delete r\.birthHistory/);
});

test('converted F and M rabbits are no longer counted or shown as weaning offspring',()=>{
  const lines=app.match(/^const isKitRecord=.*;\n const isOffspringRecord=.*;$/m);
  assert.ok(lines,'offspring classification helpers must exist');
  const context={};require('node:vm').createContext(context);
  require('node:vm').runInContext(lines[0]+';this.classify=isOffspringRecord',context);
  assert.equal(context.classify({id:'B21',sex:'غير محدد',litterId:'L1'}),true);
  assert.equal(context.classify({id:'F10',sex:'أنثى',litterId:'L1',previousIds:['B21']}),false);
  assert.equal(context.classify({id:'M7',sex:'ذكر',litterId:'L1',previousIds:['B22']}),false);
});

test('unconverted B offspring can keep weaning data through the weight entry form',()=>{
  assert.doesNotMatch(app,/weaningRecordForm/);
  assert.match(app,/const weaningCard=isOffspringRecord\(r\)\?/);
  assert.ok(app.includes('farmWeightWeaningWeight'));
  assert.ok(app.includes('farmWeightWeaningAge'));
  assert.ok(app.includes('r.weaningWeight=weaningWeight'));
  assert.ok(app.includes('r.weaningAge=weaningAge'));
});
