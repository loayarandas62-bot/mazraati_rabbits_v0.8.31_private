const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');

const read = path => fs.readFileSync(path, 'utf8');
const config = JSON.parse(read('capacitor.config.json'));
const pkg = JSON.parse(read('package.json'));
const manifest = JSON.parse(read('manifest.webmanifest'));
const app = read('app.js');
const html = read('index.html');
const css = read('styles.css');

test('independent Loay build has a distinct Android application identity', () => {
  assert.equal(config.appId, 'com.mazraati.rabbits.loay.independent');
  assert.equal(config.appName, 'مزرعة لؤي المستقلة');
  assert.equal(pkg.version, '0.8.49-independent.1');
  assert.equal(manifest.name, 'مزرعة لؤي المستقلة');
  assert.match(read('data-mode.js'), /mazraati_rabbits_loay_independent_v1/);
  assert.match(read('real-herd-seed.js'), /mazraati_rabbits_loay_independent_v1/);
  assert.match(read('app.js'), /mazraati_rabbits_loay_independent_backups_v1/);
  assert.match(read('sw.js'), /v219-independent-loay/);
});

test('independent build has no cloud sync module or sync controls', () => {
  assert.doesNotMatch(html, /shared-sync\\.js/);
  assert.match(html, /sync-ui-guard\\.js/);
  assert.doesNotMatch(html, /id="sharedSync(?:Connect|Test|Preview|Now)Btn"/);
  assert.match(app, /Independent build: cloud sync is intentionally disabled/);
  assert.match(app, /config:\(\)=>\(\{\}\),session:\(\)=>null/);
  assert.doesNotMatch(app, /MazraatiSharedSync\?\.create/);
});

test('statistics and female production styles provide readable contrast', () => {
  assert.match(css, /#statsPanel\{color:#30244f!important\}/);
  assert.match(css, /\.female-production-card/);
});
