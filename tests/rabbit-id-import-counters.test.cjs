const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
test('JSON restore preserves independent M/F/B high-water counters after old records were deleted',()=>{
 const start=app.indexOf('// Keep each independent ID sequence monotonic across JSON export/import');
 const end=app.indexOf('\n return d',start);
 assert.ok(start>=0&&end>start,'restore counter normalization must exist');
 const body=app.slice(start,end);
 const normalize=vm.runInNewContext('(function(d){'+body+';return d.rabbitIdCounters})');
 const restored=normalize({rabbitIdCounters:{M:12,F:3,B:8},rabbits:[{id:'M2',previousIds:['M15']},{id:'F004',previousIds:['F7']},{id:'B001',previousIds:['B11']}]});
 assert.deepEqual({...restored},{M:15,F:7,B:11});
});
test('legacy JSON restore reconstructs counters from current and previous IDs when counters are missing',()=>{
 const start=app.indexOf('// Keep each independent ID sequence monotonic across JSON export/import');
 const end=app.indexOf('\n return d',start);
 const body=app.slice(start,end);
 const normalize=vm.runInNewContext('(function(d){'+body+';return d.rabbitIdCounters})');
 const restored=normalize({rabbits:[{id:'M003'},{id:'F2',previousIds:['F9']},{id:'B12'}]});
 assert.deepEqual({...restored},{M:3,F:9,B:12});
});

test('existing browser storage rebuilds counters from current and archived identity history',()=>{
 const start=app.indexOf('function fresh(){');
 const end=app.indexOf('let db=load();',start)+'let db=load();'.length;
 assert.ok(start>=0&&end>start,'browser storage loader exists');
 const stored={rabbits:[{id:'M007',sex:'ذكر',previousIds:['M12']},{id:'F2',sex:'أنثى',previousIds:['F10']},{id:'B005',sex:'غير محدد'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
 const raw=JSON.stringify(stored),values=new Map([['farm-key',raw]]);
 const storage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
 const sandbox={KEY:'farm-key',CORRUPT_KEY:'corrupt-key',localStorage:storage};
 vm.createContext(sandbox);
 vm.runInContext(app.slice(start,end)+';this.loaded=db;this.loadError=storageLoadError;',sandbox);
 assert.equal(sandbox.loadError,null);
 assert.deepEqual({...sandbox.loaded.rabbitIdCounters},{M:12,F:10,B:5});
 assert.equal(values.get('farm-key'),raw,'startup migration does not overwrite the saved farm file');
});
