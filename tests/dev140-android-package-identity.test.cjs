'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev140 Mohammad APK keeps the dev139 Android package identity for in-place updates', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev140-android.yml', 'utf8');
  assert.equal(config.appId, 'com.mazraati.rabbits.mohammed');
  assert.equal(config.appName, 'مزرعة محمد');
  assert.match(workflow, /Configure stable Mohammad signing/);
  assert.match(workflow, /signing\\/mazraati-debug\\.keystore/);
  assert.match(workflow, /storeFile rootProject\.file\("mazraati-debug\.keystore"\)/);
  assert.match(workflow, /Verify stable Mohammad APK signature/);
});
