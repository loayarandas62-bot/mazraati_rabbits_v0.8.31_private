(function(root){
 'use strict';
 const REAL_DATA_KEY='mazraati_rabbits_v1';
 const DEMO_DATA_KEY='mazraati_rabbits_demo_v1';
 const DATA_MODE_KEY='mazraati_rabbits_data_mode_v1';
 function readMode(storage){
  try{return storage.getItem(DATA_MODE_KEY)==='demo'?'demo':'real'}
  catch(error){return 'real'}
 }
 function migrateLegacyDemo(storage, legacyData, realData){
  if(!legacyData||!realData||typeof legacyData!=='object'||typeof realData!=='object')throw new Error('بيانات الترحيل غير صالحة');
  const legacyRaw=storage.getItem(REAL_DATA_KEY);
  if(!legacyRaw)throw new Error('لا يوجد سجل قديم لترحيله');
  const parsed=JSON.parse(legacyRaw);
  const counts={rabbits:50,matings:11,litters:6,expenses:8,sales:9};
  for(const key of Object.keys(counts)){
   if(!Array.isArray(parsed[key])||parsed[key].length!==counts[key])throw new Error('السجل القديم لا يطابق بصمة سجل التجربة؛ أوقف الترحيل حمايةً للبيانات');
  }
  if(storage.getItem(DEMO_DATA_KEY)!==null)throw new Error('مساحة التجربة موجودة مسبقاً؛ لن تُستبدل');
  const realRaw=JSON.stringify(realData);
  if(!realRaw||!Array.isArray(realData.rabbits)||realData.rabbits.length!==28||!Array.isArray(realData.matings)||realData.matings.length!==9||!Array.isArray(realData.litters)||realData.litters.length!==7)throw new Error('ملف السجل الحقيقي لا يطابق النسخة المعتمدة');
  storage.setItem(DEMO_DATA_KEY,legacyRaw);
  storage.setItem(REAL_DATA_KEY,realRaw);
  if(storage.getItem(DEMO_DATA_KEY)!==legacyRaw||storage.getItem(REAL_DATA_KEY)!==realRaw)throw new Error('فشل التحقق من حفظ السجلين بعد الترحيل');
  setMode(storage,'real');
  return true;
 }
 function setMode(storage,mode){
  if(mode!=='real'&&mode!=='demo')throw new Error('وضع بيانات غير معروف');
  storage.setItem(DATA_MODE_KEY,mode);
  if(storage.getItem(DATA_MODE_KEY)!==mode)throw new Error('لم يتم حفظ وضع البيانات المطلوب');
  return mode;
 }
 root.MazraatiDataMode=Object.freeze({
  REAL_DATA_KEY,DEMO_DATA_KEY,DATA_MODE_KEY,readMode,setMode,migrateLegacyDemo,
  dataKey(mode){return mode==='demo'?DEMO_DATA_KEY:REAL_DATA_KEY}
 });
})(globalThis);
