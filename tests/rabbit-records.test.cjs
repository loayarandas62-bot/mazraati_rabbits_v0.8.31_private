const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('editing a rabbit updates the existing record rather than creating a duplicate', () => {
  const handler = app.split('\n').find(line => line.startsWith("$('rabbitForm').onsubmit=")) || '';
  assert.ok(handler, 'rabbit edit/save handler exists');
  assert.match(handler, /if\(rid\)/, 'existing record ID selects edit path');
  assert.match(handler, /db\.rabbits\.find\(x=>x\.id===rid\)/, 'edit finds the original rabbit');
  assert.match(handler, /Object\.assign\(r,data\)/, 'edit updates the same rabbit object');
  assert.match(handler, /else\{[\s\S]*?db\.rabbits\.push/, 'only the add path creates a new record');
});

test('cage moves preserve the same rabbit and append a dated from/to history entry', () => {
  const handler = app.split('\n').find(line => line.includes("$('cageForm').onsubmit=")) || '';
  assert.ok(handler, 'cage transfer handler exists');
  assert.ok(app.includes('function applyRabbitCageTransfer(rabbit,cageValue,dateValue)'));
  assert.match(handler, /save\(\)\)detail\(r\)/);
  assert.match(app, /if\(det\)detail\(db\.rabbits\.find\(r=>r\.id===det\.dataset\.detail\)\)/, 'details are opened for the existing rabbit record');
});

test('rabbit details show birth-derived age and previous cage transfers', () => {
  assert.match(app, /العمر:<\/b> \$\{age\(r\.birth\)\}/);
  assert.match(app, /من القفص \$\{esc\(x\.from\|\|'—'\)\} إلى \$\{esc\(x\.to\|\|'—'\)\}/);
  assert.match(html, /id="rabbitBirth" type="date"/);
});

test('rabbit details include parents, offspring, mating history and birth history', () => {
  assert.match(app, /const mother=db\.rabbits\.find\(x=>x\.id===r\.parentIds\?\.mother\)/);
  assert.match(app, /const children=db\.rabbits\.filter\(x=>x\.parentIds\?\.mother===r\.id\|\|x\.parentIds\?\.father===r\.id\)/);
  assert.match(app, /const matingHistory=db\.matings\.filter\(m=>m\.female===r\.id\|\|m\.male===r\.id\)/);
  assert.match(app, /const birthHistory=\(r\.birthHistory\|\|\[\]\)/);
  assert.match(app, /سجل التزاوج/);
  assert.match(app, /سجل الولادات/);
  assert.match(app, /الصغار المرتبطون/);
});

test('weight entry and rabbit-ID lookup are centralized in the dedicated weight section', () => {
  const weightStart = app.indexOf("$('farmWeightForm').onsubmit=");
  const weightEnd = app.indexOf("$('farmWeightList').onclick", weightStart);
  const farmWeight = app.slice(weightStart, weightEnd);
  const detailStart = app.indexOf('function detail(r){');
  const detailEnd = app.indexOf('function activateTab(', detailStart);
  const detail = app.slice(detailStart, detailEnd);
  assert.ok(farmWeight.includes('r.weights.push({value,date,cage})'));
  assert.match(html, /id="farmWeightSearch"/);
  assert.match(html, /id="farmWeightSearchResult"/);
  assert.match(app, /normalizeRabbitLookup\(\$\('farmWeightSearch'\)\?\.value\|\|''\)/);
  assert.ok(app.includes('المكان الحالي: ${esc(place)}'));
  assert.doesNotMatch(detail, /weightForm|weightHtml|سجل الأوزان/);
  assert.match(detail, /cageForm/);
});


test('main rabbit list explicitly displays the mother and father for every B offspring record',()=>{
 assert.ok(app.includes("litter=db.litters.find(x=>x.id===r.litterId)"));
 assert.ok(app.includes("r.parentIds?.mother||litter?.mother"));
 assert.ok(app.includes("r.parentIds?.father||litter?.father"));
 assert.ok(app.includes("الأم: ${esc(mother?.id||'غير مسجلة')}"));
 assert.ok(app.includes("الأب: ${esc(father?.id||'غير مسجل')}"));
});

test('rabbit form shows calculated current age from birth date', () => {
  assert.match(html, /id="rabbitAge"[^>]*readonly/);
  assert.match(app, /function updateRabbitAge\(\)/);
  assert.match(app, /ageAtDate\(birth,today\(\)\)/);
  assert.match(app, /updateRabbitAge\(\);showAppDialog/);
});
