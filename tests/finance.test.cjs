const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');

function financeHarness() {
  const values = {
    financeFrom:{value:'2026-10-01'}, financeTo:{value:'2026-10-31'},
    allNetTotal:{textContent:''}, allSalesTotal:{textContent:''}, allExpensesTotal:{textContent:''}, incomeTotal:{textContent:''}, expenseTotal:{textContent:''}, netTotal:{textContent:''}, financeList:{innerHTML:''}, customerSalesList:{innerHTML:''}, financeAudit:{textContent:'',hidden:true},
    financeAmount:{value:'100'}, financeDate:{value:'2026-10-15'}, financeNotes:{value:'اختبار'}, financeType:{value:'expense'}
  };
  const db = {sales:[], expenses:[]}; let saves=0, alerts=[];
  const sandbox = {db, $:id=>values[id], today:()=> '2026-11-29', validDate:s=>/^\d{4}-\d{2}-\d{2}$/.test(s),
    formatDate:s=>s, esc:s=>String(s), uid:()=>`id-${saves+1}`, save:()=>{saves++;return true}, alert:m=>alerts.push(m), Number, Date};
  const ledger = app.slice(app.indexOf('function financeLedger('), app.indexOf('\n}', app.indexOf('function financeLedger(')) + 2);
  const totals = app.slice(app.indexOf('function financeTotals('), app.indexOf('\n}', app.indexOf('function financeTotals(')) + 2);
  const audit = app.slice(app.indexOf('function financeAudit('), app.indexOf('\n}', app.indexOf('function financeAudit(')) + 2);
  const render = app.slice(app.indexOf('function renderFinance('), app.indexOf('\n}', app.indexOf('function renderFinance(')) + 2);
  const calculate = app.slice(app.indexOf('function calculateFinancePeriod('), app.indexOf('\n}', app.indexOf('function calculateFinancePeriod(')) + 2);
  assert.ok(totals.startsWith('function financeTotals('), 'financeTotals exists');
  assert.ok(render.startsWith('function renderFinance('), 'renderFinance exists');
  assert.ok(calculate.startsWith('function calculateFinancePeriod('), 'calculateFinancePeriod exists');
  sandbox.normalizeDateInput=s=>String(s??''); sandbox.setDateFieldValue=(el,value)=>{el.value=value};
  vm.runInNewContext(`${ledger}; ${totals}; ${audit}; this.financeLedger=financeLedger; this.financeTotals=financeTotals; this.financeAudit=financeAudit; ${render}; this.renderFinance=renderFinance; ${calculate}; this.calculateFinancePeriod=calculateFinancePeriod;`, sandbox);
  return {values,db,sandbox,submit:()=>{},get saves(){return saves},alerts};
}

test('finance period totals sales, expenses and net, and renders dated entries',()=>{
 const h=financeHarness(); h.db.sales.push({id:'s1',item:'بيع أرانب',amount:400,date:'2026-10-10'}); h.db.expenses.push({id:'e1',item:'علف',amount:100,date:'2026-10-15'}); h.sandbox.renderFinance();
 assert.equal(h.values.incomeTotal.textContent,'400.00'); assert.equal(h.values.expenseTotal.textContent,'100.00'); assert.equal(h.values.netTotal.textContent,'300.00'); assert.equal(h.values.allNetTotal.textContent,'300.00');
 assert.match(h.values.financeList.innerHTML,/بيع أرانب/); assert.match(h.values.financeList.innerHTML,/علف/);
});

test('purchased rabbits are recorded as expenses and reduce the financial net',()=>{
 const h=financeHarness();
 h.db.expenses.push({id:'purchase-1',kind:'purchase',item:'شراء أرنب: F2',rabbitId:'F2',rabbitIds:['F2'],amount:150,date:'2026-10-15'});
 h.sandbox.renderFinance();
 assert.equal(h.values.expenseTotal.textContent,'150.00');
 assert.equal(h.values.netTotal.textContent,'-150.00');
 assert.equal(h.values.allExpensesTotal.textContent,'150.00');
 assert.equal(h.values.allNetTotal.textContent,'-150.00');
 assert.match(h.values.financeList.innerHTML,/شراء أرنب: F2/);
 assert.match(h.values.financeList.innerHTML,/−150\.00/);
});
test('finance period excludes entries outside selected dates and rejects reversed periods',()=>{
 const h=financeHarness(); h.db.sales.push({id:'s1',item:'أكتوبر',amount:400,date:'2026-10-10'},{id:'s2',item:'نوفمبر',amount:700,date:'2026-11-01'}); h.values.financeTo.value='2026-10-31'; h.sandbox.renderFinance(); assert.equal(h.values.incomeTotal.textContent,'400.00');
 h.values.financeFrom.value='2026-11-02'; h.values.financeTo.value='2026-11-01'; h.sandbox.renderFinance(); assert.equal(h.values.netTotal.textContent,'تحقق من الفترة');
});

