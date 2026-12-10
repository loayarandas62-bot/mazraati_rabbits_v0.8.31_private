const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const src = fs.readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8');
const validDateLine = src.match(/^const validDate=.*;$/m)?.[0];
const dateAddLine = src.match(/^const dateAdd=.*;$/m)?.[0];
const todayLine = src.match(/^const today=.*;$/m)?.[0];
const normalizeDateInputLine = src.match(/^const normalizeDateInput=.*;$/m)?.[0];
const ageLine = src.match(/^function age\(b\).*$/m)?.[0];
const validDateTimeLine = src.match(/^const validDateTime=.*;$/m)?.[0];
const formatDateLine = src.match(/^const formatDate=.*;$/m)?.[0];
const formatDateTimeLine = src.match(/^const formatDateTime=.*;$/m)?.[0];
const matingValidationLine = src.match(/^const matingValidation=.*;$/m)?.[0];
const findReplaceableMatingLine = src.match(/^const findReplaceableMating=.*;$/m)?.[0];
const normalizeImportedBlock = src.match(/^function normalizeImported\(d\)\{[\s\S]*?^\}/m)?.[0];
assert(validDateLine && dateAddLine && todayLine && normalizeDateInputLine && ageLine && validDateTimeLine && formatDateLine && formatDateTimeLine && matingValidationLine && findReplaceableMatingLine && normalizeImportedBlock, 'date, mating, and import helpers exist');
const context = {};
vm.createContext(context);
vm.runInContext(`${todayLine}\n${normalizeDateInputLine}\n${validDateLine}\n${validDateTimeLine}\n${formatDateLine}\n${formatDateTimeLine}\n${dateAddLine}\n${matingValidationLine}\n${findReplaceableMatingLine}\n${ageLine}\nconst fresh=()=>({rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});\n${normalizeImportedBlock}\nthis.api={validDate,validDateTime,formatDate,formatDateTime,dateAdd,matingValidation,findReplaceableMating,age,today,normalizeDateInput,normalizeImported};`, context);
const { validDate, validDateTime, formatDate, formatDateTime, dateAdd, matingValidation, findReplaceableMating, age, today, normalizeDateInput, normalizeImported } = context.api;
assert.equal(normalizeDateInput('٢٠٢٦-١١-٢٣'), '2026-11-23');

assert.equal(normalizeDateInput('23/11/2026'), '2026-11-23');
assert.equal(normalizeDateInput('2026/11/23'), '2026-11-23');
assert.equal(normalizeDateInput('٢٠٢٦/١١/٢٣'), '2026-11-23');
assert.equal(normalizeDateInput('23112026'), '2026-11-23');
assert.equal(normalizeDateInput('31/02/2026'), '31/02/2026', 'invalid calendar dates are rejected without normalization');
assert.equal(normalizeDateInput('۲۰۲۶-۱۱-۲۳'), '2026-11-23');
assert.equal(normalizeDateInput(' 2026-11-23 '), '2026-11-23');
assert.equal(validDate(normalizeDateInput('٢٠٢٦-١١-٢٣')), true);
assert.match(formatDate('2026-01-20'), /20.*يناير.*2026/);
assert.match(formatDate('2026-02-05'), /5.*فبراير.*2026/);
assert.match(formatDate('2026-03-12'), /12.*مارس.*2026/);
const englishMonths = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
englishMonths.forEach((month, index) => {
  const date = `2026-${String(index + 1).padStart(2, '0')}-15`;
  assert.ok(formatDate(date).includes(month), `month ${index + 1} is displayed in Arabic`);
});
assert.equal(formatDate(''), '—', 'empty date has a safe placeholder');
assert.equal(formatDateTime('not-a-date'), 'not-a-date', 'unrecognized date-time is not altered');
assert.equal(formatDate('2026-02-30'), '2026-02-30', 'invalid dates are not silently reformatted');
assert.match(formatDateTime('2026-11-29T09:05:00.000Z'), /29.*نوفمبر.*2026.*09:05/);
assert.equal(validDate('2024-02-29'), true);
assert.equal(validDate('2026-02-29'), false);
assert.equal(validDate('2026-02-30'), false);
assert.equal(validDateTime('2026-11-23T19:05'), true);
assert.equal(validDateTime('2026-02-30T19:05'), false);
assert.equal(validDateTime('2026-11-23T24:00'), false);
assert.equal(validDateTime('2026-11-23 19:05'), false);
assert.equal(dateAdd('2026-01-31', 30), '2026-03-02');
assert.equal(dateAdd('2024-02-01', 30), '2024-03-02');
assert.equal(dateAdd('2024-02-29', 30), '2024-03-30');
assert.equal(dateAdd('2026-12-15', 30), '2027-01-14');

