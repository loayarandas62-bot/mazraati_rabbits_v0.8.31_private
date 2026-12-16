const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
const sw = fs.readFileSync('sw.js', 'utf8');
const pkg = require('../package.json');
const capacitor = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));

test('dev142 Mohammad build keeps partner identity and independent Android package', () => {
  assert.equal(pkg.version, '0.8.46-dev.150');
  assert.equal(capacitor.appId, 'com.mazraati.rabbits.mohammed');
  assert.equal(capacitor.appName, 'مزرعة محمد');
  assert.ok(html.includes('مزرعة محمد'));
  assert.ok(html.includes('icons/mohammed-rabbit.svg'));
  assert.equal(manifest.theme_color, '#39246f');
  assert.equal(manifest.background_color, '#e3d9f3');
  assert.equal(manifest.name, 'مزرعة محمد');
  assert.ok(manifest.icons.some(icon => icon.src === './icons/mohammed-rabbit.svg'));
  assert.ok(sw.includes('v195-dev150-mohammad-real-only'));
  assert.ok(sw.includes('icons/mohammed-rabbit.svg'));
  assert.ok(fs.readFileSync('scripts/sync-www.cjs', 'utf8').includes('icons/mohammed-rabbit.svg'));
});

test('Mohammad web artwork and native launcher preserve the rabbit identity', () => {
  const svg = fs.readFileSync('icons/mohammed-rabbit.svg', 'utf8');
  const native = fs.readFileSync('android-resources/drawable/mazraati_launcher_foreground.xml', 'utf8');
  assert.ok(svg.includes('viewBox="0 0 512 512"'));
  assert.ok(svg.includes('#49358F'));
  assert.ok(svg.includes('#16A6A1'));
  assert.ok(svg.includes('مزرعة محمد'));
  assert.ok(native.includes('#111111'));
  assert.ok(native.includes('#FFFFFF'));
  assert.ok(native.includes('#16834B'));
  assert.ok(native.includes('#D82935'));
});


test('Mohammad shared-farm heading names both Loay and Mohammad', () => {
  assert.match(html, /ربط مزرعة لؤي ومحمد/);
  assert.doesNotMatch(html, /ربط مزرعة محمد ومحمد/);
});
