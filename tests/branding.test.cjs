const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
const sw = fs.readFileSync('sw.js', 'utf8');
const pkg = require('../package.json');
const capacitor = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
const isMohammad = capacitor.appId === 'com.mazraati.rabbits.mohammed';
const farmName = isMohammad ? 'مزرعة محمد' : 'مزرعة لؤي';
const iconPath = isMohammad ? 'icons/mohammed-rabbit.svg' : 'icons/loay-palestine-rabbit.svg';

test('dev140 app variant keeps its own farm identity and launcher icon', () => {
  assert.ok(['0.8.40-dev.128','0.8.41-dev.129','0.8.41-dev.132','0.8.45-dev.142','0.8.45-dev.142','0.8.41-dev.136','0.8.42-dev.137','0.8.43-dev.138','0.8.43-dev.139','0.8.45-dev.142','0.8.45-dev.143'].includes(pkg.version));
  assert.ok([
    'com.mazraati.rabbits.dev128','com.mazraati.rabbits.dev129','com.mazraati.rabbits.dev132',
    'com.mazraati.rabbits.dev134','com.mazraati.rabbits.dev136','com.mazraati.rabbits.dev137',
    'com.mazraati.rabbits.dev138','com.mazraati.rabbits.dev139','com.mazraati.rabbits.dev140',
    'com.mazraati.rabbits.mohammed'
  ].includes(capacitor.appId));
  assert.equal(capacitor.appName, farmName);
  assert.match(html, /app\.js\?v=0\.8\.45-dev\.142/);
  assert.match(html, new RegExp(farmName));
  assert.match(html, new RegExp(iconPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(manifest.theme_color, '#39246f');
  assert.equal(manifest.background_color, '#e3d9f3');
  assert.equal(manifest.name, farmName);
  assert.ok(manifest.icons.some(icon => icon.src === './' + iconPath));
  assert.match(sw, isMohammad ? /v195-dev143-aligned-twin/ : /v195-dev143-aligned-twin/);
  assert.match(sw, new RegExp(iconPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const syncScript = fs.readFileSync('scripts/sync-www.cjs', 'utf8');
  assert.match(syncScript, /manifest\.icons/);
  assert.match(syncScript, /iconPath/);
  assert.match(syncScript, /icons\/loay-palestine-rabbit\.svg/);
  assert.match(syncScript, /icons\/mohammed-rabbit\.svg/);
});

test('web and Android launcher artwork matches the selected farm variant', () => {
  const svg = fs.readFileSync(iconPath, 'utf8');
  const native = fs.readFileSync('android-resources/drawable/mazraati_launcher_foreground.xml', 'utf8');
  assert.match(svg, /<svg/);
  assert.match(svg, new RegExp(farmName));
  assert.match(native, /#FFFFFF/i);
  if (isMohammad) {
    assert.match(native, /#49358F/i);
    assert.match(native, /#16A6A1/i);
    assert.match(svg, /#49358F/i);
  } else {
    assert.match(svg, /#d82935|#D82935/i);
    assert.match(svg, /#16834b/i);
    assert.match(native, /#111111/i);
    assert.match(native, /#16834B/i);
    assert.match(native, /#D82935/i);
  }
});
