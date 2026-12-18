'use strict';
// Keep the update identity regression assertion aligned with the stable package ID.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev157 Mohammad APK has a distinct package and persistent signing key', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev140-android.yml', 'utf8');
  assert.equal(config.appName, 'مزرعة محمد');
  assert.ok(workflow.includes('applicationId "com.mazraati.rabbits.mohammad"'));
  assert.ok(workflow.includes('Configure Mohammad package ID and stable signing'));
  assert.ok(workflow.includes('signing/mazraati-debug.keystore'));
  assert.ok(workflow.includes('storeFile rootProject.file("mazraati-debug.keystore")'));
  assert.ok(workflow.includes('Verify stable Mohammad APK signature'));
  assert.ok(workflow.includes('com.mazraati.rabbits.mohammad'));
  assert.ok(workflow.includes('مزرعة محمد'));
  assert.ok(!workflow.includes('com.mazraati.rabbits.loay.dev153'));
});
