'use strict';
const fs=require('node:fs'),test=require('node:test'),assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8');
test('weights screen contains top one-time B weaning form and no separate cage tab',()=>{
 for(const id of ['farmWeaningForm','farmWeaningRabbit','farmWeaningDate','farmWeaningWeight','farmWeaningAge','farmWeaningGrowth','farmWeaningList'])assert.ok(html.includes('id="'+id+'"'));
 assert.ok(!html.includes('data-tab="weaning"'));assert.ok(!html.includes('id="weaningPanel"'));
 assert.ok(!html.includes('data-tab="cages"'));assert.ok(html.includes('id="cagesPanel"'));
 assert.ok(html.includes('id="weightsPanel"'));assert.ok(html.includes('id="farmWeightList"'));
});
test('weaning entry date and weight calculate age and growth automatically, and only once',()=>{
 assert.match(app,/function updateInlineWeaningMetrics/);assert.match(app,/farmWeaningDate/);assert.match(app,/farmWeaningWeight/);
 assert.match(app,/r\.weaningDate=date;r\.weaningWeight=weight;r\.weaningAge=/);
 assert.match(app,/بيانات الفطام مسجلة مسبقاً ولا يمكن إدخالها مرة ثانية/);
 assert.doesNotMatch(app,/data-weaning-date|data-weaning-cage/);
});
test('cage records remain managed in rabbit records and shown in weights and stats without separate navigation',()=>{
 assert.match(html,/id="farmWeightCage"/);assert.match(html,/ابحث برقم القفص/);
 assert.match(app,/function renderCages\(\)/);assert.match(app,/cageHistoryList/);assert.match(app,/r\.cageHistory/);
 assert.ok(app.includes('function applyRabbitCageTransfer(rabbit,cageValue,dateValue)'));
});
test('main render refreshes weights and cage records',()=>{assert.ok(app.includes('renderWeights();renderCages();renderStats();'));assert.ok(app.includes("$('cageHistoryList').addEventListener"));});
