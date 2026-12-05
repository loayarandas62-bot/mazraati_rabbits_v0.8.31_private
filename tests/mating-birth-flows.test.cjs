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

test('mating form saves the parents and dates without a user-facing status workflow', () => {
  const handler = app.split('\n').find(line => line.includes("$('matingForm').onsubmit=")) || '';
  assert.match(handler, /matingValidation\(female,male,date,db\.rabbits,db\.matings\)/);
  assert.match(handler, /existing=findReplaceableMating\(female,db\.matings\)/);
  assert.match(handler, /هل أنت متأكد من استبدال تاريخ التزاوج القديم/);
  assert.match(handler, /existing\.history\.push/);
  assert.match(handler, /db\.matings\.push\(\{id:uid\(\),female,male,date,due,done:false,outcome:'بانتظار الفحص',history:\[\]\}\)/);
  assert.doesNotMatch(app, /data-mating-status|تحديث الحالة/);
  assert.match(html, /id="matingFemale"/);
  assert.match(html, /id="matingMale"/);
  assert.match(html, /id="matingDate"/);
});

test('birth form rejects invalid dates and counts outside 1..30', () => {
  const handler = app.split('\n').find(line => line.includes("$('birthForm').onsubmit=")) || '';
  assert.match(handler, /!validDate\(date\)\|\|date>today\(\)\|\|date<mating\.date/);
  assert.match(handler, /!Number\.isInteger\(count\)\|\|count<1\|\|count>30/);
  assert.match(html, /id="birthDate"/);
  assert.match(html, /id="birthCount"/);
});

