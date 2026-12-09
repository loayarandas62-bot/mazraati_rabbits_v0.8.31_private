const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
const sw = fs.readFileSync('sw.js', 'utf8');
const pkg = require('../package.json');

test('partner dev89 build keeps the Mohammed rabbit identity consistent', () => {
  assert.equal(pkg.version, '0.8.32-dev.89');
  assert.ok(html.includes('0.8.32-dev.89'));
  assert.ok(html.includes('مزرعة محمد'));
  assert.ok(html.includes('icons/mohammed-rabbit.svg'));
  assert.equal(manifest.theme_color, '#6B4ED1');
  assert.equal(manifest.background_color, '#F1ECFF');
  assert.ok(manifest.icons.some(icon => icon.src === './icons/mohammed-rabbit.svg'));
  assert.ok(sw.includes('v136-dev89-mohammed'));
  assert.ok(fs.readFileSync('scripts/sync-www.cjs', 'utf8').includes('mohammed-rabbit.svg'));
  assert.ok(sw.includes('mohammed-rabbit.svg'));
});

test('partner web and Android icons use bright colors without the Palestinian flag', () => {
  const svg = fs.readFileSync('icons/mohammed-rabbit.svg', 'utf8');
  const native = fs.readFileSync('android-resources/drawable/mazraati_launcher_foreground.xml', 'utf8');
  assert.ok(svg.includes('viewBox="0 0 512 512"'));
  assert.ok(svg.includes('#49358F'));
  assert.ok(svg.includes('مزرعة محمد'));
  assert.ok(!/#d82935|#16834b/i.test(svg));
  assert.ok(native.includes('#49358F'));
  assert.ok(native.includes('#16A6A1'));
});

test('dev67 applies the visual system and mobile dashboard polish', () => {
  const css = fs.readFileSync('styles.css', 'utf8');
  assert.ok(css.includes('polished forest dashboard'));
  assert.ok(css.includes('linear-gradient(125deg,#10271d'));
  assert.ok(css.includes('.tabs .tab.active'));
  assert.ok(css.includes('prefers-reduced-motion'));
});

test('Android adaptive launcher icon resources reference the partner artwork', () => {
  const foreground = fs.readFileSync('android-resources/drawable/mazraati_launcher_foreground.xml', 'utf8');
  const adaptive = fs.readFileSync('android-resources/mipmap-anydpi-v26/ic_launcher.xml', 'utf8');
  const colors = fs.readFileSync('android-resources/values/mazraati_launcher_colors.xml', 'utf8');
  assert.ok(foreground.includes('#49358F'));
  assert.ok(foreground.includes('#16A6A1'));
  assert.ok(foreground.includes('#F4C95D'));
  assert.ok(adaptive.includes('mazraati_launcher_foreground'));
  assert.ok(colors.includes('#49358F'));
});
