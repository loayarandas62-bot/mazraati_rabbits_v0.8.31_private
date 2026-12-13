'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

test('all new rabbit records use the instance UUID helper with a safe local-only fallback', () => {
  assert.match(app, /function createSafeRabbitSyncId\(\)\{try\{return sharedSyncClient\.createRabbitSyncId\(\)\}/);
  assert.doesNotMatch(app, /MazraatiSharedSync\.createRabbitSyncId\(\)/);
  assert.match(app, /syncId:createSafeRabbitSyncId\(\)/);
});

test('birth registration creates individual B records linked to the litter and both parents', () => {
  const handler = app.split('\n').find(line => line.includes("$('birthForm').onsubmit=") || '');
  assert.match(handler, /allocateRabbitIds\('B',count\)/);
  assert.match(handler, /id:kitId,syncId:createSafeRabbitSyncId\(\),name:kitId,sex:'غير محدد'/);
  assert.match(handler, /litterId,parentIds:\{mother:mating\.female,father:mating\.male\}/);
  assert.match(handler, /mother\.birthHistory\.push\(\{date,count,litterId\}\)/);
});

test('sex conversion gives the kit the next M/F identifier without losing parentage', () => {
  assert.match(app, /r\.previousIds=\[\.\.\.\(r\.previousIds\|\|\[\]\),r\.id\];replaceRabbitId\(r\.id,nextId\);r\.id=nextId/);
  assert.match(app, /if\(r\.parentIds\?\.mother===oldId\)r\.parentIds\.mother=newId;if\(r\.parentIds\?\.father===oldId\)r\.parentIds\.father=newId/);
  assert.match(app, /if\(m\.female===oldId\)m\.female=newId;if\(m\.male===oldId\)m\.male=newId/);
  assert.match(app, /if\(l\.mother===oldId\)l\.mother=newId;if\(l\.father===oldId\)l\.father=newId/);
});

test('upcoming birth count uses one shared active-mating count in the dashboard and statistics', () => {
  assert.match(app, /\$\('dueCount'\)\.textContent=countUpcomingBirths\(pending\)/);
  assert.match(app, /\['الولادات المتوقعة',countUpcomingBirths\(pending\)\]/);
  assert.match(app, /function activePendingMatings\(matings=db\.matings,rabbits=db\.rabbits\)/);
});

test('archived rabbits are counted in statistics and the count opens the archive list', () => {
  assert.match(app, /\['الأرشيف',db\.rabbits\.filter\(r=>r\.archived\)\.length,'archived'\]/);
  assert.match(app, /kind==='archived'\)\{activateTab\('archive'\);return\}/);
  assert.match(app, /\$\('statsSummary'\)\.addEventListener\('click'/);
  assert.match(app, /data-summary="archived"/);
  assert.match(html, /id="archivedCount"/);
});

test('selling or recording the death of a female cancels pending pregnancy without erasing its history', () => {
  assert.match(app, /cancelPendingMatingsForRabbit\(r,'تم بيعه',item\.date\)/);
  assert.match(app, /cancelPendingMatingsForRabbit\(r,value,today\(\)\)/);
  assert.match(app, /m\.cancelledAt=date\|\|today\(\);m\.cancelReason=reason;m\.cancelledDue=m\.due\|\|null;m\.done=true/);
});


test('overdue mating dates are excluded from upcoming lists and counts while today remains due', () => {
  assert.match(app, /activeFemales\.has\(m\.female\)&&\^\\\\d\{4\}-\\\\d\{2\}-\\\\d\{2\}\$/.test\(m\.due\|\|'\'\)&&m\.due>=referenceDate/);
  assert.match(app, /function countUpcomingBirths\(matings\)\{const referenceDate=today\(\);return matings\.filter\(m=>m\.outcome!==\x27لم يحدث حمل\x27&&\^\\\\d\{4\}-\\\\d\{2\}-\\\\d\{2\}\$/.test\(m\.due\|\|'\'\)&&m\.due>=referenceDate\)\.length\}/);
  assert.match(app, /const next=activePendingMatings\(\)\.filter\(m=>m\.female===x\.rabbit\.id&&m\.outcome!==\x27لم يحدث حمل\x27\)/);
});
