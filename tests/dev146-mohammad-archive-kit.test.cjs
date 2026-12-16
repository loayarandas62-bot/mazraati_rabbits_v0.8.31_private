'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');

function recoveryHelper(){
 const start=app.indexOf('function missingArchivedRabbitsFromBackups(');
 const end=app.indexOf('function recoverMissingArchivedRabbitsAtStartup',start);
 assert.ok(start>=0&&end>start);
 const context={};
 vm.runInNewContext(app.slice(start,end)+';this.recover=missingArchivedRabbitsFromBackups;',context);
 return context.recover;
}

test('missing archived rabbits are recovered from local backups without replacing current records',()=>{
 const recover=recoveryHelper();
 const current=[{id:'B24',name:'edited B24',archived:false,syncId:'active-24'}];
 const backup={data:JSON.stringify({rabbits:[
  {id:'B24',name:'old B24',archived:true,syncId:'active-24'},
  {id:'B25',name:'B25',archived:true,syncId:'archive-25'},
  {id:'B26',name:'B26',archived:true,syncId:'archive-26'}
 ]})};
 const restored=recover(current,[backup]);
 assert.deepEqual(Array.from(restored,r=>r.id),['B25','B26']);
 assert.equal(restored[0].archived,true);
 assert.equal(current[0].name,'edited B24');
});

test('recovery avoids duplicates by rabbit ID and stable sync identity',()=>{
 const recover=recoveryHelper();
 const current=[
  {id:'B25',archived:false,syncId:'same-id'},
  {id:'M8',archived:false,syncId:'same-sync'}
 ];
 const backups=[{data:JSON.stringify({rabbits:[
  {id:'B25',archived:true,syncId:'same-id'},
  {id:'B99',archived:true,syncId:'same-sync'},
  {id:'B26',archived:true,syncId:'new-sync'}
 ]})}];
 assert.deepEqual(Array.from(recover(current,backups),r=>r.id),['B26']);
});

test('invalid backups are ignored and the current registry is never changed',()=>{
 const recover=recoveryHelper();
 const current=[{id:'F1',archived:false}];
 assert.deepEqual(Array.from(recover(current,[{data:'{broken'},{data:'{}'}])),[]);
 assert.deepEqual(current,[{id:'F1',archived:false}]);
});

test('startup runs archive recovery only in the real dataset and updates the last serial from recovered IDs',()=>{
 assert.match(app,/const recoveredArchivedAtStartup=recoverMissingArchivedRabbitsAtStartup\(\)/);
 assert.match(app,/if\(IS_DEMO_MODE\|\|storageLoadError\)return 0/);
 const start=app.indexOf('const latestAssignedRabbitId=');
 const end=app.indexOf('function replaceRabbitId',start);
 const context={};
 vm.runInNewContext(app.slice(start,end)+';this.latest=latestAssignedRabbitId;',context);
 assert.equal(context.latest([{id:'B24'},{id:'B25',archived:true},{id:'B37',archived:true}]),'B37');
});


test('converted M/F offspring no longer appear in the active B kit list or kit count',()=>{
 assert.match(app,/const young=db\\.rabbits\\.filter\\(r=>isKitRecord\\(r\\)&&!r\\.archived\\)/);
 assert.match(app,/\\['الصغار',a\\.filter\\(isKitRecord\\)\\.length\\]/);
 assert.match(app,/const isOffspringRecord=r=>Boolean\\(r&&\\(r\\.litterId\\|\\|isKitRecord\\(r\\)\\)\\)/);
});
