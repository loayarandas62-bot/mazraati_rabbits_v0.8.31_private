'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('cages sort numerically as C1, C2, C3 ... C10 and normalize Arabic digits',()=>{
 const normalize=app.match(/^function normalizeCageId\(value\).*$/m)?.[0];
 const compare=app.match(/^function compareCageIds\(a,b\).*$/m)?.[0];
 assert.ok(normalize&&compare);
 const context={};vm.createContext(context);
 vm.runInContext(normalize+'\n'+compare+';this.compare=compareCageIds;',context);
 assert.deepEqual(Array.from(['C10','C2','C1','C3','C11'].sort(context.compare)),['C1','C2','C3','C10','C11']);
 assert.equal(context.compare('C١٠','C2')>0,true);
 assert.match(app,/sort\(\(a,b\)=>compareCageIds\(a\[0\],b\[0\]\)\)/);
});

test('cage search and weight rows consistently use the rabbit current cage after transfer',()=>{
 const matcher=app.match(/^function rabbitMatchesCageSearch\\(rabbit,query\\)\\{[\\s\\S]*?^\\}/m)?.[0];
 const weightMatcher=app.match(/^function matchesWeightCageSearch\\(rabbit,weight,query\\)\\{[\\s\\S]*?^\\}/m)?.[0];
 assert.ok(matcher&&weightMatcher);
 const normalizeCageId=value=>{const raw=String(value??'').trim().toUpperCase().replace(/\\s+/g,'');const match=/^C?0*(\\d+)$/.exec(raw);return match?'C'+String(Number(match[1])):raw};
 const context={normalizeCageId};vm.createContext(context);
 vm.runInContext(matcher+'\\n'+weightMatcher+';this.rabbitMatches=rabbitMatchesCageSearch;this.weightMatches=matchesWeightCageSearch;',context);
 const rabbit={cage:'C11',weights:[{date:'2026-12-10',cage:'C8'}]};
 assert.equal(context.rabbitMatches(rabbit,'11'),true);
 assert.equal(context.rabbitMatches(rabbit,'C8'),false);
 assert.equal(context.weightMatches(rabbit,rabbit.weights[0],'C11'),true);
 assert.equal(context.weightMatches(rabbit,rabbit.weights[0],'C8'),false);
 assert.match(app,/const w=entry\\.weight,cage=normalizeCageId\\(r\\.cage\\|\\|getWeightCageAtDate\\(r,w\\)\\|\\|''\\)/);
 assert.match(app,/return normalizeCageId\\(rabbit\\?\\.cage\\|\\|' '\\)===normalized/);
});
test('weight form records the current cage but cannot create a cage transfer',()=>{
 const start=app.indexOf("$('farmWeightForm').onsubmit=");
 const end=app.indexOf("$('farmWeightList').onclick=",start);
 assert.ok(start>=0&&end>start);
 const handler=app.slice(start,end);
 assert.doesNotMatch(handler,/applyRabbitCageTransfer/);
 assert.match(handler,/r\.weights\.push\(\{value,date,cage\}\)/);
 assert.match(html,/id="farmWeightCage"[^>]*readonly/);
 assert.match(app,/\$\('cageForm'\)\.onsubmit/);
});

test('navy weaning record is available from offspring rabbit details with date, weight, age and growth rate',()=>{
 assert.match(app,/const weaningCard=isOffspringRecord\(r\)\?/);
 for(const id of ['weanForm','weanDate','weanWeight','weanAge','weanGrowthRate','saveWeaningData'])assert.ok(app.includes('id="'+id+'"')||app.includes("$('"+id+"')"));
 assert.match(app,/weaning-record-card/);
 assert.match(app,/r\.weaningDate=date\|\|null/);
 assert.match(app,/r\.weaningAge=days/);
 assert.match(app,/r\.weaningWeight=weight/);
 assert.match(app,/weight\/days/);
 assert.match(app,/data-kit-detail/);
 assert.doesNotMatch(html,/data-tab="weaning"|id="weaningPanel"/);
});

test('female production comparison merges female birth history with litter records and avoids duplicates',()=>{
 assert.match(app,/const history=femaleBirthHistory\(r,db\.litters\)/);
 assert.match(app,/function femaleBirthHistory\(female,litters=\[\]\)/);
 assert.match(app,/new Map\(\)/);
});

