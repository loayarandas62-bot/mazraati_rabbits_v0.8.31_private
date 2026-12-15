'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev143 preserves the installed dev142 package identity and signing key for in-place updates', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev140-android.yml', 'utf8');
  assert.equal(config.appId, 'com.mazraati.rabbits.loay');
  assert.match(workflow, /applicationId "com\\.mazraati\\.rabbits\\.loay\\.dev142"/);
  assert.equal(config.appName, 'مزرعة لؤي');
  assert.match(workflow, /versionCode 143/);
  assert.match(workflow, /0\\.8\\.32-dev143/);
  assert.match(workflow, /signing\\/mazraati-debug\\.keystore/);
  assert.match(workflow, /storeFile rootProject\\.file\\("mazraati-debug\\.keystore"\\)/);
  assert.match(workflow, /Verify stable Loay APK signature/);
  assert.match(workflow, /com\\.mazraati\\.rabbits\\.loay\\.dev142/);
  assert.match(workflow, /Upload dev143 data-safe update APK/);
});
