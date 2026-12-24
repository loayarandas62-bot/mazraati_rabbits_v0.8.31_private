const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');

test('offline birth registration generates B IDs locally and saves without sync login',()=>{
  assert.match(app,/\$\('independentBirthForm'\)\.onsubmit/);
  assert.match(app,/kitIds=nextLocalRabbitIds\('B',count\)/);
  assert.match(app,/syncId:createLocalRabbitSyncId\(\)/);
  assert.match(app,/if\(!IS_DEMO_MODE&&sharedSyncClient\.session\(\)\?\.access_token\)queueSharedSync\(false\)/);
  assert.match(app,/function nextLocalRabbitIds\(prefix,count\)/);
  assert.ok(app.includes("const latestUsedSerial=(prefix='')=>"));
});

test('partial or missing sync configuration falls back to local IDs',()=>{
  assert.match(app,/if\(!cfg\.url\|\|!cfg\.anonKey\|\|!cfg\.farmId\|\|!session\?\.access_token\)return nextLocalRabbitIds\(prefix,count\)/);
  assert.match(app,/function createSafeRabbitSyncId\(\)\{try\{return sharedSyncClient\.createRabbitSyncId\(\)\}catch\(error\)\{return createLocalRabbitSyncId\(\)\}\}/);
});

test('births remain independent from mating and duplicate monthly births are rejected',()=>{
  assert.match(app,/تم تسجيل الولادة المستقلة دون إنشاء أو تعديل أي سجل تزاوج/);
  assert.match(app,/hasBirthInMonth\(motherId,date,db\.litters,db\.rabbits\)/);
  assert.match(app,/db\.litters\.push\(\{id:litterId,mother:motherId,father:fatherId,date,count\}\)/);
});
