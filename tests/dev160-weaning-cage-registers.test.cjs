'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const css=fs.readFileSync('styles.css','utf8');

test('cages remain accessible through the weights screen without a separate cages tab',()=>{
  const weights=html.slice(html.indexOf('id="weightsPanel"'),html.indexOf('id="weaningPanel"'));
  assert.match(weights,/id="farmWeightCage"/);
  assert.match(weights,/id="farmWeightCageSearch"/);
  assert.doesNotMatch(html,/data-tab="cages"|id="cagesPanel"|id="cageSummary"/);
  assert.doesNotMatch(html,/id="cageStats"/);
});

test('rabbit description remains editable and is saved from the weights screen',()=>{
  const weights=html.slice(html.indexOf('id="weightsPanel"'),html.indexOf('id="weaningPanel"'));
  assert.match(weights,/id="farmWeightDescription"/);
  assert.match(app,/\$\('farmWeightDescription'\)\.onchange=\(\)=>\{const r=db\.rabbits\.find/);
  assert.match(app,/r\.description=\$\('farmWeightDescription'\)\.value\.trim\(\)/);
});

test('statistics use high-contrast colored cards for every summary value',()=>{
  assert.match(app,/const statCardClasses=\['summary-total','summary-female','summary-male','summary-due','summary-gold','summary-kits','summary-litters','summary-archive'\]/);
  assert.match(css,/#statsSummary \.summary-card span,#statsSummary \.summary-card strong\{color:#fff!important\}/);
  for(const color of ['summary-gold','summary-kits','summary-litters','summary-archive'])assert.ok(css.includes('#statsSummary .'+color));
});

test('removed legacy inline weaning and cage screens leave no startup event handlers',()=>{
  assert.doesNotMatch(app,/farmWeaningList/);
  assert.doesNotMatch(app,/cageHistoryList/);
  assert.doesNotMatch(app,/renderCages\(\);/);
});

test('the main render cycle refreshes the weaning form and its register',()=>{
  assert.match(app,/renderWeights\(\);renderWeaning\(\);renderStats\(\)/);
  assert.match(app,/\$\('weaningList'\)\.addEventListener\('click'/);
});
