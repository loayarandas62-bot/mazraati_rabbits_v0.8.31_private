'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const app=fs.readFileSync('app.js','utf8');
const start=app.indexOf('// First upload is never automatic');
const end=app.indexOf('// A clean Mohammad installation',start);
const guard=app.slice(start,end);

test('dev157 first upload guard runs before legacy identity mutation and sync',()=>{
 assert.notEqual(start,-1);
 assert.ok(end>start);
 assert.ok(app.indexOf('ensureLegacyRabbitIdentities(db)')>end);
 assert.ok(app.indexOf('sharedSyncClient.synchronize(')>end);
});

test('first upload guard checks all seven shared collections and only treats a truly empty cloud as empty',()=>{
 for(const key of ['rabbits','matings','litters','reminders','alerts','expenses','sales']){
  assert.ok(guard.includes("'"+key+"'"),'missing collection '+key);
 }
 assert.match(guard,/localHasRecords/);
 assert.match(guard,/remoteEmpty=collections\.every\(key=>Array\.isArray\(firstRemote\.state\[key\]\)&&firstRemote\.state\[key\]\.length===0\)/);
});

test('background sync never performs the initial upload without manual confirmation',()=>{
 assert.match(guard,/if\(!manual\)[\s\S]*?أوقفنا الرفع التلقائي/);
 assert.match(guard,/if\(!manual\)[\s\S]*?return/);
});

test('cancelled first-upload confirmation exits before any sync operation',()=>{
 assert.match(guard,/if\(!confirm\(summary\)\)[\s\S]*?return/);
 assert.match(guard,/بقيت بيانات الهاتف والسحابة كما هي/);
 assert.doesNotMatch(guard,/putState\(|synchronize\(/);
});


test('manual rabbit ID changes are blocked while shared sync is configured',()=>{
 assert.match(app,/requestedId!==r\.id&&hasAnySyncSetting/);
 assert.match(app,/تغيير رقم الأرنب يدوياً غير مسموح أثناء إعداد المزامنة/);
});


test('shared ID reservations are blocked until the first device reconciliation has a base snapshot',()=>{
 assert.match(app,/if\(!sharedSyncClient\.readBase\(\)\)throw Error\('يجب إكمال أول مزامنة ومعالجة اختلاف سجلي الجهازين قبل حجز أرقام جديدة/);
});


test('purchase edit cannot inject manually chosen rabbit IDs while shared sync is configured',()=>{
 assert.match(app,/nextIds\.some\(id=>!oldIds\.includes\(id\)\)\)\)\{alert\('رقم الشراء الجديد غير صالح أو مستخدم سابقاً، أو لا يمكن إضافة أرقام يدوية أثناء إعداد المزامنة/);
});


test('backup import restores locally without triggering background cloud sync',()=>{
 assert.match(app,/let holdNextSharedSync=false;/);
 assert.match(app,/const holdSharedSync=holdNextSharedSync;holdNextSharedSync=false;/);
 assert.match(app,/!IS_DEMO_MODE&&!holdSharedSync\)queueSharedSync\(false\)/);
 assert.match(app,/db=imported;holdNextSharedSync=true;[\s\S]*?if\(!save\(\)\)/);
});

test('in-app backup restore remains local until the user reviews sync preview',()=>{
 assert.match(app,/db=restored;holdNextSharedSync=true;if\(save\(\)\)/);
 assert.match(app,/تمت استعادة النسخة محلياً فقط؛ لم تُرسل البيانات للسحابة/);
});
