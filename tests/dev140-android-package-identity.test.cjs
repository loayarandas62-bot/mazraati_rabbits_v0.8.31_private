'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev142 Mohammad APK keeps the stable partner package and signing key', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev140-android.yml', 'utf8');
  assert.equal(config.appId, 'com.mazraati.rabbits.mohammed');
  assert.ok(workflow.includes('applicationId "com.mazraati.rabbits.mohammed"'));
  assert.equal(config.appName, 'مزرعة محمد');
  assert.ok(workflow.includes('Configure isolated dev142 package and stable Mohammad signing'));
  assert.ok(workflow.includes('signing/mazraati-debug.keystore'));
  assert.ok(workflow.includes('storeFile rootProject.file("mazraati-debug.keystore")'));
  assert.ok(workflow.includes('Verify stable Mohammad APK signature'));
  assert.ok(workflow.includes("package: name='com.mazraati.rabbits.mohammed'"));
  assert.ok(workflow.includes('مزرعة محمد'));
});
