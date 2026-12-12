'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('selling or losing a pregnant female cancels the active due date but preserves its history', () => {
  const helper = source.match(/^function cancelPendingMatingsForRabbit\([^\n]+$/m)?.[0];
  assert.ok(helper, 'cancellation helper exists');
  const sandbox = { today: () => '2026-12-12' };
  vm.createContext(sandbox);
  vm.runInContext(helper + '\nthis.cancel = cancelPendingMatingsForRabbit;', sandbox);
  const expected = '2027-01-10';
  const mating = { id: 'pair-1', female: 'F1', date: '2026-12-11', due: expected, done: false };
  const completed = { id: 'pair-2', female: 'F1', date: '2026-10-01', due: '2026-10-31', done: true, actualBirth: '2026-10-30' };
  const rows = [mating, completed];
  assert.equal(sandbox.cancel({ id: 'F1' }, 'تم بيعه', '2026-12-12', rows), 1);
  assert.equal(mating.due, null, 'cancelled due date is no longer active');
  assert.equal(mating.cancelledDue, expected, 'the former due date remains in history');
  assert.equal(mating.cancelledAt, '2026-12-12');
  assert.equal(mating.done, true);
  assert.equal(mating.outcome, 'أُلغي بسبب بيع الأنثى');
  assert.equal(completed.actualBirth, '2026-10-30', 'a completed birth is never cancelled');
});

test('JSON import validation accepts a correctly preserved cancelled mating', () => {
  assert.match(source, /const validCancellation=cancelled&&validDate\(m\.cancelledAt\)&&validDate\(m\.cancelledDue\)&&m\.done===true/);
  assert.match(source, /m\.due===null\|\|m\.due===m\.cancelledDue/);
  assert.match(source, /'أُلغي بسبب بيع الأنثى','أُلغي بسبب نفوق الأنثى'/);
});

test('voice archiving a dead rabbit cancels her pending expected birth before saving',()=>{
 const start=source.indexOf("const reason=/(?:نافق|ميت|مات)/.test(t)?'نافق':'',");
 const end=source.indexOf("if(save())speakVoiceAnswer('تمت أرشفة '",start);
 assert.ok(start>=0&&end>start,'voice death archive handler exists');
 const handler=source.slice(start,end);
 assert.match(handler,/rabbit\.archived=true;cancelPendingMatingsForRabbit\(rabbit,'نافق',today\(\)\)/);
});
