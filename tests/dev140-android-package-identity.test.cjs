'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev140 Loay APK keeps the dev139 Android package identity for in-place updates', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  assert.equal(config.appId, 'com.mazraati.rabbits.dev139');
  assert.equal(config.appName, 'مزرعة لؤي');
});