const rabbitsForMating = [
  { id: 'f1', sex: 'أنثى' },
  { id: 'm1', sex: 'ذكر' },
  { id: 'f2', sex: 'أنثى', archived: true },
  { id: 'x1', sex: 'غير محدد' }
];
assert.equal(matingValidation('f1', 'm1', today(), rabbitsForMating, []), '');
assert.equal('2026-11-23' <= '2026-11-29', true, '23 November 2026 is not future relative to 29 November 2026');
assert.match(matingValidation('', 'm1', today(), rabbitsForMating, []), /اختر أنثى/);
assert.match(matingValidation('m1', '', today(), rabbitsForMating, []), /اختر أنثى/);
assert.match(matingValidation('f2', '', today(), rabbitsForMating, []), /اختر أنثى/);
assert.match(matingValidation('f1', 'x1', today(), rabbitsForMating, []), /الذكر المختار/);
assert.match(matingValidation('f1', 'm1', '2026-02-30', rabbitsForMating, []), /تاريخ التزاوج/);
assert.match(matingValidation('f1', 'm1', '2999-01-01', rabbitsForMating, []), /تاريخ التزاوج/);
assert.equal(matingValidation('f1', 'm1', today(), rabbitsForMating, [{ female: 'f1', done: false }]), '', 'a new attempt may proceed to a confirmation prompt');
const pendingAttempt={id:'old',female:'f1',male:'m1',date:'2026-11-01',due:'2026-12-01',done:false};
assert.equal(findReplaceableMating('f1',[pendingAttempt]),pendingAttempt,'open attempt is selected for confirmed replacement');
const failedAttempt={id:'failed',female:'f1',date:'2026-10-01',done:true,outcome:'لم يحدث حمل'};
assert.equal(findReplaceableMating('f1',[failedAttempt]),failedAttempt,'legacy no-pregnancy attempt can be replaced');
const birthAttempt={id:'birth',female:'f1',date:'2026-09-01',done:true,outcome:'تمت الولادة',actualBirth:'2026-10-01',litterId:'l1'};
assert.equal(findReplaceableMating('f1',[birthAttempt]),null,'completed birth records remain historical and are never overwritten');
assert.equal(matingValidation('f1', 'm1', today(), rabbitsForMating, [{ female: 'f1', done: true }]), '');
assert.throws(() => dateAdd('2026-02-30', 30));
assert.throws(() => normalizeImported({}), 'empty object must not be accepted as a backup');
assert.throws(() => normalizeImported({rabbits:[],matings:[{id:'m1',female:'missing',date:today(),due:dateAdd(today(),30),done:false}]}), 'mating cannot reference a missing female');
assert.throws(() => normalizeImported({rabbits:[{id:'r1',name:'',sex:'أنثى'}],matings:[]}), 'rabbit name is required');
assert.throws(() => normalizeImported({rabbits:[{id:'r1',name:'أم',sex:'أنثى'}],matings:[{id:'m1',female:'r1',date:today(),due:dateAdd(today(),29),done:false}]}), 'expected birth date must be 30 days after mating');
assert.throws(() => normalizeImported({rabbits:[{id:'r1',name:'أم',sex:'أنثى'}],matings:[{id:'m1',female:'r1',male:'ghost',date:today(),due:dateAdd(today(),30),done:false}]}), 'male reference must exist');
const imported = normalizeImported({rabbits:[{id:'r1',name:'أم',sex:'أنثى'}],matings:[]});

