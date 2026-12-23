const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const app = fs.readFileSync('app.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');

const validDateLine = app.match(/^const validDate=.*;$/m)?.[0];
const dateAddLine = app.match(/^const dateAdd=.*;$/m)?.[0];
const matingValidationLine = app.match(/^const matingValidation=.*;$/m)?.[0];
const hasBirthInMonthLine = app.match(/^const hasBirthInMonth=.*;$/m)?.[0];
const findReplaceableMatingLine = app.match(/^const findReplaceableMating=.*;$/m)?.[0];
const todayLine = app.match(/^const today=.*;$/m)?.[0];
assert.ok(validDateLine && dateAddLine && matingValidationLine && hasBirthInMonthLine && findReplaceableMatingLine && todayLine,
  'date and mating validation helpers must exist');

const context = {};
vm.createContext(context);
vm.runInContext([
  todayLine,
  validDateLine,
  dateAddLine,
  matingValidationLine,
  hasBirthInMonthLine,
  findReplaceableMatingLine,
  'this.api={validDate,dateAdd,matingValidation,hasBirthInMonth,findReplaceableMating};'
].join('\n'), context);
const { validDate, dateAdd, matingValidation, hasBirthInMonth, findReplaceableMating } = context.api;

const herd = [
  { id: 'F001', sex: 'أنثى' },
  { id: 'M001', sex: 'ذكر' },
  { id: 'F002', sex: 'أنثى', archived: true },
  { id: 'M002', sex: 'ذكر', archived: true },
  { id: 'X001', sex: 'غير محدد' }
];

test('mating accepts an active female and an active male', () => {
  assert.equal(matingValidation('F001', 'M001', '2026-11-20', herd, []), '');
});

test('mating rejects missing, male, unknown-sex, and archived females', () => {
  for (const id of ['', 'M001', 'X001', 'F002']) {
    assert.notEqual(matingValidation(id, '', '2026-11-20', herd, []), '');
  }
});

test('mating rejects invalid, impossible, and future dates', () => {
  assert.notEqual(matingValidation('F001', '', '2026-02-30', herd, []), '');
  assert.notEqual(matingValidation('F001', '', '2999-01-01', herd, []), '');
  assert.equal(validDate('2024-02-29'), true);
  assert.equal(validDate('2026-02-29'), false);
});

test('mating rejects an invalid or archived selected male', () => {
  assert.notEqual(matingValidation('F001', '', '2026-11-20', herd, []), '');
  assert.notEqual(matingValidation('F001', 'X001', '2026-11-20', herd, []), '');
  assert.notEqual(matingValidation('F001', 'M002', '2026-11-20', herd, []), '');
});

test('a new mating is permitted and selects only a replaceable attempt after confirmation', () => {
  const open = { id: 'MAT1', female: 'F001', male: 'M001', date: '2026-11-01', done: false, outcome: 'حامل' };
  assert.equal(matingValidation('F001', 'M001', '2026-11-20', herd, [open]), '');
  assert.equal(findReplaceableMating('F001', [open]), open);
  const failed = { id: 'MAT2', female: 'F001', date: '2026-10-01', done: true, outcome: 'لم يحدث حمل' };
  assert.equal(findReplaceableMating('F001', [failed]), failed);
  const birth = { id: 'MAT3', female: 'F001', done: true, outcome: 'تمت الولادة', actualBirth: '2026-10-01', litterId: 'L1' };
  assert.equal(findReplaceableMating('F001', [birth]), null);
});

test('expected birth is calculated as 30 calendar days across month, year, and leap boundaries', () => {
  assert.equal(dateAdd('2026-11-20', 30), '2026-12-20');
  assert.equal(dateAdd('2026-12-15', 30), '2027-01-14');
  assert.equal(dateAdd('2024-02-01', 30), '2024-03-02');
  assert.throws(() => dateAdd('2026-02-30', 30));
});

