const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
const sw = fs.readFileSync('sw.js', 'utf8');
const pkg = require('../package.json');
const capacitor = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));

test('dev157 Mohammad build has a distinct app identity and plain rabbit icon', () => {
  assert.equal(pkg.version, '0.8.48-dev.153');
  assert.equal(capacitor.appId, 'com.mazraati.rabbits.mohammad');
  assert.equal(capacitor.appName, 'مزرعة محمد');
  assert.match(html, /مزرعة محمد/);
  assert.ok(html.includes('icons/mohammad-rabbit.svg'));
  assert.equal(manifest.theme_color, '#39246f');
  assert.equal(manifest.background_color, '#e3d9f3');
  assert.equal(manifest.name, 'مزرعة محمد');
  assert.ok(manifest.icons.some(icon => icon.src === './icons/mohammad-rabbit.svg'));
  assert.match(sw, /v196-dev153-sync-preview/);
  assert.ok(fs.readFileSync('scripts/sync-www.cjs', 'utf8').includes('mohammad-rabbit.svg'));
  assert.ok(sw.includes('mohammad-rabbit.svg'));
});

test('web and Android launcher artwork uses the distinct plain Mohammad rabbit identity', () => {
  const svg = fs.readFileSync('icons/mohammad-rabbit.svg', 'utf8');
  const native = fs.readFileSync('android-resources/drawable/mazraati_launcher_foreground.xml', 'utf8');
  assert.match(svg, /<svg[^>]*viewBox="0 0 512 512"/);
  assert.match(svg, /مزرعة محمد/);
  assert.doesNotMatch(svg, /#d82935|#D82935|#16834b/i);
  assert.match(native, /#26364D/);
  assert.match(native, /#FFFFFF/);
});