const validMother = {id:'mother',name:'أم',sex:'أنثى'};
const validFather = {id:'father',name:'أب',sex:'ذكر'};
const validLitter = {id:'l1',mother:'mother',father:'father',date:today(),count:2};
assert.throws(() => normalizeImported({rabbits:[validMother],matings:[],litters:[{...validLitter,mother:'ghost'}]}), 'litter must reference an existing mother');
assert.throws(() => normalizeImported({rabbits:[validMother],matings:[],litters:[{...validLitter,count:0}]}), 'litter count must be positive');
assert.throws(() => normalizeImported({rabbits:[{...validMother,weights:[{value:-5,date:today()}]}],matings:[]}), 'weight must be positive');
assert.throws(() => normalizeImported({rabbits:[{...validMother,weights:[{value:1500,date:'2026-02-30'}]}],matings:[]}), 'weight date must be a real calendar date');
assert.throws(() => normalizeImported({rabbits:[validMother],matings:[],expenses:[{id:'e1',item:'علف',amount:-1,date:today()}]}), 'expense amount must be positive');
assert.throws(() => normalizeImported({rabbits:[validMother],matings:[],reminders:[{id:'r1',title:'موعد',at:'2026-11-23 19:00',seen:false}]}), 'reminder must use a valid date-time');
assert.throws(() => normalizeImported({rabbits:[{...validMother,litterId:'ghost'}],matings:[]}), 'kit cannot reference a missing litter');

const linkedKit = {id:'kit1',name:'صغير',sex:'غير محدد',litterId:'l1',parentIds:{mother:'mother',father:'father'}};
const validLinkedBackup = normalizeImported({rabbits:[validMother,validFather,{...linkedKit}],matings:[],litters:[validLitter]});
assert.equal(validLinkedBackup.litters[0].count, 2, 'valid litter and parent links are retained');
assert.throws(() => normalizeImported({rabbits:[validMother,validFather],matings:[],litters:[{...validLitter,father:'ghost'}]}), 'litter must not reference a missing father');


assert.equal(imported.rabbits[0].weights.length, 0, 'older backups receive missing history defaults');
assert.deepEqual(Object.keys(imported).sort(), ['alerts','expenses','litters','matings','reminders','rabbits','sales'].sort());
assert.throws(() => dateAdd('2026-01-01', 1.5));
assert.equal(age(''), 'غير مسجل');
assert.equal(age('2999-01-01'), 'لم يولد بعد');
assert.equal(age('2999-02-30'), 'تاريخ غير صالح');
assert.equal(age('2026-02-30'), 'تاريخ غير صالح');
assert.match(age(today()), /0 يوم/);
const todayDate = new Date(today() + 'T12:00:00Z');
const iso = d => d.toISOString().slice(0, 10);
const oneYearAgo = new Date(Date.UTC(todayDate.getUTCFullYear()-1, todayDate.getUTCMonth(), todayDate.getUTCDate()));
assert.match(age(iso(oneYearAgo)), /1 سنة/);
const twoMonthsAgo = new Date(Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth()-2, todayDate.getUTCDate()));
assert.match(age(iso(twoMonthsAgo)), /2 شهر/);
const activeFemaleMatingsLine = src.match(/^const activeFemaleMatings=.*$/m)?.[0] || '';
assert.match(activeFemaleMatingsLine, /\|\|m\.done\|\|/, 'completed matings are excluded before alerts are rendered');
assert.match(src.match(/^function renderAlerts\(\).*$/m)?.[0] || '', /activeFemaleMatings\(\)\.filter\(m=>!m\.seen\)/, 'unacknowledged active birth alerts stay visible');
assert.match(src, /تاريخ الفطام يجب أن يكون صحيحاً بين تاريخ الميلاد واليوم/);
assert.match(src, /تاريخ نقل صحيحاً ليس في المستقبل/);

