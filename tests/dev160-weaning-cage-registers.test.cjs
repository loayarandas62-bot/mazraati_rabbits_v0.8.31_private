'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const css=fs.readFileSync('styles.css','utf8');

test('cages remain within weights and rabbit records, without a separate cage destination',()=>{
  assert.match(html,/id="farmWeightCage"/);
  assert.match(html,/id="farmWeightCageSearch"/);
  assert.doesNotMatch(html,/data-tab="cages"|id="cagesPanel"|id="cageSummary"|id="cageStats"/);
  assert.doesNotMatch(app,/function renderCages\(\)|renderCages\(\)|cageHistoryList/);
});
test('description remains editable and saved from weights',()=>{
  const weights=html.slice(html.indexOf('id="weightsPanel"'),html.indexOf('id="statsPanel"'));
  assert.match(weights,/id="farmWeightDescription"/);
  assert.match(app,/\$\('farmWeightDescription'\)\.onchange=\(\)=>\{const r=db\.rabbits\.find/);
  assert.match(app,/r\.description=\$\('farmWeightDescription'\)\.value\.trim\(\)/);
});
test('statistics cards have readable restored colors',()=>{
  assert.match(app,/const statCardClasses=\['summary-total','summary-female','summary-male','summary-due','summary-gold','summary-kits','summary-litters','summary-archive'\]/);
  assert.match(css,/#statsSummary \.summary-card span,#statsSummary \.summary-card strong\{color:#fff!important\}/);
  for(const c of ['summary-total','summary-female','summary-male','summary-due','summary-gold','summary-kits','summary-litters','summary-archive'])assert.ok(css.includes('#statsSummary .'+c));
});
