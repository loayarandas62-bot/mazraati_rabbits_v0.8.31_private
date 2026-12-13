(function(root){
 'use strict';
 const REAL_DATA_KEY='mazraati_rabbits_v1';
 const DEMO_DATA_KEY='mazraati_rabbits_demo_v1';
 const DATA_MODE_KEY='mazraati_rabbits_data_mode_v1';
 function readMode(storage){
  try{return storage.getItem(DATA_MODE_KEY)==='demo'?'demo':'real'}
  catch(error){return 'real'}
 }
 function hasStoredDataset(storage,mode){
  try{
   const raw=storage.getItem(mode==='demo'?DEMO_DATA_KEY:REAL_DATA_KEY);
   if(raw===null)return false;
   const data=JSON.parse(raw);
   return Boolean(data&&typeof data==='object'&&!Array.isArray(data)&&Array.isArray(data.rabbits)&&Array.isArray(data.matings)&&Array.isArray(data.litters));
  }catch(error){return false}
 }
 function setMode(storage,mode){
  if(mode!=='real'&&mode!=='demo')throw new Error('وضع بيانات غير معروف');
  storage.setItem(DATA_MODE_KEY,mode);
  if(storage.getItem(DATA_MODE_KEY)!==mode)throw new Error('لم يتم حفظ وضع البيانات المطلوب');
  return mode;
 }
 root.MazraatiDataMode=Object.freeze({
  REAL_DATA_KEY,DEMO_DATA_KEY,DATA_MODE_KEY,readMode,setMode,hasStoredDataset,
  dataKey(mode){return mode==='demo'?DEMO_DATA_KEY:REAL_DATA_KEY}
 });
})(globalThis);
