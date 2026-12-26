'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('styles.css','utf8');
test('weights screen exposes description and one-time weaning entry',()=>{
 for(const id of ['farmWeightDescription','farmWeightDescriptionSave','farmWeaningForm','farmWeaningRabbit','farmWeaningDate','farmWeaningWeight','farmWeaningAge','farmWeaningGrowth','farmWeaningList'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.doesNotMatch(html,/data-tab="weaning"|id="weaningPanel"|data-tab="cages"|id="cagesPanel"/);
 assert.match(app,/farmWeightDescriptionSave/);assert.match(app,/farmWeaningForm/);
 assert.match(app,/بيانات الفطام مسجلة مسبقاً ولا يمكن إدخالها مرة ثانية/);
 assert.match(app,/r\.weaningDate=date;r\.weaningWeight=weight;r\.weaningAge=/);
});
test('only active unrecorded offspring can be selected for one-time weaning entry',()=>{
 assert.match(app,/active\.filter\(r=>isWeaningListRecord\(r\)&&!r\.weaningDate/);
 assert.match(app,/function updateInlineWeaningMetrics/);
});
test('statistics cards use restored colors',()=>{
 assert.match(html,/id="statsSummary" class="summary-grid" aria-label="ملخص المزرعة"/);
 for(const c of ['summary-total','summary-female','summary-male','summary-due'])assert.match(app,new RegExp(c));
 assert.match(css,/#statsSummary\[aria-label="ملخص المزرعة"\] \.summary-total/);
});
