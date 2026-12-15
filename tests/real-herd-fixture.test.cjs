'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const fixture=JSON.parse(fs.readFileSync(path.join(root,'data/loay-real-herd-2026.json'),'utf8'));
const seed=fs.readFileSync(path.join(root,'real-herd-seed.js'),'utf8');
const sync=fs.readFileSync(path.join(root,'scripts/sync-www.cjs'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const workflow=fs.readFileSync(path.join(root,'.github/workflows/dev140-android.yml'),'utf8');
function runSeed(initial){const values=new Map(Object.entries(initial||{}));const storage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v))};const context={localStorage:storage};vm.runInNewContext(seed,context);return {values,result:context.MazraatiRealSeedResult,error:context.MazraatiRealSeedError};}
test('reviewed Loay real fixture has exact approved record counts and unique IDs',()=>{
 assert.equal(fixture.rabbits.length,41);assert.equal(new Set(fixture.rabbits.map(r=>r.id)).size,41);
 const active=fixture.rabbits.filter(r=>!r.archived),archived=fixture.rabbits.filter(r=>r.archived);
 assert.equal(active.length,28);assert.equal(archived.length,13);
 assert.equal(active.filter(r=>r.sex==='أنثى').length,14);assert.equal(active.filter(r=>r.sex==='ذكر').length,6);assert.equal(active.filter(r=>r.sex==='غير محدد').length,8);
 assert.equal(archived.filter(r=>r.archiveReason==='تم بيعه').length,8);assert.equal(archived.filter(r=>r.archiveReason==='نافق').length,5);
 assert.equal(fixture.expenses.length,23);assert.equal(fixture.sales.length,8);
 assert.equal(fixture.expenses.reduce((n,x)=>n+Number(x.amount),0),4374);assert.equal(fixture.sales.reduce((n,x)=>n+Number(x.amount),0),400);
 assert.equal(fixture.matings.length,7);assert.equal(fixture.litters.length,5);
 assert.equal(fixture.rabbits.reduce((n,r)=>n+(r.weights?.length||0),0),73);
});
test('dev140 restores the full reviewed real dataset on fresh install',()=>{
 const fresh=runSeed();assert.equal(fresh.error,undefined);assert.equal(fresh.result.status,'seeded');
 const saved=JSON.parse(fresh.values.get('mazraati_rabbits_v1'));
 assert.equal(saved.rabbits.length,41);assert.equal(saved.matings.length,7);assert.equal(saved.litters.length,5);
 assert.equal(saved.expenses.length,23);assert.equal(saved.sales.length,8);
 assert.equal(saved.rabbits.reduce((n,r)=>n+(r.weights?.length||0),0),73);
 const existing=JSON.stringify({rabbits:[{id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const existingRun=runSeed({'mazraati_rabbits_v1':existing});assert.equal(existingRun.result.status,'preserved');assert.equal(existingRun.values.get('mazraati_rabbits_v1'),existing);
});
test('real and demo datasets remain separate and real seed loads before app',()=>{
 assert.match(html,/<script src="data-mode\.js/);assert.match(html,/<script src="real-herd-seed\.js/);assert.match(html,/<script src="app\.js/);
 assert.ok(html.indexOf('real-herd-seed.js')<html.indexOf('app.js'));
 assert.ok(sync.includes("'real-herd-seed.js'"));assert.ok(sync.includes("'test-data/herd-50-demo.json'"));
 assert.ok(sw.includes('real-herd-seed.js'));assert.ok(sw.includes('test-data/herd-50-demo.json'));
 assert.equal(sync.includes("'data/loay-real-herd-2026.json'"),false);
 assert.ok(workflow.includes('dev140-restore-real-farm-records'));assert.ok(workflow.includes('npm run check'));
});

test('app restores the latest verified local backup when the primary registry is missing or corrupt',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(app,/function recoverLatestStoredBackup\(\)/);
 assert.match(app,/if\(raw===null\)\{const recovered=recoverLatestStoredBackup\(\);return recovered\|\|fresh\(\);\}/);
 assert.match(app,/const recovered=recoverLatestStoredBackup\(\);\s*if\(recovered\)return recovered;/);
 assert.match(app,/localStorage\.setItem\(KEY,rawBackup\)/);
 assert.match(app,/localStorage\.getItem\(KEY\)!==rawBackup/);
});

test('dev143 always opens the real farm registry and cannot silently switch to the retired trial dataset',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(app,/const IS_DEMO_MODE=false;/);
 assert.match(app,/const KEY=REAL_DATA_KEY;/);
 assert.match(app,/const BACKUP_KEY='mazraati_rabbits_backups_v1';/);
 assert.match(app,/const CORRUPT_KEY='mazraati_rabbits_corrupt_recovery_v1';/);
 assert.match(app,/\$\('dataModeToggleTop'\)\.hidden=true/);
 assert.match(app,/\$\('dataModeToggleTop'\)\.disabled=true/);
});

test('local registry recovers from the newest valid backup without replacing healthy records',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 const start=app.indexOf('function recoverLatestStoredBackup(){');
 const end=app.indexOf('let db=load();',start);
 assert.ok(start>=0&&end>start);
 const source=app.slice(start,end);
 function boot(initial){
  const values=new Map(Object.entries(initial||{}));
  const storage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v))};
  const context={localStorage:storage,KEY:'mazraati_rabbits_v1',BACKUP_KEY:'mazraati_rabbits_backups_v1',CORRUPT_KEY:'mazraati_rabbits_corrupt_recovery_v1',storageLoadError:null,cageMigrationBackup:null,fresh:()=>({rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]}),normalizeRabbitCageFields:()=>false};
  vm.createContext(context);
  vm.runInContext(source+'; result=load();',context);
  return {values,result:context.result,error:context.storageLoadError};
 }
 const old={rabbits:[{id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const newer={...old,rabbits:[{id:'F1'},{id:'B37'}]};
 const backups=[old,newer].map((data,i)=>({id:'b'+i,data:JSON.stringify(data)}));
 const missing=boot({'mazraati_rabbits_backups_v1':JSON.stringify(backups)});
 assert.equal(missing.result.rabbits.length,2);
 assert.equal(missing.values.get('mazraati_rabbits_v1'),JSON.stringify(newer));
 const healthy=boot({'mazraati_rabbits_v1':JSON.stringify(old),'mazraati_rabbits_backups_v1':JSON.stringify(backups)});
 assert.equal(healthy.result.rabbits.length,1);
 assert.equal(healthy.values.get('mazraati_rabbits_v1'),JSON.stringify(old));
 const corruptRaw='{broken';
 const corrupt=boot({'mazraati_rabbits_v1':corruptRaw,'mazraati_rabbits_backups_v1':JSON.stringify(backups)});
 assert.equal(corrupt.result.rabbits.length,2);
 assert.equal(corrupt.values.get('mazraati_rabbits_corrupt_recovery_v1'),corruptRaw);
 assert.equal(corrupt.values.get('mazraati_rabbits_v1'),JSON.stringify(newer));
});