test('finance form has no item field and validates amount plus normalized non-future date',()=>{
 assert.ok(app.includes("const validFinanceDate=value=>"));
 assert.ok(app.includes("date:normalizeDateInput($('financeDate').value)"));
 assert.ok(app.includes("if(!Number.isFinite(item.amount)||item.amount<=0||!validFinanceDate(item.date))"));
 assert.doesNotMatch(app,/financeItem|financeItemLabel|financeEditItem/);
 const html=fs.readFileSync('index.html','utf8');
 assert.doesNotMatch(html,/financeItem|financeEditItem|>البند</);
 assert.match(app,/const ids=parseIds\(\$\('saleRabbitIds'\)\.value\)/);
 assert.match(app,/new Set\(ids\)\.size!==ids\.length/);
 assert.match(html,/id="saleRabbitIds"/);
 assert.match(html,/id="purchaseRabbitSex"/);
 assert.match(html,/id="purchaseRabbitIdPreview"[^>]*readonly/);
 assert.match(app,/item\.rabbitIds=canonicalIds;db\.sales\.push\(item\)/);
 assert.match(app,/db\.rabbits\.push\(\{id,syncId:createSafeRabbitSyncId\(\),name:id,sex,status:'سليم'/);
});

test('finance tab button opens the finance panel and is wired to tab navigation',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/<button class="tab" data-tab="finance">المال والإنتاج<\/button>/);
 assert.match(html,/<section id="financePanel" class="panel hidden">/);
 assert.match(app,/document\.querySelectorAll\('\.tab'\)\.forEach\(b=>b\.onclick=\(\)=>activateTab\(b\.dataset\.tab\)\)/);
 assert.match(html,/<section id="homePanel" class="summary-grid"/);
 assert.match(app,/function activateTab\(name\)[\s\S]*?const isHome=String\(name\)==='home'[\s\S]*?panel!==target/);
});


test('all-time net remains independent of the selected period',()=>{
 const h=financeHarness();
 h.db.sales.push({id:'s1',item:'بيع أكتوبر',amount:400,date:'2026-10-10'},{id:'s2',item:'بيع نوفمبر',amount:700,date:'2026-11-10'},{id:'s3',item:'بيع مستقبلي',amount:999,date:'2026-12-01'});
 h.db.expenses.push({id:'e1',item:'علف أكتوبر',amount:100,date:'2026-10-15'},{id:'e2',item:'علف نوفمبر',amount:250,date:'2026-11-15'},{id:'e3',item:'مصروف مستقبلي',amount:888,date:'2026-12-01'});
 h.values.financeFrom.value='2026-11-01';h.values.financeTo.value='2026-11-30';h.sandbox.renderFinance();
 assert.equal(h.values.allNetTotal.textContent,'750.00');
 assert.equal(h.values.netTotal.textContent,'450.00');
 assert.equal(h.values.incomeTotal.textContent,'700.00');
 assert.equal(h.values.expenseTotal.textContent,'250.00');
});

