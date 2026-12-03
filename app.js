const KEY='mazraati_rabbits_v1';
const BACKUP_KEY='mazraati_rabbits_backups_v1';
const CORRUPT_KEY='mazraati_rabbits_corrupt_recovery_v1';
const MAX_BACKUPS=10;
const $=id=>document.getElementById(id);
// Android WebView compatibility: use the native dialog API when available,
// and a safe non-modal fallback rather than aborting the whole interaction.
function showAppDialog(dialog){if(!dialog)return;try{if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','')}catch(error){dialog.setAttribute('open','');console.error('dialog-open',error)}}
function closeAppDialog(dialog){if(!dialog)return;try{if(typeof dialog.close==='function'&&dialog.open)dialog.close();else dialog.removeAttribute('open')}catch(error){dialog.removeAttribute('open');console.error('dialog-close',error)}}
function showRuntimeError(message){let box=document.getElementById('runtimeErrorNotice');if(!box){box=document.createElement('div');box.id='runtimeErrorNotice';box.setAttribute('role','alert');box.style.cssText='position:fixed;z-index:99999;top:8px;left:8px;right:8px;padding:12px;background:#7f1d1d;color:#fff;border-radius:12px;font:14px system-ui;direction:rtl;';document.body.appendChild(box)}box.textContent='حدث خطأ داخل التطبيق: '+String(message||'خطأ غير معروف').slice(0,240)}
window.addEventListener('error',event=>showRuntimeError(event.message||event.error?.message));
window.addEventListener('unhandledrejection',event=>showRuntimeError(event.reason?.message||event.reason));
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const normalizeDateInput=value=>String(value??'').trim().replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660));
const validDate=date=>{if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;const [y,m,d]=date.split('-').map(Number),v=new Date(Date.UTC(y,m-1,d));return v.getUTCFullYear()===y&&v.getUTCMonth()===m-1&&v.getUTCDate()===d};
const formatDate=date=>{if(!validDate(date))return String(date||'—');const [y,m,d]=date.split('-').map(Number),months=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];return `${d} ${months[m-1]} ${y}`};
const formatDateTime=value=>{const raw=String(value||'');const match=raw.match(/^(\d{4}-\d{2}-\d{2})(?:T| )(\d{2}:\d{2})/);return match?`${formatDate(match[1])} · ${match[2]}`:formatDate(raw)};
const validDateTime=value=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return false;const [date,time]=value.split('T');if(!validDate(date))return false;const [h,m]=time.split(':').map(Number);return h>=0&&h<=23&&m>=0&&m<=59};
const dateAdd=(date,days)=>{if(!validDate(date)||!Number.isInteger(days))throw Error('تاريخ غير صالح');const [y,m,d]=date.split('-').map(Number),base=new Date(Date.UTC(y,m-1,d));base.setUTCDate(base.getUTCDate()+days);return `${base.getUTCFullYear()}-${String(base.getUTCMonth()+1).padStart(2,'0')}-${String(base.getUTCDate()).padStart(2,'0')}`};
const matingValidation=(femaleId,maleId,date,rabbits,matings)=>{const female=rabbits.find(r=>r.id===femaleId&&!r.archived);if(!female||female.sex!=='أنثى')return 'اختر أنثى مسجلة ونشطة.';if(!maleId)return 'اختر الذكر الأب قبل حفظ التزاوج.';{const male=rabbits.find(r=>r.id===maleId&&!r.archived);if(!male||male.sex!=='ذكر')return 'الذكر المختار غير صحيح أو غير نشط.'}if(!validDate(date)||date>today())return 'تاريخ التزاوج يجب أن يكون صحيحاً واليوم أو تاريخاً سابقاً.';if(matings.some(m=>m.female===femaleId&&!m.done&&(m.outcome||'بانتظار الفحص')!=='لم يحدث حمل'))return 'لدى هذه الأنثى سجل تزاوج غير منتهٍ وما زال قيد المتابعة. حدّد نتيجته أولاً.';return ''};
const uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random());
const esc=(s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fresh(){return {rabbits:[],matings:[],litters:[],reminders:[],alerts:[],expenses:[],sales:[]}}
let storageLoadError=null;
function load(){
 let raw=null;
 try{
  raw=localStorage.getItem(KEY);
  if(raw===null)return fresh();
  const d=JSON.parse(raw);
  if(!d||typeof d!=='object'||Array.isArray(d))throw Error('invalid stored data');
  for(const k of Object.keys(fresh()))if(d[k]===undefined)d[k]=[];else if(!Array.isArray(d[k]))throw Error('invalid collection: '+k);
  d.rabbits.forEach(r=>{if(!r||typeof r!=='object'||Array.isArray(r))throw Error('invalid rabbit');r.weights ||= [];r.cageHistory ||= [];r.healthHistory ||= [];r.statusHistory ||= [];r.parentIds ||= {};});
  return d;
 }catch(err){
  storageLoadError=err;
  if(raw!==null){try{if(localStorage.getItem(CORRUPT_KEY)===null)localStorage.setItem(CORRUPT_KEY,raw)}catch(_){} }
  return fresh();
 }
}
let db=load();
let summaryFilter='all';
let lastSavedDb=JSON.parse(JSON.stringify(db));
function readBackups(){try{const x=JSON.parse(localStorage.getItem(BACKUP_KEY)||'[]');return Array.isArray(x)?x.filter(b=>b&&typeof b.data==='string'&&b.id):[]}catch{return []}}
function makeBackup(data,reason='حفظ تلقائي'){
 const raw=JSON.stringify(data),list=readBackups();
 if(list.length&&list[list.length-1].data===raw)return;
 list.push({id:uid(),at:new Date().toISOString(),reason,data:raw});
 // إذا اقتربت مساحة التخزين من الامتلاء، نقلّل عدد النسخ تدريجياً مع إبقاء أحدث نسخة.
 for(let keep=Math.min(MAX_BACKUPS,list.length);keep>=1;keep--){
  try{localStorage.setItem(BACKUP_KEY,JSON.stringify(list.slice(-keep)));return}
  catch(err){if(keep===1)throw err}
 }
}
function save(){
 if(storageLoadError){alert('توقفت الكتابة لحماية بياناتك: تعذرت قراءة السجل المحفوظ. لم تُستبدل البيانات التالفة، ويمكنك استعادة نسخة احتياطية سليمة.');return false}
 const raw=JSON.stringify(db);
 try{
  // تُكتب نسخة الاسترداد أولاً؛ إذا فشل النسخ لا نستبدل سجل البيانات الأساسي بصمت.
  makeBackup(db);
  localStorage.setItem(KEY,raw);
  lastSavedDb=JSON.parse(raw);
 }catch(err){
  db=JSON.parse(JSON.stringify(lastSavedDb));
  alert('تعذّر إكمال الحفظ الآمن. أُعيدت البيانات في الذاكرة إلى آخر نسخة محفوظة بنجاح. صدّر نسخة JSON أو حرّر مساحة ثم حاول مجدداً.');
  render();
  return false;
 }
 render();if($('backupList'))renderBackups();return true;
}
function backupStats(data){const rabbits=Array.isArray(data?.rabbits)?data.rabbits:[],active=rabbits.filter(r=>!r.archived).length,archived=rabbits.length-active,sales=(Array.isArray(data?.sales)?data.sales:[]).reduce((n,x)=>n+Number(x.amount||0),0),expenses=(Array.isArray(data?.expenses)?data.expenses:[]).reduce((n,x)=>n+Number(x.amount||0),0);return {total:rabbits.length,active,archived,sales,expenses,net:sales-expenses}}
function showBackupDetails(id){const item=readBackups().find(x=>x.id===id);if(!item)return;try{const data=JSON.parse(item.data),stats=backupStats(data);$('backupDetailTitle').textContent='تفاصيل النسخة';$('backupDetailContent').innerHTML='<p><b>التاريخ:</b> '+esc(formatDateTime(item.at))+'</p><p><b>سبب الحفظ:</b> '+esc(item.reason||'نسخة تلقائية')+'</p><p><b>إجمالي سجلات الأرانب:</b> '+stats.total+'</p><p><b>الأرانب النشطة:</b> '+stats.active+'</p><p><b>الأرانب في الأرشيف:</b> '+stats.archived+'</p><p><b>إجمالي المبيعات:</b> '+stats.sales.toFixed(2)+'</p><p><b>إجمالي المصاريف:</b> '+stats.expenses.toFixed(2)+'</p><p><b>الصافي:</b> '+stats.net.toFixed(2)+'</p>';}catch{$('backupDetailContent').textContent='تعذر قراءة بيانات هذه النسخة.';}showAppDialog($('backupDetailDialog'))}
function renderBackups(){const list=readBackups().slice().reverse();$('backupList').innerHTML=list.length?list.map(b=>{let stats={total:0,active:0,archived:0};try{stats=backupStats(JSON.parse(b.data))}catch{}return `<article class="rabbit-card"><div><h3>${esc(formatDateTime(b.at))}</h3><div class="muted">${esc(b.reason)} · نشط ${stats.active} · أرشيف ${stats.archived} · الإجمالي ${stats.total}</div></div><div class="rabbit-actions"><button class="small-btn" data-backup-details="${esc(b.id)}">تفاصيل</button><button class="small-btn" data-backup-restore="${esc(b.id)}">استعادة النسخة</button></div></article>`}).join(''):'<div class="empty">لا توجد نسخ محفوظة بعد.</div>'}
async function exportBackup(data=db){
 const filename=`نسخة-مزرعتي-${today()}.json`;
 const json=JSON.stringify(data,null,2);
 // Native Android: create a real JSON file and share its content URI.
 try{
  const nativeBackup=window.MazraatiBackup;
  if(window.Capacitor?.isNativePlatform?.()&&nativeBackup?.Filesystem&&nativeBackup?.Share){
   const path=`mazraati-backups/${filename}`;
   await nativeBackup.Filesystem.writeFile({path,data:json,directory:nativeBackup.Directory.Cache,encoding:nativeBackup.Encoding.UTF8,recursive:true});
   const saved=await nativeBackup.Filesystem.getUri({path,directory:nativeBackup.Directory.Cache});
   if(!saved?.uri)throw Error('تعذر الحصول على مسار ملف النسخة');
   await nativeBackup.Share.share({title:'نسخة احتياطية من مزرعتي للأرانب',text:'ملف النسخة الاحتياطية بصيغة JSON',url:saved.uri,dialogTitle:'حفظ أو مشاركة النسخة الاحتياطية'});
   return true;
  }
 }catch(error){
  if(error?.name==='AbortError')return false;
  console.error('native-backup-export-failed',error);
  alert('تعذر إنشاء أو مشاركة ملف النسخة الاحتياطية على الجهاز. لم تتغير بيانات القطيع.');
  return false;
 }
 // Browser fallback for non-native web use.
 try{
  const blob=new Blob([json],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=filename;link.style.display='none';document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  return true;
 }catch(error){
  console.error('backup-export-failed',error);
  alert('تعذر تصدير ملف JSON. لم تتغير بيانات القطيع؛ جرّب مرة أخرى.');
  return false;
 }
}
function normalizeImported(d){
 if(!d||typeof d!=='object'||Array.isArray(d)||!Array.isArray(d.rabbits)||!Array.isArray(d.matings))throw Error('invalid backup structure');
 for(const k of Object.keys(fresh()))if(d[k]===undefined&&['litters','reminders','alerts','expenses','sales'].includes(k))d[k]=[];else if(!Array.isArray(d[k]))throw Error('invalid backup collection');
 const ids=new Set();
 for(const r of d.rabbits){if(!r||typeof r!=='object'||Array.isArray(r)||typeof r.id!=='string'||!r.id.trim()||typeof r.name!=='string'||!r.name.trim()||!['ذكر','أنثى','غير محدد'].includes(r.sex))throw Error('invalid rabbit record');if(ids.has(r.id))throw Error('duplicate rabbit id');ids.add(r.id);if(r.birth&& !validDate(r.birth))throw Error('invalid rabbit birth date');r.weights ||= [];r.cageHistory ||= [];r.healthHistory ||= [];r.statusHistory ||= [];r.parentIds ||= {};if(!Array.isArray(r.weights)||!Array.isArray(r.cageHistory)||!Array.isArray(r.healthHistory)||!Array.isArray(r.statusHistory)||typeof r.parentIds!=='object'||Array.isArray(r.parentIds))throw Error('invalid rabbit history')}
 const matingIds=new Set();
 for(const m of d.matings){if(!m||typeof m!=='object'||Array.isArray(m)||typeof m.id!=='string'||!m.id.trim()||matingIds.has(m.id)||typeof m.female!=='string'||!m.female.trim()||!validDate(m.date)||!validDate(m.due)||m.due!==dateAdd(m.date,30)||typeof m.done!=='boolean'||(m.outcome!==undefined&&!['بانتظار الفحص','حامل','لم يحدث حمل','تمت الولادة'].includes(m.outcome)))throw Error('invalid mating record');matingIds.add(m.id);const female=d.rabbits.find(r=>r.id===m.female);if(!female||female.sex!=='أنثى')throw Error('missing or invalid mating female');if(m.male){const male=d.rabbits.find(r=>r.id===m.male);if(!male||male.sex!=='ذكر')throw Error('missing or invalid mating male')}if(m.actualBirth&&(!validDate(m.actualBirth)||m.actualBirth<m.date||!m.done))throw Error('invalid actual birth date')}
 const checkHistoryDate=(item,key='date')=>item&&typeof item==='object'&&!Array.isArray(item)&&validDate(item[key]);
 for(const r of d.rabbits){
  if(r.previousIds!==undefined&&(!Array.isArray(r.previousIds)||new Set(r.previousIds).size!==r.previousIds.length||r.previousIds.some(id=>typeof id!=='string'||!id.trim())))throw Error('invalid previous rabbit identifiers');
  for(const w of r.weights)if(!checkHistoryDate(w)||!Number.isFinite(Number(w.value))||Number(w.value)<=0)throw Error('invalid weight history');
  for(const h of r.cageHistory)if(!checkHistoryDate(h)||typeof h.to!=='string')throw Error('invalid cage history');
  for(const h of r.healthHistory)if(!checkHistoryDate(h)||typeof h.symptoms!=='string'||!h.symptoms.trim()||(h.recovered&&!validDate(h.recovered)))throw Error('invalid health history');
  for(const h of r.statusHistory)if(!checkHistoryDate(h)||typeof h.to!=='string')throw Error('invalid status history');
  if(r.birthHistory!==undefined){if(!Array.isArray(r.birthHistory))throw Error('invalid birth history');for(const h of r.birthHistory)if(!checkHistoryDate(h)||!Number.isInteger(Number(h.count))||Number(h.count)<1)throw Error('invalid birth history item')}
  if(r.weaningDate!==undefined&&r.weaningDate!==null&&(!validDate(r.weaningDate)||!validDate(r.birth)||r.weaningDate<r.birth))throw Error('invalid weaning date');
  if(r.parentIds?.mother&&!ids.has(r.parentIds.mother))throw Error('missing kit mother');if(r.parentIds?.father&&!ids.has(r.parentIds.father))throw Error('missing kit father');
 }
 const usedRabbitAliases=new Set(ids);for(const r of d.rabbits)for(const alias of r.previousIds||[]){if(usedRabbitAliases.has(alias))throw Error('duplicate current or previous rabbit identifier');usedRabbitAliases.add(alias)}
 const litterIds=new Set();
 for(const l of d.litters){if(!l||typeof l!=='object'||Array.isArray(l)||typeof l.id!=='string'||!l.id.trim()||litterIds.has(l.id)||!validDate(l.date)||!Number.isInteger(Number(l.count))||Number(l.count)<1||Number(l.count)>30||!ids.has(l.mother))throw Error('invalid litter record');litterIds.add(l.id);const mother=d.rabbits.find(r=>r.id===l.mother);if(mother.sex!=='أنثى')throw Error('invalid litter mother');if(l.father&&!ids.has(l.father))throw Error('missing litter father');if(l.matingId&&!matingIds.has(l.matingId))throw Error('missing litter mating')}
 for(const r of d.rabbits)if(r.litterId&&!litterIds.has(r.litterId))throw Error('missing rabbit litter');
 for(const group of ['expenses','sales'])for(const item of d[group])if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.id!=='string'||!item.id.trim()||typeof item.item!=='string'||!item.item.trim()||!Number.isFinite(Number(item.amount))||Number(item.amount)<=0||!validDate(item.date))throw Error('invalid finance record');
 for(const sale of d.sales){if(sale.rabbitIds!==undefined){if(!Array.isArray(sale.rabbitIds)||!sale.rabbitIds.length||new Set(sale.rabbitIds).size!==sale.rabbitIds.length)throw Error('invalid sale rabbit links');for(const id of sale.rabbitIds){const rabbit=d.rabbits.find(r=>r.id===id);if(!rabbit||!rabbit.archived||rabbit.archiveSaleId!==sale.id||rabbit.archiveDate!==sale.date)throw Error('sale and archive link mismatch')}}}
 for(const purchase of d.expenses.filter(x=>x.kind==='purchase')){const ids=Array.isArray(purchase.rabbitIds)&&purchase.rabbitIds.length?purchase.rabbitIds:[purchase.rabbitId];if(!ids.length||new Set(ids).size!==ids.length)throw Error('invalid purchase rabbit links');for(const id of ids){const rabbit=d.rabbits.find(r=>r.id===id);if(!rabbit||rabbit.purchaseFinanceId!==purchase.id||rabbit.purchaseDate!==purchase.date)throw Error('purchase and rabbit link mismatch')}}
 const reminderIds=new Set();for(const item of d.reminders){if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.id!=='string'||!item.id.trim()||reminderIds.has(item.id)||typeof item.title!=='string'||!item.title.trim()||!validDateTime(item.at)||typeof item.seen!=='boolean')throw Error('invalid reminder record');reminderIds.add(item.id)}
 return d
}
function age(b){if(!b)return 'غير مسجل';if(!validDate(b))return 'تاريخ غير صالح';const current=today();if(b>current)return 'لم يولد بعد';const [by,bm,bd]=b.split('-').map(Number),[ny,nm,nd]=current.split('-').map(Number);let years=ny-by,months=nm-bm,days=nd-bd;if(days<0){months--;const daysInPreviousMonth=new Date(Date.UTC(ny,nm-1,0)).getUTCDate();days+=daysInPreviousMonth}if(months<0){years--;months+=12}const parts=[];if(years)parts.push(`${years} سنة`);if(months)parts.push(`${months} شهر`);if(days||!parts.length)parts.push(`${days} يوم`);return parts.join(' و ')}
function activeRabbits(){return db.rabbits.filter(r=>!r.archived)}
const idWasUsed=id=>db.rabbits.some(r=>r.id===id||(r.previousIds||[]).includes(id));
const nextSequentialId=prefix=>{const nums=db.rabbits.flatMap(r=>[r.id,...(r.previousIds||[])]).map(id=>new RegExp('^'+prefix+'(\\d+)$').exec(String(id||''))).filter(Boolean).map(m=>Number(m[1]));let n=Math.max(0,...nums)+1,id='';do{id=prefix+String(n++).padStart(3,'0')}while(idWasUsed(id));return id};
const nextKitId=()=>{const nums=db.rabbits.flatMap(r=>[r.id,...(r.previousIds||[])]).map(id=>/^B(\d+)$/.exec(String(id||''))).filter(Boolean).map(m=>Number(m[1]));return 'B'+(Math.max(0,...nums)+1)};
function replaceRabbitId(oldId,newId){if(oldId===newId)return;for(const r of db.rabbits){if(r.parentIds?.mother===oldId)r.parentIds.mother=newId;if(r.parentIds?.father===oldId)r.parentIds.father=newId}for(const m of db.matings){if(m.female===oldId)m.female=newId;if(m.male===oldId)m.male=newId}for(const l of db.litters){if(l.mother===oldId)l.mother=newId;if(l.father===oldId)l.father=newId}for(const sale of db.sales){if(sale.rabbitId===oldId)sale.rabbitId=newId;if(Array.isArray(sale.rabbitIds))sale.rabbitIds=sale.rabbitIds.map(id=>id===oldId?newId:id)}for(const expense of db.expenses){if(expense.rabbitId===oldId)expense.rabbitId=newId;if(Array.isArray(expense.rabbitIds))expense.rabbitIds=expense.rabbitIds.map(id=>id===oldId?newId:id)}}
const normalizeRabbitLookup=value=>String(value??'').replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660)).trim().replace(/[\u064B-\u065F\u0670]/g,'').toLocaleUpperCase().replace(/\s+/g,'').replace(/^([MFB])0+(\d+)$/,'$1$2');
function render(){const active=activeRabbits();$('totalCount').textContent=active.length;$('femaleCount').textContent=active.filter(r=>r.sex==='أنثى').length;$('maleCount').textContent=active.filter(r=>r.sex==='ذكر').length;$('kitCount').textContent=active.filter(r=>Boolean(r.litterId)).length;$('dueCount').textContent=db.matings.filter(m=>!m.done&&m.outcome!=='لم يحدث حمل'&&m.due>=today()).length;$('archivedCount').textContent=db.rabbits.filter(r=>r.archived).length;const lastUsed=[...db.rabbits].sort((a,b)=>{const at=Date.parse(a.createdAt||''),bt=Date.parse(b.createdAt||'');if(Number.isFinite(at)&&Number.isFinite(bt))return at-bt;if(Number.isFinite(at))return 1;if(Number.isFinite(bt))return -1;return 0}).at(-1);$('lastUsedId').textContent=lastUsed?.id||'—';
 const q=$('searchInput').value.trim();const lookup=normalizeRabbitLookup(q);const list=active.filter(r=>(summaryFilter==='all'||(summaryFilter==='female'&&r.sex==='أنثى')||(summaryFilter==='male'&&r.sex==='ذكر'))&&(!q||normalizeRabbitLookup(r.id)===lookup||(r.previousIds||[]).some(id=>normalizeRabbitLookup(id)===lookup)||String(r.cage||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()||String(r.name||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()));
 $('rabbitList').innerHTML=list.length?list.map(r=>`<article class="rabbit-card"><div><h3>${esc(r.id)}</h3><div class="muted">${esc(r.sex)} · ${esc(r.status)} · القفص ${esc(r.cage||'—')} · العمر ${age(r.birth)}</div></div><div class="rabbit-actions"><button class="small-btn" data-detail="${r.id}">السجل</button><button class="small-btn" data-edit="${r.id}">تعديل</button></div></article>`).join(''):'<div class="empty">لا توجد نتائج.</div>';
 const searchSummary=$('searchSummary');if(searchSummary){const exactCage=q?active.filter(r=>String(r.cage||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()):[];const rabbitMatches=q?active.filter(r=>normalizeRabbitLookup(r.id)===lookup||(r.previousIds||[]).some(id=>normalizeRabbitLookup(id)===lookup)):[];if(exactCage.length){searchSummary.innerHTML=`<article class="search-result-summary"><h3>القفص ${esc(exactCage[0].cage)}</h3><p>عدد الأرانب الموجودة حالياً: <b>${exactCage.length}</b></p><p>${exactCage.map(r=>esc(r.id)).join('، ')}</p></article>`}else if(rabbitMatches.length){searchSummary.innerHTML=rabbitMatches.map(r=>{const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father),health=(r.healthHistory||[]).slice().reverse().find(x=>!x.recovered),mating=db.matings.filter(x=>x.female===r.id||x.male===r.id).slice().sort((a,b)=>b.date.localeCompare(a.date))[0],births=(r.birthHistory||[]).reduce((n,x)=>n+Number(x.count||0),0);return `<article class="search-result-summary"><h3>${esc(r.id)}</h3><p>${esc(r.sex)} · ${esc(r.status)} · العمر ${age(r.birth)} · القفص ${esc(r.cage||'—')}</p><p>النسب: الأم ${esc(mother?.id||'غير مسجلة')} · الأب ${esc(father?.id||'غير مسجل')}</p><p>الصحة: ${health?`مريض منذ ${esc(formatDate(health.date))} — ${esc(health.symptoms)}`:'لا توجد حالة مرضية مفتوحة'}</p><p>آخر تزاوج: ${mating?`${esc(formatDate(mating.date))} — ${esc(mating.outcome||'بانتظار الفحص')}`:'لا يوجد'} · المواليد المسجلون للأم: ${births}</p><button class="small-btn" type="button" data-search-detail="${esc(r.id)}">فتح السجل الكامل</button></article>`}).join('')}else searchSummary.innerHTML=''}
 const females=active.filter(r=>r.sex==='أنثى'),males=active.filter(r=>r.sex==='ذكر');
 $('matingFemale').innerHTML='<option value="">اختر الأم</option>'+females.map(r=>`<option value="${r.id}">${esc(r.id)}</option>`).join('');$('matingFemale').disabled=!females.length;
 $('matingMale').innerHTML='<option value="">اختر الذكر (اختياري)</option>'+(males.length?males.map(r=>`<option value="${r.id}">${esc(r.id)}</option>`).join(''):'<option value="__none" disabled>لا توجد ذكور مسجلة بعد</option>');$('matingMale').disabled=false;
 $('matingList').innerHTML=db.matings.length?db.matings.slice().reverse().map(m=>{const f=db.rabbits.find(r=>r.id===m.female),male=db.rabbits.find(r=>r.id===m.male);const left=Math.ceil((new Date(m.due+'T12:00:00')-new Date(today()+'T12:00:00'))/86400000);return `<article class="rabbit-card"><div><h3>${esc(f?.id||'أنثى غير موجودة')}</h3><div class="muted">التزاوج: ${esc(formatDate(m.date))} · الولادة المتوقعة: ${esc(formatDate(m.due))} · الذكر: ${esc(male?.id||'غير محدد')}</div></div><div class="rabbit-actions"><span class="muted">${esc(m.outcome||(m.done?'تمت الولادة':'بانتظار الفحص'))}${!m.done&&m.outcome!=='لم يحدث حمل'?` · ${left>=0?`باقي ${left} يوم`:'تجاوز الموعد'}`:''}</span><button class="small-btn" data-mating-status="${m.id}">تحديث الحالة</button><button class="small-btn" data-edit-mating="${m.id}" ${m.done?'disabled':''}>تعديل التاريخ</button></div></article>`}).join(''):'<div class="empty">لا توجد سجلات تزاوج.</div>';
 renderAlerts();renderArchive();renderBirths();renderFinance();renderCages();renderStats();if($('backupList'))renderBackups();}

function renderCages(){
 const groups=new Map();activeRabbits().forEach(r=>{const cage=String(r.cage||'بدون قفص');if(!groups.has(cage))groups.set(cage,[]);groups.get(cage).push(r)});
 const html=[...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0],'ar')).map(([cage,rows])=>`<article class="rabbit-card"><div><h3>القفص ${esc(cage)}</h3><div class="muted">${rows.length} أرنب · ${rows.map(r=>esc(r.name)).join('، ')}</div></div><strong>${rows.length}</strong></article>`).join('');
 $('cageSummary').innerHTML=html||'<div class="empty">لا توجد أرانب مسجلة لعرض الأقفاص.</div>';
 $('cageStats').innerHTML=html||'<div class="empty">لا توجد بيانات أقفاص.</div>';
}
function renderStats(){
 const a=activeRabbits(),pregnant=new Set(db.matings.filter(m=>!m.done).map(m=>m.female)).size;
 const females=a.filter(r=>r.sex==='أنثى').map(r=>{const history=Array.isArray(r.birthHistory)?r.birthHistory:[];return {rabbit:r,births:history.length,kits:history.reduce((n,h)=>n+Number(h.count||0),0)}}).sort((x,y)=>y.births-x.births||y.kits-x.kits||String(x.rabbit.name).localeCompare(String(y.rabbit.name),'ar'));
 $('femaleProduction').innerHTML=females.length?females.map(x=>{const next=db.matings.filter(m=>m.female===x.rabbit.id&&!m.done&&m.outcome!=='لم يحدث حمل').sort((a,b)=>a.due.localeCompare(b.due))[0];return `<article class="rabbit-card female-production-card"><div><h3>${esc(x.rabbit.id)}</h3><div class="muted">${x.births} ولادة · ${x.kits} مولوداً مسجلاً · القادمة: ${esc(next?.due?formatDate(next.due):'غير محددة')}</div></div><button class="small-btn" type="button" data-female-detail="${esc(x.rabbit.id)}">سجل الأم</button></article>`}).join(''):'<div class="empty">لا توجد إناث نشطة للمقارنة.</div>';
 const values=[['الإجمالي',a.length],['الإناث',a.filter(r=>r.sex==='أنثى').length],['الذكور',a.filter(r=>r.sex==='ذكر').length],['حوامل/لديهن تزاوج غير منتهٍ',pregnant],['الولادات المتوقعة',db.matings.filter(m=>!m.done&&m.outcome!=='لم يحدث حمل'&&m.due>=today()).length],['الصغار',a.filter(r=>!!r.litterId).length],['المرضى',a.filter(r=>r.status==='مريض').length],['إجمالي الولادات',db.litters.length]];
 $('statsSummary').innerHTML=values.map(([label,value])=>`<article class="summary"><span>${label}</span><strong>${value}</strong></article>`).join('');
 if(!$('statsFrom').value){const d=new Date();d.setDate(1);$('statsFrom').value=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`;}
 if(!$('statsTo').value)$('statsTo').value=today();
}
function calculatePeriod(){const from=$('statsFrom').value,to=$('statsTo').value;if(!from||!to||from>to){$('periodStats').textContent='تحقق من تاريخ البداية والنهاية.';return}const litters=db.litters.filter(l=>l.date>=from&&l.date<=to);const kits=litters.reduce((n,l)=>n+Number(l.count||0),0);$('periodStats').textContent=`خلال الفترة من ${from} إلى ${to}: ${litters.length} ولادة، بإجمالي ${kits} صغير.`;}

function renderFinance(){
 if(!$('financeFrom').value){const d=new Date();d.setDate(1);$('financeFrom').value=String(d.getFullYear())+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01';}
 if(!$('financeTo').value)$('financeTo').value=today();
 const from=$('financeFrom').value,to=$('financeTo').value,valid=validDate(from)&&validDate(to)&&from<=to;
 const amount=x=>Number(x.amount||0);
 const currentDay=today();
 const allIncome=db.sales.filter(x=>validDate(x.date)&&x.date<=currentDay).reduce((n,x)=>n+amount(x),0);
 const allExpense=db.expenses.filter(x=>validDate(x.date)&&x.date<=currentDay).reduce((n,x)=>n+amount(x),0);
 const periodSales=db.sales.filter(x=>valid&&validDate(x.date)&&x.date>=from&&x.date<=to);
 const periodExpenses=db.expenses.filter(x=>valid&&validDate(x.date)&&x.date>=from&&x.date<=to);
 const income=periodSales.reduce((n,x)=>n+amount(x),0),expense=periodExpenses.reduce((n,x)=>n+amount(x),0);
 const allNet=allIncome-allExpense,net=income-expense;

 $('allNetTotal').textContent=allNet.toFixed(2);
 $('incomeTotal').textContent=income.toFixed(2);$('expenseTotal').textContent=expense.toFixed(2);$('netTotal').textContent=net.toFixed(2);
 const rows=[...db.sales.map(x=>({...x,kind:'sale',label:'مبيعات'})),...db.expenses.map(x=>({...x,kind:x.kind==='purchase'?'purchase':'expense',label:x.kind==='purchase'?'شراء أرنب':'مصروف'}))].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 $('financeList').innerHTML=rows.length?rows.map(x=>`<article class="rabbit-card"><div><h3>${esc(x.item||x.label)}</h3><div class="muted">${esc(formatDate(x.date))} · ${x.label} · ${esc(x.notes||'—')}</div></div><div class="rabbit-actions"><strong>${x.kind==='sale'?'+':'−'}${Number(x.amount||0).toFixed(2)}</strong><button class="small-btn" type="button" data-finance-edit="${esc(x.id)}" data-finance-kind="${x.kind}">تعديل</button><button class="small-btn" type="button" data-finance-delete="${esc(x.id)}" data-finance-kind="${x.kind}">حذف</button></div></article>`).join(''):'<div class="empty">لا توجد حركات مالية مسجلة.</div>';
 if(!valid)$('netTotal').textContent='تحقق من الفترة';
}

function renderBirths(){
 const eligible=db.matings.filter(m=>!m.done);
 $('birthMating').innerHTML='<option value="">'+(eligible.length?'اختر سجل التزاوج / الأم':'لا توجد سجلات تزاوج متاحة بعد')+'</option>'+eligible.map(m=>{const f=db.rabbits.find(r=>r.id===m.female);return `<option value="${m.id}">${esc(f?.id||'أنثى')} · موعد متوقع ${esc(formatDate(m.due))}</option>`}).join('');
 $('birthMating').disabled=!eligible.length;
 $('birthSave').disabled=!eligible.length;
 $('litterList').innerHTML=db.litters.length?db.litters.slice().reverse().map(l=>{const f=db.rabbits.find(r=>r.id===l.mother);const kits=db.rabbits.filter(r=>r.litterId===l.id);return `<article class="rabbit-card"><div><h3>ولادة ${esc(f?.id||'أم غير موجودة')}</h3><div class="muted">${esc(formatDate(l.date))} · عدد الخلفة: ${l.count} · الصغار المسجلون: ${kits.length}</div></div><span class="muted">${kits.map(k=>esc(k.name)).join('، ')}</span><div class="rabbit-actions"><button class="small-btn" type="button" data-litter-edit="${esc(l.id)}">تعديل الولادة</button><button class="small-btn" type="button" data-litter-delete="${esc(l.id)}">حذف سجل الولادة</button></div></article>`}).join(''):'<div class="empty">لا توجد ولادات مسجلة بعد.</div>';
 const young=db.rabbits.filter(r=>r.litterId&&!r.archived).slice().sort((a,b)=>String(a.id).localeCompare(String(b.id),undefined,{numeric:true}));$('kitList').innerHTML=young.length?young.map(r=>{const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father);return `<article class="rabbit-card"><div><h3>${esc(r.id)} · ${esc(r.sex)}</h3><div class="muted">${esc(formatDate(r.birth))} · الأم ${esc(mother?.id||'—')} · الأب ${esc(father?.id||'—')} · القفص ${esc(r.cage||'—')}</div></div><button class="small-btn" type="button" data-kit-edit="${esc(r.id)}">تحديد الجنس / تعديل السجل</button></article>`}).join(''):'<div class="empty">لا توجد خلفة صغيرة مسجلة.</div>';
}
function renderAlerts(){const items=[];db.matings.filter(m=>!m.done&&!m.seen).forEach(m=>{const f=db.rabbits.find(r=>r.id===m.female);items.push({id:m.id,title:`موعد ولادة متوقع: ${f?.name||'أنثى'}`,at:m.due,kind:'mating',seen:false})});db.reminders.filter(r=>!r.seen).forEach(r=>items.push({...r,kind:'reminder'}));$('alertList').innerHTML=items.length?items.map(a=>`<article class="rabbit-card"><div><h3>${esc(a.title)}</h3><div class="muted">${esc(formatDateTime(a.at))} ${a.seen?'· تمت المشاهدة':'· لم تتم المشاهدة'}</div></div><button class="small-btn" data-seen="${a.id}" data-kind="${a.kind}">اطلعت</button></article>`).join(''):'<div class="empty">لا توجد تنبيهات غير مؤكدة حالياً.</div>'}
let alarmContext=null;let lastAlarmAt=0;let lastAlarmKeys='';
function unlockAlarmAudio(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!alarmContext)alarmContext=new AC();if(alarmContext.state==='suspended')alarmContext.resume()}catch(e){}}
function playAlarm(){try{if(!alarmContext||alarmContext.state!=='running')return;const start=alarmContext.currentTime;for(let i=0;i<3;i++){const osc=alarmContext.createOscillator(),gain=alarmContext.createGain();osc.type='sine';osc.frequency.value=880;gain.gain.setValueAtTime(0.0001,start+i*.32);gain.gain.exponentialRampToValueAtTime(.16,start+i*.32+.025);gain.gain.exponentialRampToValueAtTime(.0001,start+i*.32+.2);osc.connect(gain);gain.connect(alarmContext.destination);osc.start(start+i*.32);osc.stop(start+i*.32+.22)}}catch(e){}}
function checkDueAlarms(){const now=Date.now(),due=[];db.matings.filter(m=>!m.done&&!m.seen&&validDate(m.due)&&m.due<=today()).forEach(m=>due.push(`m:${m.id}`));db.reminders.filter(r=>!r.seen&&validDateTime(r.at)&&new Date(r.at).getTime()<=now).forEach(r=>due.push(`r:${r.id}`));const keys=due.sort().join('|');if(keys&&keys!==lastAlarmKeys){lastAlarmKeys=keys;lastAlarmAt=0}if(keys&&now-lastAlarmAt>=60000){playAlarm();lastAlarmAt=now}}
document.addEventListener('pointerdown',unlockAlarmAudio,{passive:true});document.addEventListener('keydown',unlockAlarmAudio);setInterval(checkDueAlarms,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkDueAlarms();renderAlerts()}});
function renderArchive(){const q=normalizeRabbitLookup($('archiveSearch')?.value||'');const rows=db.rabbits.filter(r=>r.archived&&[r.name,r.id,...(r.previousIds||[]),r.cage,r.archiveReason,r.archiveDate,r.archiveSaleId].some(v=>normalizeRabbitLookup(v).includes(q)));$('archiveList').innerHTML=rows.length?rows.map(r=>{const sale=r.archiveSaleId?db.sales.find(s=>s.id===r.archiveSaleId):null;const saleInfo=sale?` · مبلغ البيع المسجل: ${esc(sale.amount)} · تاريخ البيع: ${esc(formatDate(sale.date))}`:'';return `<article class="rabbit-card"><div><h3>${esc(r.id)}</h3><div class="muted">${esc(r.archiveReason||'مؤرشف')} · ${esc(r.archivedAt||'')} · القفص السابق ${esc(r.cageBeforeArchive||r.cage||'—')}${saleInfo}</div></div><button class="small-btn" data-restore="${r.id}">إرجاع للقطيع</button></article>`}).join(''):'<div class="empty">الأرشيف فارغ.</div>'}
function openRabbit(r){$('dialogTitle').textContent=r?'تعديل سجل الأرنب':'إضافة أرنب';$('rabbitId').value=r?.id||'';$('rabbitDisplayId').value=r?.id||'سيُنشأ تلقائياً عند الحفظ';$('rabbitName').value=r?.name||'';$('rabbitSex').value=r?.sex||'غير محدد';$('rabbitStatus').value=r?.status||'سليم';$('rabbitBreed').value=r?.breed||'';$('rabbitCage').value=r?.cage||'';$('rabbitBirth').value=r?.birth||'';$('rabbitNotes').value=r?.notes||'';showAppDialog($('rabbitDialog'))}
function calculateWeightChange(previous,current){if(!previous||!current)return null;const days=Math.round((new Date(current.date+'T12:00:00')-new Date(previous.date+'T12:00:00'))/86400000),diff=Number(current.value)-Number(previous.value);return {days,diff,gramsPerDay:days>0?diff/days:null}}
function detail(r){$('detailTitle').textContent=`سجل ${r.id}`;const weights=(r.weights||[]).slice().sort((a,b)=>a.date.localeCompare(b.date));const weightHtml=weights.length?weights.map((w,i)=>{const prev=weights[i-1],change=calculateWeightChange(prev,w),trend=change?(change.diff>0?`زيادة ${change.diff} غ`:change.diff<0?`نقص ${Math.abs(change.diff)} غ`:'ثبات الوزن'):'';const metrics=change?(change.days>0?` · متوسط التغير ${change.gramsPerDay>=0?'+':''}${change.gramsPerDay.toFixed(1)} غ/يوم`:change.days===0?' · القياسان في اليوم نفسه؛ لا يُحسب متوسط يومي':' · تاريخ القياس أسبق من القياس السابق'):'';return `<div class="weight-row"><span>${esc(formatDate(w.date))} · ${w.value} غ</span><b>${prev?trend+metrics:'أول قياس'}</b></div>`}).join(''):'<p class="muted">لا توجد أوزان مسجلة.</p>';
 const cages=(r.cageHistory||[]).slice().reverse().map(x=>`<div class="detail-row">${esc(formatDate(x.date))}: من القفص ${esc(x.from||'—')} إلى ${esc(x.to||'—')}</div>`).join('')||'<p class="muted">لا توجد انتقالات أقفاص.</p>';
 const health=(r.healthHistory||[]).slice().reverse().map(x=>`<div class="detail-row"><b>${esc(formatDate(x.date))} · ${esc(x.symptoms)}</b><br>الإجراء: ${esc(x.action||'—')} · ${x.recovered?`التعافي: ${esc(formatDate(x.recovered))}`:'الحالة: قيد المتابعة'}</div>`).join('')||'<p class="muted">لا يوجد سجل صحي سابق.</p>';
 const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father);
 const children=db.rabbits.filter(x=>x.parentIds?.mother===r.id||x.parentIds?.father===r.id);
 const family=`<div class="detail-row"><b>النسب:</b> الأم ${esc(mother?.id||'غير مسجلة')} · الأب ${esc(father?.id||'غير مسجل')}</div>`;
 const offspring=children.length?children.map(x=>`<div class="detail-row">${esc(x.id)} · ${esc(x.birth?formatDate(x.birth):'تاريخ الميلاد غير مسجل')}</div>`).join(''):'<p class="muted">لا توجد سجلات صغار مرتبطة بهذا الأرنب.</p>';
 const matingHistory=db.matings.filter(m=>m.female===r.id||m.male===r.id).slice().reverse().map(m=>{const partner=db.rabbits.find(x=>x.id===(m.female===r.id?m.male:m.female));return `<div class="detail-row">${esc(formatDate(m.date))} · الطرف الآخر: ${esc(partner?.id||'غير محدد')} · الموعد المتوقع: ${esc(formatDate(m.due))} · النتيجة: ${esc(m.outcome||(m.done?'مكتمل':'بانتظار الفحص'))}</div>`}).join('')||'<p class="muted">لا يوجد سجل تزاوج مرتبط.</p>';
 const birthHistory=(r.birthHistory||[]).slice().reverse().map(x=>`<div class="detail-row">${esc(formatDate(x.date))} · ${Number(x.count)||0} مولود</div>`).join('')||'<p class="muted">لا يوجد سجل ولادات مسجل لهذا الأرنب.</p>';
 $('detailContent').innerHTML=`<div class="detail-row"><b>المعرّف:</b> ${esc(r.id)}${r.previousIds?.length?` · المعرّفات السابقة: ${r.previousIds.map(esc).join('، ')}`:''} · <b>الجنس:</b> ${esc(r.sex)} · <b>الحالة:</b> ${esc(r.status)}</div><div class="detail-row"><b>السلالة:</b> ${esc(r.breed||'—')} · <b>القفص الحالي:</b> ${esc(r.cage||'—')}</div><div class="detail-row"><b>تاريخ الميلاد:</b> ${esc(r.birth?formatDate(r.birth):'—')} · <b>العمر:</b> ${age(r.birth)}</div><div class="detail-row"><b>ملاحظات:</b> ${esc(r.notes||'—')}</div>${family}<h3>سجل التزاوج</h3>${matingHistory}<h3>سجل الولادات</h3>${birthHistory}<h3>الصغار المرتبطون</h3>${offspring}${r.litterId?`<form id="weanForm" class="form-card"><label>تاريخ الفطام الفعلي<input id="weanDate" type="date" lang="ar-EG" value="${esc(r.weaningDate||'')}"></label><button class="small-btn">حفظ تاريخ الفطام</button></form>`:''}
 <h3>نقل القفص</h3><form id="cageForm" class="form-card"><label>رقم القفص الجديد<input id="newCage" required value="${esc(r.cage||'')}"></label><label>تاريخ النقل<input id="cageDate" type="date" lang="ar-EG" value="${today()}" required></label><button class="primary">حفظ النقل</button></form>${cages}
 <h3>السجل الصحي</h3>${health}<form id="healthForm" class="form-card"><label>الأعراض<input id="healthSymptoms" required placeholder="وصف الأعراض"></label><label>تاريخ بداية الحالة<input id="healthDate" type="date" lang="ar-EG" value="${today()}" required></label><label>الإجراء أو العلاج<input id="healthAction" placeholder="ما تم عمله"></label><button class="primary">تسجيل الحالة الصحية</button></form><form id="recoverForm" class="form-card"><label>تاريخ التحسن/التعافي<input id="recoveryDate" type="date" lang="ar-EG" value="${today()}" required></label><button class="small-btn">تسجيل التعافي وإعادة الحالة إلى سليم</button></form>
 <h3>سجل الأوزان</h3>${weightHtml}<form id="weightForm" class="form-card"><label>الوزن بالغرام<input id="weightValue" type="number" min="1" required></label><label>تاريخ الوزن<input id="weightDate" type="date" lang="ar-EG" value="${today()}" required></label><button class="primary">حفظ الوزن</button></form><button id="archiveRabbit" class="small-btn">أرشفة الأرنب</button>`;
 showAppDialog($('detailDialog'));
 if($('weanForm'))$('weanForm').onsubmit=e=>{e.preventDefault();const date=$('weanDate').value;if(date&&(!validDate(date)||date>today()||date<r.birth)){alert('تاريخ الفطام يجب أن يكون صحيحاً بين تاريخ الميلاد واليوم.');return}r.weaningDate=date||null;if(save())detail(r)};
 $('cageForm').onsubmit=e=>{e.preventDefault();const next=$('newCage').value.trim(),date=$('cageDate').value;if(!next||!validDate(date)||date>today()){alert('أدخل رقم قفص وتاريخ نقل صحيحاً ليس في المستقبل.');return}if(next!==String(r.cage||'')){r.cageHistory ||= [];r.cageHistory.push({from:r.cage||'',to:next,date});r.cage=next;if(save())detail(r)}else detail(r)};
 $('healthForm').onsubmit=e=>{e.preventDefault();const date=$('healthDate').value,symptoms=$('healthSymptoms').value.trim();if(!symptoms||!validDate(date)||date>today()){alert('أدخل الأعراض وتاريخ بداية صحيحاً ليس في المستقبل.');return}r.healthHistory ||= [];r.healthHistory.push({id:uid(),symptoms,date,action:$('healthAction').value.trim(),recovered:null});r.statusHistory ||= [];r.statusHistory.push({from:r.status,to:'مريض',date});r.status='مريض';if(save())detail(r)};
 $('recoverForm').onsubmit=e=>{e.preventDefault();const date=$('recoveryDate').value,open=(r.healthHistory||[]).slice().reverse().find(x=>!x.recovered);if(!validDate(date)||date>today()||(open&&date<open.date)){alert('تاريخ التعافي يجب أن يكون صحيحاً وليس في المستقبل أو قبل بداية الحالة.');return}if(open)open.recovered=date;r.statusHistory ||= [];r.statusHistory.push({from:r.status,to:'سليم',date});r.status='سليم';if(save())detail(r)};
 $('weightForm').onsubmit=e=>{e.preventDefault();const value=Number($('weightValue').value),date=$('weightDate').value;if(!Number.isFinite(value)||value<=0||!validDate(date)||date>today()){alert('أدخل وزناً صحيحاً بالغرام وتاريخاً تقويمياً صحيحاً ليس في المستقبل.');return}r.weights ||= [];r.weights.push({value,date});r.weights.sort((a,b)=>a.date.localeCompare(b.date));if(save())detail(r)};
 $('archiveRabbit').onclick=()=>{const reason=prompt('اكتب سبب الأرشفة فقط: تم بيعه أو نافق','تم بيعه');if(reason===null)return;const value=reason.trim();if(!['تم بيعه','نافق'].includes(value)){alert('الأرشفة مسموحة فقط عند البيع أو النفوق.');return}r.archived=true;r.archiveReason=value;r.statusBeforeArchive=r.status;r.status=value;r.archivedAt=today();r.archiveDate=today();r.cageBeforeArchive=r.cage;r.cage='';if(save())closeAppDialog($('detailDialog'))}}
function activateTab(name){document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.tab===name));['rabbits','mating','births','alerts','archive','finance','cages','stats','backups'].forEach(n=>$(n+'Panel').classList.toggle('hidden',n!==name))}
function activateSummary(card){const kind=card.dataset.summary;if(kind==='due'){activateTab('mating');return}if(kind==='kits'){activateTab('births');return}summaryFilter=kind;$('searchInput').value='';activateTab('rabbits');render()}
document.querySelector('.summary-grid[aria-label="ملخص المزرعة"]').addEventListener('click',e=>{const card=e.target.closest('[data-summary]');if(card)activateSummary(card)});
document.querySelector('.summary-grid[aria-label="ملخص المزرعة"]').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-summary]')){e.preventDefault();activateSummary(e.target)}});
$('searchSummary').onclick=e=>{const b=e.target.closest('[data-search-detail]');if(b){const rabbit=db.rabbits.find(r=>r.id===b.dataset.searchDetail);if(rabbit)detail(rabbit)}};
$('financeType').onchange=()=>{const type=$('financeType').value;$('purchaseFields').classList.toggle('hidden',type!=='purchase');$('saleFields').classList.toggle('hidden',type!=='sale');$('saleRabbitIds').required=type==='sale';};$('addRabbitBtn').onclick=()=>openRabbit();$('closeDialog').onclick=()=>closeAppDialog($('rabbitDialog'));$('closeDetail').onclick=()=>closeAppDialog($('detailDialog'));$('searchInput').oninput=render;$('archiveSearch').oninput=renderArchive;
$('rabbitForm').onsubmit=e=>{e.preventDefault();const rid=$('rabbitId').value;const data={name:'',sex:$('rabbitSex').value,status:$('rabbitStatus').value,breed:$('rabbitBreed').value.trim(),cage:$('rabbitCage').value.trim(),birth:$('rabbitBirth').value,notes:$('rabbitNotes').value.trim()};if(data.birth&&(!validDate(data.birth)||data.birth>today())){alert('تاريخ الميلاد يجب أن يكون صحيحاً وليس في المستقبل.');return}if(rid){const r=db.rabbits.find(x=>x.id===rid);if(!r){alert('لم أجد سجل الأرنب المطلوب؛ لم يتم الحفظ.');return}if(String(r.cage||'')!==data.cage){r.cageHistory ||= [];r.cageHistory.push({from:r.cage||'',to:data.cage,date:today()})}if(r.status!==data.status){r.statusHistory ||= [];r.statusHistory.push({from:r.status,to:data.status,date:today()})}if(/^B\d+$/.test(r.id)&&data.sex!=='غير محدد'){const nextId=nextSequentialId(data.sex==='ذكر'?'M':'F');r.previousIds=[...(r.previousIds||[]),r.id];replaceRabbitId(r.id,nextId);r.id=nextId;data.name=nextId}else data.name=r.name||r.id;Object.assign(r,data)}else{const prefix=data.sex==='ذكر'?'M':'F';const id=data.sex==='غير محدد'?nextKitId():nextSequentialId(prefix);if(db.rabbits.some(x=>x.id===id)){alert('تعذر إنشاء معرّف فريد. لم يُحفظ السجل.');return}data.name=id;db.rabbits.push({id,...data,weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString()})}closeAppDialog($('rabbitDialog'));save()};
$('rabbitList').onclick=e=>{const edit=e.target.closest('[data-edit]'),det=e.target.closest('[data-detail]');if(edit)openRabbit(db.rabbits.find(r=>r.id===edit.dataset.edit));if(det)detail(db.rabbits.find(r=>r.id===det.dataset.detail))};
$('femaleProduction').onclick=e=>{const b=e.target.closest('[data-female-detail]');if(!b)return;const mother=db.rabbits.find(r=>r.id===b.dataset.femaleDetail&&!r.archived&&r.sex==='أنثى');if(mother)detail(mother)};
$('archiveList').onclick=e=>{const b=e.target.closest('[data-restore]');if(!b)return;const r=db.rabbits.find(x=>x.id===b.dataset.restore);if(!r||!r.archived)return;const sale=r.archiveSaleId?db.sales.find(x=>x.id===r.archiveSaleId):null;const ids=sale&&Array.isArray(sale.rabbitIds)&&sale.rabbitIds.length?sale.rabbitIds:[r.id];const targets=ids.map(id=>db.rabbits.find(x=>x.id===id&&x.archived)).filter(Boolean);const message=sale?`هذا الأرنب جزء من عملية بيع جماعية. استعادة ${targets.length} أرنباً وإلغاء حركة البيع بقيمة ${sale.amount}؟`:'استعادة السجل المؤرشف إلى الأرانب النشطة؟';if(!confirm(message))return;if(sale)db.sales=db.sales.filter(x=>x.id!==sale.id);targets.forEach(item=>{item.archived=false;item.archivedAt=null;item.archiveReason='';item.status=item.statusBeforeArchive||'سليم';delete item.statusBeforeArchive;if(!item.cage)item.cage=item.cageBeforeArchive||'';delete item.cageBeforeArchive;delete item.archiveSaleId;delete item.archiveDate});save()};
$('seedDemoBtn').onclick=async()=>{
 if(Object.values(db).some(items=>Array.isArray(items)&&items.length)){alert('لن أحمّل البيانات التجريبية فوق أي سجلات موجودة. صدّر نسخة احتياطية أو استخدم نسخة تطبيق فارغة.');return}
 if(!confirm('تحميل 50 أرنباً تجريبياً مع الأقفاص وسجلات التزاوج والولادات والمصاريف والمبيعات؟ هذه بيانات وهمية للاختبار فقط.'))return;
 try{
  const response=await fetch('test-data/herd-50-demo.json',{cache:'no-store'});
  if(!response.ok)throw Error('fixture unavailable');
  const imported=normalizeImported(await response.json());
  if(imported.rabbits.length!==50)throw Error('wrong demo rabbit count');
  makeBackup(db,'نسخة أمان قبل تحميل بيانات 50 أرنباً التجريبية');
  db=imported;
  if(save())alert('تم تحميل 50 أرنباً تجريبياً بنجاح. البيانات تشمل 10 ذكور و10 إناث و30 مولوداً مجهول الجنس بمعرّفات B، و10 أقفاص، وسجلات تزاوج وحمل وولادات ومصاريف ومبيعات.');
 }catch(error){alert('تعذر تحميل البيانات التجريبية أو التحقق منها. لم تُستبدل سجلات المزرعة.');}
};
$('matingDate').value=today();$('matingForm').onsubmit=e=>{e.preventDefault();const female=$('matingFemale').value,male=$('matingMale').value,date=$('matingDate').value,error=matingValidation(female,male,date,db.rabbits,db.matings);if(error){alert(error);return}db.matings.push({id:uid(),female,male,date,due:dateAdd(date,30),done:false,outcome:'بانتظار الفحص',history:[]});if(save())alert('تم حفظ التزاوج وحساب موعد الولادة المتوقع.')};
$('matingList').onclick=e=>{const statusBtn=e.target.closest('[data-mating-status]');if(statusBtn){const item=db.matings.find(x=>x.id===statusBtn.dataset.matingStatus);if(!item)return;const choice=prompt('اكتب حالة التزاوج كما هي: بانتظار الفحص / حامل / لم يحدث حمل',item.outcome||'بانتظار الفحص');if(choice===null)return;const allowed=['بانتظار الفحص','حامل','لم يحدث حمل'];if(!allowed.includes(choice.trim())){alert('الحالة غير صحيحة. اختر: بانتظار الفحص أو حامل أو لم يحدث حمل.');return}item.outcome=choice.trim();if(item.outcome==='لم يحدث حمل'){item.done=true;item.seen=true}else{item.done=false;item.seen=false}save();return}const b=e.target.closest('[data-edit-mating]');if(!b)return;const m=db.matings.find(x=>x.id===b.dataset.editMating);if(!m||m.done)return;const entered=prompt('أدخل تاريخ التزاوج الجديد بصيغة YYYY-MM-DD',m.date);if(entered===null)return;const next=normalizeDateInput(entered);if(next===m.date)return;if(!validDate(next)||next>today()){alert('أدخل تاريخاً صحيحاً ليس في المستقبل.');return}try{const due=dateAdd(next,30);m.history||=[];m.history.push({date:m.date,due:m.due,changedAt:today()});m.date=next;m.due=due;m.seen=false;if(save())alert('تم تعديل التزاوج وإعادة حساب موعد الولادة.');}catch{alert('التاريخ غير صالح.')}};
$('kitList').addEventListener('click',e=>{const b=e.target.closest('[data-kit-edit]');if(b){const rabbit=db.rabbits.find(r=>r.id===b.dataset.kitEdit);if(rabbit)openRabbit(rabbit)}});
$('litterList').addEventListener('click',e=>{const edit=e.target.closest('[data-litter-edit]'),del=e.target.closest('[data-litter-delete]');if(del){const l=db.litters.find(x=>x.id===del.dataset.litterDelete);if(!l)return;const kits=db.rabbits.filter(r=>r.litterId===l.id);if(!confirm(`حذف سجل الولادة بتاريخ ${formatDate(l.date)}؟ ستبقى سجلات الصغار كأرانب مستقلة، وسيُفصل ارتباطها بسجل الولادة. لا يمكن التراجع دون نسخة احتياطية.`))return;const mother=db.rabbits.find(r=>r.id===l.mother);if(mother){mother.birthHistory||=[];let historyIndex=mother.birthHistory.findIndex(h=>h.litterId===l.id);if(historyIndex<0)historyIndex=mother.birthHistory.findIndex(h=>!h.litterId&&h.date===l.date&&Number(h.count)===Number(l.count));if(historyIndex>=0)mother.birthHistory.splice(historyIndex,1);mother.lastBirth=mother.birthHistory.map(h=>h.date).filter(validDate).sort().at(-1)||null;}kits.forEach(r=>{delete r.litterId;r.notes=(r.notes||'').replace('مولود جديد','سجل صغير مستقل بعد حذف سجل الولادة')});const mating=db.matings.find(m=>m.id===l.matingId||m.litterId===l.id);if(mating){mating.done=false;mating.outcome='بانتظار الفحص';delete mating.actualBirth;delete mating.litterId;mating.seen=false;}db.litters=db.litters.filter(x=>x.id!==l.id);save();return;}if(edit){const l=db.litters.find(x=>x.id===edit.dataset.litterEdit);if(!l)return;const mating=db.matings.find(m=>m.id===l.matingId||m.litterId===l.id);const entered=prompt('تاريخ الولادة الجديد (YYYY-MM-DD):',l.date);if(entered===null)return;const date=normalizeDateInput(entered);const countText=prompt('عدد الخلفة:',String(l.count));if(countText===null)return;const count=Number(countText);if(!validDate(date)||date>today()||(mating&&date<mating.date)||!Number.isInteger(count)||count<1||count>30){alert('التاريخ أو العدد غير صحيح؛ لم يتم التعديل.');return;}const kits=db.rabbits.filter(r=>r.litterId===l.id);if(count<kits.length){alert(`لا يمكن تخفيض العدد إلى ${count}؛ يوجد بالفعل ${kits.length} سجلاً فردياً للصغار. لم تُحذف أي أرانب.`);return;}const oldDate=l.date;const mother=db.rabbits.find(r=>r.id===l.mother),father=db.rabbits.find(r=>r.id===l.father);for(let i=kits.length;i<count;i++){const kitId=nextKitId();db.rabbits.push({id:kitId,name:kitId,sex:'غير محدد',status:'سليم',breed:mother?.breed||'',cage:mother?.cage||'',birth:date,notes:'مولود جديد',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId:l.id,parentIds:{mother:l.mother,father:l.father},weaningDate:null});}l.date=date;l.count=count;if(mother){mother.birthHistory||=[];const h=mother.birthHistory.find(x=>x.litterId===l.id)||mother.birthHistory.find(x=>!x.litterId&&x.date===oldDate&&Number(x.count)===Number(l.count));if(h){h.date=date;h.count=count;h.litterId=l.id;}else mother.birthHistory.push({date,count,litterId:l.id});mother.lastBirth=(mother.birthHistory||[]).map(x=>x.date).filter(validDate).sort().at(-1)||null;}db.rabbits.filter(r=>r.litterId===l.id).forEach(r=>r.birth=date);if(mating){mating.actualBirth=date;mating.done=true;mating.outcome='تمت الولادة';mating.litterId=l.id;}save();}});
$('birthDate').value=today();$('financeDate').value=today();
$('birthForm').onsubmit=e=>{e.preventDefault();const mating=db.matings.find(m=>m.id===$('birthMating').value);if(!mating)return;const date=$('birthDate').value,count=Number($('birthCount').value);if(!validDate(date)||date>today()||date<mating.date||!Number.isInteger(count)||count<1||count>30){alert('أدخل تاريخ ولادة صحيحاً بين تاريخ التزاوج واليوم، وعدداً صحيحاً من 1 إلى 30.');return}const mother=db.rabbits.find(r=>r.id===mating.female),father=db.rabbits.find(r=>r.id===mating.male);const litterId=uid();const litter={id:litterId,matingId:mating.id,mother:mating.female,father:mating.male,date,count};db.litters.push(litter);for(let i=1;i<=count;i++){const kitId=nextKitId();db.rabbits.push({id:kitId,name:kitId,sex:'غير محدد',status:'سليم',breed:mother?.breed||'',cage:mother?.cage||'',birth:date,notes:'مولود جديد',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId,parentIds:{mother:mating.female,father:mating.male},weaningDate:null})}mating.done=true;mating.outcome='تمت الولادة';mating.actualBirth=date;mating.litterId=litterId;if(mother){mother.birthHistory ||= [];mother.birthHistory.push({date,count,litterId});mother.lastBirth=date;}save();alert(`تم تسجيل الولادة وإنشاء ${count} سجلاً فردياً للصغار.`);$('birthForm').reset();$('birthDate').value=today()};
function parseFinanceRabbitIds(value){return String(value||'').split(/[,،;؛\s]+/).map(x=>x.trim().toUpperCase()).filter(Boolean)}
function restoreSaleRabbit(r){r.archived=false;r.archivedAt=null;r.archiveReason='';r.status=r.statusBeforeArchive||'سليم';delete r.statusBeforeArchive;if(!r.cage)r.cage=r.cageBeforeArchive||'';delete r.cageBeforeArchive;delete r.archiveSaleId;delete r.archiveDate}
function editFinanceRecord(item,kind){
 const isSale=kind==='sale',isPurchase=!isSale&&item.kind==='purchase';
 const oldIds=isSale?(Array.isArray(item.rabbitIds)?item.rabbitIds:(item.rabbitId?[item.rabbitId]:[])):(isPurchase?(Array.isArray(item.rabbitIds)?item.rabbitIds:(item.rabbitId?[item.rabbitId]:[])):[]);
 const name=prompt('البند:',item.item||'');if(name===null)return;
 const amount=prompt('المبلغ:',String(item.amount));if(amount===null)return;
 const date=prompt('التاريخ YYYY-MM-DD:',item.date);if(date===null)return;
 const notes=prompt('ملاحظات:',item.notes||'');if(notes===null)return;
 const n=Number(amount),d=normalizeDateInput(date);
 if(!name.trim()||!Number.isFinite(n)||n<=0||!validDate(d)||d>today()){alert('البيانات غير صحيحة؛ لم يتم التعديل.');return}
 let nextIds=oldIds.slice();
 if(isSale||isPurchase){
  const entered=prompt('أرقام الأرانب بعد التعديل، مفصولة بفاصلة أو مسافة. العدد يتغير تلقائياً حسب الأرقام:',oldIds.join('، '));
  if(entered===null)return;
  nextIds=parseFinanceRabbitIds(entered);
  if(!nextIds.length||new Set(nextIds).size!==nextIds.length){alert('أدخل أرقاماً صحيحة دون تكرار؛ لم يتم التعديل.');return}
  if(isPurchase){
   if(nextIds.some(id=>! /^[MF]\d{1,4}$/.test(id))||nextIds.some(id=>!oldIds.includes(id)&&idWasUsed(id))){alert('رقم الشراء الجديد غير صالح أو مستخدم سابقاً. لم يتم التعديل.');return}
  }else{
   const selected=nextIds.map(id=>db.rabbits.find(r=>r.id===id));
   if(selected.some((rabbit,i)=>!rabbit||(!oldIds.includes(nextIds[i])&&rabbit.archived)||(oldIds.includes(nextIds[i])&&rabbit.archived&&rabbit.archiveSaleId!==item.id))){alert('يجب أن تكون الأرقام موجودة ونشطة، أو مرتبطة بعملية البيع الحالية فقط. لم يتم التعديل.');return}
  }
 }
 const confirmText=isSale?'تأكيد تعديل البيع إلى '+nextIds.length+' أرنباً ('+nextIds.join('، ')+')؟ ستُحدّث حالة الأرشيف والتاريخ والمبلغ.':isPurchase?'تأكيد تعديل الشراء إلى '+nextIds.length+' أرنباً ('+nextIds.join('، ')+')؟ ستبقى السجلات التي أزلتها محفوظة في القطيع دون ربط بحركة الشراء.':'تأكيد تعديل الحركة المالية؟';
 if(!confirm(confirmText))return;
 if(isSale){
  const nextSet=new Set(nextIds);
  oldIds.filter(id=>!nextSet.has(id)).forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id&&r.archived&&r.archiveSaleId===item.id);if(rabbit)restoreSaleRabbit(rabbit)});
  nextIds.forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id);if(!rabbit.archived){rabbit.archived=true;rabbit.archiveReason='تم بيعه';rabbit.statusBeforeArchive=rabbit.status;rabbit.status='تم بيعه';rabbit.cageBeforeArchive=rabbit.cage;rabbit.cage='';rabbit.archiveSaleId=item.id}rabbit.archiveDate=d;rabbit.archivedAt=d});
  item.rabbitIds=nextIds;item.rabbitId=nextIds[0];item.item='بيع أرانب: '+nextIds.join('، ');
 }else if(isPurchase){
  const nextSet=new Set(nextIds);
  oldIds.filter(id=>!nextSet.has(id)).forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id&&r.purchaseFinanceId===item.id);if(rabbit){delete rabbit.purchaseFinanceId;delete rabbit.purchaseDate}});
  nextIds.filter(id=>!oldIds.includes(id)).forEach(id=>{const sex=id.startsWith('M')?'ذكر':'أنثى';db.rabbits.push({id,name:id,sex,status:'سليم',breed:'',cage:'',birth:'',notes:'أُضيف عند تعديل حركة شراء',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),purchaseDate:d,purchaseFinanceId:item.id})});
  nextIds.forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id);if(rabbit){rabbit.purchaseDate=d;rabbit.purchaseFinanceId=item.id}});
  item.rabbitIds=nextIds;item.rabbitId=nextIds[0];item.item='شراء أرانب: '+nextIds.join('، ');
 }
 if(!isSale&&!isPurchase)item.item=name.trim();
 Object.assign(item,{item:item.item||name.trim(),amount:n,date:d,notes:notes.trim()});
 save();
}
$('financeList').addEventListener('click',e=>{const edit=e.target.closest('[data-finance-edit]'),del=e.target.closest('[data-finance-delete]');if(del){const list=del.dataset.financeKind==='sale'?db.sales:db.expenses;const i=list.findIndex(x=>x.id===del.dataset.financeDelete);if(i>=0&&(list[i].rabbitIds?.length||list[i].rabbitId)){alert('لا يمكن حذف حركة مرتبطة بسجل أرنب حتى لا ينفصل المال عن الأرشيف أو القطيع. صحّح السجل المرتبط أولاً.');return}if(!confirm('هل تريد حذف هذه الحركة المالية؟'))return;if(i>=0){list.splice(i,1);save()}return}if(edit){const list=edit.dataset.financeKind==='sale'?db.sales:db.expenses;const item=list.find(x=>x.id===edit.dataset.financeEdit);if(!item)return;editFinanceRecord(item,edit.dataset.financeKind)}});
$('financeForm').onsubmit=e=>{e.preventDefault();const type=$('financeType').value;const item={id:uid(),item:$('financeItem').value.trim(),amount:Number($('financeAmount').value),date:$('financeDate').value,notes:$('financeNotes').value.trim()};if(type==='purchase'&&!item.item)item.item='شراء أرانب';if(!item.item||!Number.isFinite(item.amount)||item.amount<=0||!validDate(item.date)||item.date>today()){alert('تحقق من البند والمبلغ، وأدخل تاريخاً صحيحاً ليس في المستقبل.');return}
 const parseIds=value=>String(value||'').split(/[,،;؛\s]+/).map(x=>x.trim().toUpperCase()).filter(Boolean);
 if(type==='purchase'){
  const ids=parseIds($('purchaseRabbitIds').value),birth=$('purchaseRabbitBirth').value,cage=$('purchaseRabbitCage').value.trim(),breed=$('purchaseRabbitBreed').value.trim();
  if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>! /^[MF]\d{1,4}$/.test(id))||ids.some(id=>idWasUsed(id))||(birth&&(!validDate(birth)||birth>item.date))){alert('أرقام الشراء غير صحيحة أو مكررة/مستخدمة. أدخل أرقاماً فريدة مثل M021، F011، مع تاريخ ميلاد صحيح.');return}
  const message=ids.length===1?`تأكيد شراء الأرنب ${ids[0]} وإضافته إلى القطيع بسعر ${item.amount}؟`:`تأكيد شراء ${ids.length} أرانب (${ids.join('، ')}) وإضافتها إلى القطيع بإجمالي ${item.amount}؟`;
  if(!confirm(message))return;
  item.kind='purchase';item.rabbitIds=ids;item.rabbitId=ids[0];item.item='شراء أرانب: '+ids.join('، ');
  ids.forEach(id=>{const sex=id.startsWith('M')?'ذكر':'أنثى';db.rabbits.push({id,name:id,sex,status:'سليم',breed,cage,birth,notes:'أُضيف عبر عملية شراء',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),purchaseDate:item.date,purchaseFinanceId:item.id})});
  db.expenses.push(item);
 }else if(type==='sale'){
  const ids=parseIds($('saleRabbitIds').value);
  if(!ids.length||new Set(ids).size!==ids.length){alert('أدخل رقم أرنب واحداً على الأقل دون تكرار.');return}
  const selected=ids.map(id=>db.rabbits.find(r=>r.id.toUpperCase()===id&&!r.archived));
  if(selected.some(r=>!r)){alert('يوجد رقم غير صحيح أو أرنب غير نشط/مؤرشف. لم يُسجل أي بيع.');return}
  const message=ids.length===1?`تأكيد بيع الأرنب ${ids[0]} بمبلغ ${item.amount}؟ سيُنقل سجله إلى الأرشيف ويُخصم من العدد.`:`تأكيد بيع ${ids.length} أرانب (${ids.join('، ')}) بإجمالي ${item.amount}؟ ستُنقل سجلاتها إلى الأرشيف وتُخصم من العدد.`;
  if(!confirm(message))return;
  item.rabbitIds=ids;db.sales.push(item);
  selected.forEach(r=>{r.archived=true;r.archiveReason='تم بيعه';r.statusBeforeArchive=r.status;r.status='تم بيعه';r.archivedAt=item.date;r.archiveDate=item.date;r.archiveSaleId=item.id;r.cageBeforeArchive=r.cage;r.cage=''});
 }else if(type==='expense')db.expenses.push(item);
 if(save()){e.target.reset();$('financeDate').value=today();$('purchaseFields').classList.add('hidden');$('saleFields').classList.remove('hidden');$('saleRabbitIds').required=true;$('purchaseRabbitIds').value='';$('saleRabbitIds').value='';$('purchaseRabbitBirth').value='';$('purchaseRabbitCage').value='';$('purchaseRabbitBreed').value='';}
};
$('reminderForm').onsubmit=e=>{e.preventDefault();const title=$('reminderTitle').value.trim(),at=$('reminderAt').value;if(!title||!validDateTime(at)){alert('أدخل عنواناً وموعداً صحيحاً للتذكير.');return}db.reminders.push({id:uid(),title,at,seen:false});if(save())e.target.reset()};
$('alertList').onclick=e=>{const b=e.target.closest('[data-seen]');if(!b)return;if(b.dataset.kind==='reminder'){const r=db.reminders.find(x=>x.id===b.dataset.seen);if(r)r.seen=true}else{const m=db.matings.find(x=>x.id===b.dataset.seen);if(m)m.seen=true}save()};
$('statsApply').onclick=calculatePeriod;$('financeApply').onclick=renderFinance;$('backupBtn').onclick=()=>exportBackup();
$('manualBackupBtn').onclick=()=>exportBackup();
$('resetDataBtn').onclick=()=>{
 if(!confirm('تنبيه: سيتم مسح جميع سجلات التجربة من التطبيق. ستبقى النسخ الاحتياطية محفوظة ويمكن استعادة البيانات منها. هل تريد المتابعة؟'))return;
 try{makeBackup(db,'نسخة أمان قبل إعادة ضبط بيانات التجربة')}catch(err){alert('لم يتم المسح لأن إنشاء نسخة الأمان فشل. بياناتك الحالية لم تتغير. صدّر نسخة JSON أو حرّر مساحة ثم حاول مجدداً.');return}
 db=fresh();
 if(save())alert('تمت إعادة ضبط بيانات التجربة بنجاح. التطبيق جاهز لإدخال بيانات جديدة.');
};
$('importBackupBtn').onclick=()=>$('restoreInput').click();
async function readBackupFile(file){
 if(!file)throw Error('لم يتم اختيار ملف.');
 let textError=null;
 if(typeof file.text==='function'){
  try{const value=await file.text();if(typeof value==='string')return value;throw Error('قراءة الملف لم تُرجع نصاً.')}catch(error){textError=error}
 }
 if(typeof FileReader==='undefined')throw(textError||Error('ميزة قراءة الملفات غير متاحة على هذا الجهاز.'));
 return await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('تعذر قراءة محتوى الملف كنص.'));
  reader.onerror=()=>reject(reader.error||textError||Error('حدث خطأ أثناء قراءة الملف.'));
  reader.onabort=()=>reject(Error('أُلغيت قراءة الملف قبل اكتمالها.'));
  try{reader.readAsText(file,'UTF-8')}catch(error){reject(error)}
 });
}
$('restoreInput').onchange=async e=>{
 const file=e.target.files?.[0];if(!file)return;
 let stage='قراءة ملف JSON';
 try{
  const payload=JSON.parse(await readBackupFile(file));
  let imported,migrationNotice='';
  stage='فحص بنية النسخة';
  if(payload?.app==='mazraati-rabbits'&&payload?.schemaVersion===1){
   if(typeof window.convertFlootBackup!=='function')throw Error('تعذر تحميل أداة تحويل Floot.');
   imported=window.convertFlootBackup(payload);
   const warnings=imported.migration.warnings||[];
   migrationNotice=`\n\nهذا ملف Floot وسيحوّل إلى صيغة التطبيق المستقل.\nالأرانب: ${imported.rabbits.length} | التزاوج: ${imported.matings.length} | الولادات: ${imported.litters.length}\nملاحظات تحتاج مراجعة: ${warnings.length}${warnings.length?'\n\nأول الملاحظات:\n'+warnings.slice(0,5).join('\n'):''}\n\nستُحفظ النسخة المصدرية كاملة داخل سجل التحويل.`;
  }else imported=payload;
  imported=normalizeImported(imported);
  if(!Array.isArray(imported.rabbits)||!Array.isArray(imported.matings))throw Error('بنية النسخة لا تحتوي سجلات القطيع والتزاوج.');
  if(confirm((migrationNotice||'')+'\n\nسيتم حفظ نسخة أمان من بياناتك الحالية أولاً، ثم استبدالها بالبيانات المستوردة. هل توافق؟')){
   stage='إنشاء نسخة أمان للبيانات الحالية';
   makeBackup(db,'نسخة أمان قبل الاستعادة');
   stage='حفظ البيانات المستوردة';
   storageLoadError=null;db=imported;
   if(!save())throw Error('تعذر حفظ البيانات في مساحة التخزين؛ لم تكتمل الاستعادة.');
   alert('تمت الاستعادة بنجاح.'+(imported.migration?' راجع ملاحظات التحويل في ملف النسخة المصدرية.':''));
  }
 }catch(err){
  console.error('backup-import-failed',stage,err);
  const detail=err?.message||String(err)||'خطأ غير معروف';
  alert('فشل الاستيراد أثناء: '+stage+'.\nالتفصيل: '+detail+'\nلم يتم تأكيد الاستعادة.');
 }
 e.target.value='';
};
$('backupList').onclick=e=>{const details=e.target.closest('[data-backup-details]');if(details){showBackupDetails(details.dataset.backupDetails);return}const b=e.target.closest('[data-backup-restore]');if(!b)return;const item=readBackups().find(x=>x.id===b.dataset.backupRestore);if(!item)return;if(!confirm('استعادة هذه النسخة؟ سيتم إنشاء نسخة أمان من بياناتك الحالية قبل الاستعادة.'))return;try{const restored=normalizeImported(JSON.parse(item.data));if(!Array.isArray(restored.rabbits)||!Array.isArray(restored.matings))throw Error();makeBackup(db,'نسخة أمان قبل الاستعادة');storageLoadError=null;db=restored;if(save())alert('تمت استعادة النسخة المختارة.')}catch{alert('تعذر استعادة هذه النسخة؛ بياناتك الحالية لم تُستبدل.')}};
$('closeBackupDetail').onclick=()=>closeAppDialog($('backupDetailDialog'));
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>activateTab(b.dataset.tab));
let lastVoiceAnswer='';
async function speakVoiceAnswer(message){lastVoiceAnswer=String(message||'');if(!lastVoiceAnswer)return;const nativeTts=window.MazraatiTextToSpeech;if(nativeTts?.speak){try{await nativeTts.speak({text:lastVoiceAnswer,lang:'ar-SA',rate:0.92,pitch:1,volume:1});return}catch(error){console.warn('native-voice-output-failed',error)}}if(!('speechSynthesis'in window)||typeof SpeechSynthesisUtterance==='undefined'){alert('تعذر تشغيل الصوت على هذا الجهاز. سيبقى الرد مكتوباً: '+lastVoiceAnswer);return}try{speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(lastVoiceAnswer);utterance.lang='ar-SA';utterance.rate=0.92;const voices=speechSynthesis.getVoices?.()||[];const arabicVoice=voices.find(v=>/^ar(?:-|$)/i.test(v.lang));if(arabicVoice)utterance.voice=arabicVoice;utterance.onerror=()=>alert('تعذر إخراج الصوت. تحقق من تثبيت صوت اللغة العربية في إعدادات الهاتف.');speechSynthesis.speak(utterance)}catch(error){console.error('voice-output',error);alert('تعذر إخراج الصوت؛ الرد مكتوب: '+lastVoiceAnswer)}}
function normalizeVoiceText(value){return String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar');}
function parseVoiceRabbitCommand(transcript){
 const raw=String(transcript||'').trim(),t=normalizeVoiceText(raw);
 const trigger=/(?:^|\s)(?:اضف|اضيف|ضيف|سجل|دخل|جبت|اشتريت|شريت|جابولي|اجاني|جاءني|عندي)\s+(?:لي\s+)?(?:ارنب(?:ة|ه)?)(?:\s+جديد(?:ة|ه)?)?/;
 if(!trigger.test(t))return null;
 let body=t.replace(/^.*?(?:اضف|اضيف|ضيف|سجل|دخل|جبت|اشتريت|شريت|جابولي|اجاني|جاءني|عندي)\s+(?:لي\s+)?(?:ارنب(?:ة|ه)?)(?:\s+جديد(?:ة|ه)?)?\s*/,'');
 const sexMatch=body.match(/(?:^|\s)(ذكر|انثي)(?=\s|$)/);
 const sex=sexMatch?(sexMatch[1]==='ذكر'?'ذكر':'أنثى'):'';
 const cageMatch=body.match(/(?:(?:في|ب)\s*)?القفص\s+(?:رقم\s+)?([a-z0-9٠-٩۰-۹_-]+)/i);
 const cage=cageMatch?cageMatch[1].replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)>=0x06f0?d.charCodeAt(0)-0x06f0:d.charCodeAt(0)-0x0660)).toUpperCase():'';
 const stopWords=new Set(['اسمها','اسمه','اسم','جديد','جديده','بدي','بدّي','تسجله','تسجلها','سجله','سجلها','تسجل','سجل','لي','عندي','اياه','اياها','انا','اريد','عايز','ضيف','اضف','اضيف']);
 const name=body.replace(/(?:(?:في|ب)\s*)?القفص\s+(?:رقم\s+)?[a-z0-9٠-٩۰-۹_-]+/ig,' ').split(/\s+/).filter(word=>word&&!stopWords.has(word)&&!['ذكر','انثي'].includes(word)).join(' ').trim();
 if(name.length>50)return {error:'اسم الأرنب طويل جداً؛ اختصر الاسم ثم أعد المحاولة.'};
 return {name,sex,cage};
}
function handleVoiceRabbitCommand(transcript){
 const parsed=parseVoiceRabbitCommand(transcript);if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 let name=parsed.name,sex=parsed.sex,cage=parsed.cage;
 if(!name){name=prompt('ما اسم الأرنب الجديد كما تريد تسجيله؟');if(name===null||!String(name).trim()){speakVoiceAnswer('لم أضف الأرنب؛ الاسم مطلوب.');return true}name=String(name).trim();}
 if(!sex){const answer=prompt('ما جنس الأرنب؟ اكتب ذكر أو أنثى.');if(answer===null){speakVoiceAnswer('ألغيت الإضافة.');return true}sex=/^(?:ذكر|دكر)$/i.test(String(answer).trim())?'ذكر':/^(?:أنثى|انثى)$/i.test(String(answer).trim())?'أنثى':'';if(!sex){speakVoiceAnswer('لم أضف الأرنب؛ الجنس غير واضح.');return true}}
 if(!cage){const answer=prompt('ما رقم القفص؟ اتركه فارغاً إذا لم تحدده الآن.');if(answer===null){speakVoiceAnswer('ألغيت الإضافة.');return true}cage=String(answer).trim();}
 if(db.rabbits.some(r=>!r.archived&&String(r.name||'').trim().toLocaleLowerCase()===name.toLocaleLowerCase())){speakVoiceAnswer('هذا الاسم مسجل بالفعل. لم أنشئ سجلاً مكرراً.');return true;}
 const question=`سأضيف أرنباً جديداً: ${name}، الجنس ${sex}، القفص ${cage||'غير محدد'}. هل تؤكد؟`;
 if(!confirm(question)){speakVoiceAnswer('ألغيت الإضافة ولم أحفظ شيئاً.');return true;}
 db.rabbits.push({id:nextSequentialId(sex==='ذكر'?'M':'F'),name,sex,status:'سليم',breed:'',cage,birth:'',notes:'أُضيف بالصوت',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString()});
 if(save()){render();speakVoiceAnswer('تمت إضافة الأرنب بنجاح.');}
 return true;
}
function parseVoiceBirthCommand(transcript){
 const raw=String(transcript||'').trim();
 if(!/(?:ولدت|جابت|أنجبت|انجبت)/.test(raw)||!/(?:أرنبة|أرنبه|أرنب|الأم|الام)/.test(raw))return null;
 const t=raw.replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660));
 const numberWords={'واحد':1,'واحدة':1,'اثنين':2,'اثنتين':2,'ثلاثة':3,'ثلاث':3,'أربعة':4,'اربعة':4,'أربع':4,'اربع':4,'خمسة':5,'خمس':5,'ستة':6,'ست':6,'سبعة':7,'سبع':7,'ثمانية':8,'ثمان':8,'تسعة':9,'تسع':9,'عشرة':10,'عشر':10};
 const countMatch=t.match(/(?:جابت|ولدت|أنجبت|انجبت)\s*(\d{1,2}|واحد|واحدة|اثنين|اثنتين|ثلاثة|ثلاث|أربعة|اربعة|أربع|اربع|خمسة|خمس|ستة|ست|سبعة|سبع|ثمانية|ثمان|تسعة|تسع|عشرة|عشر)/);
 if(!countMatch)return {error:'لم أفهم عدد الصغار. أعد الجملة واذكر العدد بوضوح.'};
 const count=Number(countMatch[1])||numberWords[countMatch[1]];
 if(!Number.isInteger(count)||count<1||count>30)return {error:'عدد الصغار يجب أن يكون من 1 إلى 30.'};
 const cageMatch=t.match(/(?:في\s+)?القفص\s+(?:رقم\s+)?([A-Za-z0-9_-]+)/i);
 const motherMatch=t.match(/(?:الأم|الام|الأرنبة|الارنبة)\s+(?:رقم\s+)?([A-Za-z0-9_-]+)/i);
 return {count,cage:cageMatch?cageMatch[1]:'',mother:motherMatch?motherMatch[1]:''};
}
function handleVoiceBirthCommand(transcript){
 const parsed=parseVoiceBirthCommand(transcript);if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 let motherKey=parsed.mother;
 if(!motherKey)motherKey=prompt('لم تذكر رقم الأم. اكتب رقم الأرنب أو اسمه كما هو مسجل، ولن أحفظ قبل التأكيد.');
 if(motherKey===null||!String(motherKey||'').trim()){speakVoiceAnswer('لم أسجل الولادة؛ لم يتم تحديد الأم.');return true;}
 const mother=db.rabbits.find(r=>!r.archived&&r.sex==='أنثى'&&(String(r.id)===String(motherKey).trim()||String(r.name||'').trim().toLocaleLowerCase()===String(motherKey).trim().toLocaleLowerCase()));
 if(!mother){speakVoiceAnswer('لم أجد أنثى مطابقة لهذا الرقم أو الاسم. لم أحفظ شيئاً.');return true;}
 const date=today();
 if(db.litters.some(x=>x.mother===mother.id&&x.date===date)){speakVoiceAnswer('يوجد سجل ولادة لهذه الأم اليوم بالفعل. لن أكرر السجل.');return true;}
 const candidates=db.matings.filter(m=>m.female===mother.id&&!m.done&&validDate(m.date)&&m.date<=date);
 if(candidates.length!==1){speakVoiceAnswer(candidates.length?'للأم أكثر من سجل تزاوج مفتوح. لن أخمّن أي سجل؛ سجّل الولادة من النموذج بعد تحديد التزاوج الصحيح.':'لم أجد سجل تزاوج مفتوحاً لهذه الأم بتاريخ لا يتجاوز اليوم. لم أحفظ الولادة.');return true;}
 const mating=candidates[0],cage=parsed.cage||mother.cage||'';
 const question=`سأسجل ولادة اليوم ${date}: الأم ${mother.name}، العدد ${parsed.count}، قفص الصغار ${cage||'غير محدد'}، وسجل التزاوج بتاريخ ${mating.date}. هل تؤكد الحفظ؟`;
 if(!confirm(question)){speakVoiceAnswer('ألغيت العملية ولم أحفظ شيئاً.');return true;}
 const litterId=uid();db.litters.push({id:litterId,matingId:mating.id,mother:mother.id,father:mating.male,date,count:parsed.count});
 for(let i=1;i<=parsed.count;i++){const kitId=nextKitId();db.rabbits.push({id:kitId,name:kitId,sex:'غير محدد',status:'سليم',breed:mother.breed||'',cage,birth:date,notes:'مولود جديد أُدخل بالصوت',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId,parentIds:{mother:mother.id,father:mating.male},weaningDate:null})}
 mating.done=true;mating.outcome='تمت الولادة';mating.actualBirth=date;mating.litterId=litterId;
 mother.birthHistory ||= [];mother.birthHistory.push({date,count:parsed.count,litterId});mother.lastBirth=date;
 if(save())speakVoiceAnswer(`تم تسجيل الولادة وإنشاء ${parsed.count} سجلات للصغار في القفص ${cage||'غير المحدد'}.`);
 return true;
}
function parseVoiceFinanceCommand(transcript){
 const t=String(transcript||'').trim();
 if(!/(سجل|أضف|ضيف|احسب|اشتريت|بعت)/.test(t)||!/(مصروف|مصاريف|شراء|علف|إيراد|ايراد|مبيعات|بيع)/.test(t))return null;
 const normalized=t.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
 const amountMatch=normalized.match(/(?:بمبلغ|مبلغ|بقيمة)\s*(\d+(?:[.,]\d{1,2})?)|(?<![A-Za-z])((?:\d+(?:[.,]\d{1,2})?))\s*(?:شيكل|شواكل|دولار|دولارات)/) || normalized.match(/(?:^|\s)(\d+(?:[.,]\d{1,2})?)\s*$/);
 if(!amountMatch)return {error:'لم ألتقط المبلغ بوضوح. أعد الجملة واذكر المبلغ بالأرقام.'};
 const amountText=amountMatch[1]||amountMatch[2];
 const amount=Number(amountText.replace(',','.'));
 if(!Number.isFinite(amount)||amount<=0)return {error:'المبلغ غير صحيح. أعد المحاولة بمبلغ أكبر من صفر.'};
 const kind=/(إيراد|ايراد|مبيعات|بيع|بعت)/.test(t)?'sale':'expense';
 let item=normalized.replace(amountMatch[0],' ').replace(/^(?:يا)?\s*(?:سجل|أضف|ضيف|احسب|اشتريت|بعت)(?: لي)?\s*/,'').replace(/(?:مصروف|مصاريف|إيراد|ايراد|مبيعات|بيع|شراء|بمبلغ|مبلغ|شيكل|شواكل|دولار|دولارات)/g,' ').replace(/\s+/g,' ').trim();
 if(!item)item=kind==='sale'?'مبيعات':'مصروف';
 return {kind,item,amount};
}
function handleVoiceFinance(transcript){
 const parsed=parseVoiceFinanceCommand(transcript);
 if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 const label=parsed.kind==='sale'?'إيراد/مبيعات':'مصروف';
 const question=`سأسجل ${label}: ${parsed.item}، بمبلغ ${parsed.amount}. هل تؤكد الحفظ؟`;
 if(!confirm(question)){speakVoiceAnswer('لم أحفظ شيئاً. ألغيت العملية.');return true;}
 const record={id:uid(),item:parsed.item,amount:parsed.amount,date:today(),notes:'أُدخل بالصوت'};
 (parsed.kind==='sale'?db.sales:db.expenses).push(record);
 if(save())speakVoiceAnswer('تم الحفظ بنجاح.');
 return true;
}
function answerVoiceFinancePeriod(transcript){
 const t=normalizeVoiceText(transcript);
 const previous=/(?:الشهر الماضي|الشهر السابق|الشهر الفائت|الشهر اللي فات|الشهر الي فات|الشهر اللي راح|الشهر المنصرم)/.test(t);
 const current=/(?:هذا الشهر|هالشهر|الشهر الحالي|الشهر الجاري)/.test(t);
 if(!previous&&!current||!/(?:احسب|حساب|كم|الارباح|ارباح|الربح|الخسائر|الخساره|الخسارة|صافي|دخل|طلعنا)/.test(t))return false;
 const now=today().split('-').map(Number);let year=now[0],month=now[1];
 if(previous){month--;if(month===0){month=12;year--;}}
 const from=`${year}-${String(month).padStart(2,'0')}-01`;
 const lastDay=new Date(Date.UTC(year,month,0)).getUTCDate();
 const to=`${year}-${String(month).padStart(2,'0')}-${String(lastDay).padStart(2,'0')}`;
 $('financeFrom').value=from;$('financeTo').value=to;renderFinance();document.querySelector('[data-tab="finance"]')?.click();
 const sales=db.sales.filter(x=>x.date>=from&&x.date<=to),expenses=db.expenses.filter(x=>x.date>=from&&x.date<=to);
 const income=sales.reduce((n,x)=>n+Number(x.amount||0),0),expense=expenses.reduce((n,x)=>n+Number(x.amount||0),0),net=income-expense;
 const monthNames=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
 speakVoiceAnswer(`حساب ${monthNames[month-1]} ${year}: المبيعات ${income.toFixed(2)}، المصاريف ${expense.toFixed(2)}، وصافي ${net>=0?'ربح':'خسارة'} ${Math.abs(net).toFixed(2)}. عدد عمليات البيع ${sales.length} وعدد المصاريف ${expenses.length}.`);
 return true;
}
async function askMazraatiAI(raw,context){
 try {
  let endpoint=String(window.MAZRAATI_AI_ENDPOINT||'').trim();
  if(!endpoint){try{endpoint=String(localStorage.getItem('mazraatiAiEndpoint')||'').trim()}catch{}}
  if(!endpoint&&window.Capacitor?.isNativePlatform?.()){
   endpoint=String(window.prompt('أدخل رابط خدمة المساعد الذكي المنشورة على الإنترنت')||'').trim();
   if(endpoint){if(!/\/api\/voice$/.test(endpoint))endpoint=endpoint.replace(/\/+$/,'')+'/api/voice';try{localStorage.setItem('mazraatiAiEndpoint',endpoint)}catch{}}
  }
  if(!endpoint)endpoint='/api/voice';
  if(window.Capacitor?.isNativePlatform?.()&&!/^https:\/\//i.test(endpoint))throw new Error('رابط خدمة المساعد الذكي يجب أن يبدأ بـ https://');
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:raw,context})});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(payload.error||'تعذر الاتصال بالمساعد الذكي');
  const answer=String(payload.answer||'').trim();
  if(!answer)throw new Error('وصل رد فارغ من المساعد الذكي');
  speakVoiceAnswer(answer);
 } catch(error) {
  console.error('mazraati-ai',error);
  speakVoiceAnswer('تعذر الوصول إلى المساعد الذكي حالياً. تحقق من اتصال الإنترنت وإعداد خدمة الذكاء الاصطناعي.');
 }
}
function answerVoiceQuestion(transcript){
 const raw=String(transcript||'').trim(),t=normalizeVoiceText(raw),active=activeRabbits(),pending=db.matings.filter(m=>!m.done);
 // Voice assistant is read-only: never create or change farm/finance records.
 if(answerVoiceFinancePeriod(t))return;
 if(/ابحث عن|دور على|فتش عن|فتشلي عن|دورلي على/.test(t)){
  const term=t.replace(/.*?(?:ابحث عن|دور على|فتش عن|فتشلي عن|دورلي على)\s*/,'').trim();
  if(!term||term===t){speakVoiceAnswer('احكي اسم الأرنب أو رقم القفص بعد كلمة ابحث عن.');return}
  $('searchInput').value=term;document.querySelector('[data-tab="rabbits"]')?.click();render();
  const found=active.filter(r=>[r.name,r.cage,r.id].some(v=>normalizeVoiceText(v).includes(normalizeVoiceText(term))));
  speakVoiceAnswer(found.length?`وجدت ${found.length} نتيجة: ${found.slice(0,5).map(r=>r.name).join('، ')}`:`لم أجد أرنباً يطابق ${term}`);return;
 }
 if(/(?:الاناث|اناث|انثي|انثى|الانثي)/.test(t)){speakVoiceAnswer(`عدد الإناث النشطات ${active.filter(r=>r.sex==='أنثى').length}`);return}
 if(/(?:الذكور|ذكور|ذكر)/.test(t)){speakVoiceAnswer(`عدد الذكور النشطين ${active.filter(r=>r.sex==='ذكر').length}`);return}
 if(/(?:مريض|مرضي|مرضى|المريضه|المريضه|المرضي)/.test(t)){speakVoiceAnswer(`عدد الأرانب المريضة ${active.filter(r=>r.status==='مريض').length}`);return}
 if(/(?:موعد الولاده|الولادات? المتوقعه|ولادات? متوقعه|الولادات? المتوقعة|ولادات? متوقعة|الحوامل|حامل|التزاوج|متي تولد)/.test(t)){
  const rows=pending.slice().sort((a,b)=>a.due.localeCompare(b.due)).map(m=>`${db.rabbits.find(r=>r.id===m.female)?.name||'أنثى'} موعدها ${formatDate(m.due)}`);
  speakVoiceAnswer(rows.length?`لديك ${rows.length} ولادة متوقعة. ${rows.slice(0,6).join('، ')}`:'لا توجد ولادات متوقعة مسجلة حالياً.');return;
 }
 if(/(?:الصغار|الخلفه|الارانب الصغيره)/.test(t)){speakVoiceAnswer(`عدد الصغار المسجلين ${active.filter(r=>!!r.litterId).length}`);return}
 if(/(?:الارشيف|المؤرشفه|المباع|المتوفي)/.test(t)){speakVoiceAnswer(`عدد الأرانب في الأرشيف ${db.rabbits.filter(r=>r.archived).length}`);return}
 if(/(?:الاقفاص|القفص|عدد الاقفاص)/.test(t)){
  const cages=[...new Set(active.map(r=>String(r.cage||'').trim()).filter(Boolean))];speakVoiceAnswer(cages.length?`عدد الأقفاص المستخدمة ${cages.length}: ${cages.join('، ')}`:'لا توجد أرقام أقفاص مسجلة.');return;
 }
 if(/(?:المبيعات|المصروفات|المصاريف|الربح|الخساره|الخساره|الحسابات)/.test(t)){
  const income=db.sales.reduce((n,x)=>n+Number(x.amount||0),0),expense=db.expenses.reduce((n,x)=>n+Number(x.amount||0),0),net=income-expense;
  speakVoiceAnswer(`إجمالي المبيعات ${income.toFixed(2)}، والمصروفات ${expense.toFixed(2)}، والصافي ${net.toFixed(2)}.`);return;
 }
 if(/(?:عدد الارانب|كم ارنب|اجمالي الارانب|المجموع)/.test(t)){speakVoiceAnswer(`إجمالي الأرانب النشطة ${active.length}`);return}
 const aiContext={
  totals:{active:active.length,female:active.filter(r=>r.sex==='أنثى').length,male:active.filter(r=>r.sex==='ذكر').length,sick:active.filter(r=>r.status==='مريض').length,kits:active.filter(r=>!!r.litterId).length,archived:db.rabbits.filter(r=>r.archived).length,cages:[...new Set(active.map(r=>String(r.cage||'').trim()).filter(Boolean))].length},
  rabbits:active.slice(0,100).map(r=>({id:r.id,sex:r.sex,status:r.status,cage:r.cage||'',birth:r.birth||''})),
  expectedBirths:pending.slice(0,50).map(m=>({female:db.rabbits.find(r=>r.id===m.female)?.id||m.female,due:m.due})),
  finance:{sales:db.sales.reduce((n,x)=>n+Number(x.amount||0),0),expenses:db.expenses.reduce((n,x)=>n+Number(x.amount||0),0),salesCount:db.sales.length,expensesCount:db.expenses.length}
 };
 if(window.MAZRAATI_AI_ENABLED===true)void askMazraatiAI(raw,aiContext);else speakVoiceAnswer('لم أفهم السؤال بشكل محدد. جرّب سؤالاً مثل: كم عدد الإناث؟ أو كم ولادة متوقعة؟ أو ما صافي الحسابات؟');

}
let activeVoiceRecognition=null;
function acceptVoiceTranscript(transcript){const clean=String(transcript||'').trim();if(!clean){alert('لم ألتقط كلاماً واضحاً. اقترب من الهاتف وتحدث ببطء ثم أعد المحاولة.');return}if(!confirm(`هذا ما سمعته:\n«${clean}»\n\nهل الكلام صحيح؟ لن أنفذ أي أمر قبل موافقتك.`))return;answerVoiceQuestion(clean)}
async function preferredArabicSpeechLanguage(native){
 const preferred=['ar-PS','ar-JO','ar-EG','ar-SA'];
 if(native?.getSupportedLanguages){
  try{
   const result=await native.getSupportedLanguages();
   const languages=Array.isArray(result?.languages)?result.languages:[];
   const exact=preferred.find(code=>languages.includes(code));
   if(exact)return exact;
   const arabic=languages.find(code=>/^ar(?:-|$)/i.test(code));
   if(arabic)return arabic;
  }catch(error){console.warn('speech-language-list-unavailable',error)}
 }
 return 'ar-PS';
}
async function handleVoiceButton(event){event?.preventDefault?.();const button=$('voiceBtn'),label=button.querySelector('span'),original='احكي معي';button.disabled=true;label.textContent='جاري تشغيل الميكروفون…';try{
 const native=window.MazraatiSpeechRecognition;
 if(native&&window.Capacitor?.isNativePlatform?.()){
  const available=await native.available();if(!available?.available){alert('خدمة التعرف على الكلام غير متاحة على هذا الجهاز.');return}
  let permission=await native.checkPermissions();if(permission?.speechRecognition!=='granted')permission=await native.requestPermissions();if(permission?.speechRecognition!=='granted'){alert('يلزم السماح للتطبيق باستخدام الميكروفون والتعرف على الكلام.');return}
  const speechLanguage=await preferredArabicSpeechLanguage(native);
  label.textContent='أسمعك الآن…';const result=await native.start({language:speechLanguage,maxResults:3,popup:true,prompt:'تحدث الآن بالعربية',partialResults:false});
  const matches=Array.isArray(result?.matches)?result.matches:[];const transcript=matches.find(value=>typeof value==='string'&&value.trim())||'';
  acceptVoiceTranscript(transcript);return;
 }
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){alert('التعرف على الكلام غير مدعوم هنا بعد. استخدم الكتابة مؤقتاً.');return}
 if(activeVoiceRecognition){activeVoiceRecognition.stop();return}
 const rec=new SR();activeVoiceRecognition=rec;rec.lang='ar-PS';rec.continuous=true;rec.interimResults=false;rec.maxAlternatives=1;label.textContent='أسمعك الآن… يمكنك التحدث بجمل متعددة، واضغط الميكروفون عند الانتهاء.';
 let receivedResult=false,reportedError=false,transcripts=[];
 rec.onresult=e=>{if(activeVoiceRecognition!==rec)return;for(let i=Number.isInteger(e.resultIndex)?e.resultIndex:Math.max(0,e.results.length-1);i<e.results.length;i++){const result=e.results[i];if(result.isFinal){const phrase=String(result[0]?.transcript||'').trim();if(phrase)transcripts.push(phrase);}}receivedResult=transcripts.length>0;};
 rec.onerror=e=>{reportedError=true;if(e.error==='not-allowed'||e.error==='service-not-allowed')alert('الميكروفون غير مسموح. فعّل إذن الميكروفون للتطبيق من إعدادات الهاتف.');else if(e.error==='network')alert('التعرف الصوتي يحتاج اتصالاً بالإنترنت في هذا المتصفح. جرّب الاتصال أو استخدم نسخة أندرويد الأصلية.');else if(e.error==='no-speech')alert('لم ألتقط كلاماً. اضغط الميكروفون مجدداً وتحدث بعد سماع عبارة «أسمعك الآن».');else if(e.error!=='aborted')alert(`تعذر تشغيل التعرف الصوتي (${e.error||'خطأ غير معروف'}).`) };
 rec.onend=()=>{if(activeVoiceRecognition===rec)activeVoiceRecognition=null;if(transcripts.length)acceptVoiceTranscript(transcripts.join('، '));else if(!reportedError)alert('انتهى الاستماع دون التقاط كلام. أعد المحاولة وتحدث بوضوح.');label.textContent=original};
 try{rec.start()}catch(error){activeVoiceRecognition=null;throw error}
 }catch(error){console.error('voice-input',error);alert('تعذر تشغيل الميكروفون. تحقق من الإذن ثم أعد المحاولة.');}
 finally{button.disabled=false;if(!activeVoiceRecognition)label.textContent=original}
}
$('voiceBtn').addEventListener('click',handleVoiceButton);
$('speakerBtn')?.addEventListener('click',()=>{void speakVoiceAnswer(lastVoiceAnswer||'المساعد الصوتي جاهز. اضغط احكي معي للتحدث.')});
try{if(!storageLoadError&&localStorage.getItem(KEY)&&!readBackups().length)makeBackup(db,'نسخة أولية من البيانات الموجودة')}catch(e){}
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));

// Arabic Gregorian date picker: ISO values remain unchanged for application logic.
const AR_MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const AR_WEEKDAYS=['ح','ن','ث','ر','خ','ج','س'];
let activeDateInput=null,shownDateMonth=null;
function displayArabicDate(value){
 if(!validDate(value))return '';
 const parts=value.split('-').map(Number);
 return parts[2]+' '+AR_MONTHS[parts[1]-1]+' '+parts[0];
}
// Date fields added dynamically are enhanced even when the input itself is the inserted node.
function enhanceDateInputs(root=document){
 const inputs=[];
 if(root.nodeType===1&&root.matches?.('input[type="date"]'))inputs.push(root);
 inputs.push(...root.querySelectorAll('input[type="date"]'));
 inputs.filter(input=>!input.dataset.arDateReady).forEach(input=>{
  input.dataset.arDateReady='1';
  const wrap=document.createElement('span');wrap.className='ar-date-field';
  input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);
  input.classList.add('ar-date-source');input.type='hidden';input.required=false;input.setAttribute('aria-hidden','true');input.tabIndex=-1;
  const display=document.createElement('input');display.type='text';display.readOnly=true;display.className='ar-date-display';display.placeholder='اختر التاريخ';display.value=displayArabicDate(input.value);display.setAttribute('aria-label','التاريخ');
  const button=document.createElement('button');button.type='button';button.className='ar-date-open';button.textContent='▦';button.setAttribute('aria-label','فتح التقويم');
  wrap.append(display,button);
  input.addEventListener('change',()=>{display.value=displayArabicDate(input.value)});
 });
}
function renderArabicDatePicker(){
 if(!activeDateInput)return;
 const parts=shownDateMonth.split('-').map(Number),year=parts[0],month=parts[1];
 const first=new Date(Date.UTC(year,month-1,1)).getUTCDay();
 const days=new Date(Date.UTC(year,month,0)).getUTCDate();
 const min=activeDateInput.min||'',max=activeDateInput.max||'';
 let cells=AR_WEEKDAYS.map(x=>'<span class="ar-date-weekday">'+x+'</span>').join('');
 for(let i=0;i<first;i++)cells+='<span class="ar-date-empty"></span>';
 for(let day=1;day<=days;day++){
  const iso=year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
  const disabled=(min&&iso<min)||(max&&iso>max);
  cells+='<button type="button" class="ar-date-day'+(iso===activeDateInput.value?' selected':'')+'" data-date-value="'+iso+'" '+(disabled?'disabled':'')+'>'+day+'</button>';
 }
 let panel=document.getElementById('arDatePicker');
 if(!panel){panel=document.createElement('section');panel.id='arDatePicker';panel.className='ar-date-picker';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','اختيار التاريخ');document.body.appendChild(panel)}
 panel.innerHTML='<div class="ar-date-head"><button type="button" data-date-nav="-1" aria-label="الشهر السابق">‹</button><strong>'+AR_MONTHS[month-1]+' '+year+'</strong><button type="button" data-date-nav="1" aria-label="الشهر التالي">›</button><button type="button" data-date-close class="ar-date-close">×</button></div><div class="ar-date-grid">'+cells+'</div><div class="ar-date-foot"><button type="button" data-date-clear>مسح التاريخ</button><button type="button" data-date-today>اليوم</button></div>';
 panel.hidden=false;
}
function closeArabicDatePicker(){const p=document.getElementById('arDatePicker');if(p)p.hidden=true;activeDateInput=null}
document.addEventListener('click',event=>{
 const opener=event.target.closest('.ar-date-open,.ar-date-display');
 if(opener){
  activeDateInput=opener.parentElement.querySelector('input.ar-date-source');
  const base=validDate(activeDateInput.value)?activeDateInput.value:today();
  shownDateMonth=base.slice(0,7);renderArabicDatePicker();return;
 }
 const panel=event.target.closest('#arDatePicker');
 if(!panel){if(activeDateInput&&!event.target.closest('.ar-date-field'))closeArabicDatePicker();return}
 const nav=event.target.closest('[data-date-nav]');
 if(nav){const p=shownDateMonth.split('-').map(Number),d=new Date(Date.UTC(p[0],p[1]-1+Number(nav.dataset.dateNav),1));shownDateMonth=d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0');renderArabicDatePicker();return}
 if(event.target.closest('[data-date-close]')){closeArabicDatePicker();return}
 const day=event.target.closest('[data-date-value]');
 if(day&&activeDateInput){
  activeDateInput.value=day.dataset.dateValue;
  const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value=displayArabicDate(activeDateInput.value);
  activeDateInput.dispatchEvent(new Event('input',{bubbles:true}));activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));
  closeArabicDatePicker();return;
 }
 if(event.target.closest('[data-date-clear]')&&activeDateInput){
  activeDateInput.value='';const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value='';
  activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));closeArabicDatePicker();return;
 }
 if(event.target.closest('[data-date-today]')&&activeDateInput){
  const now=today();if((!activeDateInput.min||now>=activeDateInput.min)&&(!activeDateInput.max||now<=activeDateInput.max)){
   activeDateInput.value=now;const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value=displayArabicDate(now);
   activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));
  }closeArabicDatePicker();
 }
});
enhanceDateInputs();
new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)enhanceDateInputs(node)}))).observe(document.body,{childList:true,subtree:true});

render();
if(storageLoadError)alert('تحذير حماية البيانات: تعذرت قراءة السجل المحلي. أوقف التطبيق الحفظ والكتابة حتى لا تُمحى بياناتك. استعد نسخة احتياطية سليمة قبل متابعة الاستخدام.');
).exec(String(id||''))).filter(Boolean).map(m=>Number(m[1]));let n=Math.max(0,...nums)+1,id='';do{id=prefix+String(n++).padStart(3,'0')}while(idWasUsed(id));return id};
const nextKitId=()=>{const nums=db.rabbits.flatMap(r=>[r.id,...(r.previousIds||[])]).map(id=>/^B(\d+)$/.exec(String(id||''))).filter(Boolean).map(m=>Number(m[1]));return 'B'+(Math.max(0,...nums)+1)};
function replaceRabbitId(oldId,newId){if(oldId===newId)return;for(const r of db.rabbits){if(r.parentIds?.mother===oldId)r.parentIds.mother=newId;if(r.parentIds?.father===oldId)r.parentIds.father=newId}for(const m of db.matings){if(m.female===oldId)m.female=newId;if(m.male===oldId)m.male=newId}for(const l of db.litters){if(l.mother===oldId)l.mother=newId;if(l.father===oldId)l.father=newId}for(const sale of db.sales){if(sale.rabbitId===oldId)sale.rabbitId=newId;if(Array.isArray(sale.rabbitIds))sale.rabbitIds=sale.rabbitIds.map(id=>id===oldId?newId:id)}for(const expense of db.expenses){if(expense.rabbitId===oldId)expense.rabbitId=newId;if(Array.isArray(expense.rabbitIds))expense.rabbitIds=expense.rabbitIds.map(id=>id===oldId?newId:id)}}
const normalizeRabbitLookup=value=>String(value??'').replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660)).trim().replace(/[\u064B-\u065F\u0670]/g,'').toLocaleUpperCase().replace(/\s+/g,'').replace(/^([MFB])0+(\d+)$/,'$1$2');
function render(){const active=activeRabbits();$('totalCount').textContent=active.length;$('femaleCount').textContent=active.filter(r=>r.sex==='أنثى').length;$('maleCount').textContent=active.filter(r=>r.sex==='ذكر').length;$('kitCount').textContent=active.filter(r=>Boolean(r.litterId)).length;$('dueCount').textContent=db.matings.filter(m=>!m.done&&m.outcome!=='لم يحدث حمل'&&m.due>=today()).length;$('archivedCount').textContent=db.rabbits.filter(r=>r.archived).length;const lastUsed=db.rabbits.reduce((latest,r,index)=>{const time=Date.parse(r.createdAt||'');if(!latest||(!Number.isNaN(time)&&time>=latest.time))return {rabbit:r,time:Number.isNaN(time)?-Infinity:time,index};return latest;},null)?.rabbit;$('lastUsedId').textContent=lastUsed?.id||'—';
 const q=$('searchInput').value.trim();const lookup=normalizeRabbitLookup(q);const list=active.filter(r=>(summaryFilter==='all'||(summaryFilter==='female'&&r.sex==='أنثى')||(summaryFilter==='male'&&r.sex==='ذكر'))&&(!q||normalizeRabbitLookup(r.id)===lookup||(r.previousIds||[]).some(id=>normalizeRabbitLookup(id)===lookup)||String(r.cage||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()||String(r.name||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()));
 $('rabbitList').innerHTML=list.length?list.map(r=>`<article class="rabbit-card"><div><h3>${esc(r.id)}</h3><div class="muted">${esc(r.sex)} · ${esc(r.status)} · القفص ${esc(r.cage||'—')} · العمر ${age(r.birth)}</div></div><div class="rabbit-actions"><button class="small-btn" data-detail="${r.id}">السجل</button><button class="small-btn" data-edit="${r.id}">تعديل</button></div></article>`).join(''):'<div class="empty">لا توجد نتائج.</div>';
 const searchSummary=$('searchSummary');if(searchSummary){const exactCage=q?active.filter(r=>String(r.cage||'').trim().toLocaleLowerCase()===q.toLocaleLowerCase()):[];const rabbitMatches=q?active.filter(r=>normalizeRabbitLookup(r.id)===lookup||(r.previousIds||[]).some(id=>normalizeRabbitLookup(id)===lookup)):[];if(exactCage.length){searchSummary.innerHTML=`<article class="search-result-summary"><h3>القفص ${esc(exactCage[0].cage)}</h3><p>عدد الأرانب الموجودة حالياً: <b>${exactCage.length}</b></p><p>${exactCage.map(r=>esc(r.id)).join('، ')}</p></article>`}else if(rabbitMatches.length){searchSummary.innerHTML=rabbitMatches.map(r=>{const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father),health=(r.healthHistory||[]).slice().reverse().find(x=>!x.recovered),mating=db.matings.filter(x=>x.female===r.id||x.male===r.id).slice().sort((a,b)=>b.date.localeCompare(a.date))[0],births=(r.birthHistory||[]).reduce((n,x)=>n+Number(x.count||0),0);return `<article class="search-result-summary"><h3>${esc(r.id)}</h3><p>${esc(r.sex)} · ${esc(r.status)} · العمر ${age(r.birth)} · القفص ${esc(r.cage||'—')}</p><p>النسب: الأم ${esc(mother?.id||'غير مسجلة')} · الأب ${esc(father?.id||'غير مسجل')}</p><p>الصحة: ${health?`مريض منذ ${esc(formatDate(health.date))} — ${esc(health.symptoms)}`:'لا توجد حالة مرضية مفتوحة'}</p><p>آخر تزاوج: ${mating?`${esc(formatDate(mating.date))} — ${esc(mating.outcome||'بانتظار الفحص')}`:'لا يوجد'} · المواليد المسجلون للأم: ${births}</p><button class="small-btn" type="button" data-search-detail="${esc(r.id)}">فتح السجل الكامل</button></article>`}).join('')}else searchSummary.innerHTML=''}
 const females=active.filter(r=>r.sex==='أنثى'),males=active.filter(r=>r.sex==='ذكر');
 $('matingFemale').innerHTML='<option value="">اختر الأم</option>'+females.map(r=>`<option value="${r.id}">${esc(r.id)}</option>`).join('');$('matingFemale').disabled=!females.length;
 $('matingMale').innerHTML='<option value="">اختر الذكر (اختياري)</option>'+(males.length?males.map(r=>`<option value="${r.id}">${esc(r.id)}</option>`).join(''):'<option value="__none" disabled>لا توجد ذكور مسجلة بعد</option>');$('matingMale').disabled=false;
 $('matingList').innerHTML=db.matings.length?db.matings.slice().reverse().map(m=>{const f=db.rabbits.find(r=>r.id===m.female),male=db.rabbits.find(r=>r.id===m.male);const left=Math.ceil((new Date(m.due+'T12:00:00')-new Date(today()+'T12:00:00'))/86400000);return `<article class="rabbit-card"><div><h3>${esc(f?.id||'أنثى غير موجودة')}</h3><div class="muted">التزاوج: ${esc(formatDate(m.date))} · الولادة المتوقعة: ${esc(formatDate(m.due))} · الذكر: ${esc(male?.id||'غير محدد')}</div></div><div class="rabbit-actions"><span class="muted">${esc(m.outcome||(m.done?'تمت الولادة':'بانتظار الفحص'))}${!m.done&&m.outcome!=='لم يحدث حمل'?` · ${left>=0?`باقي ${left} يوم`:'تجاوز الموعد'}`:''}</span><button class="small-btn" data-mating-status="${m.id}">تحديث الحالة</button><button class="small-btn" data-edit-mating="${m.id}" ${m.done?'disabled':''}>تعديل التاريخ</button></div></article>`}).join(''):'<div class="empty">لا توجد سجلات تزاوج.</div>';
 renderAlerts();renderArchive();renderBirths();renderFinance();renderCages();renderStats();if($('backupList'))renderBackups();}

function renderCages(){
 const groups=new Map();activeRabbits().forEach(r=>{const cage=String(r.cage||'بدون قفص');if(!groups.has(cage))groups.set(cage,[]);groups.get(cage).push(r)});
 const html=[...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0],'ar')).map(([cage,rows])=>`<article class="rabbit-card"><div><h3>القفص ${esc(cage)}</h3><div class="muted">${rows.length} أرنب · ${rows.map(r=>esc(r.name)).join('، ')}</div></div><strong>${rows.length}</strong></article>`).join('');
 $('cageSummary').innerHTML=html||'<div class="empty">لا توجد أرانب مسجلة لعرض الأقفاص.</div>';
 $('cageStats').innerHTML=html||'<div class="empty">لا توجد بيانات أقفاص.</div>';
}
function renderStats(){
 const a=activeRabbits(),pregnant=new Set(db.matings.filter(m=>!m.done).map(m=>m.female)).size;
 const females=a.filter(r=>r.sex==='أنثى').map(r=>{const history=Array.isArray(r.birthHistory)?r.birthHistory:[];return {rabbit:r,births:history.length,kits:history.reduce((n,h)=>n+Number(h.count||0),0)}}).sort((x,y)=>y.births-x.births||y.kits-x.kits||String(x.rabbit.name).localeCompare(String(y.rabbit.name),'ar'));
 $('femaleProduction').innerHTML=females.length?females.map(x=>{const next=db.matings.filter(m=>m.female===x.rabbit.id&&!m.done&&m.outcome!=='لم يحدث حمل').sort((a,b)=>a.due.localeCompare(b.due))[0];return `<article class="rabbit-card female-production-card"><div><h3>${esc(x.rabbit.id)}</h3><div class="muted">${x.births} ولادة · ${x.kits} مولوداً مسجلاً · القادمة: ${esc(next?.due?formatDate(next.due):'غير محددة')}</div></div><button class="small-btn" type="button" data-female-detail="${esc(x.rabbit.id)}">سجل الأم</button></article>`}).join(''):'<div class="empty">لا توجد إناث نشطة للمقارنة.</div>';
 const values=[['الإجمالي',a.length],['الإناث',a.filter(r=>r.sex==='أنثى').length],['الذكور',a.filter(r=>r.sex==='ذكر').length],['حوامل/لديهن تزاوج غير منتهٍ',pregnant],['الولادات المتوقعة',db.matings.filter(m=>!m.done&&m.outcome!=='لم يحدث حمل'&&m.due>=today()).length],['الصغار',a.filter(r=>!!r.litterId).length],['المرضى',a.filter(r=>r.status==='مريض').length],['إجمالي الولادات',db.litters.length]];
 $('statsSummary').innerHTML=values.map(([label,value])=>`<article class="summary"><span>${label}</span><strong>${value}</strong></article>`).join('');
 if(!$('statsFrom').value){const d=new Date();d.setDate(1);$('statsFrom').value=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`;}
 if(!$('statsTo').value)$('statsTo').value=today();
}
function calculatePeriod(){const from=$('statsFrom').value,to=$('statsTo').value;if(!from||!to||from>to){$('periodStats').textContent='تحقق من تاريخ البداية والنهاية.';return}const litters=db.litters.filter(l=>l.date>=from&&l.date<=to);const kits=litters.reduce((n,l)=>n+Number(l.count||0),0);$('periodStats').textContent=`خلال الفترة من ${from} إلى ${to}: ${litters.length} ولادة، بإجمالي ${kits} صغير.`;}

