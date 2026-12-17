const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
const sw = fs.readFileSync('sw.js', 'utf8');
const pkg = require('../package.json');
const capacitor = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));

test('dev153 Mohammad build keeps Mohammad branding and its own Android package', () => {
  assert.equal(pkg.version, '0.8.48-dev.153');
  assert.equal(capacitor.appId, 'com.mazraati.rabbits.mohammed');
  assert.equal(capacitor.appName, 'مزرعة محمد');
  assert.equal(manifest.name, 'مزرعة محمد');
  assert.equal(manifest.icons[0].src, './icons/mohammed-rabbit.svg');
  assert.match(html, /مزرعة محمد/);
  assert.match(html, /icons\/mohammed-rabbit\.svg/);
  assert.match(sw, /v195-dev153-mohammad/);
  assert.match(sw, /icons\/mohammed-rabbit\.svg/);
});

test('Mohammad launcher artwork remains distinct from the Loay Palestinian icon', () => {
  const icon = fs.readFileSync('icons/mohammed-rabbit.svg', 'utf8');
  const adaptive = fs.readFileSync('android-resources/mipmap-anydpi-v26/ic_launcher.xml', 'utf8');
  assert.match(icon, /مزرعة محمد/);
  assert.match(adaptive, /mohammed_launcher_foreground/);
  assert.match(fs.readFileSync('scripts/sync-www.cjs', 'utf8'), /mohammed-rabbit\.svg/);
});
