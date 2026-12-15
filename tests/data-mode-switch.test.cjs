'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('production app is pinned to the existing real registry and backup keys',()=>{
 const app=fs.readFileSync('app.js','utf8');
 assert.ok(app.includes("const REAL_DATA_KEY=DATA_MODE.REAL_DATA_KEY"));
 assert.ok(app.includes('const KEY=REAL_DATA_KEY'));
 assert.ok(app.includes("const BACKUP_KEY='mazraati_rabbits_backups_v1'"));
 assert.ok(app.includes("const CORRUPT_KEY='mazraati_rabbits_corrupt_recovery_v1'"));
 assert.ok(app.includes('const IS_DEMO_MODE=false'));
});

test('production app has no demo selector, switch handler, or demo storage key',()=>{
 const app=fs.readFileSync('app.js','utf8');
 const html=fs.readFileSync('index.html','utf8');
 for(const term of ['DEMO_DATA_KEY','DATA_MODE.switchMode','switchFarmDataMode','dataModeToggleTop']) assert.equal(app.includes(term),false);
 assert.equal(html.includes('dataModeToggleTop'),false);
 assert.equal(html.includes('فتح السجل التجريبي'),false);
});

test('real seed preserves every existing non-empty real registry',()=>{
 const seed=fs.readFileSync('real-herd-seed.js','utf8');
 assert.ok(seed.includes("if(arrays.some(name=>current[name].length>0))return {status:'preserved'"));
});

test('upgrade preserves a non-empty real registry byte-for-byte',()=>{
 const raw=JSON.stringify({rabbits:[{id:'F900',notes:'بيانات أدخلها المستخدم'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const values=new Map([['mazraati_rabbits_v1',raw]]);
 const storage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v))};
 const context={localStorage:storage,JSON,Set,Math,Number,String,Error};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),context);
 assert.equal(values.get('mazraati_rabbits_v1'),raw);
 assert.equal(context.MazraatiRealSeedResult.status,'preserved');
});

test('an empty placeholder is backed up before the reviewed real registry is initialized',()=>{
 const raw=JSON.stringify({rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const values=new Map([['mazraati_rabbits_v1',raw]]);
 const storage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v))};
 const context={localStorage:storage,JSON,Set,Math,Number,String,Error};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),context);
 assert.equal(values.get('mazraati_rabbits_dev139_empty_registry_backup_v1'),raw);
 const real=JSON.parse(values.get('mazraati_rabbits_v1'));
 assert.equal(real.rabbits.length,41);
 assert.equal(real.expenses.length,23);
 assert.equal(real.sales.length,8);
});

test('the exact untouched demo registry is backed up and replaced by the reviewed real registry',()=>{
 const demo=JSON.parse(fs.readFileSync('test-data/herd-50-demo.json','utf8'));
 const raw=JSON.stringify(demo);
 const values=new Map([['mazraati_rabbits_v1',raw]]);
 const storage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v))};
 const context={localStorage:storage,JSON,Set,Math,Number,String,Error};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),context);
 assert.equal(values.get('mazraati_rabbits_demo_quarantine_backup_v1'),raw);
 assert.equal(context.MazraatiRealSeedResult.status,'demo-quarantined');
 const real=JSON.parse(values.get('mazraati_rabbits_v1'));
 assert.equal(real.rabbits.length,41);
 assert.equal(real.expenses.length,23);
 assert.equal(real.sales.length,8);
});

test('an edited or mixed demo-looking registry is preserved and never auto-replaced',()=>{
 const demo=JSON.parse(fs.readFileSync('test-data/herd-50-demo.json','utf8'));
 demo.rabbits[0].weights[0].value+=1;
 const raw=JSON.stringify(demo);
 const values=new Map([['mazraati_rabbits_v1',raw]]);
 const storage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v))};
 const context={localStorage:storage,JSON,Set,Math,Number,String,Error};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),context);
 assert.equal(values.get('mazraati_rabbits_v1'),raw);
 assert.equal(context.MazraatiRealSeedResult.status,'preserved');
 assert.equal(values.has('mazraati_rabbits_demo_quarantine_backup_v1'),false);
});
