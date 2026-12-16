'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev152 Loay APK workflow remains separate and uses the persistent Loay signing key', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev140-android.yml', 'utf8');
  assert.match(workflow, /applicationId "com\.mazraati\.rabbits\.loay\.dev152"/);
  assert.equal(config.appId, 'com.mazraati.rabbits.mohammad');
  assert.equal(config.appName, 'مزرعة محمد');
  assert.match(workflow, /Configure isolated dev152 package and stable Loay signing/);
  assert.match(workflow, /signing\/mazraati-debug\.keystore/);
  assert.match(workflow, /storeFile rootProject\.file\("mazraati-debug\.keystore"\)/);
  assert.match(workflow, /Verify stable Loay APK signature/);
  assert.match(workflow, /com\.mazraati\.rabbits\.loay\.dev152/);
  assert.match(workflow, /مزرعة لؤي \(dev152\)/);
});
