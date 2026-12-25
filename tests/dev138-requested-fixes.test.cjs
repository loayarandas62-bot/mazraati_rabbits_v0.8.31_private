const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('dev138 searches weight records by current cage or cage recorded with a measurement', () => {
  assert.ok(html.includes('id="farmWeightCageSearch"'));
  assert.ok(app.includes("normalizeCageId($('farmWeightCageSearch')?.value||'')"));
  assert.ok(app.includes('function getWeightCageAtDate(rabbit,weight)'));
  assert.ok(app.includes('function matchesWeightCageSearch(rabbit,weight,query)'));
  assert.ok(app.includes('if(!matchesWeightCageSearch(r,w,cageQuery))return;'));
  assert.ok(app.includes('historicalCage=getWeightCageAtDate(r,w),cage=getRabbitCurrentCage(r)||historicalCage'));
  assert.ok(app.includes('getWeightCageAtDate(r,candidate.weight)'));
  assert.ok(app.includes("$('farmWeightCageSearch').oninput=renderWeights"));
});

test('dev138 allows editing a rabbit ID and keeps linked records updated', () => {
  assert.match(html, /id="rabbitDisplayId" type="text" inputmode="text"/);
  assert.match(app, /\$\('rabbitDisplayId'\)\.readOnly=!r/);
  assert.match(app, /replaceRabbitId\(oldId,requestedId\)/);
  assert.match(app, /r\.previousIds=\[\.\.\.\(r\.previousIds\|\|\[\]\),oldId\]/);
  assert.match(app, /const duplicate=db\.rabbits\.some\(other=>other!==r/);
});

test('dev138 keeps finance amount adjacent to each transaction title', () => {
  assert.match(app, /<h3>\$\{esc\(x\.item\|\|x\.label\)\} <span class="finance-amount">/);
});

test('dev139 normalizes cage numbers in the main rabbit search', () => {
  assert.match(app, /const cageLookup=normalizeCageId\(q\)/);
  assert.match(app, /const exactCage=q\?active\.filter\(r=>normalizeCageId\(r\.cage\|\|'\'\)===cageLookup\)/);
});

test('dev139 shows linked purchase and sale amounts in rabbit details without editing', () => {
  assert.match(app, /const linkedSale=r\.archiveSaleId\?db\.sales\.find/);
  assert.match(app, /مبلغ الشراء:/);
  assert.match(app, /مبلغ البيع:/);
  assert.match(app, /\$\{financeDetails\?/);
});

test('dev140 advances the offline cache namespace', () => {
  assert.match(fs.readFileSync('sw.js', 'utf8'), /v215-dev160-preserve-description-weaning-current-cage/);
});

test('dev158 keeps Mohammad on its independent Android package', () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const cfg = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  assert.equal(pkg.version, '0.8.48-dev.160');
  assert.equal(cfg.appId, 'com.mazraati.rabbits.mohammad');
  assert.equal(cfg.appName, 'مزرعة محمد');
  assert.notEqual(cfg.appId, 'com.mazraati.rabbits.loay');
  assert.ok(fs.readFileSync('.github/workflows/dev157-mohammad-sync-guard.yml', 'utf8').includes('build/dev158-mohammad-sync-init'));
});
