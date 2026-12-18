'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const pkg = require('../package.json');
const lock = require('../package-lock.json');
const cfg = require('../capacitor.config.json');
const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');
const sw = fs.readFileSync('sw.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

test('dev157 package metadata and twin identity are consistent', () => {
  assert.match(pkg.version, /dev\.157$/);
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  const expected = cfg.appName === 'مزرعة لؤي'
    ? 'com.mazraati.rabbits.loay'
    : 'com.mazraati.rabbits.mohammad';
  assert.equal(cfg.appId, expected);
  assert.match(html, /dev157/);
  assert.match(css, /\.build-version/);
});

test('dev157 weaning details include weight, calculated age, and growth rate', () => {
  for (const field of ['weanWeight', 'weanAge', 'weanGrowthRate']) assert.ok(app.includes(field), field);
  assert.match(app, /weaningDate/);
  assert.match(app, /weaningWeight/);
  assert.match(app, /toFixed\(2\)/);
  assert.match(app, /86400000/);
});

test('sync initialization failures do not prevent settings buttons from binding', () => {
  assert.match(app, /let sharedSyncInitError=null/);
  assert.match(app, /typeof createSyncClient!=='function'/);
  assert.match(app, /const safeFetch=/);
  assert.match(app, /if\(sharedSyncInitError\)throw Error/);
  for (const id of ['sharedSyncConnectBtn', 'sharedSyncTestBtn', 'sharedSyncPreviewBtn', 'sharedSyncNowBtn']) {
    assert.ok(app.includes("$('" + id + "')"), id);
  }
});

test('shared-sync controls receive click listeners before application initialization', () => {
  const bindAt = app.indexOf("const $=id=>document.getElementById(id);");
  const firstEarlyListener = app.indexOf("button.addEventListener('click'");
  const syncClientInit = app.indexOf('let sharedSyncClient;');
  const lastUiInit = app.indexOf('installPanelCloseButtons();');
  assert.ok(bindAt >= 0 && firstEarlyListener > bindAt);
  assert.ok(firstEarlyListener < syncClientInit);
  assert.ok(firstEarlyListener < lastUiInit);
  for (const id of ['sharedSyncConnectBtn', 'sharedSyncTestBtn', 'sharedSyncPreviewBtn', 'sharedSyncNowBtn']) {
    assert.ok(app.includes("['" + id + "',"), id + ' early binding');
    assert.ok(!app.includes("$('" + id + "').onclick="), id + ' has no late-only binding');
  }
  assert.match(app, /لم تكتمل تهيئة التطبيق/);
});

test('dev157 refreshes the independent offline cache namespace', () => {
  assert.ok(sw.includes('v198-dev157-mohammad-sync-hotfix'));
});
