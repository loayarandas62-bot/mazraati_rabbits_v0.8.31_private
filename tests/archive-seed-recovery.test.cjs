'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const KEY='mazraati_rabbits_v1';
function loadSeed(){
 const values=new Map();
 const storage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
 const context={globalThis:{localStorage:storage}};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),context);
 return {api:context.globalThis.MazraatiRealSeed,values};
}
test('restores only missing archived rabbits when the complete reviewed active herd is present',()=>{
 const {api,values}=loadSeed();
 const seed=JSON.parse(values.get(KEY));
 const current={...seed,rabbits:seed.rabbits.filter(r=>!r.archived).map(r=>({...r}))};
 const recovered=api.recoverMissingArchivedRabbits(current);
 assert.equal(current.rabbits.length,28);
 assert.equal(recovered.length,13);
 assert.ok(recovered.every(r=>r.archived===true));
 assert.equal(new Set(recovered.map(r=>r.id)).size,13);
});
test('does not recover seed archives when any baseline active identity is missing',()=>{
 const {api,values}=loadSeed();
 const seed=JSON.parse(values.get(KEY));
 const current={...seed,rabbits:seed.rabbits.filter(r=>!r.archived&&r.id!=='F1').map(r=>({...r}))};
 assert.equal(api.recoverMissingArchivedRabbits(current).length,0);
});
test('recognizes converted rabbits through previousIds and does not overwrite current rows',()=>{
 const {api,values}=loadSeed();
 const seed=JSON.parse(values.get(KEY));
 const active=seed.rabbits.filter(r=>!r.archived).map(r=>({...r}));
 const converted=active.find(r=>r.id==='M1');
 if(converted){converted.id='M99';converted.previousIds=['B1'];}
 const current={...seed,rabbits:active};
 const recovered=api.recoverMissingArchivedRabbits(current);
 assert.equal(recovered.length,13);
 assert.equal(current.rabbits.find(r=>r.id==='M99')?.id,'M99');
});
