'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('Mohammad production app uses the existing real registry and real backup keys',()=>{
 const app=fs.readFileSync('app.js','utf8');
 assert.ok(app.includes('const KEY=REAL_DATA_KEY'));
 assert.ok(app.includes("const BACKUP_KEY='mazraati_rabbits_backups_v1'"));
 assert.ok(app.includes("const CORRUPT_KEY='mazraati_rabbits_corrupt_recovery_v1'"));
 assert.ok(app.includes('const IS_DEMO_MODE=false'));
 for(const term of ['DEMO_DATA_KEY','switchFarmDataMode','dataModeToggleTop'])assert.equal(app.includes(term),false);
});

test('Mohammad production interface has no demo selector or reset action',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.equal(html.includes('dataModeToggleTop'),false);
 assert.equal(html.includes('resetDataBtn'),false);
 assert.ok(html.includes('مزرعة محمد'));
 assert.equal(html.includes('loayarandas62'),false);
 assert.equal(html.includes('aiEndpointInput'),false);
});

test('real seed preserves non-empty user records byte-for-byte during upgrade',()=>{
 const raw=JSON.stringify({rabbits:[{id:'F900',notes:'بيانات المستخدم'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const values=new Map([['mazraati_rabbits_v1',raw]]);
 const storage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v))};
 const context={localStorage:storage,JSON,Set,Math,Number,String,Error};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),context);
 assert.equal(values.get('mazraati_rabbits_v1'),raw);
 assert.equal(context.MazraatiRealSeedResult.status,'preserved');
});

test('demo comparison fixture remains hidden from users and is only used by the contamination guard',()=>{
 const app=fs.readFileSync('app.js','utf8');
 const html=fs.readFileSync('index.html','utf8');
 const sync=fs.readFileSync('scripts/sync-www.cjs','utf8');
 assert.ok(app.includes('DATA_MODE.looksLikeDemoDataset(current,demo)'));
 assert.equal(html.includes('dataModeToggleTop'),false);
 assert.ok(sync.includes('test-data/herd-50-demo.json'));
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
