const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

// dev29 regression coverage for Android WebView calendar taps and all date fields.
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

test('date fields allow manual entry in Arabic or English digits as well as the calendar', () => {
  assert.match(app, /display\.type='text';display\.inputMode='numeric';display\.required=wasRequired/);
  assert.doesNotMatch(app, /display\.readOnly=true/);
  assert.match(app, /function commitArabicDateInput\(display,input\)/);
  assert.match(app, /const date=normalizeDateInput\(raw\)/);
  assert.match(app, /display\.addEventListener\('blur',\(\)=>commitArabicDateInput\(display,input\)\)/);
  assert.match(app, /const opener=path\.find\(node=>node instanceof Element&&node\.matches\('\.ar-date-open'\)\)/);
});

test('manual date entry validates real dates and preserves the ISO date for app logic', () => {
  const start=app.indexOf('function commitArabicDateInput(display,input)');
  const end=app.indexOf('// Date fields added dynamically',start);
  const helper=app.slice(start,end);
  assert.match(helper, /if\(!validDate\(date\)\)/);
  assert.match(helper, /input\.value=date/);
  assert.match(helper, /input\.min&&date<input\.min/);
  assert.match(helper, /input\.max&&date>input\.max/);
  assert.match(helper, /new Event\('change',\{bubbles:true\}\)/);
});

test('calendar opened from a modal stays inside the modal hit area on Android WebView', () => {
  assert.match(app, /panel\.classList\.toggle\('ar-date-in-dialog',inDialog\)/);
  assert.match(app, /const host=activeDateInput\.closest\('dialog'\)\|\|document\.body/);
  assert.doesNotMatch(app, /panel\.scrollIntoView/);
});

test('calendar taps are handled on the panel before document outside-click logic', () => {
  assert.match(app, /panel\.addEventListener\('click',handleArabicDatePickerPanelClick\)/);
  assert.match(app, /function handleArabicDatePickerPanelClick\(event\)\{\s*event\.stopPropagation\(\)/);
  assert.match(app, /const insidePicker=path\.some\(node=>node instanceof Element&&\(node\.id==='arDatePicker'\|\|node\.classList\.contains\('ar-date-field'\)\)\)/);
  assert.match(app, /if\(activeDateInput&&!insidePicker&&!insideActiveDialog\)closeArabicDatePicker\(\)/);
});

test('Android WebView retargeted taps to the active dialog do not close the calendar', () => {
  assert.match(app, /const activeDialog=activeDateInput\?\.closest\('dialog'\)/);
  assert.match(app, /const insideActiveDialog=Boolean\(activeDialog&&path\.includes\(activeDialog\)\)/);
  assert.match(app, /if\(activeDateInput&&!insidePicker&&!insideActiveDialog\)closeArabicDatePicker\(\)/);
});

test('all date inputs, including dynamically added fields, use the same calendar', () => {
  assert.match(app, /inputs\.push\(\.\.\.root\.querySelectorAll\('input\[type="date"\]'\)\)/);
  assert.match(app, /new MutationObserver\(records=>records\.forEach\(record=>record\.addedNodes\.forEach\(node=>\{if\(node\.nodeType===1\)enhanceDateInputs\(node\)\}\)\)\)/);
});


test('sequential identifiers never reuse current or historical IDs, including archived rabbits', () => {
  const start=app.indexOf('const idWasUsed=');
  const end=app.indexOf('const isKitRecord=',start);
  assert.ok(start>=0&&end>start,'numbering helpers must exist');
  const helpers=app.slice(start,end);
  const db={rabbits:[
    {id:'M001',archived:true,previousIds:['B1']},
    {id:'F002',previousIds:['f001']},
    {id:'B3',previousIds:[]}
  ]};
  const api=new Function('db',helpers+';return {nextSequentialId,nextKitId,idWasUsed};')(db);
  assert.equal(api.nextSequentialId('M'),'M002');
  assert.equal(api.nextSequentialId('F'),'F003');
  assert.equal(api.nextKitId(),'B4');
  assert.equal(api.idWasUsed('f001'),true);
});

test('archive and last-used summary tiles are not left with the white default style', () => {
  const css=fs.readFileSync('styles.css','utf8');
  assert.match(css,/summary-card:nth-child\(6\)\{background:linear-gradient/);
  assert.match(css,/summary-card:nth-child\(7\)\{background:linear-gradient/);
});

test('calendar button opens directly without relying on document event delegation', () => {
  assert.match(app,/button\\.addEventListener\\('click',event=>\\{event\\.preventDefault\\(\\);event\\.stopPropagation\\(\\);activeDateInput=input;/);
  assert.match(app,/shownDateMonth=base\\.slice\\(0,7\\);renderArabicDatePicker\\(\\)/);
});
