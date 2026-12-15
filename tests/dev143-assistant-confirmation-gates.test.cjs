'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

function section(start, end) {
  const a = app.indexOf(start);
  const b = app.indexOf(end, a);
  assert.ok(a >= 0 && b > a, 'function section exists: ' + start);
  return app.slice(a, b);
}

test('spoken confirmation accepts yes, rejects no, and never treats an unrelated answer as approval', () => {
  const body = section('function answerVoiceQuestion(transcript)', 'let activeVoiceRecognition');
  assert.match(body, /if\(pendingVoiceConfirmation\)/);
  assert.match(body, /pendingVoiceConfirmation\.transcript/);
  assert.match(body, /approvedVoiceConfirmation=approved/);
  assert.match(body, /ألغيت العملية، وما تغيّر أي سجل/);
  assert.match(body, /جاوبني بنعم للتنفيذ أو لا للإلغاء/);
  const gate = section('function confirmVoiceAction(transcript,legacyQuestion)', 'function handleVoiceRabbitEditCommand');
  assert.match(gate, /if\(approvedVoiceConfirmation===key\)/);
  assert.match(gate, /pendingVoiceConfirmation=\{transcript:key\}/);
  assert.match(gate, /هل أنت متأكد؟/);
});

test('rabbit creation and birth writes are behind confirmation gates', () => {
  const rabbit = section('async function handleVoiceRabbitCommand(transcript)', 'function parseVoiceBirthCommand');
  assert.ok(rabbit.indexOf('confirmVoiceAction(') < rabbit.indexOf('allocateRabbitIds('));
  assert.ok(rabbit.indexOf('confirmVoiceAction(') < rabbit.indexOf('db.rabbits.push('));
  const birth = section('async function handleVoiceBirthCommand(transcript)', 'function parseVoiceFinanceCommand');
  assert.ok(birth.indexOf('confirmVoiceAction(') < birth.indexOf('allocateRabbitIds('));
  assert.ok(birth.indexOf('confirmVoiceAction(') < birth.indexOf('db.litters.push('));
  assert.ok(birth.indexOf('confirmVoiceAction(') < birth.indexOf('mating.done=true'));
});

test('finance sale, purchase, and expense writes each require their own confirmation', () => {
  const finance = section('async function handleVoiceFinance(transcript)', 'function resolveVoiceFinanceMonth');
  const sale = finance.slice(finance.indexOf("if(parsed.kind==='sale')"), finance.indexOf("if(parsed.kind==='purchase')"));
  const purchase = finance.slice(finance.indexOf("if(parsed.kind==='purchase')"), finance.indexOf("const question='سأسجل مصروف"));
  const expense = finance.slice(finance.indexOf("const question='سأسجل مصروف"));
  assert.ok(sale.indexOf('confirmVoiceAction(') < sale.indexOf('db.sales.push('));
  assert.ok(purchase.indexOf('confirmVoiceAction(') < purchase.indexOf('db.rabbits.push('));
  assert.ok(purchase.indexOf('confirmVoiceAction(') < purchase.indexOf('db.expenses.push('));
  assert.ok(expense.indexOf('confirmVoiceAction(') < expense.indexOf('db.expenses.push('));
});

test('archive, restore, cage transfer, and rabbit edits require confirmation before changing records', () => {
  const archive = section('function handleVoiceArchiveCommand(transcript)', 'let lastVoiceRabbitId');
  const archiveBranch = archive.slice(archive.indexOf('if(archiveMatch)'), archive.indexOf('if(!rabbit.archived)'));
  const restoreBranch = archive.slice(archive.indexOf('const message=sale?'));
  assert.ok(archiveBranch.indexOf('confirmVoiceAction(') < archiveBranch.indexOf('rabbit.archived=true'));
  assert.ok(restoreBranch.indexOf('confirmVoiceAction(') < restoreBranch.indexOf('targets.forEach('));
  const cage = section('function handleVoiceCageCommand(transcript)', 'function handleVoiceArchiveCommand');
  assert.ok(cage.indexOf('confirmVoiceAction(') < cage.indexOf('rabbit.cage=next'));
  const edit = section('function handleVoiceRabbitEditCommand(transcript)', 'async function handleVoiceRabbitCommand');
  assert.ok(edit.indexOf('confirmVoiceAction(') < edit.indexOf('for(const change of changes)'));
});

test('AI receives an explicit not-executed state and cannot claim an unconfirmed write', () => {
  assert.match(app, /operationExecution:\{performed:false\}/);
  const worker = fs.readFileSync(path.join(__dirname, '..', 'cloudflare-worker.mjs'), 'utf8');
  assert.match(worker, /إذا كانت operationExecution\.performed ليست true/);
  assert.match(worker, /لا تقل أبداً إن عملية سُجلت أو حُفظت أو نُفذت/);
});
