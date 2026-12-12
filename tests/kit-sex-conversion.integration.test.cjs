'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('app.js','utf8');
const names=['idWasUsed','allRabbitIdentifiers','latestUsedSerial','rememberRabbitIdHighWater','nextLocalRabbitIds','replaceRabbitId','allocateRabbitIds','migrateSexIdentifiedKitIds'];
const snippets=names.map(name=>{
 const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const match=source.match(new RegExp('^(?:const|function|async function) '+escaped+'\\b[^\\n]*$','m'));
 assert.ok(match,'missing implementation: '+name);
 return match[0];
}).join('\\n');
function fixture(){
 const db={
  rabbits:[
   {id:'M3',sex:'ذكر',previousIds:[]},
   {id:'F4',sex:'أنثى',previousIds:[]},
   {id:'B7',sex:'ذكر',parentIds:{mother:'F4',father:'M3'},previousIds:['B2']},
   {id:'B9',sex:'أنثى',parentIds:{mother:'F4',father:'M3'},previousIds:[]},
   {id:'B11',sex:'غير محدد',previousIds:[]}
  ],
  matings:[{id:'mat1',female:'B9',male:'B7'}],
  litters:[{id:'lit1',mother:'B9',father:'B7'}],
  sales:[],expenses:[],rabbitIdCounters:{M:3,F:4,B:11}
 };
 const context={db,sharedSyncClient:{config:()=>({}),session:()=>null},save(){},console,Date};
 vm.createContext(context);
 vm.runInContext(snippets+'\\nthis.migrate=migrateSexIdentifiedKitIds;',context);
 return {db,context};
}
test('sex-identified B kits receive independent M/F IDs and keep lineage and old IDs',async()=>{
 const {db,context}=fixture();
 assert.equal(await context.migrate(),true);
 const male=db.rabbits.find(r=>r.previousIds.includes('B7'));
 const female=db.rabbits.find(r=>r.previousIds.includes('B9'));
 assert.equal(male.id,'M4');
 assert.equal(female.id,'F5');
 assert.deepEqual(Array.from(male.previousIds),['B2','B7']);
 assert.equal(db.matings[0].female,'F5');
 assert.equal(db.matings[0].male,'M4');
 assert.equal(db.litters[0].mother,'F5');
 assert.equal(db.litters[0].father,'M4');
 assert.equal(db.rabbits.find(r=>r.id==='B11').id,'B11');
});
test('re-running migration does not allocate duplicate IDs or change unresolved kits',async()=>{
 const {db,context}=fixture();
 await context.migrate();
 const ids=db.rabbits.map(r=>r.id);
 assert.equal(await context.migrate(),false);
 assert.deepEqual(Array.from(db.rabbits,r=>r.id),ids);
});
