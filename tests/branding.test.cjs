const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
const sw = fs.readFileSync('sw.js', 'utf8');
const pkg = require('../package.json');
// dev118: version assertions follow the isolated dataset build.
const capacitor = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));

test('farm build keeps its own app identity and isolated Android package', () => {
  assert.ok(['0.8.40-dev.128','0.8.41-dev.129','0.8.42-dev.130'].includes(pkg.version));
  assert.equal(manifest.theme_color, '#39246f');
  assert.equal(manifest.background_color, '#e3d9f3');
  if (capacitor.appId === 'com.mazraati.rabbits.mohammed') {
    assert.equal(capacitor.appName, 'مزرعة محمد');
    assert.equal(manifest.name, 'مزرعة محمد');
    assert.match(html, /مزرعة محمد/);
    assert.match(html, /icons\/mohammed-rabbit\.svg/);
    assert.ok(manifest.icons.some(icon => icon.src === './icons/mohammed-rabbit.svg'));
    assert.match(sw, /v187-dev130-mohammed-shared-sync/);
    assert.match(fs.readFileSync('scripts/sync-www.cjs', 'utf8'), /mohammed-rabbit\.svg/);
    assert.match(sw, /mohammed-rabbit\.svg/);
  } else {
    assert.ok(['com.mazraati.rabbits.dev128','com.mazraati.rabbits.dev129'].includes(capacitor.appId));
    assert.equal(capacitor.appName, 'مزرعة لؤي');
    assert.equal(manifest.name, 'مزرعة لؤي');
    assert.match(html, /مزرعة لؤي/);
    assert.match(html, /icons\/loay-palestine-rabbit\.svg/);
    assert.ok(manifest.icons.some(icon => icon.src === './icons/loay-palestine-rabbit.svg'));
    assert.match(sw, /v186-dev129-real-herd-seed/);
    assert.match(fs.readFileSync('scripts/sync-www.cjs', 'utf8'), /loay-palestine-rabbit\.svg/);
    assert.match(sw, /loay-palestine-rabbit\.svg/);
  }
});

test('web and Android launcher artwork uses the Palestinian rabbit identity', () => {
  const svg = fs.readFileSync('icons/loay-palestine-rabbit.svg', 'utf8');
  const native = fs.readFileSync('android-resources/drawable/mazraati_launcher_foreground.xml', 'utf8');
  assert.match(svg, /<svg[^>]*viewBox="0 0 512 512"/);
  assert.match(svg, /#d82935|#D82935/i);
  assert.match(svg, /#16834b/i);
  assert.match(svg, /مزرعة لؤي/);
  assert.match(native, /#111111/);
  assert.match(native, /#FFFFFF/);
  assert.match(native, /#16834B/);
  assert.match(native, /#D82935/);
});
