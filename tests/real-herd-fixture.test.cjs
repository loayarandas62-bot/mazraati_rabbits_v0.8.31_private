'use strict';
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sync = fs.readFileSync(path.join(root, 'scripts/sync-www.cjs'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/dev140-android.yml'), 'utf8');

test('Loay package contains no bundled trial herd fixture or automatic seed', () => {
  assert.equal(fs.existsSync(path.join(root, 'data/loay-real-herd-2026.json')), false);
  assert.equal(fs.existsSync(path.join(root, 'real-herd-seed.js')), false);
  assert.doesNotMatch(html, /real-herd-seed\.js|loay-real-herd-2026\.json/);
  assert.doesNotMatch(sw, /real-herd-seed\.js|loay-real-herd-2026\.json/);
  const packagedFiles = sync.slice(sync.indexOf('const files ='), sync.indexOf('];', sync.indexOf('const files =')));
  assert.doesNotMatch(packagedFiles, /real-herd-seed|loay-real-herd-2026|test-data|data-mode/);
  assert.match(sync, /fs\.rmSync\(path\.join\(target, stalePath\)/);
});

test('Loay dev150 workflow keeps the Palestinian brand and update-compatible package', () => {
  assert.match(html, /مزرعة لؤي/);
  assert.match(html, /icons\/loay-palestine-rabbit\.svg/);
  assert.match(workflow, /fix\/dev150-real-only-dev142/);
  assert.match(workflow, /versionCode 150/);
  assert.match(workflow, /0\.8\.46-dev150-loay/);
  assert.match(workflow, /applicationId "com\.mazraati\.rabbits\.loay"/);
  assert.match(workflow, /مزرعة لؤي/);
  assert.match(workflow, /npm run check/);
  assert.match(workflow, /assembleDebug/);
});
