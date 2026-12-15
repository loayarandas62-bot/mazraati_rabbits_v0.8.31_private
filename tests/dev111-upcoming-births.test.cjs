'use strict';
// dev111 regression coverage runs against the same restored dev106 data-mode baseline.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');

test('manual archive for death cancels the female pending mating and expected birth', () => {
  assert.match(app, /r\.archived=true;r\.archiveEventAt=new Date\(\)\.toISOString\(\);cancelPendingMatingsForRabbit\(r,value,today\(\)\)/);
});

test('voice archive for death also cancels the female pending mating and expected birth', () => {
  assert.match(app, /rabbit\.archived=true;.*?cancelPendingMatingsForRabbit\(rabbit,'نافق',today\(\)\);rabbit\.archiveReason='نافق'/);
});

test('sale flows cancel pending births for each sold rabbit', () => {
  assert.match(app, /selected\.forEach\(r=>\{r\.archived=true;r\.archiveEventAt=new Date\(\)\.toISOString\(\);cancelPendingMatingsForRabbit\(r,'تم بيعه',item\.date\)/);
  assert.match(app, /cancelPendingMatingsForRabbit\(rabbit,'تم بيعه',record\.date\)/);
});

test('cancelled expected births are excluded while overdue unrecorded births remain active', () => {
  assert.match(app, /function activePendingMatings\(matings=db\.matings,rabbits=db\.rabbits\)\{[\s\S]*?!m\.done&&!m\.cancelledAt/);
  assert.match(app, /m\.cancelledAt=date\|\|today\(\);m\.cancelReason=reason;m\.cancelledDue=m\.due\|\|null;m\.done=true/);
});
