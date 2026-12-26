'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('independent birth form remains separate from mating records',()=>{
 assert.ok(html.includes('id="independentBirthForm"'));
 assert.match(app,/\$\('independentBirthForm'\)\.onsubmit=async/);
 assert.match(app,/تم تسجيل الولادة المستقلة وإنهاء الولادة المتوقعة المرتبطة بها إن وُجدت/);
 assert.match(app,/db\.litters\.push\(\{id:litterId,mother:motherId,father:fatherId,date,count\}\)/);
});

test('only independent birth uses local B allocation when sync is not available',()=>{
 assert.match(app,/async function allocateBirthKitIds\(count=1\)/);
 assert.match(app,/const localIds=nextLocalRabbitIds\('B',count\)/);
 assert.match(app,/return localIds/);
 assert.match(app,/kitIds=await allocateBirthKitIds\(count\)/);
 assert.match(app,/id:kitId,syncId:createLocalRabbitSyncId\(\),name:kitId/);
 assert.match(app,/async function allocateRabbitIds\(prefix,count=1\)[\s\S]*?if\(!cfg\.url\|\|!cfg\.anonKey\|\|!cfg\.farmId\|\|!sharedSyncClient\.session\(\)\?\.access_token\)throw Error/);
});

test('birth kit IDs continue from B47 without duplicates',async()=>{
 const start=app.indexOf('const idWasUsed='),end=app.indexOf('function findPreviousRabbitIdForPrefix',start);
 assert.ok(start>=0&&end>start);
 const db={rabbits:[{id:'B47'},{id:'M8'},{id:'B2'}]};
 const client={config:()=>({url:'https://example.supabase.co',anonKey:'',farmId:'farm'}),session:()=>null};
 const allocate=new Function('db','sharedSyncClient',app.slice(start,end)+';return allocateBirthKitIds;')(db,client);
 assert.deepEqual(await allocate(3),['B48','B49','B50']);
});

test('mating delete action remains available',()=>{
 assert.match(app,/data-delete-mating/);
 assert.match(app,/حذف سجل التزاوج/);
});

test('weaning register remains inside weights and the unnecessary separate cage screen stays removed',()=>{
 assert.ok(html.includes('id="weightsPanel"'));
 assert.ok(html.includes('id="farmWeightList"'));
 assert.ok(html.includes('id="farmWeaningList"'));
 assert.ok(!html.includes('data-tab="weaning"'));
 assert.ok(!html.includes('id="weaningPanel"'));
 assert.ok(!html.includes('data-tab="cages"'));
 assert.ok(!html.includes('id="cagesPanel"'));
 assert.match(app,/renderWeights\(\);renderStats\(\)/);
});
