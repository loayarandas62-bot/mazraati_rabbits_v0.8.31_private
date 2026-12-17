'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev153 Mohammad preserves the existing package identity for an in-place update', () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
  const workflow = fs.readFileSync('.github/workflows/dev153-mohammad-android.yml', 'utf8');
  const icon = fs.readFileSync('icons/mohammed-rabbit.svg', 'utf8');
  const adaptive = fs.readFileSync('android-resources/mipmap-anydpi-v26/ic_launcher.xml', 'utf8');
  assert.equal(pkg.version, '0.8.48-dev.153');
  assert.equal(config.appId, 'com.mazraati.rabbits.mohammad');
  assert.equal(config.appName, 'مزرعة محمد');
  assert.equal(manifest.name, 'مزرعة محمد');
  assert.equal(manifest.icons[0].src, './icons/mohammed-rabbit.svg');
  assert.match(icon, /مزرعة محمد/);
  assert.match(adaptive, /mohammed_launcher_foreground/);
  assert.ok(workflow.includes('versionCode 157'));
  assert.match(workflow, /applicationId\s+\"com\.mazraati\.rabbits\.mohammad\"/);
  assert.doesNotMatch(workflow, /applicationId\s+\"com\.mazraati\.rabbits\.mohammad\.dev153\"/);
  assert.ok(workflow.includes('مزرعة محمد'));
  assert.ok(workflow.includes('icons/mohammed-rabbit.svg'));
});
