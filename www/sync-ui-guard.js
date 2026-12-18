(function(root){
 'use strict';
 function byId(id){return document.getElementById(id)}
 function say(message){const node=byId('sharedSyncStatus');if(node)node.textContent=message}
 function required(id){const node=byId(id);if(!node)throw Error('عنصر واجهة المزامنة غير موجود: '+id);return node}
 function setup(){
  const ids=['sharedSyncConnectBtn','sharedSyncTestBtn','sharedSyncPreviewBtn','sharedSyncNowBtn'];
  if(!ids.every(id=>byId(id)))return;
  if(!root.MazraatiSharedSync||!root.MazraatiDataMode){say('تعذر تحميل مكوّن المزامنة؛ أعد فتح التطبيق بعد التحديث.');return}
  const sync=root.MazraatiSharedSync.create(root.localStorage);
  const dataKey=root.MazraatiDataMode.REAL_DATA_KEY;
  const keys=['rabbits','matings','litters','reminders','alerts','expenses','sales'];
  function localState(){
   if(root.MazraatiDataMode.readMode(root.localStorage)==='demo')throw Error('المزامنة متوقفة في السجل التجريبي؛ اختر السجل الحقيقي.');
   const raw=root.localStorage.getItem(dataKey);
   if(!raw)throw Error('لم يُعثر على سجل المزرعة المحلي؛ لم تتغير أي بيانات.');
   const state=JSON.parse(raw);
   if(!state||typeof state!=='object'||keys.some(key=>!Array.isArray(state[key])))throw Error('بنية السجل المحلي غير مكتملة؛ أوقفنا المزامنة حمايةً للبيانات.');
   return {raw,state};
  }
  function backup(raw,label){
   const key='mazraati_sync_guard_backup_v1';
   const record={createdAt:new Date().toISOString(),reason:label,data:raw};
   root.localStorage.setItem(key,JSON.stringify(record));
   const saved=JSON.parse(root.localStorage.getItem(key)||'null');
   if(!saved||saved.data!==raw)throw Error('تعذر التحقق من نسخة الأمان؛ لم نتابع.');
  }
  function configFromFields(){
   sync.saveConfig({url:required('sharedSupabaseUrl').value,anonKey:required('sharedSupabaseAnonKey').value,farmId:required('sharedFarmId').value});
  }
  async function run(button,work){
   button.disabled=true;
   try{await work()}
   catch(error){say('تعذر التنفيذ: '+(error&&error.message?error.message:String(error))+'؛ بيانات الهاتف لم تُحذف.')}
   finally{button.disabled=false}
  }
  required('sharedSyncConnectBtn').onclick=()=>run(required('sharedSyncConnectBtn'),async()=>{
   say('جارٍ حفظ الإعدادات وتسجيل الدخول…');
   configFromFields();
   await sync.signIn(required('sharedSyncEmail').value,required('sharedSyncPassword').value);
   required('sharedSyncPassword').value='';
   say('تم تسجيل الدخول بنجاح. اضغط اختبار الاتصال وقراءة السجل المشترك.');
  });
  required('sharedSyncTestBtn').onclick=()=>run(required('sharedSyncTestBtn'),async()=>{
   say('جارٍ اختبار الاتصال وقراءة السجل…');
   const result=await sync.getState();
   const counts=keys.map(key=>result.state[key].length);
   say('نجح الاتصال. إصدار السجل: '+result.revision+'؛ الأرانب: '+counts[0]+'؛ التزاوج: '+counts[1]+'؛ البطون: '+counts[2]+'. لم تتغير البيانات.');
  });
  required('sharedSyncPreviewBtn').onclick=()=>run(required('sharedSyncPreviewBtn'),async()=>{
   say('جارٍ فحص توافق السجلين دون نقل…');
   const current=localState();
   const result=await sync.inspectSync(current.state);
   const names={equal:'السجلان متطابقان.', 'local-empty':'السجل المحلي فارغ والسحابي يحتوي بيانات.', 'cloud-empty':'السجل السحابي فارغ والمحلي يحتوي بيانات.', different:'السجلان مختلفان؛ لم ننقل شيئاً.', 'identity-required':'توجد هويات أرانب ناقصة أو مكررة؛ لم ننقل شيئاً.'};
   say((names[result.status]||result.status)+' إصدار السحابة: '+result.revision+'؛ الأرانب محلي/سحابي: '+result.localCounts.rabbits+'/'+result.cloudCounts.rabbits+'.');
  });
  required('sharedSyncNowBtn').onclick=()=>run(required('sharedSyncNowBtn'),async()=>{
   say('جارٍ التحقق من السجلين وحفظ نسخة أمان قبل أي تغيير…');
   const current=localState();
   if(!sync.session()||!sync.session().access_token)throw Error('سجّل الدخول أولاً من زر حفظ الإعدادات وتسجيل الدخول.');
   const identity=await sync.ensureLegacyRabbitIdentities(current.state);
   if(identity.assigned){
    backup(current.raw,'قبل إضافة هويات ثابتة للأرانب القديمة');
    const identified=JSON.stringify(current.state);
    root.localStorage.setItem(dataKey,identified);
    if(root.localStorage.getItem(dataKey)!==identified)throw Error('فشل حفظ الهويات؛ لم تبدأ المزامنة.');
   }
   const sourceRaw=root.localStorage.getItem(dataKey);
   const result=await sync.synchronize(current.state);
   if(result.status==='download'||result.status==='synced'){
    const next=JSON.stringify(result.state);
    backup(sourceRaw,'قبل تطبيق السجل المشترك');
    root.localStorage.setItem(dataKey,next);
    if(root.localStorage.getItem(dataKey)!==next)throw Error('فشل التحقق من حفظ السجل المدمج؛ احتفظنا بنسخة الأمان.');
    say('نجحت المزامنة وحُفظ السجل. جارٍ تحديث العرض…');
    root.location.reload();
   }else if(result.status==='uploaded')say('تم رفع السجل المحلي إلى السحابة. الإصدار: '+result.revision);
   else if(result.status==='equal')say('السجلان متطابقان. الإصدار: '+result.revision);
   else if(result.status==='needs-reconciliation')say('السجلان مختلفان ولا توجد نقطة أساس مشتركة؛ أوقفنا النقل حمايةً للبيانات.');
   else if(result.status==='identity-required')say('توجد هويات أرانب غير مكتملة؛ لم يتم نقل البيانات.');
   else if(result.status==='conflict')say('تعارض في '+(result.conflicts||[]).length+' سجل؛ لم ندمج السجلات المتعارضة.');
   else if(result.status==='revision-conflict')say('تغير السجل السحابي أثناء التنفيذ؛ لم نستبدل أي بيانات. أعد المحاولة.');
   else say('حالة المزامنة: '+result.status);
  });
  say('واجهة المزامنة جاهزة؛ الأزرار مرتبطة مباشرة بوظائف الاتصال والفحص.');
 }
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})(globalThis);
