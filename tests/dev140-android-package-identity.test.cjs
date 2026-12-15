'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev143 preserves the installed dev142 package identity and signing key for in-place updates', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev140-android.yml', 'utf8');
  assert.equal(config.appId, 'com.mazraati.rabbits.loay');
  assert.ok(workflow.includes('applicationId "com.mazraati.rabbits.loay.dev142"'));
  assert.equal(config.appName, 'مزرعة لؤي');
  assert.ok(workflow.includes('versionCode 143'));
  assert.ok(workflow.includes("0.8.32-dev143"));
  assert.ok(workflow.includes('signing/mazraati-debug.keystore'));
  assert.ok(workflow.includes('storeFile rootProject.file("mazraati-debug.keystore")'));
  assert.ok(workflow.includes('Verify stable Loay APK signature'));
  assert.ok(workflow.includes('Upload dev143 data-safe update APK'));
});
