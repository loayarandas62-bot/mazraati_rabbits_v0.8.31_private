'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');

test('dev157 first shared upload is blocked during automatic saves', () => {
  assert.match(app, /if\(!sharedSyncClient\.readBase\(\)\)\{/);
  assert.match(app, /if\(!manual\)\{status\.textContent='السجل المحلي يحتوي بيانات والسحابة فارغة/);
  assert.match(app, /if\(!confirm\(summary\)\)\{status\.textContent='أُلغيت عملية الرفع الأول/);
});

test('dev157 first shared download is blocked during automatic saves', () => {
  assert.match(app, /if\(!manual\)\{status\.textContent='السجل المحلي فارغ والسجل السحابي يحتوي بيانات/);
  assert.match(app, /if\(!confirm\(summary\)\)\{status\.textContent='أُلغيت الاستعادة/);
});

test('dev157 first pairing with two populated registries is never auto-merged', () => {
  assert.match(app, /if\(!localEmpty&&!remoteEmpty\)\{status\.textContent='الجهاز والسحابة يحتويان بيانات ولا توجد نقطة أساس مشتركة/);
});

test('dev157 confirms all seven collections before first transfer', () => {
  assert.match(app, /const collections=\['rabbits','matings','litters','reminders','alerts','expenses','sales'\]/);
  assert.match(app, /collections\.map\(key=>key\+' '\+remoteCounts\[key\]\)/);
});
