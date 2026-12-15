'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'cloudflare-worker.mjs'), 'utf8');

test('assistant receives active rabbit identity, sex, health, cage, birth, and real parent links', () => {
  const start = app.indexOf('const aiContext={');
  const end = app.indexOf('void askMazraatiAI(raw,', start);
  assert.ok(start >= 0 && end > start, 'complete AI context is assembled before the request');
  const context = app.slice(start, end);
  for (const field of [
    'rabbits:active.slice(0,100)',
    'id:r.id',
    'sex:r.sex',
    'status:r.status',
    'cage:r.cage',
    'birth:r.birth',
    'mother:r.parentIds?.mother',
    'father:r.parentIds?.father'
  ]) assert.ok(context.includes(field), 'context includes ' + field);
  assert.match(worker, /إذا كانت علاقة الأم أو الأب غير مسجلة فلا تنسب الصغير لأي أرنب/);
  assert.match(worker, /احسبه من روابط الأمومة الفعلية فقط/);
});

test('selected rabbit context carries weights, health history, birth history, offspring and mating details', () => {
  const start = app.indexOf('const aiContext={');
  const end = app.indexOf('void askMazraatiAI(raw,', start);
  const context = app.slice(start, end);
  for (const field of [
    'selectedRabbit:',
    'rabbitContext.rabbit.healthHistory',
    'rabbitContext.rabbit.weights',
    'rabbitContext.rabbit.birthHistory',
    'offspring:{born:rabbitContext.born,currentlyActive:rabbitContext.liveKits}',
    'rabbitContext.matings.slice(0,8)',
    'rabbitContext.litters.slice(0,8)',
    'actualBirth:m.actualBirth',
    'father:l.father'
  ]) assert.ok(context.includes(field), 'selected rabbit context includes ' + field);
});

test('assistant receives expected birth dates and finance totals grouped by exact month', () => {
  const start = app.indexOf('const aiContext={');
  const end = app.indexOf('void askMazraatiAI(raw,', start);
  const context = app.slice(start, end);
  assert.match(context, /expectedBirths:pending\.slice\(0,50\)\.map/);
  assert.match(context, /female:db\.rabbits\.find\(r=>r\.id===m\.female\)/);
  assert.match(context, /due:m\.due/);
  assert.match(context, /finance:\{\.\.\.financeTotals\(db\.sales,db\.expenses\),months:financeMonths\}/);
  assert.match(context, /financeMonthKeys=\[\.\.\.new Set\(\[\.\.\.db\.sales,\.\.\.db\.expenses\]/);
  assert.match(worker, /استخدم recentConversation في بيانات السياق كسجل للمحادثة الحالية/);
  assert.match(worker, /لا تخترع أعداداً أو أرقام أرانب أو أمهات أو آباء أو ولادات/);
});

test('health answers are cautious and never invent a remote diagnosis or medication dose', () => {
  assert.match(worker, /لا تدّع تشخيص المرض عن بُعد/);
  assert.match(worker, /ولا تصف دواءً أو جرعة أو حقنة أو مضاداً حيوياً/);
  assert.match(worker, /توقف الأرنب عن الأكل أو إخراج البراز/);
  assert.match(worker, /تقييماً بيطرياً عاجلاً/);
});
