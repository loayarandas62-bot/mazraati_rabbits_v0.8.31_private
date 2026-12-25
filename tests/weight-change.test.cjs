const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const src = fs.readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8');
const webviewSrc = fs.readFileSync(require('path').join(__dirname, '..', 'www', 'app.js'), 'utf8');
const helper = src.match(/^function calculateWeightChange\(previous,current\).*$/m)?.[0];
assert(helper, 'weight change calculator exists');
const context = {};
vm.createContext(context);
vm.runInContext(`${helper}; this.calculateWeightChange=calculateWeightChange;`, context);
const calc = context.calculateWeightChange;
let x = calc({value:1000,date:'2026-11-01'},{value:1200,date:'2026-11-11'});
assert.equal(x.diff, 200);
assert.equal(x.days, 10);
assert.equal(x.gramsPerDay, 20);
x = calc({value:1000,date:'2026-11-01'},{value:900,date:'2026-11-06'});
assert.equal(x.diff, -100);
assert.equal(x.gramsPerDay, -20);
x = calc({value:1000,date:'2026-11-01'},{value:1100,date:'2026-11-01'});
assert.equal(x.gramsPerDay, null);
x = calc({value:1000,date:'2026-11-05'},{value:1100,date:'2026-11-01'});
assert.ok(x.days < 0);
assert.equal(x.gramsPerDay, null);
console.log('Weight change calculations passed');


assert.match(src, /calculateWeightChange\(previousSameCage\.weight,w\)/);
assert.match(webviewSrc, /calculateWeightChange\(previousSameCage\.weight,w\)/);
assert.match(src, /فرق الوزن:/);
assert.match(src, /غ\/اليوم/);
assert.match(src, /لا يوجد قياس سابق/);
console.log('Weight history display and daily rate passed');


// Weight history rows display the current cage while growth comparisons retain historical cage grouping.
for (const [label, source] of [['main app', src], ['Android WebView', webviewSrc]]) {
  const normalizer = source.match(/^function normalizeCageId\(value\)\{.*?^\}/ms)?.[0];
  const currentCage = source.match(/^function getRabbitCurrentCage\(rabbit\)\{.*?^\}/ms)?.[0];
  const cageLookup = source.match(/^function getWeightCageAtDate\(rabbit,weight\)\{.*?^\}/ms)?.[0];
  const matcher = source.match(/^function matchesWeightCageSearch\(rabbit,weight,query\)\{.*?^\}/ms)?.[0];
  assert(normalizer && currentCage && cageLookup && matcher, label + ': cage search helpers exist');
  const helpers = new Function(normalizer + '\n' + currentCage + '\n' + cageLookup + '\n' + matcher + '\nreturn {normalizeCageId,getRabbitCurrentCage,getWeightCageAtDate,matchesWeightCageSearch};')();
  const rabbit = {cage:'C9',cageHistory:[{from:'C5',to:'C7',date:'2026-12-01'},{from:'C7',to:'C9',date:'2026-12-10'}]};
  assert.equal(helpers.getRabbitCurrentCage(rabbit),'C9',label + ': current cage');
  assert.equal(helpers.getWeightCageAtDate(rabbit,{date:'2026-11-27',cage:'C5'}),'C5',label + ': historical recorded cage remains unchanged');
  assert.equal(helpers.getWeightCageAtDate(rabbit,{date:'2026-12-05'}),'C7',label + ': historical cage by measurement date');
  assert.equal(helpers.getWeightCageAtDate(rabbit,{date:'2026-12-11'}),'C9',label + ': historical current cage');
  assert.equal(helpers.matchesWeightCageSearch(rabbit,{date:'2026-12-05'},'C9'),true,label + ': search uses current cage');
  assert.equal(helpers.matchesWeightCageSearch(rabbit,{date:'2026-12-05'},'C5'),false,label + ': excludes stale cage');
  assert.equal(helpers.normalizeCageId('٠٧'),'C7',label + ': Arabic digits');
}
for (const file of ['index.html', 'www/index.html']) {
  const html = fs.readFileSync(require('path').join(__dirname, '..', file), 'utf8');
  assert.match(html, /id="farmWeightCageSearch"/, file + ': cage search input is present');
}
for (const [label, source] of [['main app', src], ['Android WebView', webviewSrc]]) {
  assert.match(source, /\$\('farmWeightCageSearch'\)\.oninput=renderWeights/, label + ': cage input triggers refresh');
}
console.log('Current cage display and historical weight grouping passed in web and Android sources');
