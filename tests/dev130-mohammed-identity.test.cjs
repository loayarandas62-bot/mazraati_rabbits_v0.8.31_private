const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const read = path => fs.readFileSync(path, 'utf8');

test('dev130 Mohammad build has a distinct Android identity and branding', () => {
  const config = JSON.parse(read('capacitor.config.json'));
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  const manifest = JSON.parse(read('manifest.webmanifest'));
  const html = read('index.html');

  assert.equal(config.appId, 'com.mazraati.rabbits.mohammed');
  assert.equal(config.appName, 'مزرعة محمد');
  assert.equal(pkg.version, '0.8.42-dev.130');
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.equal(manifest.name, 'مزرعة محمد');
  assert.equal(manifest.icons[0].src, './icons/mohammed-rabbit.svg');
  assert.match(html, /مزرعة محمد/);
  assert.match(html, /icons\/mohammed-rabbit\.svg/);
  assert.doesNotMatch(html, /مزرعة لؤي|loay-palestine-rabbit\.svg/);
});

test('dev130 keeps the shared real farm and isolated demo dataset controls', () => {
  const html = read('index.html');
  const app = read('app.js');
  const sync = read('shared-sync.js');
  const webSync = read('scripts/sync-www.cjs');
  const sw = read('sw.js');

  assert.match(html, /id="dataModeToggleTop"/);
  assert.match(html, /id="demoHerdBtn"/);
  assert.match(app, /DEMO_DATA_KEY/);
  assert.match(sync, /mazraati_get_shared_state/);
  assert.match(sync, /mazraati_put_shared_state/);
  assert.match(sync, /mazraati_reserve_rabbit_ids/);
  assert.match(webSync, /icons\/mohammed-rabbit\.svg/);
  assert.match(webSync, /unlinkSync\(staleLoayIcon\)/);
  assert.match(webSync, /Stale real farm data must never be included/);
  assert.match(sw, /icons\/mohammed-rabbit\.svg/);
});

test('dev130 Android launcher uses Mohammad-specific artwork', () => {
  const launcher = read('android-resources/drawable/mazraati_mohammed_launcher_foreground.xml');
  assert.match(launcher, /#49358F/);
  assert.match(launcher, /#16A6A1/);
  assert.doesNotMatch(launcher, /#D82935/);
});
