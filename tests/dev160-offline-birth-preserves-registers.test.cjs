'use strict';
const fs=require('node:fs');
const test=require('node:test');
const assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('independent birth form remains separate from mating records',()=>{
 assert.ok(html.includes('id="independentBirthForm"'));
 assert.match(app,/\$\('independentBirthForm'\)\.onsubmit=async/);
 assert.match(app,/تم تسجيل الولادة المستقلة دون إنشاء أو تعديل أي سجل تزاوج/);
 assert.match(app,/db\.litters\.push\(\{id:litterId,mother:motherId,father:fatherId,date,count\}\)/);
});

test('birth kits receive sequential local B IDs without mandatory cloud login',()=>{
 assert.match(app,/function nextLocalRabbitIds\(prefix,count\)/);
 assert.match(app,/async function allocateRabbitIds\(prefix,count=1\)/);
 assert.match(app,/if\(!cfg\.url\|\|!cfg\.anonKey\|\|!cfg\.farmId\|\|!session\?\.access_token\)return nextLocalRabbitIds\(prefix,count\)/);
 assert.match(app,/catch\(error\)\{return nextLocalRabbitIds\(prefix,count\)\}/);
 assert.match(app,/function createSafeRabbitSyncId\(\)\{try\{return sharedSyncClient\.createRabbitSyncId\(\)\}catch\(error\)\{return createLocalRabbitSyncId\(\)\}\}/);
 assert.match(app,/if\(!IS_DEMO_MODE&&sharedSyncClient\.session\(\)\?\.access_token\)queueSharedSync\(false\)/);
});

test('mating delete action remains available',()=>{
 assert.match(app,/data-delete-mating/);
 assert.match(app,/حذف سجل التزاوج/);
});

test('original weaning and cage panels are present and rendered',()=>{
 assert.ok(html.includes('data-tab="weaning"'));
 assert.ok(html.includes('id="weaningPanel"'));
 assert.ok(html.includes('id="weaningRecordForm"'));
 assert.ok(html.includes('data-tab="cages"'));
 assert.ok(html.includes('id="cagesPanel"'));
 assert.match(app,/renderCages\(\);renderWeaning\(\);renderStats\(\)/);
});
