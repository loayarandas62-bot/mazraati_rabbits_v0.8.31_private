const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const start = app.indexOf('function normalizeImported(d)');
const end = app.indexOf('\nfunction age(', start);
assert.ok(start >= 0 && end > start, 'app import validator is present');
const context = {
  fresh: () => ({ rabbits: [], matings: [], litters: [], reminders: [], alerts: [], expenses: [], sales: [] }),
  validDate: value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && (() => { const [y,m,d]=value.split('-').map(Number); const x=new Date(Date.UTC(y,m-1,d)); return x.getUTCFullYear()===y && x.getUTCMonth()===m-1 && x.getUTCDate()===d; })(),
  validDateTime: value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value),
  dateAdd: (date, days) => { const [y,m,d]=date.split('-').map(Number); const x=new Date(Date.UTC(y,m-1,d)); x.setUTCDate(x.getUTCDate()+days); return `${x.getUTCFullYear()}-${String(x.getUTCMonth()+1).padStart(2,'0')}-${String(x.getUTCDate()).padStart(2,'0')}`; }
};
vm.createContext(context);
vm.runInContext(app.slice(start, end) + '\nthis.validateImport = normalizeImported;', context);
function herd100() {
  const rabbits = [];
  for (let i=1;i<=20;i++) rabbits.push({id:`M${String(i).padStart(3,'0')}`,name:`ذكر ${i}`,sex:'ذكر',status:'سليم',breed:'بلدي',cage:`C${String((i-1)%10+1).padStart(3,'0')}`,birth:'2025-01-10'});
  for (let i=1;i<=30;i++) rabbits.push({id:`F${String(i).padStart(3,'0')}`,name:`أنثى ${i}`,sex:'أنثى',status:i%7===0?'مريض':'سليم',breed:'بلدي',cage:`C${String((i-1)%10+1).padStart(3,'0')}`,birth:'2025-02-10',birthHistory:[]});
  const matings=[], litters=[]; let nextMaleKit=20,nextFemaleKit=30;
  for (let i=1;i<=10;i++) {
    const motherId=`F${String(i).padStart(3,'0')}`, fatherId=`M${String(i).padStart(3,'0')}`, date='2026-09-01', matingId=`MAT${String(i).padStart(3,'0')}`, litterId=`L${String(i).padStart(3,'0')}`;
    matings.push({id:matingId,female:motherId,male:fatherId,date,due:'2026-10-01',done:true,outcome:'تمت الولادة',actualBirth:'2026-10-01'});
    litters.push({id:litterId,date:'2026-10-01',count:5,mother:motherId,father:fatherId,matingId});
    const mother=rabbits.find(r=>r.id===motherId); mother.birthHistory.push({date:'2026-10-01',count:5});
    for(let k=1;k<=5;k++){const sex=k%2?'ذكر':'أنثى',id=sex==='ذكر'?`M${String(++nextMaleKit).padStart(3,'0')}`:`F${String(++nextFemaleKit).padStart(3,'0')}`;rabbits.push({id,name:`مولود ${i}-${k}`,sex,status:'سليم',breed:'بلدي',cage:`C${String((i-1)%10+1).padStart(3,'0')}`,birth:'2026-10-01',litterId,parentIds:{mother:motherId,father:fatherId}});}
  }
  return {rabbits,matings,litters,reminders:[],alerts:[],expenses:[],sales:[]};
}
test('validates a 100-rabbit herd with males, females, kits, parentage, mating and litter links', () => {
  const data=herd100();
  assert.equal(data.rabbits.length,100);
  assert.equal(data.rabbits.filter(r=>r.sex==='ذكر').length,50);
  assert.equal(data.rabbits.filter(r=>r.sex==='أنثى').length,50);
  const validated=context.validateImport(data);
  assert.equal(validated.rabbits.length,100);
  assert.equal(validated.matings.length,10);
  assert.equal(validated.litters.length,10);
  assert.equal(validated.rabbits.filter(r=>r.litterId).length,50);
  for(const kit of validated.rabbits.filter(r=>r.litterId)) {
    assert.ok(validated.rabbits.some(r=>r.id===kit.parentIds.mother && r.sex==='أنثى'));
    assert.ok(validated.rabbits.some(r=>r.id===kit.parentIds.father && r.sex==='ذكر'));
    assert.ok(validated.litters.some(l=>l.id===kit.litterId));
  }
});
test('rejects a 100-rabbit herd with a missing parent reference', () => {
  const data=herd100(); data.rabbits[50].parentIds.mother='MISSING';
  assert.throws(()=>context.validateImport(data), /missing kit mother/);
});
test('rejects duplicate rabbit identifiers in a large herd', () => {
  const data=herd100(); data.rabbits[99].id=data.rabbits[0].id;
  assert.throws(()=>context.validateImport(data), /duplicate rabbit id/);
});

