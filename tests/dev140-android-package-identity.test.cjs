'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev153 Mohammad APK keeps the installed package and stable signing key', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev153-mohammad-android.yml', 'utf8');
  assert.equal(config.appId, 'com.mazraati.rabbits.mohammed');
  assert.equal(config.appName, 'مزرعة محمد');
  assert.match(workflow, /applicationId "com\\.mazraati\\.rabbits\\.mohammed"/);
  assert.match(workflow, /Configure isolated dev153 package and stable Mohammad signing/);
  assert.match(workflow, /signing\\/mazraati-debug\\.keystore/);
  assert.match(workflow, /storeFile rootProject\\.file\\("mazraati-debug\\.keystore"\\)/);
  assert.match(workflow, /Verify stable Mohammad APK signature/);
  assert.match(workflow, /versionCode 157/);
});
