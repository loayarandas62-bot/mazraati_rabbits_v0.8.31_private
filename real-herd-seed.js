(function(root){
 'use strict';
 const KEY='mazraati_rabbits_v1';
 function initialize(storage){
  const existing=storage.getItem(KEY);
  if(existing!==null)return {status:'preserved',bytes:existing.length};
  // The user requested an empty real registry. Never repopulate the retired 41-record snapshot.
  const data={rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]};
  const serialized=JSON.stringify(data);
  storage.setItem(KEY,serialized);
  if(storage.getItem(KEY)!==serialized)throw new Error('empty real registry initialization verification failed');
  return {status:'seeded-empty',rabbits:0,matings:0,litters:0};
 }
 root.MazraatiRealSeed=Object.freeze({initialize});
 try{root.MazraatiRealSeedResult=initialize(root.localStorage)}catch(error){root.MazraatiRealSeedError=String(error&&error.message||error);}
})(globalThis);
