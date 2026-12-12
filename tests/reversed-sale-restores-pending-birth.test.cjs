'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const cancel=app.match(/^function cancelPendingMatingsForRabbit\\([^\\n]+$/m)?.[0];
const restore=app.match(/^function restoreSaleRabbit\\([^\\n]+$/m)?.[0];
assert.ok(cancel&&restore,'sale cancellation and restoration helpers exist');
function context(){
 const db={matings:[]};
 const ctx={db,today:()=> '2026-12-12'};
 vm.createContext(ctx);
 vm.runInContext(cancel+'\\n'+restore+'\\nthis.cancel=cancelPendingMatingsForRabbit;this.restore=restoreSaleRabbit;',ctx);
 return {ctx,db};
}
test('reversing a sale restores the female pending birth date and previous mating state',()=>{
 const {ctx,db}=context();
 const mating={id:'pair-1',female:'F1',date:'2026-12-01',due:'2026-12-31',done:false,outcome:'حامل'};
 db.matings.push(mating);
 const female={id:'F1',archived:true,archiveReason:'تم بيعه',status:'تم بيعه',cage:'',cageBeforeArchive:'C1',statusBeforeArchive:'سليم',archiveSaleId:'sale-1'};
 assert.equal(ctx.cancel(female,'تم بيعه','2026-12-12'),1);
 assert.equal(mating.due,null);
 assert.equal(mating.outcome,'أُلغي بسبب بيع الأنثى');
 ctx.restore(female);
 assert.equal(female.archived,false);
 assert.equal(female.cage,'C1');
 assert.equal(mating.due,'2026-12-31');
 assert.equal(mating.done,false);
 assert.equal(mating.outcome,'حامل');
 assert.equal(mating.cancelledAt,undefined);
});
test('reversing a sale does not revive a mating canceled because the female died',()=>{
 const {ctx,db}=context();
 const mating={id:'pair-2',female:'F2',date:'2026-12-01',due:'2026-12-31',done:false};
 db.matings.push(mating);
 const female={id:'F2',archived:true,archiveReason:'نافق',status:'نافق',statusBeforeArchive:'سليم'};
 ctx.cancel(female,'نافق','2026-12-12');
 ctx.restore(female);
 assert.equal(mating.due,null);
 assert.equal(mating.outcome,'أُلغي بسبب نفوق الأنثى');
 assert.ok(mating.cancelledAt);
});
