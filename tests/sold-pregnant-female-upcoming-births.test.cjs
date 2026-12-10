const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const helper=app.match(/^function activePendingMatings\(matings=db\.matings,rabbits=db\.rabbits\)\{[\s\S]*?^\}/m)?.[0];
assert.ok(helper,'active pending mating filter exists');
const context={db:{matings:[],rabbits:[]}};
vm.createContext(context);
vm.runInContext(helper+';this.filter=activePendingMatings;',context);
test('selling or archiving a pregnant female removes her from upcoming births without deleting history',()=>{
 const rabbits=[{id:'F1',sex:'أنثى'},{id:'F2',sex:'أنثى',archived:true},{id:'M1',sex:'ذكر'}];
 const matings=[{id:'A',female:'F1',done:false},{id:'B',female:'F2',done:false},{id:'C',female:'F1',done:true},{id:'D',female:'M1',done:false}];
 assert.deepEqual(Array.from(context.filter(matings,rabbits),m=>m.id),['A']);
 rabbits[0].archived=true;
 assert.deepEqual(Array.from(context.filter(matings,rabbits),m=>m.id),[]);
 assert.equal(matings.length,4,'mating history remains preserved');
});
test('dashboard statistics, birth selection, alerts, and due alarms use active pregnant females only',()=>{
 assert.match(app,/const a=activeRabbits\(\),pending=activePendingMatings\(\),pregnant=/);
 assert.match(app,/const eligible=activePendingMatings\(\)\.filter/);
 assert.match(app,/activePendingMatings\(\)\.filter\(m=>!m\.seen\)/);
 assert.match(app,/activePendingMatings\(\)\.filter\(m=>!m\.seen&&validDate\(m\.due\)/);\n assert.match(app,/const currentMatings=activePendingMatings\(\)/);\n assert.match(app,/pending\.filter\(m=>m\.outcome!==\'لم يحدث حمل\'&&m\.due>=today\(\)\)\.length/);\n assert.match(app,/pending=activePendingMatings\(\)/);
});
