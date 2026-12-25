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


// Current cage search and historical cage grouping remain independent in both bundles.
for (const [label, source] of [['main app', src], ['Android WebView', webviewSrc]]) {
  const extract = (name) => {
    const start = source.indexOf('function ' + name + '(');
    const end = source.indexOf('\n}', start);
    assert(start >= 0 && end > start, label + ': ' + name + ' exists');
    return source.slice(start, end + 2);
  };
  const normalizerStart = source.indexOf('function normalizeCageId(');
  const normalizerEnd = source.indexOf('\n', normalizerStart);
  assert(normalizerStart >= 0 && normalizerEnd > normalizerStart, label + ': normalizeCageId exists');
  const normalizer = source.slice(normalizerStart, normalizerEnd);
  const helpers = new Function(normalizer + '\n' + extract('getRabbitCurrentCage') + '\n' + extract('getWeightCageAtDate') + '\n' + extract('matchesWeightCageSearch') + '\nreturn {normalizeCageId,getRabbitCurrentCage,getWeightCageAtDate,matchesWeightCageSearch};')();
  const rabbit = {cage:'C6',cageHistory:[{from:'C5',to:'C6',date:'2026-12-10'}]};
  assert.equal(helpers.getRabbitCurrentCage(rabbit),'C6',label + ': current cage');
  assert.equal(helpers.getWeightCageAtDate(rabbit,{date:'2026-12-01'}),'C5',label + ': historical cage');
  assert.equal(helpers.getWeightCageAtDate(rabbit,{date:'2026-12-12'}),'C6',label + ': latest historical cage');
  assert.equal(helpers.matchesWeightCageSearch(rabbit,{date:'2026-12-01'},'C6'),true,label + ': current cage search');
  assert.equal(helpers.matchesWeightCageSearch(rabbit,{date:'2026-12-01'},'C5'),false,label + ': old cage excluded from current search');
}
for (const file of ['index.html', 'www/index.html']) {
  const html = fs.readFileSync(require('path').join(__dirname, '..', file), 'utf8');
  assert.match(html, /id="farmWeightCageSearch"/, file + ': cage search input');
}
for (const [label, source] of [['main app', src], ['Android WebView', webviewSrc]]) {
  assert.ok(source.includes('historicalCage=getWeightCageAtDate(r,w),cage=getRabbitCurrentCage(r)||historicalCage'), label + ': rows display current cage');
}
console.log('Current cage search and historical weight grouping passed in web and Android sources');
