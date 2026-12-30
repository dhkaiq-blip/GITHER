'use strict';
const $=s=>document.querySelector(s);
const {sample,day,state,due,balance,left,entry,sum,cash}=Model;
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const num=n=>Number(n).toLocaleString('en-US');
const money=n=>`<bdi>${num(n)}</bdi> د.ع`;
const dateLabel=d=>d?new Date(d+'T12:00').toLocaleDateString('ar-IQ-u-nu-latn',{day:'numeric',month:'long'}):'غير محدد';
const today=()=>new Date().toLocaleDateString('ar-IQ-u-nu-latn',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const button=(a,t,i,style='',attrs='')=>`<button type="button" data-act="${a}" class="${style}" ${attrs}>${i?icon(i):''}${t}</button>`;
const small=(a,t,i)=>button(a,'',i,'icon',`aria-label="${t}" title="${t}"`);
const navs={home:['لوحة التحكم','home'],users:['المشتركون','users'],due:['الاشتراكات','calendar'],plans:['الباقات','box'],cash:['الحسابات','wallet'],debt:['الديون','ledger'],report:['التقارير','bars']};
const states={online:'متصل',active:'فعّال',expired:'منتهي',disabled:'موقوف'};
const kinds={cash:'قبض نقدي',repay:'تسديد دين',debt:'دين جديد',expense:'مصروف'};
const palette=['#0baf95','#5c83eb','#f7a43f','#c8d4e3'];
const modal=$('#modal');
const demo=sample();
let users=demo.users,rows=demo.rows,plans=demo.plans,client=null,manager=null,book='',route='home',query='',filter='',page=0,period=7,toastTimer,locked=false;
let stamp=new Date(), session=0;
const native=!!(window.Native||window.chrome?.webview);
const debt=id=>balance(rows,id);
const find=id=>users.find(u=>u.id===+id);
const online=()=>users.filter(u=>state(u)==='online');
const ending=()=>users.filter(due).sort((a,b)=>left(a)-left(b));
const badge=u=>`<span class="badge ${state(u)}">${states[state(u)]}</span>`;
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4500)}
function openBox(title,html,wide=false){
  modal.innerHTML=`<div class="modal-head"><h2 id="modalTitle">${title}</h2>${small('close','إغلاق','close')}</div><div class="inside">${html}<div id="error" role="alert"></div></div>`;
  modal.className=wide?'wide':'';
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function hide(){if(modal.open)modal.close();modal.innerHTML=''}
modal.addEventListener('cancel',e=>{e.preventDefault();if(!locked)hide()});
function render(){
  const profile=manager?esc(manager.name):'حساب تجريبي';
  const current=navs[route];
  $('#app').innerHTML=`<div class="shell">
  <div class="veil" data-act="menu"></div>
  <aside><div class="brand" dir="ltr"><img src="./mark.svg" width="39" alt="">DODE</div>
  <nav><div class="sub">مساحة العمل</div>
  ${Object.entries(navs).map(([k,[t,i]])=>`${k==='cash'?'<div class="sub">الإدارة المالية</div>':''}
     ${button('nav:'+k,t+(k==='due'&&ending().length?`<b>${ending().length}</b>`:''),i,k===route?'on':'')}`).join('')}
  <div class="sub">النظام</div>
  ${button('connect','سيرفر SAS4','server')}${native?'':button('download','تحميل التطبيقات','download')}
  </nav>
  <div class="serverbox"><div><i class="dot"></i>${manager?'جلسة SAS4':'الوضع التجريبي'}</div>
  <span>${manager?esc(new URL(client.base).host):'بيانات وهمية للتجربة فقط'}</span>
  ${button(manager?'logout':'connect',manager?'تسجيل الخروج':'ربط السيرفر',manager?'logout':'server')}</div></aside>
  <div class="work"><header><div class="mobile">${small('menu','القائمة','menu')}<strong>DODE</strong><span class="mode">${manager?'SAS4':'تجريبي'}</span></div>
  <label class="search">${icon('search')}<input id="global" type="search" placeholder="ابحث بالاسم، الهاتف أو اسم المستخدم" aria-label="بحث عن مشترك" value="${esc(query)}"><kbd>/</kbd></label>
  <div class="top-actions">${native?'':button('download','تحميل التطبيق','download','soft install')}
  <div class="alert">${small('nav:due','تنبيهات الانتهاء','bell')}${ending().length?'<i></i>':''}</div>
  <div class="divider"></div>
  ${button('connect',`<span class="avatar">${esc((manager?.name||'ت')[0])}</span><span class="profile">${profile}<small>${manager?'مدير الشبكة':'ربط مع SAS4'}</small></span>${icon('down',15)}`,null,'account')}</div></header>
  <main><div class="hero"><div><h1>${current[0]}</h1><p>${icon('calendar',16)}${today()}</p></div>
  <div class="actions">${manager?small('refresh','تحديث المشتركين','sync'):button('connect','ربط SAS4','server','outline')}
  ${route==='cash'||route==='report'?button('expense','إضافة مصروف','plus','primary'):button('new','إضافة مشترك','add','primary')}</div></div>
  <section id="panel"></section></main></div>
  <div class="bottom">${['home','users','due','cash','menu'].map((x,i)=>button(x==='menu'?'menu':'nav:'+x,['الرئيسية','المشتركون','الاشتراكات','الحسابات','المزيد'][i],navs[x]?.[1]||'menu',x===route?'sel':'')).join('')}</div>
  </div>`;
  panel();
}
function go(key,mode='',q=''){
  hide();route=key;query=q;filter=mode;page=0;render();window.scrollTo(0,0);
}
function kpi(label,value,sub,ic,color,action){
  return button(action,`<span class="tile-icon ${color}">${icon(ic,24)}</span><span class="metric"><span>${label}</span><strong>${value}</strong><small>${sub}</small></span>`,null,'tile card');
}
function metrics(){
  const n=online().length,exp=ending().length,paid=sum(rows.filter(r=>r.date===day()),cash);
  return `<div class="kpis">${kpi('إجمالي المشتركين',num(users.length),users.filter(u=>!['expired','disabled'].includes(state(u))).length+' اشتراك فعّال','users','blue','nav:users')}
  ${kpi('المتصلون الآن',num(n),`${Math.round(100*n/(users.length||1))}% من المشتركين`,'wifi','green','filter:online')}
  ${kpi('تنتهي قريباً',num(exp),'خلال ٣ أيام','clock','orange','nav:due')}
  ${kpi('تحصيل اليوم',`<bdi>${num(paid)}</bdi> <em>د.ع</em>`,'سجل هذا الجهاز','wallet','purple','nav:cash')}</div>`;
}
function chart(){
  const bucket=Array.from({length:period},(_,i)=>day(i+1-period));
  const daily=bucket.map(d=>sum(rows.filter(r=>r.date===d),cash));
  const step=Math.max(1,Math.ceil(Math.max(...daily)/40000))*10000;
  const pts=daily.map((v,i)=>[18+i*500/(period-1),160-v/(4*step)*144]);
  let line=`M ${pts[0].join(' ')}`;
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],mid=(a[0]+b[0])/2;
    line+=` C${mid} ${a[1]},${mid} ${b[1]},${b[0]} ${b[1]}`;
  }
  const labels=bucket.map((d,i)=>period===7?new Date(d+'T12:00').toLocaleDateString('ar-IQ',{weekday:'short'}):(''+Number(d.slice(-2))));
  return `<div class="card chart"><div class="line"><h2>حركة التحصيل</h2><div class="seg">${[7,30].map(n=>button('period:'+n,n===7?'٧ أيام':'٣٠ يوم',null,n===period?'active':'')).join('')}</div></div>
  <div class="total">${money(sum(daily,x=>x))}</div>
  <div class="fig" dir="ltr"><div class="scales">${[4,3,2,1,0].map(i=>`<span>${i?num(step*i/1000)+'k':0}</span>`).join('')}</div>
  <div class="plot"><svg viewBox="0 0 536 175" preserveAspectRatio="none" role="img" aria-label="التحصيل اليومي بالدينار">
  <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#11baa1" stop-opacity=".32"/><stop offset="1" stop-color="#11baa1" stop-opacity=".015"/></linearGradient></defs>
  ${[16,52,88,124,160].map(y=>`<path d="M0 ${y}H536" stroke="#dbe5ef" stroke-dasharray="4 5"/>`).join('')}
  <path d="${line} L518 160H18Z" fill="url(#fill)"/><path d="${line}" fill="none" stroke="#08ad92" stroke-width="3" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
  </svg>${pts.map(([x,y],i)=>`<button class="point ${period===30?'dense':''}" style="left:${100*x/536}%;top:${100*y/175}%" data-act="point:${i}" aria-label="${labels[i]} ${num(daily[i])}"><span>${dateLabel(bucket[i])} · ${money(daily[i])}</span></button>
  ${(period===7||i%5===0||i===29)?`<small style="left:${100*x/536}%">${labels[i]}</small>`:''}`).join('')}</div></div></div>`;
}
function ring(){
  let offset=0;const n=users.length;
  const stats=Object.keys(states).map((k,i)=>{
    const count=users.filter(u=>state(u)===k).length;
    const part=100*count/(n||1); const start=offset;offset+=part;
    return {count,k,part,start,color:palette[i]};
  });
  return `<div class="card ring"><div class="line"><h2>حالة المشتركين</h2>${small('refresh','تحديث البيانات','sync')}</div>
  <div class="ringcontent"><div class="donut"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="51" fill="none" stroke="#f2f5f8" stroke-width="13"/>
  ${stats.map(s=>`<circle cx="60" cy="60" r="51" fill="none" stroke="${s.color}" stroke-width="13" pathLength="100" stroke-dasharray="${Math.max(s.part-Math.min(.8,s.part/3),0)} 100" stroke-dashoffset="${-s.start}" transform="rotate(-90 60 60)"/>`).join('')}</svg><div><strong>${num(n)}</strong><small>مشترك</small></div></div>
  <div class="legend">${stats.map(s=>button('filter:'+s.k,`<i style="background:${s.color}"></i>${s.k==='active'?'فعّال غير متصل':states[s.k]}<b>${num(s.count)}</b>`,null,'')).join('')}</div></div>
  <div class="updated">${icon('clock',14)} آخر تحديث ${stamp.toLocaleTimeString('ar-IQ-u-nu-latn',{hour:'2-digit',minute:'2-digit'})}</div></div>`;
}
function pager(count){
  const total=Math.ceil(count/15);
  return total<2?'':`<div class="pager">${button('prev','السابق',null,'outline',page?'':'disabled')}<b>${page+1} / ${total}</b>${button('next','التالي',null,'outline',page+1<total?'':'disabled')}</div>`;
}
const empty=t=>`<div class="empty">${icon('box',28)}${t}</div>`;
const identity=u=>`<div class="identity"><span class="avatar c${u.id%5}">${esc(u.name.slice(0,1))}</span><div>${esc(u.name)}<small dir="ltr">${esc(u.user)}</small></div></div>`;
function table(list,compact=false){
  const debts=route==='debt';
  const data=compact?list.slice(0,5):list.slice(page*15,page*15+15);
  if(!data.length)return empty('لا توجد نتائج للعرض');
  return `<div class="table"><div class="tr th"><span>المشترك</span><span>الباقة</span><span>الحالة</span><span>${debts?'الدين المتبقي':'انتهاء الاشتراك'}</span><span>الإجراء</span></div>
  ${data.map(u=>`<div class="tr"><button class="plain" data-act="user:${u.id}">${identity(u)}</button><span dir="auto" class="plan">${esc(u.plan)}</span><div>${badge(u)}</div>
  <span class="${debts?'negative':due(u)?'warn':''}">${debts?money(debt(u.id)):left(u)===0?'اليوم':left(u)===1?'غداً':dateLabel(u.date)}</span>
  <div class="row-actions">${button((debts?'repay:':'renew:')+u.id,debts?'تسديد':'تجديد',debts?'money':'sync','tiny')}${small('user:'+u.id,'تفاصيل '+esc(u.user),'more')}</div></div>`).join('')}</div>${compact?'':pager(list.length)}`;
}
const tabs=options=>`<div class="tabs">${Object.entries(options).map(([k,v])=>button('tab:'+k,v,null,k===filter?'picked':'')).join('')}</div>`;
const ledgerRows=()=>rows.filter(r=>!filter||filter===r.kind);
function panel(){
  let html='';
  if(route==='home'){
    html=`${metrics()}<div class="charts">${chart()}${ring()}</div>
    <div class="card listing"><div class="line"><h2>اشتراكات على وشك الانتهاء <em class="tag">${ending().length}</em></h2>${button('nav:due','عرض الكل',null,'link')}</div>${table(ending(),true)}</div>`;
  }else if(['users','due','debt'].includes(route)){
    const list=filtered();
    const totals=route==='debt'?`<div class="notice">مجموع ديون السجل المحلي للمشتركين المعروضين <strong>${money(sum(list,u=>debt(u.id)))}</strong></div>`:'';
    html=totals+`<div class="card listing"><div class="line"><h2>${num(list.length)} مشترك</h2>${button('exportUsers','تصدير CSV','download','outline')}</div>
    <div class="mobile-search"><label class="search">${icon('search')}<input type="search" id="msearch" placeholder="بحث عن مشترك" value="${esc(query)}"></label></div>
    ${route==='debt'?'':tabs(route==='users'?{'':'الكل',...states}:{'':'تنتهي قريباً',expired:'منتهية',disabled:'موقوفة'})}${table(list)}</div>`;
  }else if(route==='plans'){
    const grouped=new Map();
    for(const u of users){const p=grouped.get(u.plan)||{n:0,a:0};p.n++;p.a+=Number(state(u)==='online');grouped.set(u.plan,p)}
    html=`<div class="plan-grid">${[...grouped].map(([k,v])=>`<div class="card plan-box"><span class="tile-icon blue">${icon('box',25)}</span><h2 dir="auto">${esc(k)}</h2>
    <p>${v.n} مشترك · ${v.a} متصل</p>${button('plan:'+encodeURIComponent(k),'عرض المشتركين','users','soft')}</div>`).join('')||empty('لا توجد باقات مستخدمة')}</div>`;
  }else if(route==='cash'){
    const list=ledgerRows();
    html=`<div class="notice">هذا السجل محلي على الجهاز ولا يغيّر رصيد SAS4. ${button('export','تصدير السجل','download','outline')}</div>
      <div class="card listing"><div class="line"><h2>سجل الحركات</h2>${button('nav:users','اختيار مشترك','users','soft')}</div>${tabs({'':'الكل',...kinds})}
      ${list.slice(page*15,page*15+15).map(r=>`<div class="operation"><span class="tile-icon ${cash(r)?'green':'orange'}">${icon(cash(r)?'wallet':'ledger')}</span>
      <div><strong>${kinds[r.kind]} · ${esc(find(r.uid)?.name||r.note||'#'+r.uid)}</strong><small>${esc(r.date)} ${r.uid?' · '+esc(r.note):''}</small></div>
      <b class="${cash(r)?'positive':'negative'}">${money(r.amount)}</b>${small('receipt:'+r.ref,'عرض الوصل','print')}</div>`).join('')||empty('لا توجد حركات مسجّلة')}${pager(list.length)}</div>`;
  }else if(route==='report'){
    const movement=rows.filter(r=>r.date>=day(1-period)&&r.date<=day());
    const profit=sum(movement,cash),spent=sum(movement,r=>r.kind==='expense'?r.amount:0);
    html=`<div class="notice">تقرير السجل المحلي لآخر ${period} يوم ${button('export','تصدير السجل','download','outline')}</div>
      <div class="charts">${chart()}<div class="card padded"><h2>ملخص التدفق النقدي</h2>
      ${details([['التحصيل',money(profit)],['المصاريف',money(spent)],['الصافي',money(profit-spent)],['الديون الجديدة',money(sum(movement,r=>r.kind==='debt'?r.amount:0))],['عدد الحركات',movement.length]])}</div></div>`;
  }
  $('#panel').innerHTML=html;
}
const details=pairs=>`<dl>${pairs.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
function showUser(u){
  const lines=[['الحالة',badge(u)],['الباقة',esc(u.plan)],['تاريخ الانتهاء',esc(u.date||'—')],['الهاتف',esc(u.phone||'—')],['المنطقة',esc(u.zone||'—')],['الدين المحلي',money(debt(u.id))]];
  if(client)lines.push(['رصيد SAS4',esc(u.balance)],['الاستهلاك',esc(u.usage)],['آخر اتصال',esc(u.last)]);
  let digits=u.phone.replace(/\D/g,'').replace(/^00/,'').replace(/^07/,'9647');
  const msg=`مرحباً ${u.name}، موعد انتهاء اشتراك ${u.plan} هو ${u.date||'غير محدد'}.`;
  openBox('تفاصيل المشترك',`${identity(u)}${details(lines)}<div class="grid">
    ${button('renew:'+u.id,'تجديد الاشتراك','sync','primary')}${button('cash:'+u.id,'قبض نقدي','money','outline')}
    ${button('debt:'+u.id,'إضافة دين','ledger','outline')}${debt(u.id)?button('repay:'+u.id,'تسديد دين','check','outline'):''}
    ${/^\d{9,15}$/.test(digits)?`<a class="btn soft" href="https://wa.me/${digits}?text=${encodeURIComponent(msg)}" target="_blank" rel="noreferrer">مسودة واتساب</a>`:''}</div>`);
}
const field=(label,name,type='text',rest='')=>`<label class="field">${label}<input type="${type}" name="${name}" maxlength="120" ${rest}></label>`;
const submit=t=>`<button class="primary submit" type="submit">${t}</button>`;
function connect(){
  if(client){
    openBox('اتصال SAS4',details([['الخادم',esc(new URL(client.base).host)],['المدير',esc(manager.name)],['رصيد المدير',esc(manager.balance)],['المشتركون',users.length]])+button('refresh','تحديث المشتركين','sync','primary full')+button('logout','تسجيل الخروج','logout','outline full'));
    return;
  }
  openBox('ربط سيرفر SAS4',`<form data-task="login" autocomplete="off">
  <p>أدخل عنوان لوحة الإدارة الخاصة بك. يرسل التطبيق الطلبات مباشرة إلى السيرفر الذي تختاره.</p>
  ${field('رابط السيرفر','url','text','inputmode="url" dir="ltr" placeholder="https://radius.example.com" required')}
  ${field('اسم المدير','username','text','dir="ltr" required autocapitalize="off" spellcheck="false"')}
  ${field('كلمة المرور','password','password','dir="ltr" autocomplete="off" required')}
  <p class="note">${icon('lock',18)}يلزم HTTPS. بيانات الجلسة تبقى في الذاكرة حتى الخروج أو إغلاق التطبيق.</p>
  ${native?'':'<p>إذا منع السيرفر اتصال المتصفح عبر CORS، استخدم نسخة ويندوز أو أندرويد.</p>'}
  ${submit('اتصال وعرض المشتركين')}</form>`);
}
function download(){
  openBox('تحميل DODE',`<p>الإصدار 1.0.0 · الواجهة العربية وربط SAS4 مباشرة من جهازك.</p>
  <a href="./DODE-Android.apk" download class="btn primary full">${icon('phone')} أندرويد · APK</a>
  <p>أندرويد 10 أو أحدث. حزمة موقعة للتثبيت المباشر.</p>
  <a href="./DODE-Windows.zip" download class="btn primary full">${icon('desktop')} ويندوز 64 بت · ZIP</a>
  <p>فك الضغط وافتح DODE.exe بوجود WebView2. ملف ويندوز غير موقّع بشهادة ناشر.</p>
  <a href="https://github.com/dhkaiq-blip/GITHER" target="_blank" rel="noopener" class="btn outline full">المشروع على GitHub</a>`);
}
async function newUser(){
  const options=client?await client.profiles(manager.id):plans;
  if(!options.length)throw Error('لا توجد باقات متاحة للإضافة');
  openBox('إضافة مشترك',`<form data-task="new" autocomplete="off">
  <div class="grid">${field('الاسم الكامل','name','text','required')}${field('اسم المستخدم','user','text','dir="ltr" required autocapitalize="off"')}
  ${field('رقم الهاتف','phone','tel','dir="ltr"')}${field('المنطقة','zone')}</div>
  <label class="field">الباقة<select name="plan" required>${options.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
  ${client?field('كلمة مرور الاشتراك','password','password','required autocomplete="new-password"')+`<label class="consent"><input type="checkbox" required>إنشاء مشترك حقيقي على ${esc(new URL(client.base).host)} بدون تفعيل مدفوع</label>`:
    field('تاريخ الانتهاء','date','date',`required value="${day(30)}"`)}
  ${submit(client?'إنشاء على SAS4':'إضافة للتجربة')}</form>`);
}
function operation(kind,u){
  const isRenew=kind==='renew';
  openBox(isRenew?'تجديد تجريبي':kinds[kind],`<form data-task="entry" data-id="${u?.id||0}" data-kind="${kind}">
  ${u?identity(u):''}${field('المبلغ بالدينار العراقي','amount','number',`min="1" max="9999999999" required inputmode="numeric" value="${isRenew?u.price:kind==='repay'?debt(u.id):''}"`)}
  ${isRenew?'<label class="field">طريقة الدفع<select name="method"><option value="cash">نقداً</option><option value="debt">آجل</option></select></label>':''}
  ${field('البيان','note','text',isRenew?'value="تجديد 30 يوماً"':kind==='expense'?'required':'')}
  <p class="note">${isRenew?'تمديد ٣٠ يوماً في البيانات التجريبية.':client?'تُحفظ الحركة في سجل هذا الجهاز فقط، بدون تعديل رصيد السيرفر.':'بيانات تجريبية تزول عند إغلاق الصفحة.'}</p>${submit('حفظ وعرض الوصل')}</form>`);
}
async function renew(u){
  if(!client)return operation('renew',u);
  const q=await client.quote(u);
  openBox('تأكيد تفعيل SAS4',`<form data-task="activate" data-id="${u.id}" data-ref="${crypto.randomUUID()}">${identity(u)}
  ${details([['السيرفر',esc(new URL(client.base).host)],['الباقة',esc(q.plan)],['المدة',esc(q.duration)],['رصيد المدير',esc(q.balance)],['المبلغ المطلوب',esc(q.price)]])}
  <label class="field">حالة التحصيل في SAS4<select name="mode"><option value="paid">تم استلام المبلغ</option><option value="unpaid">لم يُستلم المبلغ</option></select></label>
  <p>يصدر SAS4 الفاتورة. سجّل المقبوضات المحلية بشكل منفصل إذا احتجت.</p>
  <label class="consent"><input type="checkbox" required>أوافق على تفعيل حقيقي وخصم ${esc(q.price)} من رصيد المدير لهذا المشترك</label>${submit('تأكيد التفعيل المدفوع')}</form>`);
}
function receipt(r){
  const u=find(r.uid);
  const body=`<div class="slip"><h2>DODE</h2><p>${!client?'نموذج تجريبي · ':''}وصل محلي · ${kinds[r.kind]}</p>
    ${details([['رقم الوصل',esc(r.ref.slice(0,8).toUpperCase())],['التاريخ',esc(r.date)],...(r.uid?[['المشترك',esc(u?.name||r.uid)],['الحساب',esc(u?.user||'—')]]:[]),['البيان',esc(r.note||'—')],['المبلغ',money(r.amount)]])}</div>`;
  $('#print').innerHTML=body;
  openBox('وصل الحركة',body+button('print','طباعة أو حفظ PDF','print','primary full'));
}
function exportCsv(list,isUsers){
  const data=isUsers?[['الاسم','الحساب','الهاتف','الباقة','الانتهاء','الحالة','الدين المحلي'],...list.map(u=>[u.name,u.user,u.phone,u.plan,u.date,states[state(u)],debt(u.id)])]:
    [['التاريخ','الرقم','الحركة','الحساب','المبلغ','البيان'],...list.map(r=>[r.date,r.ref,kinds[r.kind],find(r.uid)?.user||r.uid,r.amount,r.note])];
  const csv='\uFEFF'+data.map(line=>line.map(x=>'"'+String(x).replace(/^(\s*[=+\-@\t\r])/,"'$1").replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const file=`DODE-${isUsers?'users':'ledger'}-${day()}.csv`;
  if(window.Native)return window.Native.save(file,csv);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=file;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function filtered(){
  return (route==='due'&&!filter?ending():users).filter(u=>(route!=='debt'||debt(u.id)>0)&&(!filter||state(u)===filter)
      &&[u.name,u.phone,u.user,u.zone,u.plan].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
}
function logout(){
  client?.close();client=null;manager=null;book='';session++;
  users=demo.users;rows=demo.rows;plans=demo.plans;stamp=new Date();$('#print').innerHTML='';go('home');
}
async function refresh(){
  if(!client){stamp=new Date();render();return toast('يعرض التطبيق بيانات تجريبية. اربط SAS4 لجلب بياناتك.')}
  const v=session;
  const list=await client.list();
  if(session!==v)return;
  users=list;stamp=new Date();hide();page=0;render();toast('تم تحديث قائمة المشتركين');
}
async function execute(form){
  const f=Object.fromEntries(new FormData(form));
  const id=form.dataset.id,u=find(id);
  switch(form.dataset.task){
    case 'login':{
      const api=SAS.client(f.url);
      const owner=await api.login(f.username.trim(),f.password);
      form.elements.password.value='';
      const list=await api.list((n,total)=>{form.querySelector('button').textContent=`جلب المشتركين ${n} / ${total}`});
      const key='dode:1:'+api.base+owner.id;
      const journal=JSON.parse(localStorage.getItem(key)||'[]');
      if(!Array.isArray(journal))throw Error('تعذّر فتح السجل المحلي');
      book=key;client=api;manager=owner;users=list;rows=journal;session++;stamp=new Date();
      $('#print').innerHTML='';go('home');toast('تم الاتصال بـ SAS4');break;
    }
    case 'new':{
      for(const k of ['user','name','phone','zone'])f[k]=f[k].trim();
      if(!f.name||!f.user)throw Error('أكمل الاسم واسم المستخدم');
      if(users.some(x=>x.user.toLowerCase()===f.user.toLowerCase()))throw Error('اسم المستخدم موجود');
      if(client){
        await client.create(manager,f);hide();
        try{await refresh();toast('تم إنشاء المشترك')}catch{toast('تم الإنشاء، حدّث القائمة لعرض المشترك')}
      }else{
        const p=plans.find(x=>x.id===+f.plan);
        users.unshift({...f,id:Math.max(...users.map(x=>x.id))+1,plan:p.name,price:p.price,online:false});
        go('users');toast('تمت الإضافة التجريبية');
      }break;
    }
    case 'entry':{
      const kind=form.dataset.kind;
      const r=entry(rows,kind==='renew'?f.method:kind,u,f.amount,f.note);
      if(client){
        const latest=JSON.parse(localStorage.getItem(book)||'[]');
        if(JSON.stringify(latest)!==JSON.stringify(rows)){rows=latest;render();throw Error('تغيّر السجل في نافذة أخرى. راجع المبلغ مجدداً.')}
        localStorage.setItem(book,JSON.stringify([r,...rows]));
      }
      if(kind==='renew'){u.date=day(30,left(u)>0?new Date(u.date+'T12:00'):new Date());u.expired=false;u.disabled=false}
      rows.unshift(r);render();receipt(r);break;
    }
    case 'activate':{
      try{await client.activate(u,f.mode==='paid',form.dataset.ref)}
      catch{openBox('لم يصل تأكيد التفعيل',`<p>راجع سجل SAS4 قبل أي محاولة أخرى لتجنب تكرار الخصم.</p><p dir="ltr">${esc(form.dataset.ref)}</p>${button('refresh','تحديث البيانات','sync','outline')}`);return}
      hide();
      try{await refresh();toast('أكّد SAS4 نجاح التفعيل')}catch{toast('نجح التفعيل. حدّث القائمة ولا تكرر الخصم')}
      break;
    }
  }
}
async function act(action,btn){
  const [a,arg]=action.split(':');
  switch(a){
    case 'menu':$('.shell').classList.toggle('opened');break;
    case 'nav':go(arg);break;
    case 'filter':go('users',arg);break;
    case 'tab':filter=arg;page=0;panel();break;
    case 'period':period=+arg;panel();break;
    case 'point':btn.focus();break;
    case 'plan':go('users','',decodeURIComponent(arg));break;
    case 'prev':page--;panel();window.scrollTo(0,0);break;
    case 'next':page++;panel();window.scrollTo(0,0);break;
    case 'user':showUser(find(arg));break;
    case 'close':hide();break;
    case 'logout':logout();break;
    case 'new':await newUser();break;
    case 'renew':await renew(find(arg));break;
    case 'expense':case 'cash':case 'debt':case 'repay':operation(a,find(arg));break;
    case 'receipt':receipt(rows.find(r=>r.ref===arg));break;
    case 'print':window.Native?window.Native.printPage():window.print();break;
    case 'connect':connect();break;
    case 'refresh':await refresh();break;
    case 'download':download();break;
    case 'export':exportCsv(rows,false);break;
    case 'exportUsers':exportCsv(filtered(),true);break;
  }
}
async function run(task,btn){
  if(locked)return;
  locked=true;
  const before=btn?.innerHTML;
  if($('#error'))$('#error').textContent='';
  const tid=setTimeout(()=>{if(btn?.isConnected){btn.disabled=true;btn.textContent='جارٍ الاتصال…'}},250);
  try{await task()}
  catch(e){
    const msg=e.name==='TypeError'?'تحقق من عنوان السيرفر وإعدادات الاتصال':e.message||'تعذّر إتمام العملية';
    if(modal.open&&$('#error'))$('#error').textContent=msg;else toast(msg);
  }finally{
    clearTimeout(tid);locked=false;
    if(btn?.isConnected&&btn.disabled){btn.disabled=false;btn.innerHTML=before}
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  if(b&&!b.disabled)run(()=>act(b.dataset.act,b),b);
});
document.addEventListener('submit',e=>{e.preventDefault();run(()=>execute(e.target),e.target.querySelector('button[type=submit]'))});
document.addEventListener('input',e=>{
  if(!['global','msearch'].includes(e.target.id)||locked)return;
  const value=e.target.value;
  if(!['users','due','debt'].includes(route)){go('users','',value);$('#global').focus()}
  else{
    query=value;page=0;
    const old=$('.mobile-search'),caret=e.target.selectionStart;
    panel();$('#global').value=value;
    if(e.target.id==='msearch'){
      if(old) $('.mobile-search').replaceWith(old);
      $('#msearch').focus({preventScroll:true});$('#msearch').setSelectionRange(caret,caret);
    }
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!modal.open&&document.activeElement.tagName!=='INPUT'){e.preventDefault();$('#global').focus()}
  if(e.key==='Escape')$('.shell').classList.remove('opened');
});
window.goBack=()=>{
  if(locked)return true;
  if(modal.open){hide();return true}
  if($('.shell').classList.contains('opened')){$('.shell').classList.remove('opened');return true}
  if(route!=='home'){go('home');return true}
  if(client){logout();return true}
  return false;
};
window.addEventListener('pagehide',()=>{if(client)logout()});
render();
