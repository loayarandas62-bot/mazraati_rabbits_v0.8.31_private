(function(root){
 'use strict';
 const IDS=['sharedSyncConnectBtn','sharedSyncTestBtn','sharedSyncPreviewBtn','sharedSyncNowBtn'];
 let bound=false;
 function byId(id){return root.document.getElementById(id)}
 function say(message){const node=byId('sharedSyncStatus');if(node)node.textContent=message}
 function required(id){const node=byId(id);if(!node)throw Error('عنصر واجهة المزامنة غير موجود: '+id);return node}
 function setup(){
  try{
   if(!IDS.every(id=>byId(id))){say('تعذر العثور على أزرار المزامنة في الصفحة.');return}
   if(!root.MazraatiSharedSync){say('ملف shared-sync.js لم يُحمّل؛ أوقفنا المزامنة.');return}
   if(!root.MazraatiDataMode){say('ملف data-mode.js لم يُحمّل؛ أوقفنا المزامنة.');return}
   if(bound)return;
   const sync=root.__mazraatiSharedSyncClient;if(!sync)throw Error('عميل المزامنة الأساسي غير جاهز؛ أعد تحميل التطبيق قبل تسجيل الدخول أو حجز الأرقام.');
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
    root.localStorage.setItem(key,JSON.stringify({createdAt:new Date().toISOString(),reason:label,data:raw}));
    const saved=JSON.parse(root.localStorage.getItem(key)||'null');
    if(!saved||saved.data!==raw)throw Error('تعذر التحقق من نسخة الأمان؛ لم نتابع.');
   }
   function configFromFields(){
    sync.saveConfig({url:required('sharedSupabaseUrl').value,anonKey:required('sharedSupabaseAnonKey').value,farmId:required('sharedFarmId').value});
   }
   async function run(button,work){
    button.disabled=true;
    say('تم الضغط؛ جارٍ التنفيذ…');
    try{await work()}
    catch(error){say('تعذر التنفيذ: '+(error&&error.message?error.message:String(error))+'؛ بيانات الهاتف لم تُحذف.')}
    finally{button.disabled=false}
   }
   const handlers={
    sharedSyncConnectBtn:()=>run(required('sharedSyncConnectBtn'),async()=>{
     say('جارٍ حفظ الإعدادات وتسجيل الدخول…');configFromFields();
     await sync.signIn(required('sharedSyncEmail').value,required('sharedSyncPassword').value);
     required('sharedSyncPassword').value='';
     const verified=await sync.getState();
     if(!verified||!verified.state||!Number.isFinite(Number(verified.revision)))throw Error('لم يثبت اختبار الجلسة؛ أعد تسجيل الدخول قبل تحويل الجنس.');
     const active=sync.session();
     if(!active||!active.access_token)throw Error('لم تُحفظ جلسة الدخول على هذا الجهاز؛ أعد تسجيل الدخول.');
     say('تم تسجيل الدخول والتحقق من الجلسة وقراءة السجل السحابي بنجاح. هذا الجهاز جاهز لحجز أرقام مشتركة.');
    }),
    sharedSyncTestBtn:()=>run(required('sharedSyncTestBtn'),async()=>{
     say('جارٍ اختبار الاتصال وقراءة السجل…');
     const result=await sync.getState(),counts=keys.map(key=>result.state[key].length);
     say('نجح الاتصال. إصدار السجل: '+result.revision+'؛ الأرانب: '+counts[0]+'؛ التزاوج: '+counts[1]+'؛ البطون: '+counts[2]+'. لم تتغير البيانات.');
    }),
    sharedSyncPreviewBtn:()=>run(required('sharedSyncPreviewBtn'),async()=>{
     say('جارٍ فحص توافق السجلين دون نقل…');
     const current=localState(),result=await sync.inspectSync(current.state);
     const names={equal:'السجلان متطابقان.','local-empty':'السجل المحلي فارغ والسحابي يحتوي بيانات.','cloud-empty':'السجل السحابي فارغ والمحلي يحتوي بيانات.',different:'السجلان مختلفان؛ لم ننقل شيئاً.','identity-required':'توجد هويات أرانب ناقصة أو مكررة؛ لم ننقل شيئاً.'};
     say((names[result.status]||result.status)+' إصدار السحابة: '+result.revision+'؛ الأرانب محلي/سحابي: '+result.localCounts.rabbits+'/'+result.cloudCounts.rabbits+'.');
    }),
    sharedSyncNowBtn:()=>run(required('sharedSyncNowBtn'),async()=>{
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
     let allowFirstTransfer=false;
     if(!sync.readBase()){
      const preview=await sync.inspectSync(current.state),collections=keys;
      const localEmpty=collections.every(key=>preview.localCounts[key]===0);
      const remoteEmpty=collections.every(key=>preview.cloudCounts[key]===0);
      if(!preview.localIdentity?.ready||(preview.cloudIdentity?.duplicates?.length||0)>0)throw Error('توجد هويات أرانب ناقصة محلياً أو مكررة سحابياً؛ أوقفنا النقل حتى إصلاح الهوية.');
      if(!localEmpty&&!remoteEmpty&&preview.status==='different')throw Error('السجلان يحتويان بيانات مختلفة ولا توجد نقطة أساس مشتركة؛ أوقفنا النقل لحماية السجلات.');
      if(!localEmpty&&remoteEmpty){
       const summary='تأكيد الرفع الأول: '+collections.map(key=>key+' '+preview.localCounts[key]).join('، ')+'. هل تؤكد؟ لن تُحذف بيانات الهاتف.';
       if(!root.confirm(summary))throw Error('أُلغيت عملية الرفع الأول؛ لم تتغير بيانات الهاتف أو السحابة.');
       allowFirstTransfer=true;
      }
      if(localEmpty&&!remoteEmpty){
       const summary='تأكيد استعادة السجل المشترك: '+collections.map(key=>key+' '+preview.cloudCounts[key]).join('، ')+'. هل تؤكد؟ لن تُحذف بيانات السحابة.';
       if(!root.confirm(summary))throw Error('أُلغيت الاستعادة؛ لم تتغير بيانات الهاتف أو السحابة.');
       allowFirstTransfer=true;
      }
     }
     const sourceRaw=root.localStorage.getItem(dataKey),result=await sync.synchronize(current.state,undefined,allowFirstTransfer);
     if(result.status==='download'||result.status==='synced'){
      const next=JSON.stringify(result.state);backup(sourceRaw,'قبل تطبيق السجل المشترك');
      root.localStorage.setItem(dataKey,next);
      if(root.localStorage.getItem(dataKey)!==next)throw Error('فشل التحقق من حفظ السجل المدمج؛ احتفظنا بنسخة الأمان.');
      say('نجحت المزامنة وحُفظ السجل. جارٍ تحديث العرض…');root.location.reload();
     }else if(result.status==='uploaded')say('تم رفع السجل المحلي إلى السحابة. الإصدار: '+result.revision);
     else if(result.status==='equal')say('السجلان متطابقان. الإصدار: '+result.revision);
     else if(result.status==='needs-reconciliation')say('السجلان مختلفان ولا توجد نقطة أساس مشتركة؛ أوقفنا النقل حمايةً للبيانات.');
     else if(result.status==='identity-required')say('توجد هويات أرانب غير مكتملة؛ لم يتم نقل البيانات.');
     else if(result.status==='conflict')say('تعارض في '+(result.conflicts||[]).length+' سجل؛ لم ندمج السجلات المتعارضة.');
     else if(result.status==='revision-conflict')say('تغير السجل السحابي أثناء التنفيذ؛ لم نستبدل أي بيانات. أعد المحاولة.');
     else say('حالة المزامنة: '+result.status);
    })
   };
   // Use document-level capture delegation so controls remain actionable even if
   // an earlier app listener was registered incorrectly or never reached.
   if(!root.document.__mazraatiSyncCaptureBound){
    root.document.addEventListener('click',event=>{
     let button=null;
     const path=typeof event.composedPath==='function'?event.composedPath():[];
     for(const node of path){
      if(node&&node.nodeType===1&&IDS.includes(node.id)){button=node;break}
     }
     if(!button){
      let target=event.target;
      if(target&&target.nodeType===3)target=target.parentElement;
      while(target&&target!==root.document){
       if(target.nodeType===1&&IDS.includes(target.id)){button=target;break}
       target=target.parentElement;
      }
     }
     if(!button)return;
     const handler=handlers[button.id];
     if(typeof handler!=='function')return;
     event.preventDefault();
     event.stopImmediatePropagation();
     handler();
    },true);
    root.document.__mazraatiSyncCaptureBound=true;
   }
   bound=true;
   say('تم تفعيل مستمع مباشر لأزرار المزامنة الأربعة. لم يتم الاتصال أو نقل البيانات بعد.');
  }catch(error){say('خطأ في تهيئة واجهة المزامنة: '+(error&&error.message?error.message:String(error)))}
 }
 if(root.document.readyState==='loading'){
  root.document.addEventListener('DOMContentLoaded',setup,{once:true});
  root.document.addEventListener('readystatechange',()=>{if(root.document.readyState!=='loading')setup()});
 }else setup();
})(globalThis);
