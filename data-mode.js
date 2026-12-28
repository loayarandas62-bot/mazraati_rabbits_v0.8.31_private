(function(root){
 'use strict';
 const REAL_DATA_KEY='mazraati_rabbits_loay_independent_v1';
 const DEMO_DATA_KEY='mazraati_rabbits_loay_independent_demo_v1';
 const DATA_MODE_KEY='mazraati_rabbits_loay_independent_data_mode_v1';
 function readMode(storage){
  try{return storage.getItem(DATA_MODE_KEY)==='demo'?'demo':'real'}
  catch(error){return 'real'}
 }
 function hasStoredDataset(storage,mode){
  try{
   const raw=storage.getItem(mode==='demo'?DEMO_DATA_KEY:REAL_DATA_KEY);
   if(raw===null)return false;
   const data=JSON.parse(raw);
   return Boolean(data&&typeof data==='object'&&!Array.isArray(data)&&['rabbits','matings','litters'].every(key=>Array.isArray(data[key])));
  }catch(error){return false}
 }
 function hasDemoMarkers(dataset){
  try{return Boolean(dataset&&Array.isArray(dataset.rabbits)&&dataset.rabbits.filter(r=>String(r?.notes||'').includes('بيانات تجريبية فقط')).length>=2)}catch(error){return false}
 }
 function looksLikeDemoDataset(candidate,demo){
  try{
   if(!candidate||!demo||!Array.isArray(candidate.rabbits)||!Array.isArray(demo.rabbits))return false;
   if(hasDemoMarkers(candidate))return true;
   const a=new Set(candidate.rabbits.map(r=>String(r?.id||'')).filter(Boolean));
   const b=new Set(demo.rabbits.map(r=>String(r?.id||'')).filter(Boolean));
   let overlap=0;for(const id of a)if(b.has(id))overlap++;
   const nearCount=Math.abs(candidate.rabbits.length-demo.rabbits.length)<=5;
   const sameBreeding=(candidate.matings?.length||0)===(demo.matings?.length||0)&&(candidate.litters?.length||0)===(demo.litters?.length||0);
   return nearCount&&sameBreeding&&overlap>=Math.ceil(Math.min(a.size,b.size)*0.85);
  }catch(error){return false}
 }
 function setMode(storage,mode){
  if(mode!=='real'&&mode!=='demo')throw new Error('وضع بيانات غير معروف');
  storage.setItem(DATA_MODE_KEY,mode);
  if(storage.getItem(DATA_MODE_KEY)!==mode)throw new Error('لم يتم حفظ وضع البيانات المطلوب');
  return mode;
 }
 function switchMode(storage,mode){
  if(mode!=='real'&&mode!=='demo')throw new Error('وضع بيانات غير معروف');
  if(!hasStoredDataset(storage,mode))throw new Error(mode==='real'?'السجل الحقيقي غير موجود أو غير مكتمل':'سجل التجربة غير موجود أو غير مكتمل');
  setMode(storage,mode);
  if(readMode(storage)!==mode)throw new Error('لم يتم التحقق من وضع البيانات المطلوب');
  return {mode,key:mode==='demo'?DEMO_DATA_KEY:REAL_DATA_KEY};
 }
 root.MazraatiDataMode=Object.freeze({
  REAL_DATA_KEY,DEMO_DATA_KEY,DATA_MODE_KEY,readMode,setMode,switchMode,hasStoredDataset,hasDemoMarkers,looksLikeDemoDataset,
  dataKey(mode){return mode==='demo'?DEMO_DATA_KEY:REAL_DATA_KEY}
 });
})(globalThis);
