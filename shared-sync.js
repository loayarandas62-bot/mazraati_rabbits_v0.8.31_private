(function(root){
 'use strict';
 const CONFIG_KEY='mazraati_shared_sync_config_v1';
 const SESSION_KEY='mazraati_shared_sync_session_v1';
 const REVISION_KEY='mazraati_shared_sync_revision_v1';
 const DEVICE_KEY='mazraati_shared_sync_device_v1';
 const RECOVERY_VERIFIER_KEY='mazraati_shared_sync_recovery_verifier_v1';
 const ID_BLOCKS_KEY='mazraati_shared_sync_id_blocks_v1';
 const BASE_KEY='mazraati_shared_sync_base_v1';
 const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 function create(storage,fetcher){
  const request=fetcher||root.fetch.bind(root);
  const read=(key,fallback=null)=>{try{return JSON.parse(storage.getItem(key)||'null')??fallback}catch{return fallback}};
  const config=()=>read(CONFIG_KEY,{});
  const session=()=>read(SESSION_KEY,null);
  function saveConfig(value){
   const url=String(value?.url||'').trim().replace(/\/$/,'');
   const anonKey=String(value?.anonKey||'').trim();
   const farmId=String(value?.farmId||'').trim();
   if(!/^https:\/\/[a-z0-9.-]+$/i.test(url))throw Error('رابط Supabase يجب أن يبدأ بـ https://');
   if(!anonKey||anonKey.length<20)throw Error('مفتاح Supabase العام غير صالح');
   if(!UUID.test(farmId))throw Error('معرّف المزرعة المشترك غير صالح');
   storage.setItem(CONFIG_KEY,JSON.stringify({url,anonKey,farmId}));
   return true;
  }
  function clearSession(){storage.removeItem(SESSION_KEY);storage.removeItem(REVISION_KEY)}
  async function api(path,options={},auth=true){
   const c=config();if(!c.url||!c.anonKey||!c.farmId)throw Error('أكمل إعداد اتصال المزرعة المشتركة أولاً');
   const s=session();const headers={'Content-Type':'application/json','apikey':c.anonKey,...(options.headers||{})};
   if(auth){if(!s?.access_token)throw Error('سجّل الدخول إلى حساب المزرعة أولاً');headers.Authorization='Bearer '+s.access_token}
   let response=await request(c.url+path,{...options,headers});
   if(response.status===401&&auth&&s?.refresh_token){
    const refreshed=await request(c.url+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{'Content-Type':'application/json','apikey':c.anonKey},body:JSON.stringify({refresh_token:s.refresh_token})});
    if(refreshed.ok){const next=await refreshed.json();storage.setItem(SESSION_KEY,JSON.stringify({...next,expires_at:Math.floor(Date.now()/1000)+(next.expires_in||3600)}));headers.Authorization='Bearer '+next.access_token;response=await request(c.url+path,{...options,headers})}
   }
   const body=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(body.msg||body.message||body.error_description||body.error||('فشل الاتصال بالخادم ('+response.status+')'));
   return body;
  }
  async function signIn(email,password){
   const c=config();if(!c.url||!c.anonKey)throw Error('أدخل رابط Supabase والمفتاح العام أولاً');
   const response=await request(c.url+'/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json','apikey':c.anonKey},body:JSON.stringify({email:String(email||'').trim(),password:String(password||'')})});
   const body=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(body.msg||body.message||body.error_description||'تعذر تسجيل الدخول؛ تحقق من الحساب وكلمة المرور');
   if(!body.access_token||!body.refresh_token||!body.user?.id)throw Error('استجابة تسجيل الدخول غير مكتملة');
   storage.setItem(SESSION_KEY,JSON.stringify({...body,expires_at:Math.floor(Date.now()/1000)+(body.expires_in||3600)}));
   return {userId:body.user.id,email:body.user.email||''};
  }
  function base64Url(bytes){
   let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
   const encoded=root.btoa(binary);
   return encoded.replace(/[+]/g,'-').replace(/[/]/g,'_').replace(/=+$/,'');
  }
  async function requestPasswordRecovery(email,redirectTo){
   const c=config();if(!c.url||!c.anonKey)throw Error('أدخل إعدادات Supabase أولاً');
   const address=String(email||'').trim();if(!address)throw Error('أدخل البريد الإلكتروني أولاً');
   const target=String(redirectTo||'');
   if(target!=='com.mazraati.rabbits.mohammad://auth/callback')throw Error('عنوان استعادة غير معتمد لهذا التطبيق');
   if(!root.crypto?.getRandomValues||!root.crypto?.subtle?.digest)throw Error('هذا الجهاز لا يدعم إنشاء مفتاح استعادة آمن');
   const random=new Uint8Array(32);root.crypto.getRandomValues(random);
   const verifier=Array.from(random,b=>b.toString(16).padStart(2,'0')).join('');
   const digest=new Uint8Array(await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
   const challenge=base64Url(digest);
   storage.setItem(RECOVERY_VERIFIER_KEY,verifier);
   try{
    const response=await request(c.url+'/auth/v1/recover?redirect_to='+encodeURIComponent(target),{method:'POST',headers:{'Content-Type':'application/json','apikey':c.anonKey},body:JSON.stringify({email:address,code_challenge:challenge,code_challenge_method:'s256'})});
    const body=await response.json().catch(()=>({}));
    if(!response.ok)throw Error(body.msg||body.message||body.error_description||body.error||('تعذر إرسال رابط الاستعادة ('+response.status+')'));
    return true;
   }catch(error){storage.removeItem(RECOVERY_VERIFIER_KEY);throw error;}
  }
  async function acceptRecoveryTokens(url){
   const parsed=new URL(String(url||''));
   const query=parsed.searchParams,fragment=new URLSearchParams(parsed.hash.replace(/^#/,''));
   const get=key=>query.get(key)||fragment.get(key);
   const type=get('type');
   const access=get('access_token'),refresh=get('refresh_token');
   if(access&&refresh){
    if(type!=='recovery')throw Error('رابط الاستعادة غير مكتمل أو منتهي الصلاحية.');
    const expires=Number(get('expires_in')||3600);
    const value={access_token:access,refresh_token:refresh,token_type:'bearer',expires_in:expires,expires_at:Math.floor(Date.now()/1000)+expires,user:{}};
    storage.setItem(SESSION_KEY,JSON.stringify(value));
    if(session()?.access_token!==access)throw Error('تعذر حفظ جلسة استعادة كلمة المرور.');
    return true;
   }
   const code=get('code');
   if(code){
    const verifier=String(storage.getItem(RECOVERY_VERIFIER_KEY)||'');
    if(!verifier)throw Error('رابط الاستعادة يستخدم PKCE لكن مفتاح الطلب غير موجود على هذا الجهاز؛ لم تتغير كلمة المرور.');
    const c=config();
    const response=await request(c.url+'/auth/v1/token?grant_type=pkce',{method:'POST',headers:{'Content-Type':'application/json','apikey':c.anonKey},body:JSON.stringify({auth_code:code,code_verifier:verifier})});
    const body=await response.json().catch(()=>({}));
    if(!response.ok||!body.access_token||!body.refresh_token)throw Error(body.msg||body.message||body.error_description||'تعذر تبادل رمز PKCE؛ لم تتغير كلمة المرور.');
    storage.setItem(SESSION_KEY,JSON.stringify({...body,expires_at:Math.floor(Date.now()/1000)+(body.expires_in||3600)}));
    storage.removeItem(RECOVERY_VERIFIER_KEY);
    return true;
   }
   const tokenHash=get('token_hash');
   if(tokenHash){
    if(type!=='recovery')throw Error('نوع رمز الاستعادة غير صحيح.');
    const c=config();
    const response=await request(c.url+'/auth/v1/verify',{method:'POST',headers:{'Content-Type':'application/json','apikey':c.anonKey},body:JSON.stringify({token_hash:tokenHash,type:'recovery'})});
    const body=await response.json().catch(()=>({}));
    if(!response.ok||!body.access_token||!body.refresh_token)throw Error(body.msg||body.message||body.error_description||'تعذر التحقق من رمز الاستعادة؛ لم تتغير كلمة المرور.');
    storage.setItem(SESSION_KEY,JSON.stringify({...body,expires_at:Math.floor(Date.now()/1000)+(body.expires_in||3600)}));
    storage.removeItem(RECOVERY_VERIFIER_KEY);
    return true;
   }
   throw Error('الرابط لا يحتوي رمز استعادة صالحاً.');
  }
  async function updateRecoveredPassword(password){
   const value=String(password||'');if(value.length<8)throw Error('كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف.');
   const result=await api('/auth/v1/user',{method:'PUT',body:JSON.stringify({password:value})});
   if(!result||!result.id)throw Error('لم يؤكد الخادم تحديث كلمة المرور.');
   storage.removeItem(RECOVERY_VERIFIER_KEY);
   return true;
  }
  function secureUuid(){
   const cryptoApi=root.crypto;
   if(!cryptoApi)throw Error('هذا الجهاز لا يوفر مولّد UUID آمناً؛ لم يُنفذ حجز الأرقام');
   if(typeof cryptoApi.randomUUID==='function')return cryptoApi.randomUUID();
   // Android WebView may expose getRandomValues without randomUUID.
   if(typeof cryptoApi.getRandomValues!=='function')throw Error('هذا الجهاز لا يوفر مولّد UUID آمناً؛ لم يُنفذ حجز الأرقام');
   const bytes=new Uint8Array(16);
   cryptoApi.getRandomValues(bytes);
   bytes[6]=(bytes[6]&0x0f)|0x40;
   bytes[8]=(bytes[8]&0x3f)|0x80;
   const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
   return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
  }
  function deviceId(){let id=String(storage.getItem(DEVICE_KEY)||'');if(!UUID.test(id)){id=secureUuid();storage.setItem(DEVICE_KEY,id)}return id}
  async function reserveRabbitIds(prefix,count=50){
   if(!['M','F','B'].includes(prefix))throw Error('نوع ترقيم الأرانب غير صالح');
   if(!Number.isInteger(count)||count<1||count>1000)throw Error('عدد الأرقام المطلوب حجزها يجب أن يكون من 1 إلى 1000');
   const c=config(),blocks=read(ID_BLOCKS_KEY,{}),farmBlocks=blocks[c.farmId]||{};
   const current=farmBlocks[prefix];
   if(current&&Number.isSafeInteger(current.next)&&Number.isSafeInteger(current.last)&&current.next<=current.last)throw Error('يوجد نطاق أرقام '+prefix+' غير مستخدم بعد؛ استهلكه قبل حجز نطاق جديد');
   const id=deviceId(),pendingMap=blocks.__pending&&typeof blocks.__pending==='object'?blocks.__pending:{},pendingKey=c.farmId+':'+prefix;
   let pending=pendingMap[pendingKey];
   if(pending&&(pending.deviceId!==id||pending.count!==count))throw Error('يوجد طلب حجز سابق غير محسوم؛ أعد المحاولة بنفس نوع وعدد الأرقام أولاً');
   if(!pending){
    pending={reservationId:secureUuid(),deviceId:id,count};
    pendingMap[pendingKey]=pending;blocks.__pending=pendingMap;
    storage.setItem(ID_BLOCKS_KEY,JSON.stringify(blocks));
   }
   const reservationId=pending.reservationId;
   const body=await api('/rest/v1/rpc/mazraati_reserve_rabbit_ids',{method:'POST',body:JSON.stringify({p_farm_id:c.farmId,p_prefix:prefix,p_count:count,p_device_id:id,p_reservation_id:reservationId})});
   const first=Number(body?.first_number),last=Number(body?.last_number);
   if(body?.ok!==true||body.prefix!==prefix||!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||first<1||last-first+1!==count)throw Error('استجابة حجز الأرقام غير صالحة؛ لم يُحفظ النطاق');
   farmBlocks[prefix]={next:first,last,reservationId};
   blocks[c.farmId]=farmBlocks;
   delete pendingMap[pendingKey];
   if(Object.keys(pendingMap).length)blocks.__pending=pendingMap;else delete blocks.__pending;
   storage.setItem(ID_BLOCKS_KEY,JSON.stringify(blocks));
   return {prefix,first,last,duplicate:body.duplicate===true};
  }
  function takeReservedRabbitId(prefix){
   if(!['M','F','B'].includes(prefix))throw Error('نوع ترقيم الأرانب غير صالح');
   const farmId=config().farmId,blocks=read(ID_BLOCKS_KEY,{}),farmBlocks=blocks[farmId]||{};
   const block=farmBlocks[prefix];
   if(!block||!Number.isSafeInteger(block.next)||!Number.isSafeInteger(block.last)||block.next>block.last)throw Error('لا توجد أرقام '+prefix+' محجوزة لهذه المزرعة على هذا الجهاز؛ اتصل بالإنترنت واحجز نطاقاً أولاً');
   const number=block.next;
   farmBlocks[prefix]={...block,next:number+1};
   blocks[farmId]=farmBlocks;
   storage.setItem(ID_BLOCKS_KEY,JSON.stringify(blocks));
   return prefix+number;
  }
  function takeReservedRabbitIds(prefix,count=1){
   if(!['M','F','B'].includes(prefix)||!Number.isInteger(count)||count<1||count>1000)throw Error('نوع أو عدد الأرقام المطلوبة غير صالح');
   const farmId=config().farmId,blocks=read(ID_BLOCKS_KEY,{}),farmBlocks=blocks[farmId]||{},block=farmBlocks[prefix];
   if(!block||!Number.isSafeInteger(block.next)||!Number.isSafeInteger(block.last)||block.last-block.next+1<count)throw Error('الأرقام المحجوزة من نوع '+prefix+' غير كافية؛ لم يُنشأ أي سجل');
   const first=block.next,last=first+count-1;
   farmBlocks[prefix]={...block,next:last+1};blocks[farmId]=farmBlocks;
   storage.setItem(ID_BLOCKS_KEY,JSON.stringify(blocks));
   return Array.from({length:count},(_,i)=>prefix+(first+i));
  }
  async function allocateRabbitIds(prefix,count=1){
   const available=reservedRabbitIdCounts()[prefix]||0;
   if(available<count){
    if(available>0)throw Error('تبقى '+available+' أرقام محجوزة من نوع '+prefix+'؛ استخدمها أولاً قبل حجز نطاق جديد');
    await reserveRabbitIds(prefix,Math.max(50,count));
   }
   return takeReservedRabbitIds(prefix,count);
  }
  function reservedRabbitIdCounts(){
   const farmBlocks=read(ID_BLOCKS_KEY,{})[config().farmId]||{};
   return Object.fromEntries(['M','F','B'].map(prefix=>{const b=farmBlocks[prefix];return [prefix,b&&Number.isSafeInteger(b.next)&&Number.isSafeInteger(b.last)&&b.next<=b.last?b.last-b.next+1:0]}));
  }
  function createRabbitSyncId(){return secureUuid()}
  async function ensureLegacyRabbitIdentities(state){
   validateState(state);
   const farmId=config().farmId;if(!UUID.test(farmId||''))throw Error('أكمل إعداد المزرعة المشتركة قبل توحيد هويات السجلات القديمة');
   if(!root.crypto?.subtle?.digest)throw Error('هذا الجهاز لا يدعم إنشاء هوية ثابتة آمنة للسجلات القديمة');
   const seen=new Set(),updates=[];
   for(const rabbit of state.rabbits){
    if(!rabbit||typeof rabbit!=='object'||Array.isArray(rabbit))throw Error('يوجد سجل أرنب غير صالح');
    let id=String(rabbit.syncId||'');
    if(id){if(!UUID.test(id)||seen.has(id.toLowerCase()))throw Error('يوجد معرّف أرنب داخلي غير صالح أو مكرر؛ لم تتغير البيانات');}
    else{
     const rabbitId=String(rabbit.id||'').trim().toUpperCase();if(!rabbitId)throw Error('يوجد أرنب بلا رقم ثابت؛ لم تتغير البيانات');
     const bytes=new TextEncoder().encode('mazraati:'+farmId+':legacy-rabbit:'+rabbitId);
     const digest=new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes));
     digest[6]=(digest[6]&0x0f)|0x50;digest[8]=(digest[8]&0x3f)|0x80;
     const hex=Array.from(digest.slice(0,16),b=>b.toString(16).padStart(2,'0')).join('');
     id=hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20,32);
     if(seen.has(id.toLowerCase()))throw Error('تعارض في هويات الأرانب القديمة؛ لم تتغير البيانات');
     updates.push([rabbit,id]);
    }
    seen.add(id.toLowerCase());
   }
   updates.forEach(([rabbit,id])=>{rabbit.syncId=id});
   return {assigned:updates.length,identity:auditRabbitIdentity(state)};
  }
  function auditRabbitIdentity(state){
   if(!state||!Array.isArray(state.rabbits))throw Error('سجل الأرانب غير صالح');
   const seen=new Set(),duplicates=new Set();let missing=0;
   for(const rabbit of state.rabbits){
    const id=String(rabbit?.syncId||'');
    if(!UUID.test(id)){missing++;continue}
    const key=id.toLowerCase();if(seen.has(key))duplicates.add(key);seen.add(key);
   }
   return {ready:missing===0&&duplicates.size===0,missing,duplicates:[...duplicates]};
  }
  function validateState(state){
   const keys=['rabbits','matings','litters','reminders','alerts','expenses','sales'];
   if(!state||typeof state!=='object'||Array.isArray(state)||keys.some(key=>!Array.isArray(state[key])))throw Error('بنية سجل المزرعة غير صالحة؛ لم تُرسل البيانات');
   const serialized=JSON.stringify(state);
   if(typeof serialized!=='string'||new TextEncoder().encode(serialized).length>1048576)throw Error('حجم سجل المزرعة يتجاوز الحد الآمن (1 ميغابايت)');
   return serialized;
  }
  async function getState(){
   const c=config();const body=await api('/rest/v1/rpc/mazraati_get_shared_state',{method:'POST',body:JSON.stringify({p_farm_id:c.farmId})});
   const revision=Number(body?.revision);
   if(!body||body.farm_id!==c.farmId||!Number.isSafeInteger(revision)||revision<0)throw Error('هوية المزرعة أو رقم إصدار السجل السحابي غير صالح');
   validateState(body.state);
   storage.setItem(REVISION_KEY,String(revision));
   return body;
  }
  function canonicalState(state){
   const parsed=JSON.parse(validateState(state));
   const sort=value=>{
    if(Array.isArray(value))return value.map(sort);
    if(value&&typeof value==='object')return Object.keys(value).sort().reduce((out,key)=>(out[key]=sort(value[key]),out),{});
    return value;
   };
   return JSON.stringify(sort(parsed));
  }
  async function inspectSync(localState){
   const localIdentity=auditRabbitIdentity(localState);
   const remote=await getState();
   const remoteIdentity=auditRabbitIdentity(remote.state);
   const localSerialized=canonicalState(localState);
   const remoteSerialized=canonicalState(remote.state);
   const keys=['rabbits','matings','litters','reminders','alerts','expenses','sales'];
   const counts=state=>Object.fromEntries(keys.map(key=>[key,state[key].length]));
   const localEmpty=keys.every(key=>localState[key].length===0);
   const remoteEmpty=keys.every(key=>remote.state[key].length===0);
   const status=!localIdentity.ready||!remoteIdentity.ready?'identity-required':localSerialized===remoteSerialized?'equal':localEmpty&&!remoteEmpty?'local-empty':remoteEmpty&&!localEmpty?'cloud-empty':'different';
   return {status,revision:remote.revision,localCounts:counts(localState),cloudCounts:counts(remote.state),localIdentity,cloudIdentity:remoteIdentity};
  }
  async function putState(state,expectedRevision,operationId){
   const c=config();if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('رقم إصدار المزامنة غير صالح');
   if(!UUID.test(operationId||''))throw Error('معرّف عملية المزامنة غير صالح');
   const identity=auditRabbitIdentity(state);
   if(!identity.ready)throw Error('هوية الأرانب غير جاهزة للمزامنة: '+identity.missing+' معرّفاً ناقصاً و'+identity.duplicates.length+' معرّفاً مكرراً');
   const serialized=validateState(state);
   const body=await api('/rest/v1/rpc/mazraati_put_shared_state',{method:'POST',body:JSON.stringify({p_farm_id:c.farmId,p_expected_revision:expectedRevision,p_operation_id:operationId,p_state:JSON.parse(serialized)})});
   const revision=Number(body?.revision);
   if(body?.ok&&Number.isSafeInteger(revision)&&revision>=0)storage.setItem(REVISION_KEY,String(revision));
   return body;
  }
  function baseKey(){return BASE_KEY+':'+config().farmId}
  function readBase(){return read(baseKey(),null)}
  function writeBase(state,revision){storage.setItem(baseKey(),JSON.stringify({state:JSON.parse(validateState(state)),revision}))}
  function stableValue(value){if(Array.isArray(value))return value.map(stableValue);if(value&&typeof value==='object')return Object.keys(value).sort().reduce((out,key)=>(out[key]=stableValue(value[key]),out),{});return value}
  function sameValue(a,b){return a===undefined||b===undefined?a===b:JSON.stringify(stableValue(a))===JSON.stringify(stableValue(b))}
  function mergeSnapshots(base,local,remote){
   validateState(base);validateState(local);validateState(remote);
   const identityLocal=auditRabbitIdentity(local),identityRemote=auditRabbitIdentity(remote);
   if(!identityLocal.ready||!identityRemote.ready)return {ok:false,reason:'identity-required',localIdentity:identityLocal,cloudIdentity:identityRemote,conflicts:[]};
   const collections=['rabbits','matings','litters','reminders','alerts','expenses','sales'],merged={},conflicts=[];
   for(const collection of collections){
    const keyOf=item=>collection==='rabbits'?String(item?.syncId||''):String(item?.id||'');
    const maps=[base[collection],local[collection],remote[collection]].map(items=>{
     const map=new Map();for(const item of items){const key=keyOf(item);if(!key||map.has(key))throw Error('معرّف مفقود أو مكرر في '+collection);map.set(key,item)}return map;
    });
    const keys=new Set([...maps[0].keys(),...maps[1].keys(),...maps[2].keys()]),out=[];
    for(const key of keys){
     const [b,l,r]=maps.map(map=>map.get(key));
     const lc=!sameValue(l,b),rc=!sameValue(r,b);
     if(lc&&rc&&!sameValue(l,r)){conflicts.push({collection,key});continue}
     const chosen=lc?l:r;
     if(chosen!==undefined)out.push(chosen);
    }
    out.sort((a,b)=>keyOf(a).localeCompare(keyOf(b)));
    merged[collection]=out;
   }
   return conflicts.length?{ok:false,reason:'conflict',conflicts}:{ok:true,state:merged,conflicts:[]};
  }
  function mergeInitialSnapshots(local,remote){
   validateState(local);validateState(remote);
   const collections=['rabbits','matings','litters','reminders','alerts','expenses','sales'],merged={...local},conflicts=[];
   for(const key of Object.keys({...local,...remote})){
    if(collections.includes(key))continue;
    if(Object.prototype.hasOwnProperty.call(local,key)&&Object.prototype.hasOwnProperty.call(remote,key)&&!sameValue(local[key],remote[key]))conflicts.push({collection:'metadata',key});
    else if(!Object.prototype.hasOwnProperty.call(local,key))merged[key]=remote[key];
   }
   for(const collection of collections){
    const keyOf=item=>collection==='rabbits'?String(item?.syncId||''):String(item?.id||'');
    const mapOf=items=>{const map=new Map();for(const item of items){const key=keyOf(item);if(!key||!item||typeof item!=='object'||Array.isArray(item)||map.has(key))throw Error('معرّف مفقود أو مكرر في '+collection+'؛ أوقفنا الدمج دون كتابة');map.set(key,item)}return map};
    const localMap=mapOf(local[collection]),remoteMap=mapOf(remote[collection]),out=new Map(localMap);
    for(const [key,item] of remoteMap){if(out.has(key)&&!sameValue(out.get(key),item)){conflicts.push({collection,key});continue}out.set(key,item)}
    merged[collection]=[...out.values()].sort((a,b)=>keyOf(a).localeCompare(keyOf(b)));
   }
   if(conflicts.length)return {ok:false,reason:'initial-conflict',conflicts};
   validateState(merged);
   return {ok:true,state:merged,conflicts:[]};
  }
  async function synchronize(localState,operationId,allowFirstTransfer=false){
   validateState(localState);
   const localIdentity=auditRabbitIdentity(localState);
   if(!localIdentity.ready)return {status:'identity-required',localIdentity};
   const remote=await getState(),remoteState=remote.state;
   await ensureLegacyRabbitIdentities(remoteState);
   const baseRecord=readBase();
   const empty=state=>['rabbits','matings','litters','reminders','alerts','expenses','sales'].every(key=>state[key].length===0);
   if(!baseRecord){
    const localEmpty=empty(localState),remoteEmpty=empty(remoteState);
    if(canonicalState(localState)===canonicalState(remoteState)){writeBase(remoteState,remote.revision);return {status:'equal',state:remoteState,revision:remote.revision}}
    if(localEmpty&&!remoteEmpty&&!allowFirstTransfer)return {status:'first-transfer-confirmation-required',direction:'download',revision:remote.revision};
    if(remoteEmpty&&!localEmpty&&!allowFirstTransfer)return {status:'first-transfer-confirmation-required',direction:'upload',revision:remote.revision};
    if(localEmpty&&!remoteEmpty){writeBase(remoteState,remote.revision);return {status:'download',state:remoteState,revision:remote.revision}}
    if(remoteEmpty&&!localEmpty){
     const result=await putState(localState,remote.revision,operationId||secureUuid());
     if(result?.ok){writeBase(localState,Number(result.revision));return {status:'uploaded',state:localState,revision:Number(result.revision)}}
     return {status:'revision-conflict',current:result?.current||null,revision:remote.revision};
    }
    const initial=mergeInitialSnapshots(localState,remoteState);
    if(!initial.ok)return {status:initial.reason,conflicts:initial.conflicts,revision:remote.revision};
    if(!allowFirstTransfer)return {status:'first-reconciliation-confirmation-required',state:initial.state,revision:remote.revision};
    if(canonicalState(initial.state)===canonicalState(remoteState)){
     writeBase(remoteState,remote.revision);
     return {status:canonicalState(initial.state)===canonicalState(localState)?'equal':'download',state:remoteState,revision:remote.revision};
    }
    const result=await putState(initial.state,remote.revision,operationId||secureUuid());
    if(!result?.ok)return {status:'revision-conflict',current:result?.current||null,revision:remote.revision};
    writeBase(initial.state,Number(result.revision));
    return {status:'reconciled',state:initial.state,revision:Number(result.revision)};
   }
   const merged=mergeSnapshots(baseRecord.state,localState,remoteState);
   if(!merged.ok)return {status:merged.reason,conflicts:merged.conflicts||[],localIdentity:merged.localIdentity,cloudIdentity:merged.cloudIdentity,revision:remote.revision};
   if(canonicalState(merged.state)===canonicalState(remoteState)){
    writeBase(remoteState,remote.revision);
    return {status:canonicalState(merged.state)===canonicalState(localState)?'equal':'download',state:merged.state,revision:remote.revision};
   }
   const result=await putState(merged.state,remote.revision,operationId||secureUuid());
   if(!result?.ok)return {status:'revision-conflict',current:result?.current||null,revision:remote.revision};
   writeBase(merged.state,Number(result.revision));
   return {status:'synced',state:merged.state,revision:Number(result.revision)};
  }
  return Object.freeze({saveConfig,signIn,requestPasswordRecovery,acceptRecoveryTokens,updateRecoveredPassword,getState,inspectSync,putState,synchronize,mergeSnapshots,mergeInitialSnapshots,readBase,ensureLegacyRabbitIdentities,clearSession,config,session,createRabbitSyncId,auditRabbitIdentity,reserveRabbitIds,takeReservedRabbitId,takeReservedRabbitIds,allocateRabbitIds,reservedRabbitIdCounts,deviceId,revision:()=>Number(storage.getItem(REVISION_KEY)||0)});
 }
 root.MazraatiSharedSync=Object.freeze({create,CONFIG_KEY,SESSION_KEY,REVISION_KEY});
})(globalThis);