function renderFinance(){
 if(!$('financeFrom').value){const d=new Date();d.setDate(1);$('financeFrom').value=String(d.getFullYear())+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01';}
 if(!$('financeTo').value)$('financeTo').value=today();
 const from=$('financeFrom').value,to=$('financeTo').value,valid=validDate(from)&&validDate(to)&&from<=to;
 const amount=x=>Number(x.amount||0);
 const currentDay=today();
 const allIncome=db.sales.filter(x=>validDate(x.date)&&x.date<=currentDay).reduce((n,x)=>n+amount(x),0);
 const allExpense=db.expenses.filter(x=>validDate(x.date)&&x.date<=currentDay).reduce((n,x)=>n+amount(x),0);
 const periodSales=db.sales.filter(x=>valid&&validDate(x.date)&&x.date>=from&&x.date<=to);
 const periodExpenses=db.expenses.filter(x=>valid&&validDate(x.date)&&x.date>=from&&x.date<=to);
 const income=periodSales.reduce((n,x)=>n+amount(x),0),expense=periodExpenses.reduce((n,x)=>n+amount(x),0);
 const allNet=allIncome-allExpense,net=income-expense;

 $('allNetTotal').textContent=allNet.toFixed(2);
 $('incomeTotal').textContent=income.toFixed(2);$('expenseTotal').textContent=expense.toFixed(2);$('netTotal').textContent=net.toFixed(2);
 const rows=[...db.sales.map(x=>({...x,kind:'sale',label:'مبيعات'})),...db.expenses.map(x=>({...x,kind:x.kind==='purchase'?'purchase':'expense',label:x.kind==='purchase'?'شراء أرنب':'مصروف'}))].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 $('financeList').innerHTML=rows.length?rows.map(x=>`<article class="rabbit-card"><div><h3>${esc(x.item||x.label)}</h3><div class="muted">${esc(formatDate(x.date))} · ${x.label} · ${esc(x.notes||'—')}</div></div><div class="rabbit-actions"><strong>${x.kind==='sale'?'+':'−'}${Number(x.amount||0).toFixed(2)}</strong><button class="small-btn" type="button" data-finance-edit="${esc(x.id)}" data-finance-kind="${x.kind}">تعديل</button><button class="small-btn" type="button" data-finance-delete="${esc(x.id)}" data-finance-kind="${x.kind}">حذف</button></div></article>`).join(''):'<div class="empty">لا توجد حركات مالية مسجلة.</div>';
 if(!valid)$('netTotal').textContent='تحقق من الفترة';
}

function renderBirths(){
 const eligible=db.matings.filter(m=>!m.done);
 $('birthMating').innerHTML='<option value="">'+(eligible.length?'اختر سجل التزاوج / الأم':'لا توجد سجلات تزاوج متاحة بعد')+'</option>'+eligible.map(m=>{const f=db.rabbits.find(r=>r.id===m.female);return `<option value="${m.id}">${esc(f?.id||'أنثى')} · موعد متوقع ${esc(formatDate(m.due))}</option>`}).join('');
 $('birthMating').disabled=!eligible.length;
 $('birthSave').disabled=!eligible.length;
 $('litterList').innerHTML=db.litters.length?db.litters.slice().reverse().map(l=>{const f=db.rabbits.find(r=>r.id===l.mother);const kits=db.rabbits.filter(r=>r.litterId===l.id);return `<article class="rabbit-card"><div><h3>ولادة ${esc(f?.id||'أم غير موجودة')}</h3><div class="muted">${esc(formatDate(l.date))} · عدد الخلفة: ${l.count} · الصغار المسجلون: ${kits.length}</div></div><span class="muted">${kits.map(k=>esc(k.name)).join('، ')}</span><div class="rabbit-actions"><button class="small-btn" type="button" data-litter-edit="${esc(l.id)}">تعديل الولادة</button><button class="small-btn" type="button" data-litter-delete="${esc(l.id)}">حذف سجل الولادة</button></div></article>`}).join(''):'<div class="empty">لا توجد ولادات مسجلة بعد.</div>';
 const young=db.rabbits.filter(r=>r.litterId&&!r.archived).slice().sort((a,b)=>String(a.id).localeCompare(String(b.id),undefined,{numeric:true}));$('kitList').innerHTML=young.length?young.map(r=>{const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father);return `<article class="rabbit-card"><div><h3>${esc(r.id)} · ${esc(r.sex)}</h3><div class="muted">${esc(formatDate(r.birth))} · الأم ${esc(mother?.id||'—')} · الأب ${esc(father?.id||'—')} · القفص ${esc(r.cage||'—')}</div></div><button class="small-btn" type="button" data-kit-edit="${esc(r.id)}">تحديد الجنس / تعديل السجل</button></article>`}).join(''):'<div class="empty">لا توجد خلفة صغيرة مسجلة.</div>';
}
function renderAlerts(){const items=[];db.matings.filter(m=>!m.done&&!m.seen).forEach(m=>{const f=db.rabbits.find(r=>r.id===m.female);items.push({id:m.id,title:`موعد ولادة متوقع: ${f?.name||'أنثى'}`,at:m.due,kind:'mating',seen:false})});db.reminders.filter(r=>!r.seen).forEach(r=>items.push({...r,kind:'reminder'}));$('alertList').innerHTML=items.length?items.map(a=>`<article class="rabbit-card"><div><h3>${esc(a.title)}</h3><div class="muted">${esc(formatDateTime(a.at))} ${a.seen?'· تمت المشاهدة':'· لم تتم المشاهدة'}</div></div><button class="small-btn" data-seen="${a.id}" data-kind="${a.kind}">اطلعت</button></article>`).join(''):'<div class="empty">لا توجد تنبيهات غير مؤكدة حالياً.</div>'}
let alarmContext=null;let lastAlarmAt=0;let lastAlarmKeys='';
function unlockAlarmAudio(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!alarmContext)alarmContext=new AC();if(alarmContext.state==='suspended')alarmContext.resume()}catch(e){}}
function playAlarm(){try{if(!alarmContext||alarmContext.state!=='running')return;const start=alarmContext.currentTime;for(let i=0;i<3;i++){const osc=alarmContext.createOscillator(),gain=alarmContext.createGain();osc.type='sine';osc.frequency.value=880;gain.gain.setValueAtTime(0.0001,start+i*.32);gain.gain.exponentialRampToValueAtTime(.16,start+i*.32+.025);gain.gain.exponentialRampToValueAtTime(.0001,start+i*.32+.2);osc.connect(gain);gain.connect(alarmContext.destination);osc.start(start+i*.32);osc.stop(start+i*.32+.22)}}catch(e){}}
function checkDueAlarms(){const now=Date.now(),due=[];db.matings.filter(m=>!m.done&&!m.seen&&validDate(m.due)&&m.due<=today()).forEach(m=>due.push(`m:${m.id}`));db.reminders.filter(r=>!r.seen&&validDateTime(r.at)&&new Date(r.at).getTime()<=now).forEach(r=>due.push(`r:${r.id}`));const keys=due.sort().join('|');if(keys&&keys!==lastAlarmKeys){lastAlarmKeys=keys;lastAlarmAt=0}if(keys&&now-lastAlarmAt>=60000){playAlarm();lastAlarmAt=now}}
document.addEventListener('pointerdown',unlockAlarmAudio,{passive:true});document.addEventListener('keydown',unlockAlarmAudio);setInterval(checkDueAlarms,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkDueAlarms();renderAlerts()}});
function renderArchive(){const q=normalizeRabbitLookup($('archiveSearch')?.value||'');const rows=db.rabbits.filter(r=>r.archived&&[r.name,r.id,...(r.previousIds||[]),r.cage,r.archiveReason,r.archiveDate,r.archiveSaleId].some(v=>normalizeRabbitLookup(v).includes(q)));$('archiveList').innerHTML=rows.length?rows.map(r=>{const sale=r.archiveSaleId?db.sales.find(s=>s.id===r.archiveSaleId):null;const saleInfo=sale?` · مبلغ البيع المسجل: ${esc(sale.amount)} · تاريخ البيع: ${esc(formatDate(sale.date))}`:'';return `<article class="rabbit-card"><div><h3>${esc(r.id)}</h3><div class="muted">${esc(r.archiveReason||'مؤرشف')} · ${esc(r.archivedAt||'')} · القفص السابق ${esc(r.cageBeforeArchive||r.cage||'—')}${saleInfo}</div></div><button class="small-btn" data-restore="${r.id}">إرجاع للقطيع</button></article>`}).join(''):'<div class="empty">الأرشيف فارغ.</div>'}
function openRabbit(r){$('dialogTitle').textContent=r?'تعديل سجل الأرنب':'إضافة أرنب';$('rabbitId').value=r?.id||'';$('rabbitDisplayId').value=r?.id||'سيُنشأ تلقائياً عند الحفظ';$('rabbitName').value=r?.name||'';$('rabbitSex').value=r?.sex||'غير محدد';$('rabbitStatus').value=r?.status||'سليم';$('rabbitBreed').value=r?.breed||'';$('rabbitCage').value=r?.cage||'';$('rabbitBirth').value=r?.birth||'';$('rabbitNotes').value=r?.notes||'';showAppDialog($('rabbitDialog'))}
function calculateWeightChange(previous,current){if(!previous||!current)return null;const days=Math.round((new Date(current.date+'T12:00:00')-new Date(previous.date+'T12:00:00'))/86400000),diff=Number(current.value)-Number(previous.value);return {days,diff,gramsPerDay:days>0?diff/days:null}}
function detail(r){$('detailTitle').textContent=`سجل ${r.id}`;const weights=(r.weights||[]).slice().sort((a,b)=>a.date.localeCompare(b.date));const weightHtml=weights.length?weights.map((w,i)=>{const prev=weights[i-1],change=calculateWeightChange(prev,w),trend=change?(change.diff>0?`زيادة ${change.diff} غ`:change.diff<0?`نقص ${Math.abs(change.diff)} غ`:'ثبات الوزن'):'';const metrics=change?(change.days>0?` · متوسط التغير ${change.gramsPerDay>=0?'+':''}${change.gramsPerDay.toFixed(1)} غ/يوم`:change.days===0?' · القياسان في اليوم نفسه؛ لا يُحسب متوسط يومي':' · تاريخ القياس أسبق من القياس السابق'):'';return `<div class="weight-row"><span>${esc(formatDate(w.date))} · ${w.value} غ</span><b>${prev?trend+metrics:'أول قياس'}</b></div>`}).join(''):'<p class="muted">لا توجد أوزان مسجلة.</p>';
 const cages=(r.cageHistory||[]).slice().reverse().map(x=>`<div class="detail-row">${esc(formatDate(x.date))}: من القفص ${esc(x.from||'—')} إلى ${esc(x.to||'—')}</div>`).join('')||'<p class="muted">لا توجد انتقالات أقفاص.</p>';
 const health=(r.healthHistory||[]).slice().reverse().map(x=>`<div class="detail-row"><b>${esc(formatDate(x.date))} · ${esc(x.symptoms)}</b><br>الإجراء: ${esc(x.action||'—')} · ${x.recovered?`التعافي: ${esc(formatDate(x.recovered))}`:'الحالة: قيد المتابعة'}</div>`).join('')||'<p class="muted">لا يوجد سجل صحي سابق.</p>';
 const mother=db.rabbits.find(x=>x.id===r.parentIds?.mother),father=db.rabbits.find(x=>x.id===r.parentIds?.father);
 const children=db.rabbits.filter(x=>x.parentIds?.mother===r.id||x.parentIds?.father===r.id);
 const family=`<div class="detail-row"><b>النسب:</b> الأم ${esc(mother?.id||'غير مسجلة')} · الأب ${esc(father?.id||'غير مسجل')}</div>`;
 const offspring=children.length?children.map(x=>`<div class="detail-row">${esc(x.id)} · ${esc(x.birth?formatDate(x.birth):'تاريخ الميلاد غير مسجل')}</div>`).join(''):'<p class="muted">لا توجد سجلات صغار مرتبطة بهذا الأرنب.</p>';
 const matingHistory=db.matings.filter(m=>m.female===r.id||m.male===r.id).slice().reverse().map(m=>{const partner=db.rabbits.find(x=>x.id===(m.female===r.id?m.male:m.female));return `<div class="detail-row">${esc(formatDate(m.date))} · الطرف الآخر: ${esc(partner?.id||'غير محدد')} · الموعد المتوقع: ${esc(formatDate(m.due))} · النتيجة: ${esc(m.outcome||(m.done?'مكتمل':'بانتظار الفحص'))}</div>`}).join('')||'<p class="muted">لا يوجد سجل تزاوج مرتبط.</p>';
 const birthHistory=(r.birthHistory||[]).slice().reverse().map(x=>`<div class="detail-row">${esc(formatDate(x.date))} · ${Number(x.count)||0} مولود</div>`).join('')||'<p class="muted">لا يوجد سجل ولادات مسجل لهذا الأرنب.</p>';
 $('detailContent').innerHTML=`<div class="detail-row"><b>المعرّف:</b> ${esc(r.id)}${r.previousIds?.length?` · المعرّفات السابقة: ${r.previousIds.map(esc).join('، ')}`:''} · <b>الجنس:</b> ${esc(r.sex)} · <b>الحالة:</b> ${esc(r.status)}</div><div class="detail-row"><b>السلالة:</b> ${esc(r.breed||'—')} · <b>القفص الحالي:</b> ${esc(r.cage||'—')}</div><div class="detail-row"><b>تاريخ الميلاد:</b> ${esc(r.birth?formatDate(r.birth):'—')} · <b>العمر:</b> ${age(r.birth)}</div><div class="detail-row"><b>ملاحظات:</b> ${esc(r.notes||'—')}</div>${family}<h3>سجل التزاوج</h3>${matingHistory}<h3>سجل الولادات</h3>${birthHistory}<h3>الصغار المرتبطون</h3>${offspring}${r.litterId?`<form id="weanForm" class="form-card"><label>تاريخ الفطام الفعلي<input id="weanDate" type="date" lang="ar-EG" value="${esc(r.weaningDate||'')}"></label><button class="small-btn">حفظ تاريخ الفطام</button></form>`:''}
 <h3>نقل القفص</h3><form id="cageForm" class="form-card"><label>رقم القفص الجديد<input id="newCage" required value="${esc(r.cage||'')}"></label><label>تاريخ النقل<input id="cageDate" type="date" lang="ar-EG" value="${today()}" required></label><button class="primary">حفظ النقل</button></form>${cages}
 <h3>السجل الصحي</h3>${health}<form id="healthForm" class="form-card"><label>الأعراض<input id="healthSymptoms" required placeholder="وصف الأعراض"></label><label>تاريخ بداية الحالة<input id="healthDate" type="date" lang="ar-EG" value="${today()}" required></label><label>الإجراء أو العلاج<input id="healthAction" placeholder="ما تم عمله"></label><button class="primary">تسجيل الحالة الصحية</button></form><form id="recoverForm" class="form-card"><label>تاريخ التحسن/التعافي<input id="recoveryDate" type="date" lang="ar-EG" value="${today()}" required></label><button class="small-btn">تسجيل التعافي وإعادة الحالة إلى سليم</button></form>
 <h3>سجل الأوزان</h3>${weightHtml}<form id="weightForm" class="form-card"><label>الوزن بالغرام<input id="weightValue" type="number" min="1" required></label><label>تاريخ الوزن<input id="weightDate" type="date" lang="ar-EG" value="${today()}" required></label><button class="primary">حفظ الوزن</button></form><button id="archiveRabbit" class="small-btn">أرشفة الأرنب</button>`;
 showAppDialog($('detailDialog'));
 if($('weanForm'))$('weanForm').onsubmit=e=>{e.preventDefault();const date=$('weanDate').value;if(date&&(!validDate(date)||date>today()||date<r.birth)){alert('تاريخ الفطام يجب أن يكون صحيحاً بين تاريخ الميلاد واليوم.');return}r.weaningDate=date||null;if(save())detail(r)};
 $('cageForm').onsubmit=e=>{e.preventDefault();const next=$('newCage').value.trim(),date=$('cageDate').value;if(!next||!validDate(date)||date>today()){alert('أدخل رقم قفص وتاريخ نقل صحيحاً ليس في المستقبل.');return}if(next!==String(r.cage||'')){r.cageHistory ||= [];r.cageHistory.push({from:r.cage||'',to:next,date});r.cage=next;if(save())detail(r)}else detail(r)};
 $('healthForm').onsubmit=e=>{e.preventDefault();const date=$('healthDate').value,symptoms=$('healthSymptoms').value.trim();if(!symptoms||!validDate(date)||date>today()){alert('أدخل الأعراض وتاريخ بداية صحيحاً ليس في المستقبل.');return}r.healthHistory ||= [];r.healthHistory.push({id:uid(),symptoms,date,action:$('healthAction').value.trim(),recovered:null});r.statusHistory ||= [];r.statusHistory.push({from:r.status,to:'مريض',date});r.status='مريض';if(save())detail(r)};
 $('recoverForm').onsubmit=e=>{e.preventDefault();const date=$('recoveryDate').value,open=(r.healthHistory||[]).slice().reverse().find(x=>!x.recovered);if(!validDate(date)||date>today()||(open&&date<open.date)){alert('تاريخ التعافي يجب أن يكون صحيحاً وليس في المستقبل أو قبل بداية الحالة.');return}if(open)open.recovered=date;r.statusHistory ||= [];r.statusHistory.push({from:r.status,to:'سليم',date});r.status='سليم';if(save())detail(r)};
 $('weightForm').onsubmit=e=>{e.preventDefault();const value=Number($('weightValue').value),date=$('weightDate').value;if(!Number.isFinite(value)||value<=0||!validDate(date)||date>today()){alert('أدخل وزناً صحيحاً بالغرام وتاريخاً تقويمياً صحيحاً ليس في المستقبل.');return}r.weights ||= [];r.weights.push({value,date});r.weights.sort((a,b)=>a.date.localeCompare(b.date));if(save())detail(r)};
 $('archiveRabbit').onclick=()=>{const reason=prompt('اكتب سبب الأرشفة فقط: تم بيعه أو نافق','تم بيعه');if(reason===null)return;const value=reason.trim();if(!['تم بيعه','نافق'].includes(value)){alert('الأرشفة مسموحة فقط عند البيع أو النفوق.');return}r.archived=true;r.archiveReason=value;r.statusBeforeArchive=r.status;r.status=value;r.archivedAt=today();r.archiveDate=today();r.cageBeforeArchive=r.cage;r.cage='';if(save())closeAppDialog($('detailDialog'))}}
