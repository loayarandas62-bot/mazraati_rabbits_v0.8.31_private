const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('app.js', 'utf8');

function financeHarness() {
  const values = {
    financeFrom:{value:'2026-10-01'}, financeTo:{value:'2026-10-31'},
    allNetTotal:{textContent:''}, incomeTotal:{textContent:''}, expenseTotal:{textContent:''}, netTotal:{textContent:''}, financeList:{innerHTML:''},
    financeItem:{value:'علف'}, financeAmount:{value:'100'}, financeDate:{value:'2026-10-15'}, financeNotes:{value:'اختبار'}, financeType:{value:'expense'}
  };
  const db = {sales:[], expenses:[]}; let saves=0, alerts=[];
  const sandbox = {db, $:id=>values[id], today:()=> '2026-11-29', validDate:s=>/^\d{4}-\d{2}-\d{2}$/.test(s),
    formatDate:s=>s, esc:s=>String(s), uid:()=>`id-${saves+1}`, save:()=>{saves++;return true}, alert:m=>alerts.push(m), Number, Date};
  const render = app.match(/function renderFinance\(\)\{[\s\S]*?\n\}/)?.[0];
  assert.ok(render, 'renderFinance exists');
  vm.runInNewContext(`${render}; this.renderFinance=renderFinance;`, sandbox);
  return {values,db,sandbox,submit:()=>{},get saves(){return saves},alerts};
}

test('finance period totals sales, expenses and net, and renders dated entries',()=>{
 const h=financeHarness(); h.db.sales.push({id:'s1',item:'بيع أرانب',amount:400,date:'2026-10-10'}); h.db.expenses.push({id:'e1',item:'علف',amount:100,date:'2026-10-15'}); h.sandbox.renderFinance();
 assert.equal(h.values.incomeTotal.textContent,'400.00'); assert.equal(h.values.expenseTotal.textContent,'100.00'); assert.equal(h.values.netTotal.textContent,'300.00'); assert.equal(h.values.allNetTotal.textContent,'300.00');
 assert.match(h.values.financeList.innerHTML,/بيع أرانب/); assert.match(h.values.financeList.innerHTML,/علف/);
});

test('finance period excludes entries outside selected dates and rejects reversed periods',()=>{
 const h=financeHarness(); h.db.sales.push({id:'s1',item:'أكتوبر',amount:400,date:'2026-10-10'},{id:'s2',item:'نوفمبر',amount:700,date:'2026-11-01'}); h.values.financeTo.value='2026-10-31'; h.sandbox.renderFinance(); assert.equal(h.values.incomeTotal.textContent,'400.00');
 h.values.financeFrom.value='2026-11-02'; h.values.financeTo.value='2026-11-01'; h.sandbox.renderFinance(); assert.equal(h.values.netTotal.textContent,'تحقق من الفترة');
});

