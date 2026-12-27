'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const KEY='mazraati_loay_preview_registry_v1';
const BACKUPS='mazraati_loay_preview_backups_v1';
function run(initial={}){
 const values=new Map(Object.entries(initial));
 const storage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
 const context={globalThis:{localStorage:storage}};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),context);
 return {result:context.globalThis.MazraatiRealSeedResult,values};
}
const empty={rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
test('a first install with no registry still receives the reviewed seed',()=>{
 const {result,values}=run();
 assert.equal(result.status,'seeded');
 assert.ok(JSON.parse(values.get(KEY)).rabbits.length>0);
});
test('an existing empty registry is preserved instead of being replaced by an older seed',()=>{
 const raw=JSON.stringify(empty);
 const {result,values}=run({[KEY]:raw});
 assert.equal(result.status,'preserved-empty-placeholder');
 assert.equal(values.get(KEY),raw);
});
test('an existing empty registry restores the newest verified user backup newer than the seed baseline',()=>{
 const newer={...empty,rabbits:[{id:'F1',cage:'C1',cageHistory:[{date:'2026-12-22',to:'C1'}]}],litters:[{id:'L-new',date:'2026-12-23'}]};
 const backups=[
  {id:'old',at:'2026-12-10T10:00:00.000Z',data:JSON.stringify({...empty,rabbits:[{id:'OLD'}]})},
  {id:'new',at:'2026-12-22T10:00:00.000Z',data:JSON.stringify(newer)}
 ];
 const {result,values}=run({[KEY]:JSON.stringify(empty),[BACKUPS]:JSON.stringify(backups)});
 assert.equal(result.status,'restored-recent-user-backup');
 const restored=JSON.parse(values.get(KEY));
 assert.equal(restored.rabbits[0].cageHistory[0].date,'2026-12-22');
 assert.equal(restored.litters[0].date,'2026-12-23');
});
test('an older backup is not silently restored over an existing empty registry',()=>{
 const raw=JSON.stringify(empty);
 const backups=[{id:'old',at:'2026-12-10T10:00:00.000Z',data:JSON.stringify({...empty,rabbits:[{id:'OLD'}]})}];
 const {result,values}=run({[KEY]:raw,[BACKUPS]:JSON.stringify(backups)});
 assert.equal(result.status,'preserved-empty-placeholder');
 assert.equal(values.get(KEY),raw);
});

test('weaning records and all weaning fields survive backup restoration byte-for-byte',()=>{
 const weaning={
  ...empty,
  rabbits:[
   {id:'B1',weaningDate:'2026-12-22',weaningWeight:620,weaningAge:35,weaningGrowthRate:17.7},
   {id:'B10',weaning:{date:'2026-12-22',weight:590,ageDays:35,growthRate:16.8}}
  ],
  weaningRecords:[
   {id:'W-B1',rabbitId:'B1',date:'2026-12-22',weight:620,ageDays:35,growthRate:17.7},
   {id:'W-B10',rabbitId:'B10',date:'2026-12-22',weight:590,ageDays:35,growthRate:16.8}
  ],
  litters:[{id:'L-weaning',date:'2026-11-17',weaningDate:'2026-12-22'}]
 };
 const raw=JSON.stringify(weaning);
 const backups=[{id:'with-weaning',at:'2026-12-23T10:00:00.000Z',data:raw}];
 const {result,values}=run({[KEY]:JSON.stringify(empty),[BACKUPS]:JSON.stringify(backups)});
 assert.equal(result.status,'restored-recent-user-backup');
 assert.equal(values.get(KEY),raw);
 const restored=JSON.parse(values.get(KEY));
 assert.deepEqual(restored.weaningRecords,weaning.weaningRecords);
 assert.deepEqual(restored.rabbits,weaning.rabbits);
});

test('cage assignments and complete cage history survive backup restoration unchanged',()=>{
 const herd={
  ...empty,
  rabbits:[
   {id:'F1',cage:'C3',cageNumber:'C3',cageHistory:[
    {date:'2026-11-27',from:'C2',to:'C3',reason:'نقل القفص'},
    {date:'2026-12-22',from:'C3',to:'C1',reason:'تحديث القفص'}
   ]},
   {id:'M2',cage:'C8',cageNumber:'C8',cageHistory:[
    {date:'2026-12-20',from:'C7',to:'C8',reason:'نقل'}
   ]}
  ]
 };
 const raw=JSON.stringify(herd);
 const backups=[{id:'with-cages',at:'2026-12-23T11:00:00.000Z',data:raw}];
 const {result,values}=run({[KEY]:JSON.stringify(empty),[BACKUPS]:JSON.stringify(backups)});
 assert.equal(result.status,'restored-recent-user-backup');
 assert.equal(values.get(KEY),raw);
 const restored=JSON.parse(values.get(KEY));
 assert.deepEqual(restored.rabbits,herd.rabbits);
});
