const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.js', 'utf8');

test('finance totals include purchases and exclude future entries', () => {
  const start = app.indexOf('function calculateFinanceTotals(');
  const end = app.indexOf('\nfunction renderFinance()', start);
  assert.ok(start >= 0 && end > start);
  const context = { validDate: value => /^\\d{4}-\\d{2}-\\d{2}$/.test(value) };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.calculate=calculateFinanceTotals;', context);
  const sales = [{date:'2026-01-10',amount:400},{date:'2026-12-03',amount:900},{date:'bad-date',amount:100}];
  const expenses = [{date:'2026-01-11',amount:570,kind:'purchase'},{date:'2026-02-01',amount:100},{date:'2026-12-03',amount:50}];
  const result = context.calculate(sales, expenses, '2026-01-01', '2026-01-31', '2026-12-02');
  assert.equal(result.allNet, -270);
  assert.equal(result.income, 400);
  assert.equal(result.expense, 570);
  assert.equal(result.net, -170);
});

test('invalid period has zero period totals but keeps cumulative totals', () => {
  const start = app.indexOf('function calculateFinanceTotals(');
  const end = app.indexOf('\nfunction renderFinance()', start);
  const context = { validDate: value => /^\\d{4}-\\d{2}-\\d{2}$/.test(value) };
  require('node:vm').runInNewContext(app.slice(start, end) + ';this.calculate=calculateFinanceTotals;', context);
  const result = context.calculate([{date:'2026-01-01',amount:100}], [{date:'2026-01-02',amount:25}], '2026-02-01', '2026-01-01', '2026-12-02');
  assert.equal(result.allNet, 75);
  assert.equal(result.income, 0);
  assert.equal(result.expense, 0);
  assert.equal(result.net, 0);
});