test('finance form validates item, positive amount and non-future date before adding records',()=>{
 assert.match(app,/if\(type==='sale'&&!item\.item\)item\.item='بيع أرانب'/);
 assert.match(app,/date:normalizeDateInput\(\$\('financeDate'\)\.value\)/);
 assert.match(app,/commitArabicDateInput\(dateDisplay,\$\('financeDate'\)\)/);
 assert.match(app,/!Number\.isFinite\(item\.amount\)\|\|item\.amount<=0\|\|!validFinanceDate\(item\.date\)/);
 assert.match(app,/if\(type==='sale'\)item\.item='بيع أرانب'/);
 assert.doesNotMatch(fs.readFileSync('index.html','utf8'),/id="financeItem"|financeItemLabel/);
 assert.match(app,/const parseIds=value=>String\(value\|\|''\)\.split/);
 assert.match(app,/const ids=parseIds\(\$\('saleRabbitIds'\)\.value\)/);
 assert.match(app,/const sex=\$\('purchaseRabbitSex'\)\.value,id=sex==='غير محدد'\?nextKitId\(\):nextSequentialId\(sex==='ذكر'\?'M':'F'\)/);
 assert.doesNotMatch(app,/prompt\('أدخل أرقام الأرانب المباعة/);
 assert.match(app,/new Set\(ids\)\.size!==ids\.length/);
 assert.match(fs.readFileSync('index.html','utf8'),/id="saleRabbitIds"/);
 assert.match(fs.readFileSync('index.html','utf8'),/id="purchaseRabbitSex"/);
 assert.match(fs.readFileSync('index.html','utf8'),/id="purchaseRabbitIdPreview"[^>]*readonly/);
 assert.match(app,/item\.rabbitIds=ids;item\.rabbitId=id/);
 assert.match(app,/db\.rabbits\.push\(\{id,name:id,sex,status:'سليم'/);
 assert.match(app,/idAssignedAt:new Date\(\)\.toISOString\(\)/);
 assert.match(app,/selected\.some\(\(r,i\)=>!r\|\|r\.archived\|\|selected\.indexOf\(r\)!==i\)/);
 assert.match(app,/item\.rabbitIds=canonicalIds;db\.sales\.push\(item\);[\s\S]*?selected\.forEach/);
 assert.match(app,/const sale=r\.archiveSaleId\?db\.sales\.find/);
 assert.match(app,/kind:'sale_refund',saleId:sale\.id/);
 assert.match(app,/sale\.refundExpenseId=refundId/);
 assert.match(app,/targets\.forEach\(item=>\{item\.archived=false/);
 assert.match(app,/sale refund link mismatch/);
 assert.match(app,/if\(type==='purchase'\)[\s\S]*?item\.rabbitIds=ids;item\.rabbitId=id[\s\S]*?db\.expenses\.push\(item\)/);
 assert.match(fs.readFileSync('index.html','utf8'),/option value=\"purchase\">شراء أرنب/);
 assert.match(app,/r\.archiveSaleId=item\.id/);
 assert.match(app,/لا يمكن حذف حركة مرتبطة بسجل أرنب/);
 assert.match(app,/if\(save\(\)\)\{e\.target\.reset\(\);setDateFieldValue\(\$\('financeDate'\),today\(\)\);\$\('purchaseFields'\)/);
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
 assert.match(app,/selected\.forEach\(r=>\{r\.archived=true;r\.archiveReason='تم بيعه'/);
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
 assert.doesNotMatch(app,/prompt\('البند:'/);
});


test('purchased rabbits receive the next unused automatic ID for the selected sex',()=>{
 const start=app.indexOf('const idWasUsed=');
 const end=app.indexOf('const isKitRecord=',start);
 assert.ok(start>=0&&end>start);
 const sandbox={db:{rabbits:[{id:'M001'},{id:'F004'},{id:'B006'},{id:'M005',previousIds:['F003']}]}};
 vm.runInNewContext(app.slice(start,end)+';this.nextSequentialId=nextSequentialId;this.nextKitId=nextKitId;',sandbox);
 assert.equal(sandbox.nextSequentialId('M'),'M007');
 assert.equal(sandbox.nextSequentialId('F'),'F007');
 assert.equal(sandbox.nextKitId(),'B7');
});


test('rabbit purchase defaults to today and records amount, selected sex and automatic next ID',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/<option value="purchase">شراء أرنب<\/option>/);
 assert.match(html,/<label>الجنس<select id="purchaseRabbitSex">[\s\S]*?<option value="ذكر">ذكر<\/option>[\s\S]*?<option value="أنثى">أنثى<\/option>/);
 assert.match(html,/<option value="غير محدد">صغير \/ الجنس غير معروف<\/option>/);
 assert.match(html,/<input id="purchaseRabbitIdPreview"[^>]*readonly/);
 assert.match(app,/setDateFieldValue\(\$\('financeDate'\),today\(\)\)/);
 assert.match(app,/const item=\{id:uid\(\),item:\$\('financeItem'\)\.value\.trim\(\),amount:Number\(\$\('financeAmount'\)\.value\),date:normalizeDateInput\(\$\('financeDate'\)\.value\)/);
 assert.match(app,/const sex=\$\('purchaseRabbitSex'\)\.value,id=sex==='غير محدد'\?nextKitId\(\):nextSequentialId\(sex==='ذكر'\?'M':'F'\)/);
 assert.match(app,/item.kind='purchase';item.rabbitIds=ids;item.rabbitId=id/);
 assert.match(app,/db.rabbits.push\(\{id,name:id,sex,status:'سليم'/);
 assert.match(app,/db.expenses.push\(item\)/);
});


test('restoring a sold rabbit records one refund expense and keeps the original sale',()=>{
 assert.match(app,/const sale=r\.archiveSaleId\?db\.sales\.find\(x=>x\.id===r\.archiveSaleId\):null/);
 assert.match(app,/kind:'sale_refund',saleId:sale\.id/);
 assert.match(app,/sale\.refundExpenseId=refundId/);
 assert.match(app,/if\(sale\?\.refundExpenseId\)/);
 assert.match(app,/sale refund link mismatch/);
 assert.match(app,/const allNet=allIncome-allExpense/);
 assert.doesNotMatch(app,/if\(sale\)db\.sales=db\.sales\.filter\(x=>x\.id!==sale\.id\)/);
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


test('finance date validation accepts today and yesterday and rejects a future date',()=>{
 const helper=app.match(/const validFinanceDate=value=>\{[^}]+\};/)?.[0];
 assert.ok(helper,'validFinanceDate exists');
 const sandbox={normalizeDateInput:v=>v,validDate:v=>/^\d{4}-\d{2}-\d{2}$/.test(v),today:()=> '2026-12-05'};
 vm.runInNewContext(`${helper}; this.validFinanceDate=validFinanceDate;`,sandbox);
 assert.equal(sandbox.validFinanceDate('2026-12-05'),true);
 assert.equal(sandbox.validFinanceDate('2026-12-04'),true);
 assert.equal(sandbox.validFinanceDate('2026-12-06'),false);
});


test('period totals exclude future-dated records just like all-time totals',()=>{
 const h=financeHarness();
 h.db.sales.push({id:'s1',item:'بيع حالي',amount:120,date:'2026-11-20'},{id:'s2',item:'بيع بتاريخ مستقبلي',amount:900,date:'2026-12-01'});
 h.db.expenses.push({id:'e1',item:'مصروف حالي',amount:30,date:'2026-11-21'},{id:'e2',item:'مصروف بتاريخ مستقبلي',amount:700,date:'2026-12-01'});
 h.values.financeFrom.value='2026-11-01';h.values.financeTo.value='2026-12-31';
 h.sandbox.renderFinance();
 assert.equal(h.values.allNetTotal.textContent,'90.00');
 assert.equal(h.values.incomeTotal.textContent,'120.00');
 assert.equal(h.values.expenseTotal.textContent,'30.00');
 assert.equal(h.values.netTotal.textContent,'90.00');
});

test('a period with no recorded movements displays zero sales, expenses and net',()=>{
 const h=financeHarness();
 h.values.financeFrom.value='2026-08-01';h.values.financeTo.value='2026-08-31';
 h.sandbox.renderFinance();
 assert.equal(h.values.incomeTotal.textContent,'0.00');
 assert.equal(h.values.expenseTotal.textContent,'0.00');
 assert.equal(h.values.netTotal.textContent,'0.00');
});

test('birth history search card belongs to statistics, not breeding',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const stats=html.indexOf('<section id="statsPanel"');
 const card=html.indexOf('id="birthHistorySearchCard"');
 const breeding=html.indexOf('<section id="breedingPanel"');
 const backups=html.indexOf('<section id="backupsPanel"');
 assert.ok(card>stats&&card<backups,'birth history search is inside statistics panel');
 assert.ok(card>breeding,'birth history search is no longer in breeding panel');
});
