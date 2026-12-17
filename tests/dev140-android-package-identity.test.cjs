'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev153 real-only APK uses a separate package and persistent Loay signing key', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev140-android.yml', 'utf8');
  assert.equal(config.appId, 'com.mazraati.rabbits.loay');
  assert.ok(workflow.includes('applicationId "com.mazraati.rabbits.loay.dev153"'));
  assert.equal(config.appName, 'مزرعة لؤي');
  assert.ok(workflow.includes('Configure isolated dev153 package and stable Loay signing'));
  assert.ok(workflow.includes('signing/mazraati-debug.keystore'));
  assert.ok(workflow.includes('storeFile rootProject.file("mazraati-debug.keystore")'));
  assert.ok(workflow.includes('Verify stable Loay APK signature'));
  assert.ok(workflow.includes('com.mazraati.rabbits.loay.dev153'));
  assert.ok(workflow.includes('مزرعة لؤي (dev153)'));
});