test('finance totals exclude future entries even when the selected range extends into the future',()=>{
 const h=financeHarness();
 h.db.sales.push({id:'s1',amount:700,date:'2026-11-10'},{id:'future',amount:999,date:'2026-12-01'});
 h.db.expenses.push({id:'e1',amount:250,date:'2026-11-15'},{id:'future-e',amount:888,date:'2026-12-01'});
 h.values.financeFrom.value='2026-11-01';h.values.financeTo.value='2026-12-31';h.sandbox.renderFinance();
 assert.equal(h.values.incomeTotal.textContent,'700.00');assert.equal(h.values.expenseTotal.textContent,'250.00');
 assert.equal(h.values.netTotal.textContent,'450.00');assert.equal(h.values.allNetTotal.textContent,'450.00');
});
test('finance totals round each movement to cents before calculating net',()=>{
 const h=financeHarness();
 h.db.sales.push({id:'s1',amount:0.1,date:'2026-10-10'},{id:'s2',amount:0.2,date:'2026-10-11'});
 h.db.expenses.push({id:'e1',amount:0.1,date:'2026-10-12'});
 h.sandbox.renderFinance();
 assert.equal(h.values.incomeTotal.textContent,'0.30');assert.equal(h.values.expenseTotal.textContent,'0.10');assert.equal(h.values.netTotal.textContent,'0.20');
});
test('sale of 108 adds once to all-time net while the selected period remains separate',()=>{
 const h=financeHarness();
 h.db.sales.push({id:'s1',item:'مبيعات سابقة',amount:702,date:'2026-10-10'});
 h.db.expenses.push({id:'e1',item:'مصاريف سابقة',amount:300,date:'2026-10-12'});
 h.sandbox.renderFinance();
 assert.equal(h.values.allNetTotal.textContent,'402.00');
 h.db.sales.push({id:'s2',item:'بيع أرنب',amount:108,date:'2026-11-12'});
 h.values.financeFrom.value='2026-11-09';
 h.values.financeTo.value='2026-11-15';
 h.sandbox.renderFinance();
 assert.equal(h.values.allNetTotal.textContent,'510.00');
 assert.equal(h.values.incomeTotal.textContent,'108.00');
 assert.equal(h.values.expenseTotal.textContent,'0.00');
 assert.equal(h.values.netTotal.textContent,'108.00');
 h.values.financeFrom.value='2026-10-09';
 h.values.financeTo.value='2026-10-15';
 h.sandbox.renderFinance();
 assert.equal(h.values.allNetTotal.textContent,'510.00');
 assert.equal(h.values.incomeTotal.textContent,'702.00');
 assert.equal(h.values.expenseTotal.textContent,'300.00');
 assert.equal(h.values.netTotal.textContent,'402.00');
});