test('finance movement form keeps sale, purchase and expense as distinct movement types',()=>{
 assert.match(html,/id="financeType"[\s\S]*?value="sale"[\s\S]*?value="purchase"[\s\S]*?value="expense"/);
 assert.match(html,/id="saleRabbitIds"/);
 assert.match(app,/\$\('saleRabbitIds'\)\.required=type==='sale'/);
 assert.match(app,/item\.rabbitIds=canonicalIds;db\.sales\.push\(item\)/);
 assert.match(app,/selected\.forEach\(r=>\{r\.archived=true/);
});

test('sale entry captures buyer, phone, sale price, date, paid and remaining balance',()=>{
 for(const id of ['saleBuyerName','saleBuyerPhone','saleRabbitIds','salePaymentType','salePaidAmount','saleRemainingAmount','customerSalesList'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(app,/item\.buyerName=buyerName;item\.buyerPhone=buyerPhone;item\.paymentType=paymentType;item\.paidAmount=paid;item\.remainingAmount=/);
 assert.match(app,/paymentType==='cash'\?item\.amount:paymentType==='debt'\?0:Number\(\$\('salePaidAmount'\)\.value\)/);
 assert.match(app,/paid>item\.amount/);
 assert.match(html,/سجل المبيعات حسب الزبون/);
 assert.match(app,/إجمالي البيع:/);
 assert.match(app,/المدفوع:/);
 assert.match(app,/المتبقي:/);
});

test('sale edit preserves buyer and settlement fields and validates paid amount against total price',()=>{
 for(const id of ['financeEditBuyerName','financeEditBuyerPhone','financeEditPaymentType','financeEditPaidAmount','financeEditRemainingAmount'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(app,/saleSettlement=\{buyerName,buyerPhone:\$\('financeEditBuyerPhone'\)\.value\.trim\(\),paymentType,paidAmount:paid,remainingAmount:/);
 assert.match(app,/Object\.assign\(item,\{amount:n,date:d,notes,\.\.\.\(saleSettlement\|\|\{\}\)\}\)/);
});

test('sale editing tolerates older payment labels and refreshes the visible buyer label for legacy sales',()=>{
 assert.match(app,/const storedPaymentType=String\(item\.paymentType\|\|''\)\.trim\(\)\.toLowerCase\(\)/);
 assert.match(app,/\['cash','debt','partial'\]\.includes\(storedPaymentType\)\?storedPaymentType:inferredPaymentType/);
 assert.match(app,/const inferredPaymentType=Number\(item\.remainingAmount\?\?\(Number\(item\.amount\|\|0\)-Number\(item\.paidAmount\?\?item\.amount\?\?0\)\)\)<=0\?'cash':Number\(item\.paidAmount\?\?item\.amount\?\?0\)<=0\?'debt':'partial'/);
 assert.match(app,/if\(isSale\)item\.item=\(isLegacySale\?'مبيعات قديمة':'بيع أرانب: '\+nextIds\.join\('، '\)\)\+' · '\+saleSettlement\.buyerName/);
});

test('rabbit list is ordered M then F then B with natural numeric IDs, while weights are B then F then M',()=>{
 const helper=app.match(/^function compareRabbitIdsByCategory\(a,b,order=\['M','F','B'\]\)\{[\s\S]*?^\}/m)?.[0];
 assert.ok(helper);
 const context={};vm.createContext(context);
 vm.runInContext(helper+';this.compare=compareRabbitIdsByCategory;',context);
 const ids=['B10','F11','M8','F2','M3','B2','M1','F1','B1'];
 assert.deepEqual(Array.from(ids.slice().sort((a,b)=>context.compare(a,b))),['M1','M3','M8','F1','F2','F11','B1','B2','B10']);
 assert.deepEqual(Array.from(ids.slice().sort((a,b)=>context.compare(a,b,['B','F','M']))),['B1','B2','B10','F1','F2','F11','M1','M3','M8']);
 assert.match(app,/list\.sort\(\(a,b\)=>compareRabbitIdsByCategory\(a\.id,b\.id\)\)/);
 assert.match(app,/rows\.sort\(\(a,b\)=>compareRabbitIdsByCategory\(a\.rabbit\.id,b\.rabbit\.id,\['B','F','M'\]\)/);
});

test('weaning record is shown only while the rabbit remains a kit, not after conversion to male or female',()=>{
 const source=app.match(/const isOffspringRecord=r=>[^;]+;/)?.[0];
 assert.ok(source);
 const context={};vm.createContext(context);
 vm.runInContext(source+';this.isOffspringRecord=isOffspringRecord;',context);
 assert.equal(context.isOffspringRecord({id:'B4',sex:'غير محدد',litterId:'L1'}),true);
 assert.equal(context.isOffspringRecord({id:'M7',sex:'ذكر',previousIds:['B4']}),false);
 assert.equal(context.isOffspringRecord({id:'F8',sex:'أنثى',litterId:'L1'}),false);
 assert.equal(context.isOffspringRecord({id:'M7',sex:'ذكر'}),false);
});

test('female production history preserves three distinct births and merges linked litter records only once',()=>{
 const helper=app.match(/^function femaleBirthHistory\\(female,litters=\\[\\]\\)\\{[\\s\\S]*?^\\}/m)?.[0];
 assert.ok(helper);
 const context={validDate:value=>/^\\d{4}-\\d{2}-\\d{2}$/.test(String(value||''))};vm.createContext(context);
 vm.runInContext(helper+';this.history=femaleBirthHistory;',context);
 const female={id:'F13',birthHistory:[
  {date:'2026-01-10',count:4,litterId:'L1'},
  {date:'2026-03-12',count:5,litterId:'L2'},
  {date:'2026-05-14',count:3,litterId:'L3'}
 ]};
 const litters=[
  {id:'L1',mother:'F13',date:'2026-01-10',count:4},
  {id:'L2',mother:'F13',date:'2026-03-12',count:5},
  {id:'L3',mother:'F13',date:'2026-05-14',count:3}
 ];
 const result=context.history(female,litters);
 assert.equal(result.length,3);
 assert.equal(result.reduce((sum,item)=>sum+item.count,0),12);
 assert.equal(context.history(female,litters.filter(x=>x.id!=='L3')).length,3);
});