function activateTab(name){document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.tab===name));['rabbits','mating','births','alerts','archive','finance','cages','stats','backups'].forEach(n=>$(n+'Panel').classList.toggle('hidden',n!==name))}
function activateSummary(card){const kind=card.dataset.summary;if(kind==='due'){activateTab('mating');return}if(kind==='kits'){activateTab('births');return}summaryFilter=kind;$('searchInput').value='';activateTab('rabbits');render()}
document.querySelector('.summary-grid[aria-label="ملخص المزرعة"]').addEventListener('click',e=>{const card=e.target.closest('[data-summary]');if(card)activateSummary(card)});
document.querySelector('.summary-grid[aria-label="ملخص المزرعة"]').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-summary]')){e.preventDefault();activateSummary(e.target)}});
$('searchSummary').onclick=e=>{const b=e.target.closest('[data-search-detail]');if(b){const rabbit=db.rabbits.find(r=>r.id===b.dataset.searchDetail);if(rabbit)detail(rabbit)}};
$('financeType').onchange=()=>{const type=$('financeType').value;$('purchaseFields').classList.toggle('hidden',type!=='purchase');$('saleFields').classList.toggle('hidden',type!=='sale');$('saleRabbitIds').required=type==='sale';};$('addRabbitBtn').onclick=()=>openRabbit();$('closeDialog').onclick=()=>closeAppDialog($('rabbitDialog'));$('closeDetail').onclick=()=>closeAppDialog($('detailDialog'));$('searchInput').oninput=render;$('archiveSearch').oninput=renderArchive;
$('rabbitForm').onsubmit=e=>{e.preventDefault();const rid=$('rabbitId').value;const data={name:'',sex:$('rabbitSex').value,status:$('rabbitStatus').value,breed:$('rabbitBreed').value.trim(),cage:$('rabbitCage').value.trim(),birth:$('rabbitBirth').value,notes:$('rabbitNotes').value.trim()};if(data.birth&&(!validDate(data.birth)||data.birth>today())){alert('تاريخ الميلاد يجب أن يكون صحيحاً وليس في المستقبل.');return}if(rid){const r=db.rabbits.find(x=>x.id===rid);if(!r){alert('لم أجد سجل الأرنب المطلوب؛ لم يتم الحفظ.');return}if(String(r.cage||'')!==data.cage){r.cageHistory ||= [];r.cageHistory.push({from:r.cage||'',to:data.cage,date:today()})}if(r.status!==data.status){r.statusHistory ||= [];r.statusHistory.push({from:r.status,to:data.status,date:today()})}if(/^B\d+$/.test(r.id)&&data.sex!=='غير محدد'){const nextId=nextSequentialId(data.sex==='ذكر'?'M':'F');r.previousIds=[...(r.previousIds||[]),r.id];replaceRabbitId(r.id,nextId);r.id=nextId;data.name=nextId}else data.name=r.name||r.id;Object.assign(r,data)}else{const prefix=data.sex==='ذكر'?'M':'F';const id=data.sex==='غير محدد'?nextKitId():nextSequentialId(prefix);if(db.rabbits.some(x=>x.id===id)){alert('تعذر إنشاء معرّف فريد. لم يُحفظ السجل.');return}data.name=id;db.rabbits.push({id,...data,weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString()})}closeAppDialog($('rabbitDialog'));save()};
$('rabbitList').onclick=e=>{const edit=e.target.closest('[data-edit]'),det=e.target.closest('[data-detail]');if(edit)openRabbit(db.rabbits.find(r=>r.id===edit.dataset.edit));if(det)detail(db.rabbits.find(r=>r.id===det.dataset.detail))};
$('femaleProduction').onclick=e=>{const b=e.target.closest('[data-female-detail]');if(!b)return;const mother=db.rabbits.find(r=>r.id===b.dataset.femaleDetail&&!r.archived&&r.sex==='أنثى');if(mother)detail(mother)};
$('archiveList').onclick=e=>{const b=e.target.closest('[data-restore]');if(!b)return;const r=db.rabbits.find(x=>x.id===b.dataset.restore);if(!r||!r.archived)return;const sale=r.archiveSaleId?db.sales.find(x=>x.id===r.archiveSaleId):null;const ids=sale&&Array.isArray(sale.rabbitIds)&&sale.rabbitIds.length?sale.rabbitIds:[r.id];const targets=ids.map(id=>db.rabbits.find(x=>x.id===id&&x.archived)).filter(Boolean);const message=sale?`هذا الأرنب جزء من عملية بيع جماعية. استعادة ${targets.length} أرنباً وإلغاء حركة البيع بقيمة ${sale.amount}؟`:'استعادة السجل المؤرشف إلى الأرانب النشطة؟';if(!confirm(message))return;if(sale)db.sales=db.sales.filter(x=>x.id!==sale.id);targets.forEach(item=>{item.archived=false;item.archivedAt=null;item.archiveReason='';item.status=item.statusBeforeArchive||'سليم';delete item.statusBeforeArchive;if(!item.cage)item.cage=item.cageBeforeArchive||'';delete item.cageBeforeArchive;delete item.archiveSaleId;delete item.archiveDate});save()};
$('seedDemoBtn').onclick=async()=>{
 if(Object.values(db).some(items=>Array.isArray(items)&&items.length)){alert('لن أحمّل البيانات التجريبية فوق أي سجلات موجودة. صدّر نسخة احتياطية أو استخدم نسخة تطبيق فارغة.');return}
 if(!confirm('تحميل 50 أرنباً تجريبياً مع الأقفاص وسجلات التزاوج والولادات والمصاريف والمبيعات؟ هذه بيانات وهمية للاختبار فقط.'))return;
 try{
  const response=await fetch('test-data/herd-50-demo.json',{cache:'no-store'});
  if(!response.ok)throw Error('fixture unavailable');
  const imported=normalizeImported(await response.json());
  if(imported.rabbits.length!==50)throw Error('wrong demo rabbit count');
  makeBackup(db,'نسخة أمان قبل تحميل بيانات 50 أرنباً التجريبية');
  db=imported;
  if(save())alert('تم تحميل 50 أرنباً تجريبياً بنجاح. البيانات تشمل 10 ذكور و10 إناث و30 مولوداً مجهول الجنس بمعرّفات B، و10 أقفاص، وسجلات تزاوج وحمل وولادات ومصاريف ومبيعات.');
 }catch(error){alert('تعذر تحميل البيانات التجريبية أو التحقق منها. لم تُستبدل سجلات المزرعة.');}
};
$('matingDate').value=today();$('matingForm').onsubmit=e=>{e.preventDefault();const female=$('matingFemale').value,male=$('matingMale').value,date=$('matingDate').value,error=matingValidation(female,male,date,db.rabbits,db.matings);if(error){alert(error);return}db.matings.push({id:uid(),female,male,date,due:dateAdd(date,30),done:false,outcome:'بانتظار الفحص',history:[]});if(save())alert('تم حفظ التزاوج وحساب موعد الولادة المتوقع.')};
$('matingList').onclick=e=>{const statusBtn=e.target.closest('[data-mating-status]');if(statusBtn){const item=db.matings.find(x=>x.id===statusBtn.dataset.matingStatus);if(!item)return;const choice=prompt('اكتب حالة التزاوج كما هي: بانتظار الفحص / حامل / لم يحدث حمل',item.outcome||'بانتظار الفحص');if(choice===null)return;const allowed=['بانتظار الفحص','حامل','لم يحدث حمل'];if(!allowed.includes(choice.trim())){alert('الحالة غير صحيحة. اختر: بانتظار الفحص أو حامل أو لم يحدث حمل.');return}item.outcome=choice.trim();if(item.outcome==='لم يحدث حمل'){item.done=true;item.seen=true}else{item.done=false;item.seen=false}save();return}const b=e.target.closest('[data-edit-mating]');if(!b)return;const m=db.matings.find(x=>x.id===b.dataset.editMating);if(!m||m.done)return;const entered=prompt('أدخل تاريخ التزاوج الجديد بصيغة YYYY-MM-DD',m.date);if(entered===null)return;const next=normalizeDateInput(entered);if(next===m.date)return;if(!validDate(next)||next>today()){alert('أدخل تاريخاً صحيحاً ليس في المستقبل.');return}try{const due=dateAdd(next,30);m.history||=[];m.history.push({date:m.date,due:m.due,changedAt:today()});m.date=next;m.due=due;m.seen=false;if(save())alert('تم تعديل التزاوج وإعادة حساب موعد الولادة.');}catch{alert('التاريخ غير صالح.')}};
$('kitList').addEventListener('click',e=>{const b=e.target.closest('[data-kit-edit]');if(b){const rabbit=db.rabbits.find(r=>r.id===b.dataset.kitEdit);if(rabbit)openRabbit(rabbit)}});
$('litterList').addEventListener('click',e=>{const edit=e.target.closest('[data-litter-edit]'),del=e.target.closest('[data-litter-delete]');if(del){const l=db.litters.find(x=>x.id===del.dataset.litterDelete);if(!l)return;const kits=db.rabbits.filter(r=>r.litterId===l.id);if(!confirm(`حذف سجل الولادة بتاريخ ${formatDate(l.date)}؟ ستبقى سجلات الصغار كأرانب مستقلة، وسيُفصل ارتباطها بسجل الولادة. لا يمكن التراجع دون نسخة احتياطية.`))return;const mother=db.rabbits.find(r=>r.id===l.mother);if(mother){mother.birthHistory||=[];let historyIndex=mother.birthHistory.findIndex(h=>h.litterId===l.id);if(historyIndex<0)historyIndex=mother.birthHistory.findIndex(h=>!h.litterId&&h.date===l.date&&Number(h.count)===Number(l.count));if(historyIndex>=0)mother.birthHistory.splice(historyIndex,1);mother.lastBirth=mother.birthHistory.map(h=>h.date).filter(validDate).sort().at(-1)||null;}kits.forEach(r=>{delete r.litterId;r.notes=(r.notes||'').replace('مولود جديد','سجل صغير مستقل بعد حذف سجل الولادة')});const mating=db.matings.find(m=>m.id===l.matingId||m.litterId===l.id);if(mating){mating.done=false;mating.outcome='بانتظار الفحص';delete mating.actualBirth;delete mating.litterId;mating.seen=false;}db.litters=db.litters.filter(x=>x.id!==l.id);save();return;}if(edit){const l=db.litters.find(x=>x.id===edit.dataset.litterEdit);if(!l)return;const mating=db.matings.find(m=>m.id===l.matingId||m.litterId===l.id);const entered=prompt('تاريخ الولادة الجديد (YYYY-MM-DD):',l.date);if(entered===null)return;const date=normalizeDateInput(entered);const countText=prompt('عدد الخلفة:',String(l.count));if(countText===null)return;const count=Number(countText);if(!validDate(date)||date>today()||(mating&&date<mating.date)||!Number.isInteger(count)||count<1||count>30){alert('التاريخ أو العدد غير صحيح؛ لم يتم التعديل.');return;}const kits=db.rabbits.filter(r=>r.litterId===l.id);if(count<kits.length){alert(`لا يمكن تخفيض العدد إلى ${count}؛ يوجد بالفعل ${kits.length} سجلاً فردياً للصغار. لم تُحذف أي أرانب.`);return;}const oldDate=l.date;const mother=db.rabbits.find(r=>r.id===l.mother),father=db.rabbits.find(r=>r.id===l.father);for(let i=kits.length;i<count;i++){const kitId=nextKitId();db.rabbits.push({id:kitId,name:kitId,sex:'غير محدد',status:'سليم',breed:mother?.breed||'',cage:mother?.cage||'',birth:date,notes:'مولود جديد',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId:l.id,parentIds:{mother:l.mother,father:l.father},weaningDate:null});}l.date=date;l.count=count;if(mother){mother.birthHistory||=[];const h=mother.birthHistory.find(x=>x.litterId===l.id)||mother.birthHistory.find(x=>!x.litterId&&x.date===oldDate&&Number(x.count)===Number(l.count));if(h){h.date=date;h.count=count;h.litterId=l.id;}else mother.birthHistory.push({date,count,litterId:l.id});mother.lastBirth=(mother.birthHistory||[]).map(x=>x.date).filter(validDate).sort().at(-1)||null;}db.rabbits.filter(r=>r.litterId===l.id).forEach(r=>r.birth=date);if(mating){mating.actualBirth=date;mating.done=true;mating.outcome='تمت الولادة';mating.litterId=l.id;}save();}});
$('birthDate').value=today();$('financeDate').value=today();
$('birthForm').onsubmit=e=>{e.preventDefault();const mating=db.matings.find(m=>m.id===$('birthMating').value);if(!mating)return;const date=$('birthDate').value,count=Number($('birthCount').value);if(!validDate(date)||date>today()||date<mating.date||!Number.isInteger(count)||count<1||count>30){alert('أدخل تاريخ ولادة صحيحاً بين تاريخ التزاوج واليوم، وعدداً صحيحاً من 1 إلى 30.');return}const mother=db.rabbits.find(r=>r.id===mating.female),father=db.rabbits.find(r=>r.id===mating.male);const litterId=uid();const litter={id:litterId,matingId:mating.id,mother:mating.female,father:mating.male,date,count};db.litters.push(litter);for(let i=1;i<=count;i++){const kitId=nextKitId();db.rabbits.push({id:kitId,name:kitId,sex:'غير محدد',status:'سليم',breed:mother?.breed||'',cage:mother?.cage||'',birth:date,notes:'مولود جديد',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId,parentIds:{mother:mating.female,father:mating.male},weaningDate:null})}mating.done=true;mating.outcome='تمت الولادة';mating.actualBirth=date;mating.litterId=litterId;if(mother){mother.birthHistory ||= [];mother.birthHistory.push({date,count,litterId});mother.lastBirth=date;}save();alert(`تم تسجيل الولادة وإنشاء ${count} سجلاً فردياً للصغار.`);$('birthForm').reset();$('birthDate').value=today()};
function parseFinanceRabbitIds(value){return String(value||'').split(/[,،;؛\s]+/).map(x=>x.trim().toUpperCase()).filter(Boolean)}
function restoreSaleRabbit(r){r.archived=false;r.archivedAt=null;r.archiveReason='';r.status=r.statusBeforeArchive||'سليم';delete r.statusBeforeArchive;if(!r.cage)r.cage=r.cageBeforeArchive||'';delete r.cageBeforeArchive;delete r.archiveSaleId;delete r.archiveDate}
function editFinanceRecord(item,kind){
 const isSale=kind==='sale',isPurchase=!isSale&&item.kind==='purchase';
 const oldIds=isSale?(Array.isArray(item.rabbitIds)?item.rabbitIds:(item.rabbitId?[item.rabbitId]:[])):(isPurchase?(Array.isArray(item.rabbitIds)?item.rabbitIds:(item.rabbitId?[item.rabbitId]:[])):[]);
 const name=prompt('البند:',item.item||'');if(name===null)return;
 const amount=prompt('المبلغ:',String(item.amount));if(amount===null)return;
 const date=prompt('التاريخ YYYY-MM-DD:',item.date);if(date===null)return;
 const notes=prompt('ملاحظات:',item.notes||'');if(notes===null)return;
 const n=Number(amount),d=normalizeDateInput(date);
 if(!name.trim()||!Number.isFinite(n)||n<=0||!validDate(d)||d>today()){alert('البيانات غير صحيحة؛ لم يتم التعديل.');return}
 let nextIds=oldIds.slice();
 if(isSale||isPurchase){
  const entered=prompt('أرقام الأرانب بعد التعديل، مفصولة بفاصلة أو مسافة. العدد يتغير تلقائياً حسب الأرقام:',oldIds.join('، '));
  if(entered===null)return;
  nextIds=parseFinanceRabbitIds(entered);
  if(!nextIds.length||new Set(nextIds).size!==nextIds.length){alert('أدخل أرقاماً صحيحة دون تكرار؛ لم يتم التعديل.');return}
  if(isPurchase){
   if(nextIds.some(id=>! /^[MF]\d{1,4}$/.test(id))||nextIds.some(id=>!oldIds.includes(id)&&idWasUsed(id))){alert('رقم الشراء الجديد غير صالح أو مستخدم سابقاً. لم يتم التعديل.');return}
  }else{
   const selected=nextIds.map(id=>db.rabbits.find(r=>r.id===id));
   if(selected.some((rabbit,i)=>!rabbit||(!oldIds.includes(nextIds[i])&&rabbit.archived)||(oldIds.includes(nextIds[i])&&rabbit.archived&&rabbit.archiveSaleId!==item.id))){alert('يجب أن تكون الأرقام موجودة ونشطة، أو مرتبطة بعملية البيع الحالية فقط. لم يتم التعديل.');return}
  }
 }
 const confirmText=isSale?'تأكيد تعديل البيع إلى '+nextIds.length+' أرنباً ('+nextIds.join('، ')+')؟ ستُحدّث حالة الأرشيف والتاريخ والمبلغ.':isPurchase?'تأكيد تعديل الشراء إلى '+nextIds.length+' أرنباً ('+nextIds.join('، ')+')؟ ستبقى السجلات التي أزلتها محفوظة في القطيع دون ربط بحركة الشراء.':'تأكيد تعديل الحركة المالية؟';
 if(!confirm(confirmText))return;
 if(isSale){
  const nextSet=new Set(nextIds);
  oldIds.filter(id=>!nextSet.has(id)).forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id&&r.archived&&r.archiveSaleId===item.id);if(rabbit)restoreSaleRabbit(rabbit)});
  nextIds.forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id);if(!rabbit.archived){rabbit.archived=true;rabbit.archiveReason='تم بيعه';rabbit.statusBeforeArchive=rabbit.status;rabbit.status='تم بيعه';rabbit.cageBeforeArchive=rabbit.cage;rabbit.cage='';rabbit.archiveSaleId=item.id}rabbit.archiveDate=d;rabbit.archivedAt=d});
  item.rabbitIds=nextIds;item.rabbitId=nextIds[0];item.item='بيع أرانب: '+nextIds.join('، ');
 }else if(isPurchase){
  const nextSet=new Set(nextIds);
  oldIds.filter(id=>!nextSet.has(id)).forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id&&r.purchaseFinanceId===item.id);if(rabbit){delete rabbit.purchaseFinanceId;delete rabbit.purchaseDate}});
  nextIds.filter(id=>!oldIds.includes(id)).forEach(id=>{const sex=id.startsWith('M')?'ذكر':'أنثى';db.rabbits.push({id,name:id,sex,status:'سليم',breed:'',cage:'',birth:'',notes:'أُضيف عند تعديل حركة شراء',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),purchaseDate:d,purchaseFinanceId:item.id})});
  nextIds.forEach(id=>{const rabbit=db.rabbits.find(r=>r.id===id);if(rabbit){rabbit.purchaseDate=d;rabbit.purchaseFinanceId=item.id}});
  item.rabbitIds=nextIds;item.rabbitId=nextIds[0];item.item='شراء أرانب: '+nextIds.join('، ');
 }
 if(!isSale&&!isPurchase)item.item=name.trim();
 Object.assign(item,{item:item.item||name.trim(),amount:n,date:d,notes:notes.trim()});
 save();
}
$('financeList').addEventListener('click',e=>{const edit=e.target.closest('[data-finance-edit]'),del=e.target.closest('[data-finance-delete]');if(del){const list=del.dataset.financeKind==='sale'?db.sales:db.expenses;const i=list.findIndex(x=>x.id===del.dataset.financeDelete);if(i>=0&&(list[i].rabbitIds?.length||list[i].rabbitId)){alert('لا يمكن حذف حركة مرتبطة بسجل أرنب حتى لا ينفصل المال عن الأرشيف أو القطيع. صحّح السجل المرتبط أولاً.');return}if(!confirm('هل تريد حذف هذه الحركة المالية؟'))return;if(i>=0){list.splice(i,1);save()}return}if(edit){const list=edit.dataset.financeKind==='sale'?db.sales:db.expenses;const item=list.find(x=>x.id===edit.dataset.financeEdit);if(!item)return;editFinanceRecord(item,edit.dataset.financeKind)}});
$('financeForm').onsubmit=e=>{e.preventDefault();const type=$('financeType').value;const item={id:uid(),item:$('financeItem').value.trim(),amount:Number($('financeAmount').value),date:$('financeDate').value,notes:$('financeNotes').value.trim()};if(type==='purchase'&&!item.item)item.item='شراء أرانب';if(!item.item||!Number.isFinite(item.amount)||item.amount<=0||!validDate(item.date)||item.date>today()){alert('تحقق من البند والمبلغ، وأدخل تاريخاً صحيحاً ليس في المستقبل.');return}
 const parseIds=value=>String(value||'').split(/[,،;؛\s]+/).map(x=>x.trim().toUpperCase()).filter(Boolean);
 if(type==='purchase'){
  const ids=parseIds($('purchaseRabbitIds').value),birth=$('purchaseRabbitBirth').value,cage=$('purchaseRabbitCage').value.trim(),breed=$('purchaseRabbitBreed').value.trim();
  if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>! /^[MF]\d{1,4}$/.test(id))||ids.some(id=>idWasUsed(id))||(birth&&(!validDate(birth)||birth>item.date))){alert('أرقام الشراء غير صحيحة أو مكررة/مستخدمة. أدخل أرقاماً فريدة مثل M021، F011، مع تاريخ ميلاد صحيح.');return}
  const message=ids.length===1?`تأكيد شراء الأرنب ${ids[0]} وإضافته إلى القطيع بسعر ${item.amount}؟`:`تأكيد شراء ${ids.length} أرانب (${ids.join('، ')}) وإضافتها إلى القطيع بإجمالي ${item.amount}؟`;
  if(!confirm(message))return;
  item.kind='purchase';item.rabbitIds=ids;item.rabbitId=ids[0];item.item='شراء أرانب: '+ids.join('، ');
  ids.forEach(id=>{const sex=id.startsWith('M')?'ذكر':'أنثى';db.rabbits.push({id,name:id,sex,status:'سليم',breed,cage,birth,notes:'أُضيف عبر عملية شراء',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),purchaseDate:item.date,purchaseFinanceId:item.id})});
  db.expenses.push(item);
 }else if(type==='sale'){
  const ids=parseIds($('saleRabbitIds').value);
  if(!ids.length||new Set(ids).size!==ids.length){alert('أدخل رقم أرنب واحداً على الأقل دون تكرار.');return}
  const selected=ids.map(id=>db.rabbits.find(r=>r.id.toUpperCase()===id&&!r.archived));
  if(selected.some(r=>!r)){alert('يوجد رقم غير صحيح أو أرنب غير نشط/مؤرشف. لم يُسجل أي بيع.');return}
  const message=ids.length===1?`تأكيد بيع الأرنب ${ids[0]} بمبلغ ${item.amount}؟ سيُنقل سجله إلى الأرشيف ويُخصم من العدد.`:`تأكيد بيع ${ids.length} أرانب (${ids.join('، ')}) بإجمالي ${item.amount}؟ ستُنقل سجلاتها إلى الأرشيف وتُخصم من العدد.`;
  if(!confirm(message))return;
  item.rabbitIds=ids;db.sales.push(item);
  selected.forEach(r=>{r.archived=true;r.archiveReason='تم بيعه';r.statusBeforeArchive=r.status;r.status='تم بيعه';r.archivedAt=item.date;r.archiveDate=item.date;r.archiveSaleId=item.id;r.cageBeforeArchive=r.cage;r.cage=''});
 }else if(type==='expense')db.expenses.push(item);
 if(save()){e.target.reset();$('financeDate').value=today();$('purchaseFields').classList.add('hidden');$('saleFields').classList.remove('hidden');$('saleRabbitIds').required=true;$('purchaseRabbitIds').value='';$('saleRabbitIds').value='';$('purchaseRabbitBirth').value='';$('purchaseRabbitCage').value='';$('purchaseRabbitBreed').value='';}
};
$('reminderForm').onsubmit=e=>{e.preventDefault();const title=$('reminderTitle').value.trim(),at=$('reminderAt').value;if(!title||!validDateTime(at)){alert('أدخل عنواناً وموعداً صحيحاً للتذكير.');return}db.reminders.push({id:uid(),title,at,seen:false});if(save())e.target.reset()};
$('alertList').onclick=e=>{const b=e.target.closest('[data-seen]');if(!b)return;if(b.dataset.kind==='reminder'){const r=db.reminders.find(x=>x.id===b.dataset.seen);if(r)r.seen=true}else{const m=db.matings.find(x=>x.id===b.dataset.seen);if(m)m.seen=true}save()};
$('statsApply').onclick=calculatePeriod;$('financeApply').onclick=renderFinance;$('backupBtn').onclick=()=>exportBackup();
$('manualBackupBtn').onclick=()=>exportBackup();
$('resetDataBtn').onclick=()=>{
 if(!confirm('تنبيه: سيتم مسح جميع سجلات التجربة من التطبيق. ستبقى النسخ الاحتياطية محفوظة ويمكن استعادة البيانات منها. هل تريد المتابعة؟'))return;
 try{makeBackup(db,'نسخة أمان قبل إعادة ضبط بيانات التجربة')}catch(err){alert('لم يتم المسح لأن إنشاء نسخة الأمان فشل. بياناتك الحالية لم تتغير. صدّر نسخة JSON أو حرّر مساحة ثم حاول مجدداً.');return}
 db=fresh();
 if(save())alert('تمت إعادة ضبط بيانات التجربة بنجاح. التطبيق جاهز لإدخال بيانات جديدة.');
};
$('importBackupBtn').onclick=()=>$('restoreInput').click();
async function readBackupFile(file){
 if(!file)throw Error('لم يتم اختيار ملف.');
 let textError=null;
 if(typeof file.text==='function'){
  try{const value=await file.text();if(typeof value==='string')return value;throw Error('قراءة الملف لم تُرجع نصاً.')}catch(error){textError=error}
 }
 if(typeof FileReader==='undefined')throw(textError||Error('ميزة قراءة الملفات غير متاحة على هذا الجهاز.'));
 return await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('تعذر قراءة محتوى الملف كنص.'));
  reader.onerror=()=>reject(reader.error||textError||Error('حدث خطأ أثناء قراءة الملف.'));
  reader.onabort=()=>reject(Error('أُلغيت قراءة الملف قبل اكتمالها.'));
  try{reader.readAsText(file,'UTF-8')}catch(error){reject(error)}
 });
}
$('restoreInput').onchange=async e=>{
 const file=e.target.files?.[0];if(!file)return;
 let stage='قراءة ملف JSON';
 try{
  const payload=JSON.parse(await readBackupFile(file));
  let imported,migrationNotice='';
  stage='فحص بنية النسخة';
  if(payload?.app==='mazraati-rabbits'&&payload?.schemaVersion===1){
   if(typeof window.convertFlootBackup!=='function')throw Error('تعذر تحميل أداة تحويل Floot.');
   imported=window.convertFlootBackup(payload);
   const warnings=imported.migration.warnings||[];
   migrationNotice=`\n\nهذا ملف Floot وسيحوّل إلى صيغة التطبيق المستقل.\nالأرانب: ${imported.rabbits.length} | التزاوج: ${imported.matings.length} | الولادات: ${imported.litters.length}\nملاحظات تحتاج مراجعة: ${warnings.length}${warnings.length?'\n\nأول الملاحظات:\n'+warnings.slice(0,5).join('\n'):''}\n\nستُحفظ النسخة المصدرية كاملة داخل سجل التحويل.`;
  }else imported=payload;
  imported=normalizeImported(imported);
  if(!Array.isArray(imported.rabbits)||!Array.isArray(imported.matings))throw Error('بنية النسخة لا تحتوي سجلات القطيع والتزاوج.');
  if(confirm((migrationNotice||'')+'\n\nسيتم حفظ نسخة أمان من بياناتك الحالية أولاً، ثم استبدالها بالبيانات المستوردة. هل توافق؟')){
   stage='إنشاء نسخة أمان للبيانات الحالية';
   makeBackup(db,'نسخة أمان قبل الاستعادة');
   stage='حفظ البيانات المستوردة';
   storageLoadError=null;db=imported;
   if(!save())throw Error('تعذر حفظ البيانات في مساحة التخزين؛ لم تكتمل الاستعادة.');
   alert('تمت الاستعادة بنجاح.'+(imported.migration?' راجع ملاحظات التحويل في ملف النسخة المصدرية.':''));
  }
 }catch(err){
  console.error('backup-import-failed',stage,err);
  const detail=err?.message||String(err)||'خطأ غير معروف';
  alert('فشل الاستيراد أثناء: '+stage+'.\nالتفصيل: '+detail+'\nلم يتم تأكيد الاستعادة.');
 }
 e.target.value='';
};
$('backupList').onclick=e=>{const details=e.target.closest('[data-backup-details]');if(details){showBackupDetails(details.dataset.backupDetails);return}const b=e.target.closest('[data-backup-restore]');if(!b)return;const item=readBackups().find(x=>x.id===b.dataset.backupRestore);if(!item)return;if(!confirm('استعادة هذه النسخة؟ سيتم إنشاء نسخة أمان من بياناتك الحالية قبل الاستعادة.'))return;try{const restored=normalizeImported(JSON.parse(item.data));if(!Array.isArray(restored.rabbits)||!Array.isArray(restored.matings))throw Error();makeBackup(db,'نسخة أمان قبل الاستعادة');storageLoadError=null;db=restored;if(save())alert('تمت استعادة النسخة المختارة.')}catch{alert('تعذر استعادة هذه النسخة؛ بياناتك الحالية لم تُستبدل.')}};
$('closeBackupDetail').onclick=()=>closeAppDialog($('backupDetailDialog'));
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>activateTab(b.dataset.tab));
let lastVoiceAnswer='';
async function speakVoiceAnswer(message){lastVoiceAnswer=String(message||'');if(!lastVoiceAnswer)return;const nativeTts=window.MazraatiTextToSpeech;if(nativeTts?.speak){try{await nativeTts.speak({text:lastVoiceAnswer,lang:'ar-SA',rate:0.92,pitch:1,volume:1});return}catch(error){console.warn('native-voice-output-failed',error)}}if(!('speechSynthesis'in window)||typeof SpeechSynthesisUtterance==='undefined'){alert('تعذر تشغيل الصوت على هذا الجهاز. سيبقى الرد مكتوباً: '+lastVoiceAnswer);return}try{speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(lastVoiceAnswer);utterance.lang='ar-SA';utterance.rate=0.92;const voices=speechSynthesis.getVoices?.()||[];const arabicVoice=voices.find(v=>/^ar(?:-|$)/i.test(v.lang));if(arabicVoice)utterance.voice=arabicVoice;utterance.onerror=()=>alert('تعذر إخراج الصوت. تحقق من تثبيت صوت اللغة العربية في إعدادات الهاتف.');speechSynthesis.speak(utterance)}catch(error){console.error('voice-output',error);alert('تعذر إخراج الصوت؛ الرد مكتوب: '+lastVoiceAnswer)}}
function normalizeVoiceText(value){return String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ـ/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[،؛؟!?.,:]/g,' ').replace(/\s+/g,' ').trim().toLocaleLowerCase('ar');}
function parseVoiceRabbitCommand(transcript){
 const raw=String(transcript||'').trim(),t=normalizeVoiceText(raw);
 const trigger=/(?:^|\s)(?:اضف|اضيف|ضيف|سجل|دخل|جبت|اشتريت|شريت|جابولي|اجاني|جاءني|عندي)\s+(?:لي\s+)?(?:ارنب(?:ة|ه)?)(?:\s+جديد(?:ة|ه)?)?/;
 if(!trigger.test(t))return null;
 let body=t.replace(/^.*?(?:اضف|اضيف|ضيف|سجل|دخل|جبت|اشتريت|شريت|جابولي|اجاني|جاءني|عندي)\s+(?:لي\s+)?(?:ارنب(?:ة|ه)?)(?:\s+جديد(?:ة|ه)?)?\s*/,'');
 const sexMatch=body.match(/(?:^|\s)(ذكر|انثي)(?=\s|$)/);
 const sex=sexMatch?(sexMatch[1]==='ذكر'?'ذكر':'أنثى'):'';
 const cageMatch=body.match(/(?:(?:في|ب)\s*)?القفص\s+(?:رقم\s+)?([a-z0-9٠-٩۰-۹_-]+)/i);
 const cage=cageMatch?cageMatch[1].replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)>=0x06f0?d.charCodeAt(0)-0x06f0:d.charCodeAt(0)-0x0660)).toUpperCase():'';
 const stopWords=new Set(['اسمها','اسمه','اسم','جديد','جديده','بدي','بدّي','تسجله','تسجلها','سجله','سجلها','تسجل','سجل','لي','عندي','اياه','اياها','انا','اريد','عايز','ضيف','اضف','اضيف']);
 const name=body.replace(/(?:(?:في|ب)\s*)?القفص\s+(?:رقم\s+)?[a-z0-9٠-٩۰-۹_-]+/ig,' ').split(/\s+/).filter(word=>word&&!stopWords.has(word)&&!['ذكر','انثي'].includes(word)).join(' ').trim();
 if(name.length>50)return {error:'اسم الأرنب طويل جداً؛ اختصر الاسم ثم أعد المحاولة.'};
 return {name,sex,cage};
}
function handleVoiceRabbitCommand(transcript){
 const parsed=parseVoiceRabbitCommand(transcript);if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 let name=parsed.name,sex=parsed.sex,cage=parsed.cage;
 if(!name){name=prompt('ما اسم الأرنب الجديد كما تريد تسجيله؟');if(name===null||!String(name).trim()){speakVoiceAnswer('لم أضف الأرنب؛ الاسم مطلوب.');return true}name=String(name).trim();}
 if(!sex){const answer=prompt('ما جنس الأرنب؟ اكتب ذكر أو أنثى.');if(answer===null){speakVoiceAnswer('ألغيت الإضافة.');return true}sex=/^(?:ذكر|دكر)$/i.test(String(answer).trim())?'ذكر':/^(?:أنثى|انثى)$/i.test(String(answer).trim())?'أنثى':'';if(!sex){speakVoiceAnswer('لم أضف الأرنب؛ الجنس غير واضح.');return true}}
 if(!cage){const answer=prompt('ما رقم القفص؟ اتركه فارغاً إذا لم تحدده الآن.');if(answer===null){speakVoiceAnswer('ألغيت الإضافة.');return true}cage=String(answer).trim();}
 if(db.rabbits.some(r=>!r.archived&&String(r.name||'').trim().toLocaleLowerCase()===name.toLocaleLowerCase())){speakVoiceAnswer('هذا الاسم مسجل بالفعل. لم أنشئ سجلاً مكرراً.');return true;}
 const question=`سأضيف أرنباً جديداً: ${name}، الجنس ${sex}، القفص ${cage||'غير محدد'}. هل تؤكد؟`;
 if(!confirm(question)){speakVoiceAnswer('ألغيت الإضافة ولم أحفظ شيئاً.');return true;}
 db.rabbits.push({id:nextSequentialId(sex==='ذكر'?'M':'F'),name,sex,status:'سليم',breed:'',cage,birth:'',notes:'أُضيف بالصوت',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString()});
 if(save()){render();speakVoiceAnswer('تمت إضافة الأرنب بنجاح.');}
 return true;
}
function parseVoiceBirthCommand(transcript){
 const raw=String(transcript||'').trim();
 if(!/(?:ولدت|جابت|أنجبت|انجبت)/.test(raw)||!/(?:أرنبة|أرنبه|أرنب|الأم|الام)/.test(raw))return null;
 const t=raw.replace(/[٠-٩۰-۹]/g,ch=>String(ch.charCodeAt(0)>=0x06f0?ch.charCodeAt(0)-0x06f0:ch.charCodeAt(0)-0x0660));
 const numberWords={'واحد':1,'واحدة':1,'اثنين':2,'اثنتين':2,'ثلاثة':3,'ثلاث':3,'أربعة':4,'اربعة':4,'أربع':4,'اربع':4,'خمسة':5,'خمس':5,'ستة':6,'ست':6,'سبعة':7,'سبع':7,'ثمانية':8,'ثمان':8,'تسعة':9,'تسع':9,'عشرة':10,'عشر':10};
 const countMatch=t.match(/(?:جابت|ولدت|أنجبت|انجبت)\s*(\d{1,2}|واحد|واحدة|اثنين|اثنتين|ثلاثة|ثلاث|أربعة|اربعة|أربع|اربع|خمسة|خمس|ستة|ست|سبعة|سبع|ثمانية|ثمان|تسعة|تسع|عشرة|عشر)/);
 if(!countMatch)return {error:'لم أفهم عدد الصغار. أعد الجملة واذكر العدد بوضوح.'};
 const count=Number(countMatch[1])||numberWords[countMatch[1]];
 if(!Number.isInteger(count)||count<1||count>30)return {error:'عدد الصغار يجب أن يكون من 1 إلى 30.'};
 const cageMatch=t.match(/(?:في\s+)?القفص\s+(?:رقم\s+)?([A-Za-z0-9_-]+)/i);
 const motherMatch=t.match(/(?:الأم|الام|الأرنبة|الارنبة)\s+(?:رقم\s+)?([A-Za-z0-9_-]+)/i);
 return {count,cage:cageMatch?cageMatch[1]:'',mother:motherMatch?motherMatch[1]:''};
}
function handleVoiceBirthCommand(transcript){
 const parsed=parseVoiceBirthCommand(transcript);if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 let motherKey=parsed.mother;
 if(!motherKey)motherKey=prompt('لم تذكر رقم الأم. اكتب رقم الأرنب أو اسمه كما هو مسجل، ولن أحفظ قبل التأكيد.');
 if(motherKey===null||!String(motherKey||'').trim()){speakVoiceAnswer('لم أسجل الولادة؛ لم يتم تحديد الأم.');return true;}
 const mother=db.rabbits.find(r=>!r.archived&&r.sex==='أنثى'&&(String(r.id)===String(motherKey).trim()||String(r.name||'').trim().toLocaleLowerCase()===String(motherKey).trim().toLocaleLowerCase()));
 if(!mother){speakVoiceAnswer('لم أجد أنثى مطابقة لهذا الرقم أو الاسم. لم أحفظ شيئاً.');return true;}
 const date=today();
 if(db.litters.some(x=>x.mother===mother.id&&x.date===date)){speakVoiceAnswer('يوجد سجل ولادة لهذه الأم اليوم بالفعل. لن أكرر السجل.');return true;}
 const candidates=db.matings.filter(m=>m.female===mother.id&&!m.done&&validDate(m.date)&&m.date<=date);
 if(candidates.length!==1){speakVoiceAnswer(candidates.length?'للأم أكثر من سجل تزاوج مفتوح. لن أخمّن أي سجل؛ سجّل الولادة من النموذج بعد تحديد التزاوج الصحيح.':'لم أجد سجل تزاوج مفتوحاً لهذه الأم بتاريخ لا يتجاوز اليوم. لم أحفظ الولادة.');return true;}
 const mating=candidates[0],cage=parsed.cage||mother.cage||'';
 const question=`سأسجل ولادة اليوم ${date}: الأم ${mother.name}، العدد ${parsed.count}، قفص الصغار ${cage||'غير محدد'}، وسجل التزاوج بتاريخ ${mating.date}. هل تؤكد الحفظ؟`;
 if(!confirm(question)){speakVoiceAnswer('ألغيت العملية ولم أحفظ شيئاً.');return true;}
 const litterId=uid();db.litters.push({id:litterId,matingId:mating.id,mother:mother.id,father:mating.male,date,count:parsed.count});
 for(let i=1;i<=parsed.count;i++){const kitId=nextKitId();db.rabbits.push({id:kitId,name:kitId,sex:'غير محدد',status:'سليم',breed:mother.breed||'',cage,birth:date,notes:'مولود جديد أُدخل بالصوت',weights:[],cageHistory:[],healthHistory:[],statusHistory:[],createdAt:new Date().toISOString(),litterId,parentIds:{mother:mother.id,father:mating.male},weaningDate:null})}
 mating.done=true;mating.outcome='تمت الولادة';mating.actualBirth=date;mating.litterId=litterId;
 mother.birthHistory ||= [];mother.birthHistory.push({date,count:parsed.count,litterId});mother.lastBirth=date;
 if(save())speakVoiceAnswer(`تم تسجيل الولادة وإنشاء ${parsed.count} سجلات للصغار في القفص ${cage||'غير المحدد'}.`);
 return true;
}
function parseVoiceFinanceCommand(transcript){
 const t=String(transcript||'').trim();
 if(!/(سجل|أضف|ضيف|احسب|اشتريت|بعت)/.test(t)||!/(مصروف|مصاريف|شراء|علف|إيراد|ايراد|مبيعات|بيع)/.test(t))return null;
 const normalized=t.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
 const amountMatch=normalized.match(/(?:بمبلغ|مبلغ|بقيمة)\s*(\d+(?:[.,]\d{1,2})?)|(?<![A-Za-z])((?:\d+(?:[.,]\d{1,2})?))\s*(?:شيكل|شواكل|دولار|دولارات)/) || normalized.match(/(?:^|\s)(\d+(?:[.,]\d{1,2})?)\s*$/);
 if(!amountMatch)return {error:'لم ألتقط المبلغ بوضوح. أعد الجملة واذكر المبلغ بالأرقام.'};
 const amountText=amountMatch[1]||amountMatch[2];
 const amount=Number(amountText.replace(',','.'));
 if(!Number.isFinite(amount)||amount<=0)return {error:'المبلغ غير صحيح. أعد المحاولة بمبلغ أكبر من صفر.'};
 const kind=/(إيراد|ايراد|مبيعات|بيع|بعت)/.test(t)?'sale':'expense';
 let item=normalized.replace(amountMatch[0],' ').replace(/^(?:يا)?\s*(?:سجل|أضف|ضيف|احسب|اشتريت|بعت)(?: لي)?\s*/,'').replace(/(?:مصروف|مصاريف|إيراد|ايراد|مبيعات|بيع|شراء|بمبلغ|مبلغ|شيكل|شواكل|دولار|دولارات)/g,' ').replace(/\s+/g,' ').trim();
 if(!item)item=kind==='sale'?'مبيعات':'مصروف';
 return {kind,item,amount};
}
function handleVoiceFinance(transcript){
 const parsed=parseVoiceFinanceCommand(transcript);
 if(!parsed)return false;
 if(parsed.error){speakVoiceAnswer(parsed.error);return true;}
 const label=parsed.kind==='sale'?'إيراد/مبيعات':'مصروف';
 const question=`سأسجل ${label}: ${parsed.item}، بمبلغ ${parsed.amount}. هل تؤكد الحفظ؟`;
 if(!confirm(question)){speakVoiceAnswer('لم أحفظ شيئاً. ألغيت العملية.');return true;}
 const record={id:uid(),item:parsed.item,amount:parsed.amount,date:today(),notes:'أُدخل بالصوت'};
 (parsed.kind==='sale'?db.sales:db.expenses).push(record);
 if(save())speakVoiceAnswer('تم الحفظ بنجاح.');
 return true;
}
function answerVoiceFinancePeriod(transcript){
 const t=normalizeVoiceText(transcript);
 const previous=/(?:الشهر الماضي|الشهر السابق|الشهر الفائت|الشهر اللي فات|الشهر الي فات|الشهر اللي راح|الشهر المنصرم)/.test(t);
 const current=/(?:هذا الشهر|هالشهر|الشهر الحالي|الشهر الجاري)/.test(t);
 if(!previous&&!current||!/(?:احسب|حساب|كم|الارباح|ارباح|الربح|الخسائر|الخساره|الخسارة|صافي|دخل|طلعنا)/.test(t))return false;
 const now=today().split('-').map(Number);let year=now[0],month=now[1];
 if(previous){month--;if(month===0){month=12;year--;}}
 const from=`${year}-${String(month).padStart(2,'0')}-01`;
 const lastDay=new Date(Date.UTC(year,month,0)).getUTCDate();
 const to=`${year}-${String(month).padStart(2,'0')}-${String(lastDay).padStart(2,'0')}`;
 $('financeFrom').value=from;$('financeTo').value=to;renderFinance();document.querySelector('[data-tab="finance"]')?.click();
 const sales=db.sales.filter(x=>x.date>=from&&x.date<=to),expenses=db.expenses.filter(x=>x.date>=from&&x.date<=to);
 const income=sales.reduce((n,x)=>n+Number(x.amount||0),0),expense=expenses.reduce((n,x)=>n+Number(x.amount||0),0),net=income-expense;
 const monthNames=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
 speakVoiceAnswer(`حساب ${monthNames[month-1]} ${year}: المبيعات ${income.toFixed(2)}، المصاريف ${expense.toFixed(2)}، وصافي ${net>=0?'ربح':'خسارة'} ${Math.abs(net).toFixed(2)}. عدد عمليات البيع ${sales.length} وعدد المصاريف ${expenses.length}.`);
 return true;
}
async function askMazraatiAI(raw,context){
 try {
  let endpoint=String(window.MAZRAATI_AI_ENDPOINT||'').trim();
  if(!endpoint){try{endpoint=String(localStorage.getItem('mazraatiAiEndpoint')||'').trim()}catch{}}
  if(!endpoint&&window.Capacitor?.isNativePlatform?.()){
   endpoint=String(window.prompt('أدخل رابط خدمة المساعد الذكي المنشورة على الإنترنت')||'').trim();
   if(endpoint){if(!/\/api\/voice$/.test(endpoint))endpoint=endpoint.replace(/\/+$/,'')+'/api/voice';try{localStorage.setItem('mazraatiAiEndpoint',endpoint)}catch{}}
  }
  if(!endpoint)endpoint='/api/voice';
  if(window.Capacitor?.isNativePlatform?.()&&!/^https:\/\//i.test(endpoint))throw new Error('رابط خدمة المساعد الذكي يجب أن يبدأ بـ https://');
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:raw,context})});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(payload.error||'تعذر الاتصال بالمساعد الذكي');
  const answer=String(payload.answer||'').trim();
  if(!answer)throw new Error('وصل رد فارغ من المساعد الذكي');
  speakVoiceAnswer(answer);
 } catch(error) {
  console.error('mazraati-ai',error);
  speakVoiceAnswer('تعذر الوصول إلى المساعد الذكي حالياً. تحقق من اتصال الإنترنت وإعداد خدمة الذكاء الاصطناعي.');
 }
}
function answerVoiceQuestion(transcript){
 const raw=String(transcript||'').trim(),t=normalizeVoiceText(raw),active=activeRabbits(),pending=db.matings.filter(m=>!m.done);
 // Voice assistant is read-only: never create or change farm/finance records.
 if(answerVoiceFinancePeriod(t))return;
 if(/ابحث عن|دور على|فتش عن|فتشلي عن|دورلي على/.test(t)){
  const term=t.replace(/.*?(?:ابحث عن|دور على|فتش عن|فتشلي عن|دورلي على)\s*/,'').trim();
  if(!term||term===t){speakVoiceAnswer('احكي اسم الأرنب أو رقم القفص بعد كلمة ابحث عن.');return}
  $('searchInput').value=term;document.querySelector('[data-tab="rabbits"]')?.click();render();
  const found=active.filter(r=>[r.name,r.cage,r.id].some(v=>normalizeVoiceText(v).includes(normalizeVoiceText(term))));
  speakVoiceAnswer(found.length?`وجدت ${found.length} نتيجة: ${found.slice(0,5).map(r=>r.name).join('، ')}`:`لم أجد أرنباً يطابق ${term}`);return;
 }
 if(/(?:الاناث|اناث|انثي|انثى|الانثي)/.test(t)){speakVoiceAnswer(`عدد الإناث النشطات ${active.filter(r=>r.sex==='أنثى').length}`);return}
 if(/(?:الذكور|ذكور|ذكر)/.test(t)){speakVoiceAnswer(`عدد الذكور النشطين ${active.filter(r=>r.sex==='ذكر').length}`);return}
 if(/(?:مريض|مرضي|مرضى|المريضه|المريضه|المرضي)/.test(t)){speakVoiceAnswer(`عدد الأرانب المريضة ${active.filter(r=>r.status==='مريض').length}`);return}
 if(/(?:موعد الولاده|الولادات? المتوقعه|ولادات? متوقعه|الولادات? المتوقعة|ولادات? متوقعة|الحوامل|حامل|التزاوج|متي تولد)/.test(t)){
  const rows=pending.slice().sort((a,b)=>a.due.localeCompare(b.due)).map(m=>`${db.rabbits.find(r=>r.id===m.female)?.name||'أنثى'} موعدها ${formatDate(m.due)}`);
  speakVoiceAnswer(rows.length?`لديك ${rows.length} ولادة متوقعة. ${rows.slice(0,6).join('، ')}`:'لا توجد ولادات متوقعة مسجلة حالياً.');return;
 }
 if(/(?:الصغار|الخلفه|الارانب الصغيره)/.test(t)){speakVoiceAnswer(`عدد الصغار المسجلين ${active.filter(r=>!!r.litterId).length}`);return}
 if(/(?:الارشيف|المؤرشفه|المباع|المتوفي)/.test(t)){speakVoiceAnswer(`عدد الأرانب في الأرشيف ${db.rabbits.filter(r=>r.archived).length}`);return}
 if(/(?:الاقفاص|القفص|عدد الاقفاص)/.test(t)){
  const cages=[...new Set(active.map(r=>String(r.cage||'').trim()).filter(Boolean))];speakVoiceAnswer(cages.length?`عدد الأقفاص المستخدمة ${cages.length}: ${cages.join('، ')}`:'لا توجد أرقام أقفاص مسجلة.');return;
 }
 if(/(?:المبيعات|المصروفات|المصاريف|الربح|الخساره|الخساره|الحسابات)/.test(t)){
  const income=db.sales.reduce((n,x)=>n+Number(x.amount||0),0),expense=db.expenses.reduce((n,x)=>n+Number(x.amount||0),0),net=income-expense;
  speakVoiceAnswer(`إجمالي المبيعات ${income.toFixed(2)}، والمصروفات ${expense.toFixed(2)}، والصافي ${net.toFixed(2)}.`);return;
 }
 if(/(?:عدد الارانب|كم ارنب|اجمالي الارانب|المجموع)/.test(t)){speakVoiceAnswer(`إجمالي الأرانب النشطة ${active.length}`);return}
 const aiContext={
  totals:{active:active.length,female:active.filter(r=>r.sex==='أنثى').length,male:active.filter(r=>r.sex==='ذكر').length,sick:active.filter(r=>r.status==='مريض').length,kits:active.filter(r=>!!r.litterId).length,archived:db.rabbits.filter(r=>r.archived).length,cages:[...new Set(active.map(r=>String(r.cage||'').trim()).filter(Boolean))].length},
  rabbits:active.slice(0,100).map(r=>({id:r.id,sex:r.sex,status:r.status,cage:r.cage||'',birth:r.birth||''})),
  expectedBirths:pending.slice(0,50).map(m=>({female:db.rabbits.find(r=>r.id===m.female)?.id||m.female,due:m.due})),
  finance:{sales:db.sales.reduce((n,x)=>n+Number(x.amount||0),0),expenses:db.expenses.reduce((n,x)=>n+Number(x.amount||0),0),salesCount:db.sales.length,expensesCount:db.expenses.length}
 };
 if(window.MAZRAATI_AI_ENABLED===true)void askMazraatiAI(raw,aiContext);else speakVoiceAnswer('لم أفهم السؤال بشكل محدد. جرّب سؤالاً مثل: كم عدد الإناث؟ أو كم ولادة متوقعة؟ أو ما صافي الحسابات؟');

}
let activeVoiceRecognition=null;
function acceptVoiceTranscript(transcript){const clean=String(transcript||'').trim();if(!clean){alert('لم ألتقط كلاماً واضحاً. اقترب من الهاتف وتحدث ببطء ثم أعد المحاولة.');return}if(!confirm(`هذا ما سمعته:\n«${clean}»\n\nهل الكلام صحيح؟ لن أنفذ أي أمر قبل موافقتك.`))return;answerVoiceQuestion(clean)}
async function preferredArabicSpeechLanguage(native){
 const preferred=['ar-PS','ar-JO','ar-EG','ar-SA'];
 if(native?.getSupportedLanguages){
  try{
   const result=await native.getSupportedLanguages();
   const languages=Array.isArray(result?.languages)?result.languages:[];
   const exact=preferred.find(code=>languages.includes(code));
   if(exact)return exact;
   const arabic=languages.find(code=>/^ar(?:-|$)/i.test(code));
   if(arabic)return arabic;
  }catch(error){console.warn('speech-language-list-unavailable',error)}
 }
 return 'ar-PS';
}
async function handleVoiceButton(event){event?.preventDefault?.();const button=$('voiceBtn'),label=button.querySelector('span'),original='احكي معي';button.disabled=true;label.textContent='جاري تشغيل الميكروفون…';try{
 const native=window.MazraatiSpeechRecognition;
 if(native&&window.Capacitor?.isNativePlatform?.()){
  const available=await native.available();if(!available?.available){alert('خدمة التعرف على الكلام غير متاحة على هذا الجهاز.');return}
  let permission=await native.checkPermissions();if(permission?.speechRecognition!=='granted')permission=await native.requestPermissions();if(permission?.speechRecognition!=='granted'){alert('يلزم السماح للتطبيق باستخدام الميكروفون والتعرف على الكلام.');return}
  const speechLanguage=await preferredArabicSpeechLanguage(native);
  label.textContent='أسمعك الآن…';const result=await native.start({language:speechLanguage,maxResults:3,popup:true,prompt:'تحدث الآن بالعربية',partialResults:false});
  const matches=Array.isArray(result?.matches)?result.matches:[];const transcript=matches.find(value=>typeof value==='string'&&value.trim())||'';
  acceptVoiceTranscript(transcript);return;
 }
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){alert('التعرف على الكلام غير مدعوم هنا بعد. استخدم الكتابة مؤقتاً.');return}
 if(activeVoiceRecognition){activeVoiceRecognition.stop();return}
 const rec=new SR();activeVoiceRecognition=rec;rec.lang='ar-PS';rec.continuous=true;rec.interimResults=false;rec.maxAlternatives=1;label.textContent='أسمعك الآن… يمكنك التحدث بجمل متعددة، واضغط الميكروفون عند الانتهاء.';
 let receivedResult=false,reportedError=false,transcripts=[];
 rec.onresult=e=>{if(activeVoiceRecognition!==rec)return;for(let i=Number.isInteger(e.resultIndex)?e.resultIndex:Math.max(0,e.results.length-1);i<e.results.length;i++){const result=e.results[i];if(result.isFinal){const phrase=String(result[0]?.transcript||'').trim();if(phrase)transcripts.push(phrase);}}receivedResult=transcripts.length>0;};
 rec.onerror=e=>{reportedError=true;if(e.error==='not-allowed'||e.error==='service-not-allowed')alert('الميكروفون غير مسموح. فعّل إذن الميكروفون للتطبيق من إعدادات الهاتف.');else if(e.error==='network')alert('التعرف الصوتي يحتاج اتصالاً بالإنترنت في هذا المتصفح. جرّب الاتصال أو استخدم نسخة أندرويد الأصلية.');else if(e.error==='no-speech')alert('لم ألتقط كلاماً. اضغط الميكروفون مجدداً وتحدث بعد سماع عبارة «أسمعك الآن».');else if(e.error!=='aborted')alert(`تعذر تشغيل التعرف الصوتي (${e.error||'خطأ غير معروف'}).`) };
 rec.onend=()=>{if(activeVoiceRecognition===rec)activeVoiceRecognition=null;if(transcripts.length)acceptVoiceTranscript(transcripts.join('، '));else if(!reportedError)alert('انتهى الاستماع دون التقاط كلام. أعد المحاولة وتحدث بوضوح.');label.textContent=original};
 try{rec.start()}catch(error){activeVoiceRecognition=null;throw error}
 }catch(error){console.error('voice-input',error);alert('تعذر تشغيل الميكروفون. تحقق من الإذن ثم أعد المحاولة.');}
 finally{button.disabled=false;if(!activeVoiceRecognition)label.textContent=original}
}
$('voiceBtn').addEventListener('click',handleVoiceButton);
$('speakerBtn')?.addEventListener('click',()=>{void speakVoiceAnswer(lastVoiceAnswer||'المساعد الصوتي جاهز. اضغط احكي معي للتحدث.')});
try{if(!storageLoadError&&localStorage.getItem(KEY)&&!readBackups().length)makeBackup(db,'نسخة أولية من البيانات الموجودة')}catch(e){}
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));

