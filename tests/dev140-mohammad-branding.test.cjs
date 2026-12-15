'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('dev143 Mohammad variant keeps its own app identity and visible branding', () => {
  const config = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
  const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
  const html = fs.readFileSync('index.html', 'utf8');
  const sw = fs.readFileSync('sw.js', 'utf8');
  assert.equal(config.appId, 'com.mazraati.rabbits.mohammed');
  assert.equal(config.appName, 'مزرعة محمد');
  assert.equal(manifest.name, 'مزرعة محمد');
  assert.match(html, /<p class="brand-subtitle">مزرعة محمد<\/p>/);
  assert.match(html, /icons\/mohammed-rabbit\.svg/);
  assert.match(html, /ربط مزرعة لؤي ومحمد/);
  assert.match(sw, /v195-dev143-aligned-twin/);
  assert.match(sw, /icons\/mohammed-rabbit\.svg/);
});
