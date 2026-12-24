'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('app.js','utf8');
function extractFunction(name){
 const start=source.indexOf('function '+name+'(');
 assert.notEqual(start,-1,name+' helper must exist');
 const firstLineEnd=source.indexOf('\n',start);
 const firstLine=source.slice(start,firstLineEnd);
 const text=firstLine.trimEnd().endsWith('}')?firstLine:source.slice(start,source.indexOf('\n}',start)+2);
 return text.replace('function '+name+'(','function(');
}
const complete=vm.runInNewContext('('+extractFunction('completeExpectedBirthForMother')+')');
const count=vm.runInNewContext('('+extractFunction('countUpcomingBirths')+')');
test('actual birth closes the closest pending mating for the same mother only',()=>{
 const matings=[
  {id:'old',female:'F1',date:'2026-09-01',due:'2026-10-01',done:true,outcome:'تمت الولادة'},
  {id:'match',female:'F1',date:'2026-11-01',due:'2026-12-01',done:false,outcome:'بانتظار الفحص'},
  {id:'other',female:'F2',date:'2026-11-03',due:'2026-12-03',done:false,outcome:'بانتظار الفحص'}
 ];
 const selected=complete('F1','2026-12-02',matings);
 assert.equal(selected.id,'match');
 assert.equal(selected.done,true);
 assert.equal(selected.outcome,'تمت الولادة');
 assert.equal(selected.closedAt,'2026-12-02');
 assert.equal(count(matings.filter(m=>!m.done&&!m.cancelledAt)),1);
 assert.equal(matings.find(m=>m.id==='other').done,false);
});
test('birth completion leaves the mating independent of the litter record',()=>{
 const matings=[{id:'m1',female:'F1',date:'2026-11-01',due:'2026-12-01',done:false}];
 const selected=complete('F1','2026-12-02',matings);
 assert.equal(selected.litterId,undefined);
 assert.equal(selected.actualBirth,undefined);
});
test('independent birth submission closes the expected birth and keeps a separate litter entry',()=>{
 assert.match(source,/mother\.lastBirth=date;completeExpectedBirthForMother\(motherId,date\);if\(!save\(\)\)return;/);
 assert.match(source,/db\.litters\.push\(\{id:litterId,mother:motherId,father:fatherId,date,count\}\)/);
});
test('completed mating remains visible with its own delete action',()=>{
 assert.match(source,/const completedMatings=db\.matings\.filter\(m=>m\.done&&m\.outcome==='تمت الولادة'\)/);
 assert.match(source,/data-delete-mating/);
});