// Arabic Gregorian date picker: ISO values remain unchanged for application logic.
const AR_MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const AR_WEEKDAYS=['ح','ن','ث','ر','خ','ج','س'];
let activeDateInput=null,shownDateMonth=null;
function displayArabicDate(value){
 if(!validDate(value))return '';
 const parts=value.split('-').map(Number);
 return parts[2]+' '+AR_MONTHS[parts[1]-1]+' '+parts[0];
}
// Date fields added dynamically are enhanced even when the input itself is the inserted node.
function enhanceDateInputs(root=document){
 const inputs=[];
 if(root.nodeType===1&&root.matches?.('input[type="date"]'))inputs.push(root);
 inputs.push(...root.querySelectorAll('input[type="date"]'));
 inputs.filter(input=>!input.dataset.arDateReady).forEach(input=>{
  input.dataset.arDateReady='1';
  const wrap=document.createElement('span');wrap.className='ar-date-field';
  input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);
  input.classList.add('ar-date-source');input.type='hidden';input.required=false;input.setAttribute('aria-hidden','true');input.tabIndex=-1;
  const display=document.createElement('input');display.type='text';display.readOnly=true;display.className='ar-date-display';display.placeholder='اختر التاريخ';display.value=displayArabicDate(input.value);display.setAttribute('aria-label','التاريخ');
  const button=document.createElement('button');button.type='button';button.className='ar-date-open';button.textContent='▦';button.setAttribute('aria-label','فتح التقويم');
  wrap.append(display,button);
  input.addEventListener('change',()=>{display.value=displayArabicDate(input.value)});
 });
}
function renderArabicDatePicker(){
 if(!activeDateInput)return;
 const parts=shownDateMonth.split('-').map(Number),year=parts[0],month=parts[1];
 const first=new Date(Date.UTC(year,month-1,1)).getUTCDay();
 const days=new Date(Date.UTC(year,month,0)).getUTCDate();
 const min=activeDateInput.min||'',max=activeDateInput.max||'';
 let cells=AR_WEEKDAYS.map(x=>'<span class="ar-date-weekday">'+x+'</span>').join('');
 for(let i=0;i<first;i++)cells+='<span class="ar-date-empty"></span>';
 for(let day=1;day<=days;day++){
  const iso=year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
  const disabled=(min&&iso<min)||(max&&iso>max);
  cells+='<button type="button" class="ar-date-day'+(iso===activeDateInput.value?' selected':'')+'" data-date-value="'+iso+'" '+(disabled?'disabled':'')+'>'+day+'</button>';
 }
 let panel=document.getElementById('arDatePicker');
 if(!panel){panel=document.createElement('section');panel.id='arDatePicker';panel.className='ar-date-picker';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','اختيار التاريخ');document.body.appendChild(panel)}
 panel.innerHTML='<div class="ar-date-head"><button type="button" data-date-nav="-1" aria-label="الشهر السابق">‹</button><strong>'+AR_MONTHS[month-1]+' '+year+'</strong><button type="button" data-date-nav="1" aria-label="الشهر التالي">›</button><button type="button" data-date-close class="ar-date-close">×</button></div><div class="ar-date-grid">'+cells+'</div><div class="ar-date-foot"><button type="button" data-date-clear>مسح التاريخ</button><button type="button" data-date-today>اليوم</button></div>';
 panel.hidden=false;
}
function closeArabicDatePicker(){const p=document.getElementById('arDatePicker');if(p)p.hidden=true;activeDateInput=null}
document.addEventListener('click',event=>{
 const opener=event.target.closest('.ar-date-open,.ar-date-display');
 if(opener){
  activeDateInput=opener.parentElement.querySelector('input.ar-date-source');
  const base=validDate(activeDateInput.value)?activeDateInput.value:today();
  shownDateMonth=base.slice(0,7);renderArabicDatePicker();return;
 }
 const panel=event.target.closest('#arDatePicker');
 if(!panel){if(activeDateInput&&!event.target.closest('.ar-date-field'))closeArabicDatePicker();return}
 const nav=event.target.closest('[data-date-nav]');
 if(nav){const p=shownDateMonth.split('-').map(Number),d=new Date(Date.UTC(p[0],p[1]-1+Number(nav.dataset.dateNav),1));shownDateMonth=d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0');renderArabicDatePicker();return}
 if(event.target.closest('[data-date-close]')){closeArabicDatePicker();return}
 const day=event.target.closest('[data-date-value]');
 if(day&&activeDateInput){
  activeDateInput.value=day.dataset.dateValue;
  const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value=displayArabicDate(activeDateInput.value);
  activeDateInput.dispatchEvent(new Event('input',{bubbles:true}));activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));
  closeArabicDatePicker();return;
 }
 if(event.target.closest('[data-date-clear]')&&activeDateInput){
  activeDateInput.value='';const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value='';
  activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));closeArabicDatePicker();return;
 }
 if(event.target.closest('[data-date-today]')&&activeDateInput){
  const now=today();if((!activeDateInput.min||now>=activeDateInput.min)&&(!activeDateInput.max||now<=activeDateInput.max)){
   activeDateInput.value=now;const display=activeDateInput.parentElement.querySelector('.ar-date-display');if(display)display.value=displayArabicDate(now);
   activeDateInput.dispatchEvent(new Event('change',{bubbles:true}));
  }closeArabicDatePicker();
 }
});
enhanceDateInputs();
new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)enhanceDateInputs(node)}))).observe(document.body,{childList:true,subtree:true});

render();
if(storageLoadError)alert('تحذير حماية البيانات: تعذرت قراءة السجل المحلي. أوقف التطبيق الحفظ والكتابة حتى لا تُمحى بياناتك. استعد نسخة احتياطية سليمة قبل متابعة الاستخدام.');