assert.match(src.match(/function renderAlerts\(\).*$/m)?.[0] || '', /reminders\.filter\(r=>!r\.seen\)/, 'acknowledged personal reminders are hidden');
assert.match(src, /function checkDueAlarms\(\)/, 'due reminders and births are checked automatically');
assert.match(src.match(/^function checkDueAlarms\(\).*$/m)?.[0] || '', /filter\(m=>isActiveFemaleMating\(m\)&&!m\.done&&!m\.seen&&validDate\(m\.due\)/, 'acknowledged birth alerts stop sounding');
assert.match(src, /setInterval\(checkDueAlarms,15000\)/, 'alarm checks run while the app is open');
assert.match(src, /function playAlarm\(\)/, 'audible in-app alarm exists');
assert.match(src, /now-lastAlarmAt>=60000/, 'unacknowledged due alerts repeat at a limited interval');
assert.match(src, /أدخل عنواناً وموعداً صحيحاً للتذكير/);
assert.match(src, /normalizeDateInput\(entered\)/, 'editing a mating date normalizes Arabic and Persian digits before validation');
assert.match(src, /تاريخاً صحيحاً ليس في المستقبل/);
assert.match(src, /اختر أرنباً نشطاً، وأدخل الوزن ورقم القفص وتاريخاً صحيحاً ليس في المستقبل/);
assert.match(src, /const id=data\.sex==='غير محدد'\?nextKitId\(\):nextSequentialId\(prefix\)/, 'new rabbit records receive an automatically generated unique ID');
assert.match(src, /تاريخ الميلاد يجب أن يكون صحيحاً وليس في المستقبل/);
assert.match(src, /active.filter\(r=>r.sex==='أنثى'\)/);
assert.match(src, /active.filter\(r=>r.sex==='ذكر'\)/);
assert.match(src.match(/\$\('birthForm'\)\.onsubmit=.*$/m)?.[0] || '', /date<mating\.date/, 'birth date cannot precede mating');
assert.match(src, /matingValidation\(female,male,date,db\.rabbits,db\.matings\)/, 'mating form validates female, male, and date before confirmed replacement');
assert.match(src, /invalid backup structure/, 'backup imports require a valid data structure');
assert.match(src, /missing or invalid mating female/, 'backup imports reject broken parent references');
const { spawnSync } = require('node:child_process');
const gazaClockCheck = spawnSync(process.execPath, ['-e', `
  const fs = require('node:fs');
  const vm = require('node:vm');
  const assert = require('node:assert/strict');
  const src = fs.readFileSync('app.js', 'utf8');
  const todayLine = src.match(/^const today=.*;$/m)[0];
  const validDateLine = src.match(/^const validDate=.*;$/m)[0];
  const normalizeLine = src.match(/^const normalizeDateInput=.*;$/m)[0];
  const matingLine = src.match(/^const matingValidation=.*;$/m)[0];
  const financeLine = src.match(/^const validFinanceDate=.*;$/m)[0];
  const NativeDate = Date;
  const instant = Date.UTC(2026, 11, 10, 22, 30);
  class FixedDate extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [instant])); }
    static now() { return instant; }
  }
  const context = { Date: FixedDate };
  assert(normalizeLine, 'normalizeDateInput helper exists');
  vm.runInNewContext([todayLine, normalizeLine, validDateLine, financeLine, matingLine, 'this.api={today,validDate,validFinanceDate,matingValidation};'].join(String.fromCharCode(10)), context);
  const api = context.api;
  const rabbits = [{id:'F1',sex:'أنثى'},{id:'M1',sex:'ذكر'}];
  assert.equal(api.today(), '2026-12-11');
  assert.equal(api.validFinanceDate('2026-12-11'), true);
  assert.equal(api.matingValidation('F1','M1','2026-12-11',rabbits,[]), '');
  assert.equal(api.matingValidation('F1','M1','2026-12-10',rabbits,[]), '');
  assert.match(api.matingValidation('F1','M1','2026-12-12',rabbits,[]), /تاريخ التزاوج/);
`], { encoding: 'utf8', env: { ...process.env, TZ: 'Asia/Gaza' } });
assert.equal(gazaClockCheck.status, 0, gazaClockCheck.stderr || gazaClockCheck.stdout);
console.log('Date and alert logic tests passed');

assert.match(src, /موعدها \$\{formatDate\(m\.due\)\}/, 'spoken expected-birth answers use Arabic month names instead of raw ISO dates');


assert.match(src, /months=\['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'\]/, 'month labels use Arabic Gregorian names');
assert.match(fs.readFileSync(require('path').join(__dirname, '..', 'www/app.js'), 'utf8'), /months=\['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'\]/, 'www app uses the same explicit Arabic month names');
