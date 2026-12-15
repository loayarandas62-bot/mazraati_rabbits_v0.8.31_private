#!/usr/bin/env node
'use strict';
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const apk = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const expectedCode = process.env.EXPECTED_VERSION_CODE || '143';
const expectedName = process.env.EXPECTED_VERSION_NAME || '0.8.45-dev.143';
const expectedAppId = 'com.mazraati.rabbits.mohammed';

function entry(name) {
  return execFileSync('unzip', ['-p', apk, 'assets/public/' + name], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
}
function requireText(value, needle, label) {
  if (!value.includes(needle)) throw new Error('APK integrity check failed: ' + label + ' is missing');
}
const aapt = path.join(process.env.ANDROID_HOME || '/usr/local/lib/android/sdk', 'build-tools', '35.0.0', 'aapt');
const badging = execFileSync(aapt, ['dump', 'badging', apk], { encoding: 'utf8' });
const packageLine = badging.split('\n').find(line => line.startsWith('package:')) || '';
for (const expected of [
  "name='" + expectedAppId + "'",
  "versionCode='" + expectedCode + "'",
  "versionName='" + expectedName + "'"
]) requireText(packageLine, expected, expected);

const html = entry('index.html');
const app = entry('app.js');
const mode = entry('data-mode.js');
const seed = entry('real-herd-seed.js');
const sync = entry('shared-sync.js');
const css = entry('styles.css');
const sw = entry('sw.js');
const demo = JSON.parse(entry('test-data/herd-50-demo.json'));

requireText(html, 'مزرعة محمد', 'Mohammad app identity');
requireText(html, 'id="dataModeToggleTop"', 'visible real/demo switch');
requireText(html, 'app.js?v=0.8.45-dev.143', 'versioned app asset reference');
requireText(app, 'switchFarmDataMode', 'real/demo switch handler');
requireText(html, 'فتح السجل التجريبي', 'real/demo switch label');
requireText(app, 'requestedVoiceLocale', 'requested language and dialect voice selection');
requireText(mode, 'DEMO_DATA_KEY', 'isolated demo dataset');
requireText(mode, 'switchMode', 'validated dataset switching');
requireText(seed, 'mazraati_rabbits_dev141_real_completion_v1', 'real-data reconciliation marker');
requireText(seed, 'validation.rabbits!==41', 'reviewed real-herd record-count validation');
requireText(sync, 'mazraati_get_shared_state', 'shared-cloud read RPC');
requireText(sync, 'mazraati_put_shared_state', 'shared-cloud write RPC');
requireText(css, '.data-mode-strip{display:flex!important', 'visible switch styling');
requireText(sw, 'v195-dev143', 'new service-worker cache namespace');
if (demo.rabbits?.length !== 50 || demo.matings?.length !== 11 || demo.litters?.length !== 6 ||
    demo.expenses?.length !== 8 || demo.sales?.length !== 9) {
  throw new Error('APK integrity check failed: demo dataset counts do not match the approved fixture');
}
console.log('Verified Mohammad APK package/version, embedded real/demo switch, real-herd seed, sync client, cache namespace, and demo fixture.');
