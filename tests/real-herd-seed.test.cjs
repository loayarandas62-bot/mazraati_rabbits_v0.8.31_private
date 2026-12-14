'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function runSeed(initial=null){
 const values=new Map(initial===null?[]:[['mazraati_rabbits_v1',initial]]);
 const storage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
 const context={globalThis:{localStorage:storage}};
 vm.runInNewContext(fs.readFileSync('real-herd-seed.js','utf8'),context);
 return {result:context.globalThis.MazraatiRealSeedResult,values,storage};
}

test('fresh real registry starts empty and never restores the retired 41-record snapshot',()=>{
 const {result,values}=runSeed();
 assert.equal(result.status,'seeded-empty');
 const state=JSON.parse(values.get('mazraati_rabbits_v1'));
 for(const key of ['rabbits','matings','litters','reminders','alerts','expenses','sales'])assert.deepEqual(state[key],[]);
 assert.equal(state.rabbits.length,0);
});

test('existing real registry is preserved byte-for-byte; initializer never clears existing records',()=>{
 const original=JSON.stringify({rabbits:[{id:'F1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]});
 const {result,values}=runSeed(original);
 assert.equal(result.status,'preserved');
 assert.equal(values.get('mazraati_rabbits_v1'),original);
});