test('birth registration rejects reused mating records and invalid or archived parents', () => {
  const handler = app.split('\n').find(line => line.includes("$('birthForm').onsubmit=")) || '';
  assert.match(handler, /mating\.done\|\|db\.litters\.some\(l=>l\.matingId===mating\.id/);
  assert.match(handler, /mother\.archived\|\|mother\.sex!=='أنثى'/);
  assert.match(handler, /father\.archived\|\|father\.sex!=='ذكر'/);
});

test('birth form reports success and resets only after a successful save', () => {
  const handler = app.split('\n').find(line => line.includes("$('birthForm').onsubmit=")) || '';
  assert.match(handler, /if\(!save\(\)\)return;alert\(/);
  assert.ok(handler.indexOf('if(!save())return;') < handler.indexOf("$('birthForm').reset()"));
});

test('recording a birth creates individual kits linked to the litter and both parents', () => {
  const handler = app.split('\n').find(line => line.includes("$('birthForm').onsubmit=")) || '';
  assert.match(handler, /db\.litters\.push\(litter\)/);
  assert.match(handler, /litterId,parentIds:\{mother:mating\.female,father:mating\.male\}/);
  assert.match(handler, /mating\.done=true/);
  assert.match(handler, /mating\.actualBirth=date/);
  assert.match(handler, /mother\.birthHistory\.push\(\{date,count,litterId\}\)/);
});

test('birth screen lists pending matings and displays litter and parent links', () => {
  const render = app.match(/function renderBirths\(\)\{[\s\S]*?\n\}/)?.[0] || '';
  assert.match(render, /db\.matings\.filter\(m=>!m\.done&&m\.female===selectedFemale\)/);
  assert.match(render, /db\.litters\.slice\(\)\.reverse\(\)/);
  assert.match(render, /r\.parentIds\?\.mother/);
  assert.match(render, /r\.parentIds\?\.father/);
  assert.match(render, /data-kit-edit/);
});

test('actual birth date editor synchronizes the litter, mating record, mother history, and individual kits', () => {
  assert.match(html, /id="dateEditDialog"/);
  assert.match(app, /data-litter-date-edit/);
  assert.match(app, /function openMatingDateEditor\(matingId\)/);
  assert.match(app, /function applyLitterBirthDate\(l,date\)/);
  assert.match(app, /hasBirthInMonth\(l\.mother,date,db\.litters,db\.rabbits,l\.id,l\.date\)/);
  assert.match(app, /db\.rabbits\.filter\(r=>r\.litterId===l\.id\)\.forEach\(r=>r\.birth=date\)/);
  assert.match(app, /mating\.actualBirth=date;mating\.done=true/);
  assert.match(app, /mother\.lastBirth=\(mother\.birthHistory\|\|\[\]\)\.map\(x=>x\.date\)\.filter\(validDate\)\.sort\(\)\.at\(-1\)\|\|null/);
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
  assert.ok(html.includes('تسجيل الولادة<input id="birthDate"'));
  assert.ok(html.includes('تسجيل الولادة وإنشاء سجلات الصغار'));
  assert.ok(!html.includes('تاريخ الولادة الفعلي'));
  assert.ok(!html.includes('تسجيل الولادة الفعلية'));
  assert.ok(!html.includes('سجل الولادات الفعلية'));
});

test('mating and birth share one combined breeding section in app navigation', () => {
  assert.match(html, /data-tab="breeding"/);
  assert.match(html, /id="breedingPanel"/);
  assert.match(html, /مسار واحد: سجّل التزاوج والموعد المتوقع/);
  assert.match(html, /id="matingForm"/);
  assert.match(html, /id="birthForm"/);
  assert.ok(app.includes('function activateTab(name)'));
  assert.ok(app.includes("getElementById(String(name)+'Panel')"));
});;

test('mating and birth fields share one card and the mother is selected only once', () => {
  const cardStart=html.indexOf('class="form-card breeding-combined-card"');
  const cardEnd=html.indexOf('</div>\n      <div id="matingList"',cardStart);
  assert.ok(cardStart>=0&&cardEnd>cardStart,'one combined breeding card exists');
  const card=html.slice(cardStart,cardEnd);
  assert.ok(card.includes('id="matingForm"')&&card.includes('id="birthForm"'));
  assert.ok(card.includes('id="matingFemale"')&&card.includes('id="matingMale"'));
  assert.ok(card.includes('id="matingDate"')&&card.includes('id="birthDate"')&&card.includes('id="birthCount"'));
  assert.match(card,/id="birthMating"[^>]*hidden/);
  assert.match(card,/label>تسجيل الولادة<input/);
  assert.ok(card.indexOf('id="matingFemale"') < card.indexOf('id="matingMale"'));
  assert.ok(card.indexOf('id="birthDate"') < card.indexOf('id="birthCount"'));
  assert.doesNotMatch(card,/الولادة الفعلية|سجل التزاوج \/ الأم/);
  assert.match(app,/db\.matings\.filter\(m=>!m\.done&&m\.female===selectedFemale\)/);
});
test('latest serial display uses the highest global number across all rabbit types', () => {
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
  assert.equal(context.latest(rabbits), 'F012');
  assert.match(app, /r\.id=nextId;r\.idAssignedAt=new Date\(\)\.toISOString\(\)/);
  assert.match(app, /currentPrefix==='B'\|\|currentPrefix!==desiredPrefix/);
});

test('birth registration requires a valid active father and never creates an unlinked litter', () => {
  assert.match(app, /if\(!mother\|\|mother\.archived\|\|mother\.sex!=='أنثى'\|\|!mating\.male\|\|!father\|\|father\.archived\|\|father\.sex!=='ذكر'\)/);
  const start = app.indexOf('function handleVoiceBirthCommand(transcript)');
  const end = app.indexOf('function parseVoiceFinanceCommand(transcript)', start);
  const voiceHandler = app.slice(start, end);
  assert.match(voiceHandler, /if\(!father\|\|father\.archived\|\|father\.sex!=='ذكر'\)/);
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
  assert.ok(handler.includes("birth:normalizeDateInput($('rabbitBirth').value)"));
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
  assert.match(app, /القفص الحالي: \$\{esc\(x\.rabbit\.archived\?/);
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

test('female birth history search merges litter and legacy records without duplicates', () => {
  const helperStart = app.indexOf('function femaleBirthRecords(');
  const helperEnd = app.indexOf('\nfunction renderBirths()', helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, 'femaleBirthRecords helper exists');
  const helper = app.slice(helperStart, helperEnd);
  const valid = app.match(/^const validDate=.*;$/m)?.[0];
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext([valid, helper, 'this.records=femaleBirthRecords;'].join('\n'), sandbox);
  const rabbits = [{id:'F001',sex:'أنثى',birthHistory:[
    {date:'2026-10-10',count:5,litterId:'L1'},
    {date:'2026-11-20',count:4},
    {date:'2026-12-01',count:6,litterId:'L3'}
  ]}];
  const litters = [
    {id:'L1',mother:'F001',date:'2026-10-10',count:5},
    {id:'L3',mother:'F001',date:'2026-12-01',count:6},
    {id:'L4',mother:'F002',date:'2026-11-01',count:3}
  ];
  const records = sandbox.records('F001',litters,rabbits);
  assert.equal(records.length,3);
  assert.deepEqual(Array.from(records, x=>x.date),['2026-10-10','2026-11-20','2026-12-01']);
  assert.equal(records.reduce((sum,x)=>sum+x.count,0),15);
});

test('female birth history search UI supports optional date range and Arabic labels', () => {
  assert.match(html,/id="birthHistoryFemale"/);
  assert.match(html,/id="birthHistoryFrom"/);
  assert.match(html,/id="birthHistoryTo"/);
  assert.match(html,/id="birthHistorySearch"/);
  assert.match(html,/id="birthHistoryResult"/);
  assert.match(app,/عدد مرات الولادة/);
  assert.match(app,/كامل الفترة المسجلة/);
});