test('sale requires one or more active rabbit IDs and archives every linked rabbit',()=>{
 assert.match(app,/if\(!ids\.length\|\|new Set\(ids\)\.size!==ids\.length\)/);
 assert.match(app,/item\.rabbitIds=canonicalIds;db\.sales\.push\(item\)/);
 assert.match(app,/selected\.forEach\(r=>\{r\.archived=true;cancelPendingMatingsForRabbit\(r,'تم بيعه',item\.date\);r\.archiveReason='تم بيعه'/);
 assert.doesNotMatch(app,/تأكيد تسجيل إيراد بيع إجمالي بقيمة/);
});
test('sales accept any active rabbit identifier including unknown-sex kits, without sex filtering',()=>{
 assert.match(app,/ids\.map\(findRabbitByInputId\)/);
 assert.doesNotMatch(app,/sex===.*بيع/);
});


test('finance edits use one combined form instead of sequential prompts',()=>{
 assert.match(app,/function editFinanceRecord\(item,kind\)[\s\S]*?showAppDialog\(\$\('financeEditDialog'\)\)/);
 assert.match(app,/\$\('financeEditForm'\)\.onsubmit=/);
 assert.match(app,/\$\('financeEditDate'\)\.value/);
 assert.match(fs.readFileSync('index.html','utf8'),/id="financeEditDialog"/);
 assert.doesNotMatch(app,/prompt\('البند:'/); assert.doesNotMatch(app,/financeEditItem/);
});


test('purchased rabbits use the central reserved-ID allocator and local identity checks include archived records',()=>{
 const start=app.indexOf('const idWasUsed=');
 const end=app.indexOf('const isKitRecord=',start);
 assert.ok(start>=0&&end>start);
 const sandbox={db:{rabbits:[{id:'M1',archived:true},{id:'F4'},{id:'B6'},{id:'M5',previousIds:['F3']}]}};
 vm.runInNewContext(app.slice(start,end)+';this.idWasUsed=idWasUsed;',sandbox);
 assert.equal(sandbox.idWasUsed('M1'),true);
 assert.equal(sandbox.idWasUsed('F3'),true);
 assert.match(app,/await allocateRabbitIds\(prefix,1\)/);
});

test('rabbit purchase defaults to today and records amount, selected sex and a centrally reserved ID',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/<option value="purchase">شراء أرنب<\/option>/);
 assert.match(html,/<label>الجنس<select id="purchaseRabbitSex">[\s\S]*?<option value="ذكر">ذكر<\/option>[\s\S]*?<option value="أنثى">أنثى<\/option>/);
 assert.match(html,/<option value="غير محدد">صغير \/ الجنس غير معروف<\/option>/);
 assert.match(html,/<input id="purchaseRabbitIdPreview"[^>]*readonly/);
 assert.match(app,/setDateFieldValue\(\$\('financeDate'\),today\(\)\)/);
 assert.ok(app.includes("item:type==='sale'?'بيع أرانب':type==='purchase'?'شراء أرانب':'مصروف'"));
 assert.match(app,/const prefix=sex==='ذكر'\?'M':sex==='أنثى'\?'F':'B';let id;try\{id=\(await allocateRabbitIds\(prefix,1\)\)\[0\]\}/);
 assert.match(app,/item.kind='purchase';item.rabbitIds=ids;item.rabbitId=id/);
 assert.match(app,/db.rabbits.push\(\{id,syncId:createSafeRabbitSyncId\(\),name:id,sex,status:'سليم'/);
 assert.match(app,/db.expenses.push\(item\)/);
});


test('restoring a sold rabbit reverses its linked sale, so all-time net changes by the sale amount',()=>{
 assert.match(app,/const sale=r\.archiveSaleId\?db\.sales\.find\(x=>x\.id===r\.archiveSaleId\):null/);
 assert.match(app,/if\(sale\)db\.sales=db\.sales\.filter\(x=>x\.id!==sale\.id\)/);
 assert.match(app,/targets\.forEach\(item=>\{item\.archived=false/);
 assert.ok(app.includes('financeTotals(db.sales,db.expenses)'));
});


test('returning a purchased rabbit reverses the purchase expense and archives the rabbit without a sale record',()=>{
 assert.match(app,/const linkedPurchase=r\.purchaseFinanceId\?db\.expenses\.find\(x=>x\.id===r\.purchaseFinanceId&&x\.kind==='purchase'\):null/);
 assert.match(app,/id="returnPurchasedRabbit"/);
 assert.match(app,/item\.archiveReason='تم إرجاعه للمورّد'/);
 assert.match(app,/item\.returnedPurchaseAmount=Number\(linkedPurchase\.amount\)/);
 assert.match(app,/delete item\.purchaseFinanceId;delete item\.purchaseDate/);
 assert.match(app,/db\.expenses=db\.expenses\.filter\(x=>x\.id!==linkedPurchase\.id\)/);
 assert.match(app,/r\.archiveReason==='تم إرجاعه للمورّد'\?'':/);
 assert.match(app,/purchaseInfo=r\.archiveReason==='تم إرجاعه للمورّد'/);
 assert.match(app,/targets\.some\(x=>!x\)/);
});

test('finance form bypasses hidden required sale fields and validates the selected movement explicitly',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/<form id="financeForm" class="form-card" novalidate>/);
 assert.match(app,/\$\('financeForm'\)\.noValidate=true/);
 assert.match(app,/if\(type==='sale'&&!\$\('saleRabbitIds'\)\.value\.trim\(\)\)/);
 assert.match(app,/if\(type==='purchase'[\s\S]*?item\.rabbitIds=ids;item\.rabbitId=id[\s\S]*?db\.expenses\.push\(item\)/);
});
test('purchase handler links the new rabbit to the purchase expense and saves both together',()=>{
 const handler=app.slice(app.indexOf("$('financeForm').onsubmit="),app.indexOf("$('reminderForm').onsubmit="));
 assert.match(handler,/purchaseRabbitSex/);
 assert.match(handler,/purchaseFinanceId:item\.id/);
 assert.match(handler,/db\.rabbits\.push/);
 assert.match(handler,/db\.expenses\.push\(item\)/);
});


test('editing a purchase accepts valid sequential rabbit IDs beyond 999',()=>{
 assert.match(app,/nextIds\.some\(id=>! \/\^\[MFB\]\\d\+\$\/\.test\(id\)/);
 assert.doesNotMatch(app,/nextIds\.some\(id=>! \/\^\[MFB\]\\d\{1,4\}\$\/\.test\(id\)/);
});


test('finance date fields use the full available width, including the selected from/to period',()=>{
 const css=fs.readFileSync('styles.css','utf8');
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/id="financeFrom" type="date"/);
 assert.match(html,/id="financeTo" type="date"/);
 assert.match(html,/id="financeDate" type="date"/);
 assert.match(css,/#financePanel \.two-cols:has\(#financeFrom\)\{grid-template-columns:minmax\(0,1fr\)\}/);
 assert.match(css,/#financePanel \.two-cols:has\(#financeFrom\)>label\{grid-column:1 \/ -1/);
 assert.match(css,/#financePanel \.ar-date-field\{width:100%;min-width:0\}/);
 assert.match(css,/#financeEditDialog label:has\(#financeEditDate\)\{width:100%;min-width:0\}/);
});


test('finance date normalization accepts ISO timestamps from legacy records',()=>{
 const helper=app.match(/^const normalizeDateInput=.*;$/m)?.[0];
 const valid=app.match(/^const validDate=.*;$/m)?.[0];
 assert.ok(helper&&valid,'date helpers exist');
 const sandbox={};
 vm.createContext(sandbox);
 vm.runInContext(valid+'\n'+helper+';this.normalize=normalizeDateInput;',sandbox);
 assert.equal(sandbox.normalize('2026-07-15T00:00:00.000Z'),'2026-07-15');
 assert.equal(sandbox.normalize('2026-07-15 00:00:00'),'2026-07-15');
 assert.equal(sandbox.normalize('2026-07-15T03:00:00+03:00'),'2026-07-15');
 assert.equal(sandbox.normalize('15/7/2026'),'2026-07-15');
 assert.equal(sandbox.normalize('2026-07-15'),'2026-07-15');
});


test('finance audit reports why legacy movements are excluded from a selected period',()=>{
 const ledgerStart=app.indexOf('function financeLedger('),ledgerEnd=app.indexOf('\n}',ledgerStart)+2;
 const start=app.indexOf('function financeAudit('),end=app.indexOf('\n}',start)+2;
 assert.ok(ledgerStart>=0&&ledgerEnd>ledgerStart&&start>=0&&end>start,'finance helpers exist');
 const sandbox={today:()=> '2026-12-06',normalizeDateInput:v=>String(v??''),validDate:v=>/^\d{4}-\d{2}-\d{2}$/.test(v),Number};
 vm.createContext(sandbox);
 vm.runInContext(app.slice(ledgerStart,ledgerEnd)+';'+app.slice(start,end)+';this.audit=financeAudit;',sandbox);
 const result=sandbox.audit([{date:'2026-07-15',amount:400},{date:'bad',amount:10},{date:'2026-12-07',amount:20}],[{date:'2026-08-01',amount:200},{date:'2026-09-01',amount:0}],'2026-07-15','2026-12-06');
 assert.equal(result.sales.total,3);assert.equal(result.sales.included,1);assert.equal(result.sales.invalidDate,1);assert.equal(result.sales.future,1);
 assert.equal(result.expenses.included,1);assert.equal(result.expenses.invalidAmount,1);
});


test('legacy sale movements stored in expenses are counted as sales, not expenses',()=>{
 const h=financeHarness();
 h.db.expenses.push({id:'legacy-sale',item:'بيع قديم',kind:'sale',amount:400,date:'2026-10-10'},{id:'e1',item:'علف',amount:100,date:'2026-10-15'});
 h.sandbox.renderFinance();
 assert.equal(h.values.incomeTotal.textContent,'400.00');
 assert.equal(h.values.expenseTotal.textContent,'100.00');
 assert.equal(h.values.netTotal.textContent,'300.00');
 assert.equal(h.values.allNetTotal.textContent,'300.00');
 assert.match(h.values.financeAudit.textContent,/المبيعات: الإجمالي 1 · المحتسب 1/);
 assert.match(h.values.financeAudit.textContent,/المصاريف: الإجمالي 1 · المحتسب 1/);
 assert.match(h.values.financeAudit.textContent,/تدقيق السجل الكامل من البداية حتى اليوم/);
 assert.match(h.values.financeAudit.textContent,/تدقيق الفترة المختارة/);
 assert.match(h.values.financeList.innerHTML,/مبيعات قديمة/);
 assert.match(h.values.financeList.innerHTML,/400\.00/);
});


test('selected finance period button handler calculates and confirms the exact range',()=>{
 const h=financeHarness();
 h.db.sales.push({id:'s1',item:'مبيعات أكتوبر',amount:400,date:'2026-10-10'});
 h.db.expenses.push({id:'e1',item:'علف',amount:100,date:'2026-10-15'});
 assert.equal(h.sandbox.calculateFinancePeriod(),true);
 assert.equal(h.values.incomeTotal.textContent,'400.00');
 assert.equal(h.values.expenseTotal.textContent,'100.00');
 assert.equal(h.values.netTotal.textContent,'300.00');
 assert.match(h.values.financeAudit.textContent,/تم حصر الحسابات من 2026-10-01 إلى 2026-10-31/);
});

test('selected finance period handler gives a clear error for reversed dates',()=>{
 const h=financeHarness();
 h.values.financeFrom.value='2026-11-02';h.values.financeTo.value='2026-11-01';
 assert.equal(h.sandbox.calculateFinancePeriod(),false);
 assert.equal(h.values.netTotal.textContent,'تحقق من ترتيب التاريخين');
 assert.match(h.values.financeAudit.textContent,/تاريخ البداية يجب أن يكون قبل تاريخ النهاية/);
});

test('finance period button is wired to the validated calculation handler',()=>{
 assert.match(app,/\$\('financeApply'\)\.onclick=calculateFinancePeriod/);
});

test('voice finance understands October sales questions and calculates only October records',()=>{
 const extract=name=>{const start=app.indexOf('function '+name+'(');const end=app.indexOf('\n}',start)+2;return app.slice(start,end)};
 const spoken=[],fields={financeFrom:{value:''},financeTo:{value:''}};
 const db={sales:[{id:'oct-sale',amount:400,date:'2026-10-10'},{id:'nov-sale',amount:700,date:'2026-11-10'}],expenses:[{id:'oct-feed',amount:100,date:'2026-10-15'},{id:'nov-feed',amount:250,date:'2026-11-15'}]};
 const normalize=value=>String(value??'').trim();
 const sandbox={
  normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar'),
  today:()=> '2026-12-08',
  normalizeDateInput:normalize,
  validDate:value=>/^\d{4}-\d{2}-\d{2}$/.test(value),
  $:id=>fields[id],
  setDateFieldValue:(el,value)=>{el.value=value},
  renderFinance:()=>{},
  document:{querySelector:()=>({click(){}})},
  speakVoiceAnswer:value=>spoken.push(value),
  db,Date,Number
 };
 vm.runInNewContext(extract('resolveVoiceFinanceMonth')+'; '+extract('financeLedger')+'; '+extract('financeTotals')+'; '+extract('financeAudit')+'; '+extract('formatVoiceFinanceAmount')+'; '+extract('answerVoiceFinancePeriod')+'; this.resolveVoiceFinanceMonth=resolveVoiceFinanceMonth; this.answerVoiceFinancePeriod=answerVoiceFinancePeriod;',sandbox);
 assert.deepEqual(JSON.parse(JSON.stringify(sandbox.resolveVoiceFinanceMonth('كم كانت المبيعات في أكتوبر؟'))),{year:2026,month:10});
 assert.deepEqual(JSON.parse(JSON.stringify(sandbox.resolveVoiceFinanceMonth('مبيعات تشرين الأول 2025'))),{year:2025,month:10});
 assert.equal(sandbox.answerVoiceFinancePeriod('كم كانت المبيعات في أكتوبر؟'),true);
 assert.equal(fields.financeFrom.value,'2026-10-01');
 assert.equal(fields.financeTo.value,'2026-10-31');
 assert.match(spoken[0],/أكتوبر 2026/);
 assert.match(spoken[0],/مبيعات أكتوبر 2026: 400 من 1 عملية/);
 assert.doesNotMatch(spoken[0],/المصاريف|صافي/);
});



test('voice finance month routing does not steal non-financial monthly questions',()=>{
 const extract=name=>{const start=app.indexOf('function '+name+'(');const end=app.indexOf('\n}',start)+2;return app.slice(start,end)};
 const spoken=[],fields={financeFrom:{value:''},financeTo:{value:''}};
 const sandbox={
  normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar'),
  today:()=> '2026-12-08',normalizeDateInput:value=>String(value??''),
  validDate:value=>/^\d{4}-\d{2}-\d{2}$/.test(value),$:id=>fields[id],
  setDateFieldValue:(el,value)=>{el.value=value},renderFinance:()=>{},
  document:{querySelector:()=>({click(){}})},speakVoiceAnswer:value=>spoken.push(value),
  db:{sales:[],expenses:[]},Date,Number
 };
 vm.runInNewContext(extract('resolveVoiceFinanceMonth')+'; '+extract('financeLedger')+'; '+extract('financeTotals')+'; '+extract('financeAudit')+'; '+extract('answerVoiceFinancePeriod')+'; this.answer=answerVoiceFinancePeriod;',sandbox);
 assert.equal(sandbox.answer('كم أنثى ولدت في أكتوبر؟'),false);
 assert.equal(fields.financeFrom.value,'');
 assert.equal(sandbox.answer('كم كانت المبيعات في أكتوبر؟'),true);
 assert.equal(fields.financeFrom.value,'2026-10-01');
 assert.match(spoken[0],/ما في مبيعات مسجلة في أكتوبر 2026/);
});

test('finance audit is visible and explains included and excluded records',()=>{
 const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
 assert.match(html,/id="financeAudit"[^>]*class="notice finance-audit"[^>]*hidden[^>]*aria-live="polite"/);
 assert.match(fs.readFileSync(require.resolve('../styles.css'),'utf8'),/\.finance-audit\{white-space:pre-line/);
 const h=financeHarness();h.db.expenses.push({id:'old-sale',kind:'sale',item:'بيع قديم',amount:50,date:'2026-10-10'});h.sandbox.renderFinance();
 assert.equal(h.values.financeAudit.hidden,true);
 assert.match(h.values.financeAudit.textContent,/المبيعات: الإجمالي 1 · المحتسب 1/);
});

test('legacy sale with the same ID in both collections is counted once and displayed once',()=>{
 const h=financeHarness();
 h.values.financeFrom.value='2026-11-01';h.values.financeTo.value='2026-11-30';
 h.db.sales.push({id:'sale-1',item:'بيع أرنب',amount:108,date:'2026-11-12'});
 h.db.expenses.push({id:'sale-1',item:'بيع أرنب قديم',kind:'sale',amount:108,date:'2026-11-12'});
 h.sandbox.renderFinance();
 assert.equal(h.values.allNetTotal.textContent,'108.00');
 assert.equal(h.values.incomeTotal.textContent,'108.00');
 assert.equal((h.values.financeList.innerHTML.match(/sale-1/g)||[]).length,2); // edit and delete controls for one row
 assert.match(h.values.financeAudit.textContent,/منع احتساب 1 حركة مكررة/);
});
test('cumulative totals remain fixed while an empty selected period shows zero',()=>{
 const h=financeHarness();
 h.db.sales.push({id:'s1',amount:702,date:'2026-10-10'});
 h.db.expenses.push({id:'e1',amount:300,date:'2026-10-12'});
 h.values.financeFrom.value='2026-08-01';h.values.financeTo.value='2026-08-31';
 h.sandbox.renderFinance();
 assert.equal(h.values.allSalesTotal.textContent,'702.00');
 assert.equal(h.values.allExpensesTotal.textContent,'300.00');
 assert.equal(h.values.allNetTotal.textContent,'402.00');
 assert.equal(h.values.incomeTotal.textContent,'0.00');
 assert.equal(h.values.expenseTotal.textContent,'0.00');
 assert.equal(h.values.netTotal.textContent,'0.00');
});
test('finance interface clearly separates cumulative and selected-period totals',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/الحساب التراكمي — من بداية السجل حتى اليوم/);
 assert.match(html,/id="allSalesTotal"/);
 assert.match(html,/id="allExpensesTotal"/);
 assert.match(html,/الصافي التراكمي \(ربح \/ خسارة\)/);
 assert.match(html,/صافي الفترة \(ربح \/ خسارة\)/);
});

test('finance validation errors remain visible after an invalid selected date range',()=>{const h=financeHarness();h.values.financeFrom.value='';h.values.financeTo.value='';h.sandbox.calculateFinancePeriod();assert.equal(h.values.financeAudit.hidden,false);assert.match(h.values.financeAudit.textContent,/أدخل تاريخ البداية/);});

test('voice finance answers cumulative sales, expenses and net from the beginning until today',()=>{
 const spoken=[],db={sales:[{id:'s1',amount:400,date:'2026-10-10'},{id:'future',amount:900,date:'2026-12-09'}],expenses:[{id:'e1',amount:100,date:'2026-10-15'}]};
 const sandbox={db,normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar'),today:()=> '2026-12-08',normalizeDateInput:value=>String(value??''),validDate:value=>/^\d{4}-\d{2}-\d{2}$/.test(value),speakVoiceAnswer:value=>spoken.push(value),renderFinance:()=>{},document:{querySelector:()=>({click(){}})},Date,Number};
 const extract=name=>{const start=app.indexOf('function '+name+'('),end=app.indexOf('\n}',start)+2;return app.slice(start,end)};
 vm.runInNewContext(extract('financeLedger')+';'+extract('financeTotals')+';'+extract('financeAudit')+';'+extract('formatVoiceFinanceAmount')+';'+extract('answerVoiceFinanceLifetime')+';this.answer=answerVoiceFinanceLifetime;',sandbox);
 assert.equal(sandbox.answer('كم صافي الحساب من البداية حتى اليوم؟'),true);
 assert.match(spoken[0],/المبيعات 400/);
 assert.match(spoken[0],/المصاريف 100/);
 assert.match(spoken[0],/ربح 300/);
 assert.doesNotMatch(spoken[0],/900/);
});
test('voice finance cumulative sales-only question does not mix expenses into sales',()=>{
 const spoken=[],db={sales:[{id:'s1',amount:400,date:'2026-10-10'}],expenses:[{id:'e1',amount:100,date:'2026-10-15'}]};
 const sandbox={db,normalizeVoiceText:value=>String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar'),today:()=> '2026-12-08',normalizeDateInput:value=>String(value??''),validDate:value=>/^\d{4}-\d{2}-\d{2}$/.test(value),speakVoiceAnswer:value=>spoken.push(value),renderFinance:()=>{},document:{querySelector:()=>({click(){}})},Date,Number};
 const extract=name=>{const start=app.indexOf('function '+name+'('),end=app.indexOf('\n}',start)+2;return app.slice(start,end)};
 vm.runInNewContext(extract('financeLedger')+';'+extract('financeTotals')+';'+extract('financeAudit')+';'+extract('formatVoiceFinanceAmount')+';'+extract('answerVoiceFinanceLifetime')+';this.answer=answerVoiceFinanceLifetime;',sandbox);
 assert.equal(sandbox.answer('كم إجمالي المبيعات من بداية السجل حتى اليوم؟'),true);
 assert.match(spoken[0],/400 من 1 عملية/);
 assert.doesNotMatch(spoken[0],/100\.00|مصاريف/);
});

test('voice monthly finance intent is dispatched before lifetime and write commands',()=>{assert.ok(app.indexOf('answerVoiceFinancePeriod(t)')<app.indexOf('answerVoiceFinanceLifetime(raw)'));assert.ok(app.indexOf('answerVoiceFinanceLifetime(raw)')<app.indexOf('handleVoiceFinance(raw)'));});


test('finance audit detail is kept out of the finance screen while calculations and dated sales remain visible',()=>{
 const h=financeHarness();
 h.db.sales.push({id:'s-hidden-audit',item:'مبيعات أكتوبر',amount:400,date:'2026-10-10'});
 h.db.expenses.push({id:'e-hidden-audit',item:'علف',amount:100,date:'2026-10-15'});
 h.sandbox.renderFinance();
 assert.equal(h.values.financeAudit.hidden,true,'detailed audit block must remain hidden');
 assert.equal(h.values.incomeTotal.textContent,'400.00');
 assert.equal(h.values.expenseTotal.textContent,'100.00');
 assert.equal(h.values.netTotal.textContent,'300.00');
 assert.match(h.values.financeList.innerHTML,/مبيعات أكتوبر/);
 assert.match(h.values.financeList.innerHTML,/علف/);
});

test('customer sales ledger groups sales and shows each transaction, paid amount and balance',()=>{
 const h=financeHarness();
 h.db.sales.push({id:'sale-customer-1',item:'بيع أرانب: F1 · أحمد',buyerName:'أحمد',buyerPhone:'0590000000',rabbitIds:['F1'],amount:100,date:'2026-10-15',paidAmount:40,remainingAmount:60,paymentType:'partial'});
 h.sandbox.renderFinance();
 assert.match(h.values.customerSalesList.innerHTML,/أحمد/);
 assert.match(h.values.customerSalesList.innerHTML,/0590000000/);
 assert.match(h.values.customerSalesList.innerHTML,/إجمالي البيع: 100\.00/);
 assert.match(h.values.customerSalesList.innerHTML,/المدفوع: 40\.00/);
 assert.match(h.values.customerSalesList.innerHTML,/المتبقي: 60\.00/);
 assert.match(h.values.customerSalesList.innerHTML,/F1/);
});
