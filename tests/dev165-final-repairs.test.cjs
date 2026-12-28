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

test('weight cage search finds a rabbit in its current cage even when its old weight row records the previous cage',()=>{
 const extractFunction=name=>{const start=app.indexOf('function '+name+'(');if(start<0)return null;const open=app.indexOf('{',start);let depth=0;for(let i=open;i<app.length;i++){if(app[i]==='{')depth++;else if(app[i]==='}'&&(depth-=1)===0)return app.slice(start,i+1)}return null};
 const normalize=extractFunction('normalizeCageId'),atDate=extractFunction('getWeightCageAtDate'),matches=extractFunction('matchesWeightCageSearch'),rabbitMatcher=extractFunction('rabbitMatchesCageSearch');
 assert.ok(normalize&&atDate&&matches&&rabbitMatcher);
 const context={};vm.createContext(context);
 vm.runInContext(normalize+'\\n'+atDate+'\\n'+matches+'\\n'+rabbitMatcher+';this.matches=matchesWeightCageSearch;this.rabbitMatches=rabbitMatchesCageSearch;',context);
 const rabbit={cage:'C11',weights:[{date:'2026-12-10',cage:'C4'}],cageHistory:[{from:'C4',to:'C11',date:'2026-12-20'}]};
 assert.equal(context.matches(rabbit,rabbit.weights[0],'C11'),true);
 assert.equal(context.matches(rabbit,rabbit.weights[0],'C4'),true);
 assert.equal(context.matches(rabbit,rabbit.weights[0],'C7'),false);
 assert.equal(context.rabbitMatches(rabbit,'C11'),true);
 assert.equal(context.rabbitMatches(rabbit,'C4'),true);
 assert.equal(context.rabbitMatches(rabbit,'C7'),false);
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
