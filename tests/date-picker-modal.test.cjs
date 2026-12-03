const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('app.js', 'utf8');

test('date picker is mounted inside the active native dialog', () => {
  assert.match(app, /const host=activeDateInput\.closest\('dialog'\)\|\|document\.body/);
  assert.match(app, /if\(panel\.parentElement!==host\)host\.appendChild\(panel\)/);
  assert.match(app, /modal dialog makes the rest of document\.body inert/);
});

test('closing a native dialog dismisses its date picker and clears its active input', () => {
  assert.match(app, /addEventListener\('close',event=>\{if\(event\.target instanceof HTMLDialogElement&&activeDateInput&&event\.target\.contains\(activeDateInput\)\)closeArabicDatePicker\(\)\},true\)/);
  assert.match(app, /function closeArabicDatePicker\(\)\{const p=document\.getElementById\('arDatePicker'\);if\(p\)p\.hidden=true;activeDateInput=null\}/);
});

test('date selection continues to dispatch input and change events to application handlers', () => {
  assert.match(app, /activeDateInput\.dispatchEvent\(new Event\('input',\{bubbles:true\}\)\)/);
  assert.match(app, /activeDateInput\.dispatchEvent\(new Event\('change',\{bubbles:true\}\)\)/);
});
