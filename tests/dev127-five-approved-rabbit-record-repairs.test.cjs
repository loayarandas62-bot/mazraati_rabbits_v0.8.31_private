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

test('sex conversion automatically assigns the next sex-prefixed ID and preserves linked records', () => {
  const handler=app.split('\n').find(line=>line.includes("$('rabbitForm').onsubmit="))||'';
  assert.ok(handler.includes('Object.assign(r,data)'));
  assert.match(handler,/data\.sex!==r\.sex/);
  assert.match(handler,/allocateRabbitIds\(desiredPrefix,1\)/);
  assert.match(handler,/replaceRabbitId\(oldId,requestedId\)/);
  assert.match(handler,/r\.previousIds=\[\.\.\.\(r\.previousIds\|\|\[\]\),oldId\]/);
  assert.match(app,/function replaceRabbitId\(oldId,newId\)\{[^\n]*db\.matings[^\n]*db\.litters[^\n]*db\.sales/);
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