test('validates the real 100-rabbit JSON fixture through the same import validator used by the app', () => {
  const fixturePath = path.join(__dirname, '..', 'test-data', 'herd-100-demo.json');
  const source = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
  const validated = context.validateImport(source);
  assert.equal(validated.rabbits.length, 100);
  assert.equal(validated.rabbits.filter(r => !r.litterId && r.sex === 'ذكر').length, 25);
  assert.equal(validated.rabbits.filter(r => !r.litterId && r.sex === 'أنثى').length, 25);
  assert.equal(validated.rabbits.filter(r => r.litterId).length, 50);
  assert.equal(validated.matings.length, 10);
  assert.equal(validated.litters.length, 10);
  assert.equal(validated.rabbits.filter(r => r.status === 'مريض').length, 3);
  assert.equal(validated.expenses.length, 1);
  assert.equal(validated.sales.length, 1);
  for (const kit of validated.rabbits.filter(r => r.litterId)) {
    assert.ok(validated.rabbits.some(r => r.id === kit.parentIds.mother && r.sex === 'أنثى'));
    assert.ok(validated.rabbits.some(r => r.id === kit.parentIds.father && r.sex === 'ذكر'));
    assert.ok(validated.litters.some(l => l.id === kit.litterId));
  }
});


test('validates the 50-rabbit in-app demo fixture and all parent, mating, litter and finance links', () => {
  const fixturePath = path.join(__dirname, '..', 'test-data', 'herd-50-demo.json');
  const source = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
  const validated = context.validateImport(source);
  assert.equal(validated.rabbits.length, 50);
  assert.equal(validated.rabbits.filter(r => !r.litterId && r.sex === 'ذكر').length, 10);
  assert.equal(validated.rabbits.filter(r => !r.litterId && r.sex === 'أنثى').length, 10);
  assert.equal(validated.rabbits.filter(r => r.litterId).length, 30);
  assert.equal(validated.matings.length, 11);
  assert.equal(validated.litters.length, 6);
  assert.equal(validated.matings.filter(m => !m.done && m.outcome === 'حامل').length, 3);
  assert.equal(validated.matings.filter(m => !m.done && m.outcome === 'بانتظار الفحص').length, 1);
  assert.equal(validated.matings.filter(m => m.done && m.outcome === 'لم يحدث حمل').length, 1);
  assert.equal(validated.expenses.length, 8);
  assert.equal(validated.sales.length, 9);
  assert.ok(validated.sales.every(s=>s.rabbitIds.length===1));
  assert.equal(new Set(validated.rabbits.map(r => r.cageBeforeArchive||r.cage)).size, 10);
  const kits=validated.rabbits.filter(r=>r.litterId);
  assert.deepEqual(kits.map(r=>r.id),Array.from({length:30},(_,i)=>`B${i+1}`));
  assert.ok(kits.every(r=>r.sex==='غير محدد'));
  assert.equal(validated.rabbits.filter(r=>r.archived).length,9);
  for(const sale of validated.sales) for(const id of sale.rabbitIds) assert.equal(validated.rabbits.find(r=>r.id===id).archiveSaleId,sale.id);
  for (const kit of validated.rabbits.filter(r => r.litterId)) {
    assert.ok(validated.rabbits.some(r => r.id === kit.parentIds.mother && r.sex === 'أنثى'));
    assert.ok(validated.rabbits.some(r => r.id === kit.parentIds.father && r.sex === 'ذكر'));
    assert.ok(validated.litters.some(l => l.id === kit.litterId));
  }
  for (const mating of validated.matings.filter(m => !m.done)) { const [y,mo,day]=mating.date.split('-').map(Number); const due=new Date(Date.UTC(y,mo-1,day+30)); assert.equal(mating.due, `${due.getUTCFullYear()}-${String(due.getUTCMonth()+1).padStart(2,'0')}-${String(due.getUTCDate()).padStart(2,'0')}`); }
});

test('50-rabbit demo data keeps all records in an independent test fixture', () => {
  const demo = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test-data', 'herd-50-demo.json'), 'utf8'));
  assert.equal(demo.rabbits.length, 50);
  assert.equal(new Set(demo.rabbits.map(r => r.id)).size, 50);
  assert.equal(demo.matings.length, 11);
  assert.equal(demo.litters.length, 6);
  assert.equal(demo.expenses.length, 8);
  assert.equal(demo.sales.length, 9);
  assert.ok(demo.rabbits.every(r => String(r.notes || '').includes('تجريبية')));
});
