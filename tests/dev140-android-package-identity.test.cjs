'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev143 twin APK uses its selected package identity and persistent signing key', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev140-android.yml', 'utf8');
  const isLoay = config.appName === 'مزرعة لؤي';
  const packageId = isLoay ? 'com.mazraati.rabbits.loay.dev142' : 'com.mazraati.rabbits.mohammed';
  const label = config.appName + ' (dev143)';
  assert.ok(['com.mazraati.rabbits.loay','com.mazraati.rabbits.mohammed'].includes(config.appId));
  assert.equal(config.appName, isLoay ? 'مزرعة لؤي' : 'مزرعة محمد');
  assert.ok(workflow.includes('applicationId "' + packageId + '"'));
  assert.ok(workflow.includes('Configure isolated dev143 package and stable ' + (isLoay ? 'Loay' : 'Mohammad') + ' signing'));
  assert.match(workflow, /signing\\/mazraati-debug\\.keystore/);
  assert.match(workflow, /storeFile rootProject\\.file\\("mazraati-debug\\.keystore"\\)/);
  assert.ok(workflow.includes('Verify stable ' + (isLoay ? 'Loay' : 'Mohammad') + ' APK signature'));
  assert.ok(workflow.includes(label));
});
