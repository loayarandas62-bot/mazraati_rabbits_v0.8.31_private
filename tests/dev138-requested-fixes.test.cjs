const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('dev138 searches weight records by current cage or cage recorded with a measurement', () => {
  assert.match(html, /id="farmWeightCageSearch"/);
  assert.match(app, /normalizeCageId\(\$\('farmWeightCageSearch'\)\?\.value\|\|''\)/);
  assert.match(app, /normalizeCageId\(r\.cage\|\|'\'\)===cageQuery/);
  assert.match(app, /normalizeCageId\(w\.cage\|\|'\'\)===cageQuery/);
  assert.match(app, /\$\('farmWeightCageSearch'\)\.oninput=renderWeights/);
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
  assert.match(app, /normalizeCageId\(r\.cage\|\|'\'\)===cageLookup/);
  assert.match(app, /const exactCage=q\?active\.filter\(r=>normalizeCageId\(r\.cage\|\|'\'\)===cageLookup\)/);
});

test('dev139 shows linked purchase and sale amounts in rabbit details without editing', () => {
  assert.match(app, /const linkedSale=r\.archiveSaleId\?db\.sales\.find/);
  assert.match(app, /مبلغ الشراء:/);
  assert.match(app, /مبلغ البيع:/);
  assert.match(app, /\$\{financeDetails\?/);
});

test('dev140 advances the offline cache namespace', () => {
  assert.match(fs.readFileSync('sw.js', 'utf8'), /v195-dev153-mohammad/);
});

test('dev153 Mohammad build preserves its own package identity and update workflow', () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const cfg = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev153-mohammed-android.yml', 'utf8');
  assert.equal(pkg.version, '0.8.48-dev.153');
  assert.equal(cfg.appId, 'com.mazraati.rabbits.mohammed');
  assert.equal(cfg.appName, 'مزرعة محمد');
  assert.match(workflow, /versionCode 157/);
  assert.match(workflow, /versionName '0.8.50-dev153'/);
  assert.match(workflow, /Configure isolated dev153 package and stable Mohammad signing/);
  assert.match(workflow, /Verify stable Mohammad APK signature/);
});
