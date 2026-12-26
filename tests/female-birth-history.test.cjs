const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const helper=app.match(/^function femaleBirthHistory\(female,litters=\[\]\)\{[\s\S]*?^\}/m)?.[0];
assert.ok(helper,'female birth history helper exists');
const validDate=app.match(/^const validDate=.*;$/m)?.[0];
const context={};vm.createContext(context);
vm.runInContext(validDate+'\n'+helper+';this.history=femaleBirthHistory;',context);
test('female history merges birth history and litter data without duplicates',()=>{
 const female={id:'F001',sex:'أنثى',birthHistory:[{date:'2026-10-01',count:5,litterId:'L1'},{date:'2026-11-02',count:6}]};
 const litters=[{id:'L1',mother:'F001',date:'2026-10-01',count:5},{id:'L2',mother:'F001',date:'2026-12-03',count:7},{id:'L3',mother:'F002',date:'2026-12-04',count:4}];
 const rows=context.history(female,litters);
 assert.equal(rows.length,3);
 assert.deepEqual(Array.from(rows,x=>x.date),['2026-10-01','2026-11-02','2026-12-03']);
 assert.equal(rows.reduce((n,x)=>n+x.count,0),18);
});
test('statistics has female-number search and optional date range',()=>{
 for(const id of ['femaleBirthSearchId','femaleBirthFrom','femaleBirthTo','femaleBirthSearchBtn','femaleBirthSearchResult'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(app,/function searchFemaleBirthHistory\(\)/);
 assert.match(app,/femaleBirthHistory\(female,db\.litters\)/);
 assert.match(app,/records\.length/);
 assert.match(app,/const kits=records\.reduce/);
 assert.ok(app.includes("$('femaleBirthSearchBtn').onclick=searchFemaleBirthHistory"));
});

test('female production comparison includes litter records missing from the mother's legacy history',()=>{
 const start=app.indexOf('function renderStats(){');
 const end=app.indexOf('\n}',start);
 assert.ok(start>=0&&end>start);
 const stats=app.slice(start,end);
 assert.match(stats,/femaleBirthHistory\(r,db\.litters\)/);
 assert.doesNotMatch(stats,/Array\.isArray\(r\.birthHistory\)\?r\.birthHistory/);
 const f3={id:'F3',sex:'أنثى',birthHistory:[{date:'2026-09-04',count:7,litterId:'L004'},{date:'2026-12-25',count:9,litterId:'L008'}]};
 const litters=[{id:'L004',mother:'F3',date:'2026-09-04',count:7},{id:'L005',mother:'F3',date:'2026-11-22',count:8},{id:'L008',mother:'F3',date:'2026-12-25',count:9}];
 const rows=context.history(f3,litters);
 assert.equal(rows.length,3);
 assert.equal(rows.reduce((n,x)=>n+x.count,0),24);
});
