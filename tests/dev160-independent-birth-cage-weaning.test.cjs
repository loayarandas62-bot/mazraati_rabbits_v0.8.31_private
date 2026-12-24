'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const sw=fs.readFileSync('sw.js','utf8');

test('independent birth creates its own litter without completing or linking a mating',()=>{
 const start=app.indexOf("$('independentBirthForm').onsubmit=");
 const end=app.indexOf('function parseFinanceRabbitIds',start);
 assert.ok(start>=0&&end>start);
 const handler=app.slice(start,end);
 assert.match(handler,/db\.litters\.push\(\{id:litterId,mother:motherId,father:fatherId,date,count\}\)/);
 assert.doesNotMatch(handler,/relatedPending|completedMating|actualBirth|matingId/);
});

test('deleting a mating detaches its link but preserves the birth and offspring records',()=>{
 const start=app.indexOf("$('matingList').onclick=e=>");
 const end=app.indexOf("$('litterList').addEventListener",start);
 assert.ok(start>=0&&end>start);
 const handler=app.slice(start,end);
 assert.match(handler,/db\.litters\.forEach\(l=>\{if\(l\.matingId===m\.id\)delete l\.matingId\}\)/);
 assert.match(handler,/db\.matings=db\.matings\.filter\(x=>x\.id!==m\.id\)/);
 assert.doesNotMatch(handler,/db\.litters\s*=|db\.rabbits\s*=/);
});

test('inline weaning fields disappear when a B kit is converted to F or M',()=>{
 assert.match(app,/\$\{isKitRecord\(r\)\?\`<form id="weanForm"/);
 assert.match(app,/r\.weaningDate=date/);
 assert.match(app,/r\.weaningWeight=Number\(weight\)/);\n assert.match(app,/r\.weaningAge=days/);\n assert.match(app,/تم تسجيل الفطام لهذا الأرنب مسبقاً/);
 assert.ok(!html.includes('id="weaningPanel"'));
 assert.ok(!html.includes('data-tab="weaning"'));
});

test('cage transfer is a separate action and its history is displayed',()=>{
 const formStart=html.indexOf('<form id="farmWeightForm"');
 const formEnd=html.indexOf('</form>',formStart);
 const transferButton=html.indexOf('id="farmWeightTransferBtn"');
 assert.ok(formStart>=0&&formEnd>formStart&&transferButton>formEnd);
 assert.match(app,/function applyRabbitCageTransfer\(/);
 assert.match(app,/farmWeightTransferBtn'\)\.addEventListener\('click'/);
 assert.match(app,/localStorage\.getItem\(KEY\)/);
 assert.ok(html.includes('data-tab="cages"'));
 assert.ok(html.includes('id="cageHistoryList"'));
});

test('service worker cache is refreshed for this dev160 build',()=>{
 assert.match(sw,/v216-dev160-independent-birth-cage/);
 assert.match(sw,/const isAppCode = request\.mode === 'navigate'/);
});