test('mating form saves only the parents and mating dates', () => {
  const start = app.indexOf("$('matingForm').onsubmit=");
  const end = app.indexOf("$('matingFemale').addEventListener", start);
  const handler = app.slice(start, end);
  assert.match(handler, /matingValidation\(female,male,date,db\.rabbits,db\.matings\)/);
  assert.match(handler, /existing=findReplaceableMating\(female,db\.matings\)/);
  assert.match(handler, /هل أنت متأكد من استبدال تاريخ التزاوج القديم/);
  assert.match(handler, /db\.matings\.push\(\{id:uid\(\),female,male,date,due,done:false,outcome:'بانتظار الفحص',history:\[\]\}\)/);
  assert.doesNotMatch(handler, /femaleWeight|expectedLitterCount|recordMatingWeight/);
  assert.doesNotMatch(html, /matingWeight|matingLitterCount/);
  assert.match(html, /id="matingFemale"/);
  assert.match(html, /id="matingMale"/);
  assert.match(html, /id="matingDate"/);
  assert.match(html, /<label>تاريخ الولادة<input id="birthDate"/);
  assert.match(html, /<label>عدد الخلفة<input id="birthCount"/);
});

test('independent birth form validates date and count without a mating-date dependency', () => {
  const handler = app.split('\n').find(line => line.includes("$('birthForm').onsubmit=")) || '';
  assert.match(handler, /!validDate\(date\)\|\|date>today\(\)/);
  assert.match(handler, /!Number\.isInteger\(count\)\|\|count<1\|\|count>30/);
  assert.doesNotMatch(handler, /date<mating\.date|birthMating/);
  assert.match(html, /id="birthMother"/);
  assert.match(html, /id="birthDate"/);
  assert.match(html, /id="birthCount"/);
});
test('independent birth registration validates an active mother without requiring a mating', () => {
  const handler = app.split('\n').find(line => line.includes("$('birthForm').onsubmit=")) || '';
  assert.match(handler, /const motherId=\$\('birthMother'\)\.value/);
  assert.match(handler, /mother\.archived\|\|mother\.sex!=='أنثى'/);
  assert.doesNotMatch(handler, /birthMating|mating\.date/);
});
test('birth form reports success and resets only after a successful save', () => {
  const handler = app.split('\n').find(line => line.includes("$('birthForm').onsubmit=")) || '';
  assert.match(handler, /if\(!save\(\)\)return;alert\(/);
  assert.ok(handler.indexOf('if(!save())return;') < handler.indexOf("$('birthForm').reset()"));
});

test('independent birth registration creates litter and kits without changing mating records', () => {
  const handler = app.split('\n').find(line => line.includes("$('birthForm').onsubmit=")) || '';
  assert.match(handler, /db\.litters\.push\(litter\)/);
  assert.match(handler, /litter=\{id:litterId,mother:mother\.id,father:father\?\.id\|\|''/);
  assert.match(handler, /parentIds:father\?\{mother:mother\.id,father:father\.id\}:\{mother:mother\.id\}/);
  assert.match(handler, /mother\.birthHistory\.push\(\{date,count,litterId\}\)/);
  assert.doesNotMatch(handler, /db\.matings|mating\.done|mating\.actualBirth|matingId/);
});
test('birth screen selects an active mother independently and continues to show mating and litter histories', () => {
  const render = app.match(/function renderBirths\(\)\{[\s\S]*?\n\}/)?.[0] || '';
  assert.match(render, /activeRabbits\(\)\.filter\(r=>r\.sex==='أنثى'\)/);
  assert.match(render, /db\.litters\.slice\(\)\.reverse\(\)/);
  assert.match(render, /r\.parentIds\?\.mother/);
  assert.match(render, /r\.parentIds\?\.father/);
  assert.match(render, /data-kit-edit/);
  assert.match(app, /activePendingMatings\(\)\.filter/);
});
test('actual birth date editor updates only the litter, mother history, and individual kits', () => {
  assert.match(html, /id="dateEditDialog"/);
  assert.match(app, /data-litter-date-edit/);
  const openMating=app.match(/function openMatingDateEditor\(matingId\)\{[\s\S]*?\n\}/)?.[0]||'';
  const openBirth=app.match(/function openLitterDateEditor\(litterId\)\{[\s\S]*?\n\}/)?.[0]||'';
  const applyBirth=app.match(/function applyLitterBirthDate\(l,date\)\{[\s\S]*?\n\}/)?.[0]||'';
  assert.match(openMating, /type:'mating'/);
  assert.doesNotMatch(openMating, /db\.litters|type:'birth'/);
  assert.match(openBirth, /type:'birth',litterId:l\.id,date:l\.date/);
  assert.doesNotMatch(openBirth, /db\.matings|matingId/);
  assert.match(applyBirth, /hasBirthInMonth\(l\.mother,date,db\.litters,db\.rabbits,l\.id,l\.date\)/);
  assert.match(applyBirth, /db\.rabbits\.filter\(r=>r\.litterId===l\.id\)\.forEach\(r=>r\.birth=date\)/);
  assert.doesNotMatch(applyBirth, /db\.matings|mating\.actualBirth|mating\.done/);
  assert.match(applyBirth, /mother\.lastBirth=/);
  assert.match(app, /تعديل تاريخ الولادة/);
});
test('editing litter count never deletes existing kit records', () => {
  const start=app.indexOf("$('litterList').addEventListener('click'");
  const end=app.indexOf("$('birthDate').value",start);
  const handler=app.slice(start,end);
  assert.match(handler, /const edit=e\.target\.closest\('\[data-litter-edit\]'\)/);
  assert.match(handler, /count<kits\.length/);
  assert.match(handler, /for\(let i=kits\.length;i<count;i\+\+\)/);
  assert.doesNotMatch(handler, /delete r\.litterId/);
});


test('birth form uses the concise requested label without the word actual',()=>{
  assert.ok(html.includes('id="birthDate"'));
  assert.ok(html.includes('تاريخ الولادة<input id="birthDate"'));
  assert.ok(html.includes('تسجيل الولادة وإنشاء سجلات الصغار'));
  assert.ok(!html.includes('تاريخ الولادة الفعلي'));
  assert.ok(!html.includes('تسجيل الولادة الفعلية'));
  assert.ok(!html.includes('سجل الولادات الفعلية'));
});

test('mating and birth remain in one breeding navigation section with independent workflows', () => {
  assert.match(html, /data-tab="breeding"/);
  assert.match(html, /id="breedingPanel"/);
  assert.match(html, /سجّل التزاوج وموعده المتوقع بشكل مستقل/);
  assert.match(html, /id="matingForm"/);
  assert.match(html, /id="birthForm"/);
  assert.ok(app.includes('function activateTab(name)'));
  assert.ok(app.includes("getElementById(String(name)+'Panel')"));
});
test('mating and independent birth have separate mother selectors in the same section', () => {
  const cardStart=html.indexOf('class="form-card breeding-combined-card"');
  const cardEnd=html.indexOf('</div>\n      <div id="matingList"',cardStart);
  assert.ok(cardStart>=0&&cardEnd>cardStart,'one combined breeding card exists');
  const card=html.slice(cardStart,cardEnd);
  assert.ok(card.includes('id="matingForm"')&&card.includes('id="birthForm"'));
  assert.ok(card.includes('id="matingFemale"')&&card.includes('id="matingMale"'));
  assert.ok(card.includes('id="birthMother"')&&card.includes('id="birthDate"')&&card.includes('id="birthCount"'));
  assert.ok(card.includes('id="birthNotes"'));
  assert.doesNotMatch(card,/birthMating/);
  assert.match(app,/activeRabbits\(\)\.filter\(r=>r\.sex==='أنثى'\)/);
});
test('latest serial display uses the highest number in the most recently used rabbit category', () => {
  const start=app.indexOf('const latestAssignedRabbitId=rabbits=>');
  const end=app.indexOf('\nfunction replaceRabbitId',start);
  const helper=start>=0&&end>start?app.slice(start,end):'';
  assert.ok(helper, 'latest assigned ID helper must exist');
  const context = {};
  vm.createContext(context);
  vm.runInContext(helper + ';this.latest=latestAssignedRabbitId', context);
  const rabbits = [
    {id:'M008',createdAt:'2026-12-01T10:00:00Z'},
    {id:'B12',createdAt:'2026-12-02T10:00:00Z'},
    {id:'F004',createdAt:'2026-11-20T10:00:00Z',idAssignedAt:'2026-12-03T10:00:00Z'}
  ];
  assert.equal(context.latest(rabbits), 'F4');
  assert.match(app, /r\.id=nextId;r\.idAssignedAt=new Date\(\)\.toISOString\(\)/);
  assert.match(app, /currentPrefix!==desiredPrefix/);
  assert.match(app, /findPreviousRabbitIdForPrefix\(r,desiredPrefix\)/);
});

test('manual and voice births allow an optional father without touching mating records', () => {
  const handler = app.split('\n').find(line => line.includes("$('birthForm').onsubmit=")) || '';
  assert.match(handler, /fatherId=\$\('birthFather'\)\.value/);
  assert.match(handler, /if\(fatherId&&/);
  assert.doesNotMatch(handler, /mating/);
  const start = app.indexOf('function handleVoiceBirthCommand(transcript)');
  const end = app.indexOf('function parseVoiceFinanceCommand(transcript)', start);
  const voiceHandler = app.slice(start, end);
  assert.doesNotMatch(voiceHandler, /db\.matings|matingId|mating\.done|actualBirth/);
});
test('rabbit birth date accepts ISO and Arabic/localized calendar input on add and edit', () => {
  const helper = app.match(/^const normalizeDateInput=.*;$/m)?.[0];
  assert.ok(helper, 'date input normalizer must exist');
  const context = {};
  vm.createContext(context);
  const validDateHelper = app.match(/^const validDate=.*;$/m)?.[0];
  assert.ok(validDateHelper, 'date validator must exist');
  vm.runInContext(validDateHelper + '\n' + helper + ';this.normalize=normalizeDateInput', context);
  assert.equal(context.normalize('2026-12-03'), '2026-12-03');
  assert.equal(context.normalize('03/12/2026'), '2026-12-03');
  assert.equal(context.normalize('٠٣/١٢/٢٠٢٦'), '2026-12-03');
  assert.equal(context.normalize('2026/12/3'), '2026-12-03');
  const handler = app.split('\n').find(line => line.includes("$('rabbitForm').onsubmit=")) || '';
  assert.ok(handler.includes("birth:normalizeDateInput(birthInput.value)"));
  assert.ok(handler.includes('if(data.birth&&(!validDate(data.birth)||data.birth>today()))'));
});


test('weight history is independent from mating and birth while cage stays in the rabbit record', () => {
  assert.match(app, /function latestRabbitWeight\(r\)/);
  assert.match(app, /function rabbitWeightLabel\(r\)/);
  const render = app.split('\n').find(line => line.includes("$('matingList').innerHTML=")) || '';
  const births = app.split('\n').find(line => line.includes("$('litterList').innerHTML=")) || '';
  assert.doesNotMatch(render, /rabbitWeightLabel/);
  assert.doesNotMatch(births, /rabbitWeightLabel/);
  const kits = app.split('\n').find(line => line.includes("$('kitList').innerHTML=")) || '';
  assert.match(kits, /r\.cage\|\|'—'/);
  assert.match(kits, /rabbitWeightLabel\(r\)/);
  const matingSave = app.split('\n').find(line => line.includes("$('matingForm').onsubmit=")) || '';
  assert.doesNotMatch(matingSave, /weights\s*:/);
  const birthSave = app.split('\n').find(line => line.includes("$('birthForm').onsubmit=")) || '';
  assert.match(birthSave, /cage:mother\.cage\|\|''/);
  assert.match(birthSave, /weights:\[\]/);
  assert.match(app, /r\.cageHistory\.push\(\{from:r\.cage\|\|'',to:next,date\}\)/);
  assert.match(app, /r\.cage=next/);
  assert.ok(app.includes("const cageNumber=x.cage||'—'"));
  assert.ok(app.includes('القفص ${esc(cageNumber)}'));
});


test('one female cannot have two recorded births in the same calendar month', () => {
  const litters = [{id:'L1',mother:'F001',date:'2026-11-22'}];
  const rabbits = [{id:'F001',sex:'أنثى',birthHistory:[{date:'2026-11-22',count:6,litterId:'L1'}]}];
  assert.equal(hasBirthInMonth('F001','2026-11-29',litters,rabbits), true);
  assert.equal(hasBirthInMonth('F002','2026-11-29',litters,rabbits), false);
  assert.equal(hasBirthInMonth('F001','2026-12-01',litters,rabbits), false);
  assert.equal(hasBirthInMonth('F001','2026-11-22',litters,rabbits,'L1','2026-11-22'), false);
  assert.equal(hasBirthInMonth('F001','2026-11-29',[{id:'L1',mother:'F001',date:'2026-11-22'}],rabbits,'L1','2026-11-22'), false);
});

test('mating form does not capture weight or expected litter count', () => {
  assert.doesNotMatch(html, /id="matingWeight"|id="matingLitterCount"/);
  const start = app.indexOf("$('matingForm').onsubmit=");
  const end = app.indexOf("$('matingFemale').addEventListener", start);
  const handler = app.slice(start, end);
  assert.doesNotMatch(handler, /femaleWeight|expectedLitterCount|recordMatingWeight/);
});




test('cancelling an upcoming birth cancels only its pending mating and preserves recorded births', () => {
  const helper=app.match(/function cancelPendingBirthForNoPregnancy\(matingId,matings=db\.matings,litters=db\.litters,date=today\(\)\)\{[\s\S]*?\n\}/)?.[0]||'';
  assert.ok(helper,'cancellation helper exists');
  const context={};vm.createContext(context);
  vm.runInContext(helper+';this.cancel=cancelPendingBirthForNoPregnancy',context);
  const matings=[{id:'M1',due:'2026-12-30'},{id:'M2',done:true},{id:'M3',litterId:'L3',actualBirth:'2026-12-20'}];
  const litters=[{id:'L3',matingId:'M3'}];
  assert.equal(context.cancel('M1',matings,litters,'2026-12-23'),true);
  assert.equal(matings[0].done,true);
  assert.equal(matings[0].outcome,'لم يحدث حمل');
  assert.equal(matings[0].cancelledAt,'2026-12-23');
  assert.equal(context.cancel('M2',matings,litters,'2026-12-23'),false);
  assert.equal(context.cancel('M3',matings,litters,'2026-12-23'),false);
  assert.equal(litters.length,1);
  assert.equal(matings.length,3);
  const handler=app.split('\\n').find(line=>line.includes("$('matingList').onclick="))||'';
  assert.match(handler,/cancelPendingBirthForNoPregnancy\(id\)/);
  assert.match(handler,/التزاوج المرتبط به/);
  assert.doesNotMatch(handler,/upcomingBirthRemovedAt/);
});

test('mating is used only for upcoming birth dates; actual birth remains independent', () => {
  const openMating=app.match(/function openMatingDateEditor\(matingId\)\{[\s\S]*?\n\}/)?.[0]||'';
  const openBirth=app.match(/function openLitterDateEditor\(litterId\)\{[\s\S]*?\n\}/)?.[0]||'';
  const update=app.match(/function applyLitterBirthDate\(l,date\)\{[\s\S]*?\n\}/)?.[0]||'';
  assert.match(openMating, /type:'mating'/);
  assert.doesNotMatch(openMating, /db\.litters|type:'birth'/);
  assert.match(openBirth, /type:'birth',litterId:l\.id,date:l\.date/);
  assert.doesNotMatch(openBirth, /db\.matings|matingId/);
  assert.doesNotMatch(update, /db\.matings|mating\.actualBirth|mating\.done/);
  assert.match(update, /l\.date=date/);
});

test('mating date editor changes only mating date; actual birth is separate', () => {
  const openMating=app.match(/function openMatingDateEditor\(matingId\)\{[\s\S]*?\n\}/)?.[0]||'';
  const openBirth=app.match(/function openLitterDateEditor\(litterId\)\{[\s\S]*?\n\}/)?.[0]||'';
  const applyBirth=app.match(/function applyLitterBirthDate\(l,date\)\{[\s\S]*?\n\}/)?.[0]||'';
  assert.match(openMating, /type:'mating'/);
  assert.doesNotMatch(openMating, /db\.litters|type:'birth'/);
  assert.match(openBirth, /type:'birth',litterId:l\.id,date:l\.date/);
  assert.doesNotMatch(openBirth, /db\.matings|matingId/);
  assert.doesNotMatch(applyBirth, /db\.matings|mating\.actualBirth|mating\.done/);
  assert.match(applyBirth, /l\.date=date/);
});
