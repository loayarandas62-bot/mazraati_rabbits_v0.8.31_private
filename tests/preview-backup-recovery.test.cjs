'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('preview seed restores a non-empty user backup from the app backup namespace',()=>{
  const source=fs.readFileSync('real-herd-seed.js','utf8');
  const restored={rabbits:[{id:'F64',sex:'أنثى'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
  const values=new Map([
    ['mazraati_loay_preview_registry_v1',JSON.stringify({rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]})],
    ['mazraati_loay_preview_rabbits_backups_v1',JSON.stringify([{at:'2026-12-20T12:00:00.000Z',data:JSON.stringify(restored)}])]
  ]);
  const localStorage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
  const context={localStorage,Date,JSON,Set,Math,Error,Object,Array,String,Number,Boolean};
  vm.createContext(context);
  vm.runInContext(source,context);
  assert.equal(context.MazraatiRealSeedResult.status,'restored-recent-user-backup');
  assert.deepEqual(JSON.parse(values.get('mazraati_loay_preview_registry_v1')),restored);
});

test('preview seed still preserves a non-empty registry without overwriting it',()=>{
  const source=fs.readFileSync('real-herd-seed.js','utf8');
  const existing={rabbits:[{id:'M1'}],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
  const raw=JSON.stringify(existing),values=new Map([['mazraati_loay_preview_registry_v1',raw]]);
  const localStorage={getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
  const context={localStorage,Date,JSON,Set,Math,Error,Object,Array,String,Number,Boolean};
  vm.createContext(context);vm.runInContext(source,context);
  assert.equal(context.MazraatiRealSeedResult.status,'preserved');
  assert.equal(values.get('mazraati_loay_preview_registry_v1'),raw);
});
