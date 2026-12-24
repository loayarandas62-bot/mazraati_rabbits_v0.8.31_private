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

test('independent birth registration creates individual B records without mating links', () => {
  const handler = app.split('\n').find(line => line.includes("$('independentBirthForm').onsubmit=") || '');
  assert.match(handler, /allocateBirthKitIds\(count\)/);
  assert.match(handler, /id:kitId,syncId:createLocalRabbitSyncId\(\),name:kitId,sex:'غير محدد'/);
  assert.match(handler, /litterId,parentIds:\{mother:motherId/);
  assert.match(handler, /mother\.birthHistory\.push\(\{date,count,litterId\}\)/);
  assert.match(handler, /const relatedPending=db\.matings\.filter\(m=>m\.female===motherId/);\n  assert.match(handler, /completedMating\.done=true;completedMating\.outcome='تمت الولادة';completedMating\.actualBirth=date/);\n  assert.doesNotMatch(handler, /matingId|litterId:[^,]*mating/);
});

test('sex conversion gives the kit the next M/F identifier without losing parentage', () => {
  assert.match(app, /r\.previousIds=\(oldIds\.filter\(id=>id!==nextId\)\);if\(!r\.previousIds\.includes\(r\.id\)\)r\.previousIds\.push\(r\.id\);replaceRabbitId\(r\.id,nextId\);r\.id=nextId/);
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
  assert.match(app, /archiveRabbitWithReason\(r,value,today\(\)\)/);
  assert.match(app, /m\.cancelledAt=date\|\|today\(\);m\.cancelReason=reason;m\.cancelledDue=m\.due\|\|null;m\.done=true/);
});


test('overdue mating dates remain visible until birth, cancellation, or completion', () => {
  assert.match(app, /activeFemales\.has\(m\.female\)/); assert.match(app, /validDate\(m\.due\)/); assert.doesNotMatch(app, /m\.due>=referenceDate/);
  assert.match(app, /function countUpcomingBirths\(matings\)/); assert.match(app, /validDate\(m\.due\)/);
  assert.match(app, /const next=activePendingMatings\(\)\.filter\(m=>m\.female===x\.rabbit\.id&&m\.outcome!==\x27لم يحدث حمل\x27\)/);
});
