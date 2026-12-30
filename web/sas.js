'use strict';
// SAS4 admin API. Only the request envelope follows the vendor's legacy format.
// The published interoperability constant is not a secret. Always require HTTPS.
const SAS=(()=>{
  const apiPath='/admin/api/index.php/api/';
  const allowed=/^(login|auth|index\/user|index\/online|user|user\/activationData\/[1-9]\d*|user\/activate|list\/profile\/[1-9]\d*)$/;
  const pending=new Map();
  let next=0;
  function endpoint(input){
    const s=input.trim();
    if(!s || /[\\\s]/.test(s)) throw Error('أدخل عنوان سيرفر SAS4');
    const url=new URL(s.includes('://')?s:'https://'+s);
    if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||
       !['','/admin',apiPath.slice(0,-1)].includes(url.pathname.replace(/\/+$/,'')))
      throw Error('استخدم رابط HTTPS للسيرفر أو لوحة /admin بدون معلمات');
    return url.origin+apiPath;
  }
  function bytes(w){
    return new Uint8Array(Array.from({length:w.sigBytes},(_,i)=>w.words[i>>>2]>>>(24-8*(i%4))&255));
  }
  async function envelope(body){
    const lib=CryptoJS.lib.WordArray;
    const salt=lib.random(8);
    const pass=CryptoJS.enc.Utf8.parse('abcdefghijuklmno0123456789012345');
    let prev=lib.create(),buf=lib.create();
    while(buf.sigBytes<48){
      prev=CryptoJS.MD5(prev.clone().concat(pass).concat(salt));
      buf.concat(prev);
    }
    const key=await crypto.subtle.importKey('raw',bytes(buf).slice(0,32),'AES-CBC',false,['encrypt']);
    const raw=new TextEncoder().encode(JSON.stringify(body));
    const cipher=await crypto.subtle.encrypt({name:'AES-CBC',iv:bytes(buf).slice(32)},key,raw);
    return btoa(String.fromCharCode(...new TextEncoder().encode('Salted__'),...bytes(salt),...new Uint8Array(cipher)));
  }
  function dispatch(packet){
    const q=pending.get(packet.id);
    if(q){pending.delete(packet.id);clearTimeout(q.timer);q.resolve(packet)}
  }
  if(typeof window!=='undefined'){
    window.dodeResponse=dispatch;
    window.chrome?.webview?.addEventListener('message',e=>dispatch(e.data));
  }
  async function transport(url,token,payload){
    if(window.Native || window.chrome?.webview){
      return new Promise((resolve,reject)=>{
        const id=++next;
        const timer=setTimeout(()=>{pending.delete(id);reject(Error('انتهت مهلة الاتصال'))},35000);
        pending.set(id,{resolve,timer});
        const packet={id,url,token,payload};
        if(window.Native) window.Native.request(JSON.stringify(packet));
        else window.chrome.webview.postMessage(packet);
      });
    }
    const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),30000);
    try{
      const r=await fetch(url,{method:payload?'POST':'GET',mode:'cors',redirect:'error',credentials:'omit',cache:'no-store',
        referrerPolicy:'no-referrer',headers:{Accept:'application/json',...(payload?{'Content-Type':'application/json'}:{}),
        ...(token?{Authorization:'Bearer '+token}:{})},body:payload?JSON.stringify({payload}):undefined,signal:abort.signal});
      return {status:r.status,body:await r.text()};
    }catch{throw Error('تعذّر الاتصال. تحقق من HTTPS وسماح السيرفر للمتصفح بـ CORS، أو استخدم نسخة التطبيق.')}
    finally{clearTimeout(timeout)}
  }
  function client(input,send=transport){
    const base=endpoint(input);
    let token='';
    async function request(route,data){
      if(!allowed.test(route)||(!token&&route!=='login'))throw Error('سجّل الدخول إلى SAS4');
      const response=await send(base+route,token,data?await envelope(data):'');
      if(!response.status)throw Error('تعذّر الاتصال الآمن بالسيرفر. تحقق من العنوان والشهادة والشبكة.');
      let result;
      try{result=JSON.parse(response.body)}catch{result=null}
      const status=Number(result?.status??response.status);
      if([401,403].includes(status)||[401,403].includes(response.status))throw Error('بيانات الدخول أو صلاحيات الحساب غير كافية. تحقق من الجلسة.');
      if(!result || response.status<200 || response.status>=300 || !(status>=200&&status<300))
        throw Error('لم يؤكد SAS4 نجاح العملية. راجع السيرفر والصلاحيات قبل إعادة المحاولة.');
      return result;
    }
    async function login(username,password){
      token='';
      const auth=await request('login',{username,password,language:'ar'});
      if(!auth.token||typeof auth.token!=='string'||/\s/.test(auth.token))throw Error('لم يستلم التطبيق رمز جلسة صالحاً');
      token=auth.token;
      const {client:c}=await request('auth');
      if(!Number.isSafeInteger(+c?.id)||+c.id<1)throw Error('تعذّر تحديد حساب المدير');
      return {id:+c.id,site:+c.site_id||0,name:String(c.username||username),balance:String(c.balance??'—')};
    }
    async function list(progress=()=>{}){
      const rows=new Map();
      let pages=1;
      for(let page=1;page<=pages;page++){
        const res=await request('index/user',{page,count:100,sortBy:'id',direction:'asc',search:'',
          columns:['id','username','firstname','lastname','phone','city','address','expiration','name','balance','used_traffic','last_online']});
        pages=Math.max(1,Number(res.last_page||1));
        if(!Array.isArray(res.data)||!Number.isInteger(pages)||pages>2000||Number(res.current_page||page)!==page)
          throw Error('قائمة المشتركين غير مكتملة');
        for(const u of res.data){
          if(!Number.isSafeInteger(+u.id)||+u.id<=0||!u.username)throw Error('بيانات المشترك غير مكتملة');
          const name=[u.firstname,u.lastname].filter(Boolean).join(' ').trim()||u.username;
          rows.set(+u.id,{id:+u.id,user:String(u.username),name:String(name),phone:String(u.phone||''),zone:String(u.city||u.address||''),
            plan:String(u.profile_details?.name||u.name||'بدون باقة'),date:String(u.expiration||'').slice(0,10),
            online:+u.online_status>0,disabled:+u.enabled===0,expired:u.status?.status===false||u.status?.status===0,
            balance:String(u.balance??'—'),usage:String(u.used_traffic??'—'),last:String(u.last_online||'—')});
        }
        progress(page,pages);
        if(page===pages && res.total!=null && +res.total!==rows.size)throw Error('تغيّرت القائمة أثناء التحميل، حدّثها مجدداً');
      }
      return [...rows.values()];
    }
    async function profiles(id){
      const r=await request('list/profile/'+id);
      return r.data.filter(p=>Number.isInteger(+p.id)&&+p.id>0).map(p=>({id:+p.id,name:String(p.name)}));
    }
    async function create(c,u){
      const r=await request('user',{username:u.user,enabled:1,password:u.password,confirm_password:u.password,
        profile_id:+u.plan,parent_id:c.id,site_id:c.site,firstname:u.name,lastname:'',phone:u.phone,city:u.zone,
        simultaneous_sessions:1,user_type:'0',mac_auth:0,auto_renew:0});
      if(+r.status!==200)throw Error('تحقق من حالة الإنشاء على السيرفر قبل التكرار');
    }
    async function quote(u){
      const {data:d}=await request('user/activationData/'+u.id);
      if(d?.username!==u.user || d.required_amount==null || d.profile_name==null)throw Error('تعذّر التحقق من سعر التفعيل وهوية المشترك');
      return {price:String(d.required_amount),plan:String(d.profile_name),balance:String(d.manager_balance),duration:String(d.profile_duration||'')};
    }
    async function activate(u,paid,id){
      const r=await request('user/activate',{method:'credit',pin:'',user_id:String(u.id),money_collected:paid,
          comments:'DODE',issue_invoice:true,transaction_id:id});
      if(+r.status!==200)throw Error('تحقق من العملية داخل SAS4 قبل التكرار');
    }
    return {base,login,list,profiles,create,quote,activate,close:()=>{token=''}};
  }
  return {client,endpoint,envelope};
})();
if(typeof module!=='undefined')module.exports=SAS;
