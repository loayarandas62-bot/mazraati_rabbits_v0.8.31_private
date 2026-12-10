const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
const sw = fs.readFileSync('sw.js', 'utf8');
const pkg = require('../package.json');
const capacitor = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));

test('dev99 partner build keeps the Mohammed identity and unique Android package', () => {
  assert.equal(pkg.version, '0.8.32-dev.99');
  assert.equal(capacitor.appId, 'com.mazraati.rabbits.mohammed');
  assert.equal(capacitor.appName, 'مزرعة محمد');
  assert.ok(html.includes('0.8.32-dev.99'));
  assert.match(html, /مزرعة محمد/);
  assert.match(html, /icons\/mohammed-rabbit\.svg/);
  assert.equal(manifest.theme_color, '#45418c');
  assert.equal(manifest.background_color, '#dcdaf2');
  assert.equal(manifest.name, 'مزرعة محمد');
  assert.ok(manifest.icons.some(icon => icon.src === './icons/mohammed-rabbit.svg'));
  assert.match(sw, /v143-dev99-field-labels/);
  assert.match(fs.readFileSync('scripts/sync-www.cjs', 'utf8'), /mohammed-rabbit\.svg/);
  assert.match(sw, /mohammed-rabbit\.svg/);
});

test('partner web and Android launcher artwork is the Mohammed rabbit icon', () => {
  const svg = fs.readFileSync('icons/mohammed-rabbit.svg', 'utf8');
  const native = fs.readFileSync('android-resources/drawable/mazraati_launcher_foreground.xml', 'utf8');
  assert.match(svg, /<svg[^>]*viewBox="0 0 512 512"/);
  assert.match(svg, /#49358F/);
  assert.match(svg, /مزرعة محمد/);
  assert.doesNotMatch(svg, /#d82935|#16834b/i);
  assert.match(native, /#49358F/);
  assert.match(native, /#16A6A1/);
});
