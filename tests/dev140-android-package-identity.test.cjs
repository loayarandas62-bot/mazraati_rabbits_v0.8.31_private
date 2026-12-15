'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev142 Mohammad APK keeps the stable partner package and signing key', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev140-android.yml', 'utf8');
  assert.equal(config.appId, 'com.mazraati.rabbits.mohammed');
  assert.match(workflow, /applicationId "com\\.mazraati\\.rabbits\\.mohammed"/);
  assert.equal(config.appName, 'مزرعة محمد');
  assert.match(workflow, /Configure isolated dev142 package and stable Mohammad signing/);
  assert.match(workflow, /signing\\/mazraati-debug\\.keystore/);
  assert.match(workflow, /storeFile rootProject\\.file\\("mazraati-debug\\.keystore"\\)/);
  assert.match(workflow, /Verify stable Mohammad APK signature/);
  assert.match(workflow, /com\\.mazraati\\.rabbits\\.mohammed/);
  assert.match(workflow, /مزرعة محمد/);
});
