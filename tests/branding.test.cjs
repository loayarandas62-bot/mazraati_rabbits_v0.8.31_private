const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
const sw = fs.readFileSync('sw.js', 'utf8');
const pkg = require('../package.json');

test('partner dev89 build keeps the Mohammed rabbit identity consistent', () => {
  assert.equal(pkg.version, '0.8.32-dev.89');
  assert.match(html, /0\.8\.32-dev\.89/);
  assert.doesNotMatch(html, /0\.8\.32-dev\.77/);
  assert.match(html, /icons\\/mohammed-rabbit\\.svg/);
  assert.equal(manifest.theme_color, '#6B4ED1');
  assert.equal(manifest.background_color, '#F1ECFF');
  assert.ok(manifest.icons.some(icon => icon.src === './icons/loay-palestine-rabbit.svg'));
  assert.match(sw, /v136-dev89-mohammed/);
  assert.match(fs.readFileSync('scripts/sync-www.cjs', 'utf8'), /mohammed-rabbit\\.svg/);
  assert.match(sw, /mohammed-rabbit\\.svg/);
});


test('dev80 web and Android launcher icons use the updated rabbit artwork', () => {
  const svg = fs.readFileSync('icons/loay-palestine-rabbit.svg', 'utf8');
  const native = fs.readFileSync('android-resources/drawable/mazraati_launcher_foreground.xml', 'utf8');
  assert.match(svg, /<svg[^>]*viewBox="0 0 512 512"/);
  assert.match(svg, /#49358F/i);
  assert.match(svg, /مزرعة محمد/);
  assert.doesNotMatch(svg, /#d82935|#16834b/i);
  assert.match(native, /#49358F/i);
  assert.match(native, /#16A6A1/i);
});

test('dev67 applies the forest-green visual system and mobile dashboard polish', () => {
  const css = fs.readFileSync('styles.css', 'utf8');
  assert.match(css, /polished forest dashboard/);
  assert.match(css, /\.topbar\{[\s\S]*?linear-gradient\(125deg,#10271d/);
  assert.match(css, /\.tabs \.tab\.active/);
  assert.match(css, /prefers-reduced-motion/);
});

test('Android adaptive launcher icon resources are present and reference the app artwork', () => {
  const foreground = fs.readFileSync('android-resources/drawable/mazraati_launcher_foreground.xml', 'utf8');
  const adaptive = fs.readFileSync('android-resources/mipmap-anydpi-v26/ic_launcher.xml', 'utf8');
  const colors = fs.readFileSync('android-resources/values/mazraati_launcher_colors.xml', 'utf8');
  assert.match(foreground, /#49358F/i);
  assert.match(foreground, /#16A6A1/i);
  assert.match(foreground, /#F4C95D/i);
  assert.match(adaptive, /mazraati_launcher_foreground/);
  assert.match(colors, /#49358F/i);
});
