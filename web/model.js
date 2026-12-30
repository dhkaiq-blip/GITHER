'use strict';
const Model=(()=>{
  const day=(offset=0,base=new Date())=>{
    const d=new Date(base);d.setDate(d.getDate()+offset);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  const left=u=>u.date?Math.round((Date.parse(u.date)-Date.parse(day()))/86400000):Infinity;
  const state=u=>u.disabled?'disabled':u.expired||left(u)<0?'expired':u.online?'online':'active';
  const due=u=>!['disabled','expired'].includes(state(u))&&left(u)<=3;
  const value=n=>Number.isSafeInteger(+n)&&+n>0&&+n<=9999999999;
  const balance=(rows,id)=>rows.reduce((s,r)=>s+(r.uid===id?r.kind==='debt'?r.amount:r.kind==='repay'?-r.amount:0:0),0);
  const cash=r=>['cash','repay'].includes(r.kind)?r.amount:0;
  const sum=(rows,fn)=>rows.reduce((s,r)=>s+fn(r),0);
  function entry(rows,kind,u,amount,note,date=day(),ref=''){
    if(!['cash','debt','repay','expense'].includes(kind)||!value(amount))throw Error('أدخل مبلغاً صحيحاً بالدينار');
    if(kind!=='expense'&&!u)throw Error('اختر مشتركاً');
    if(kind==='repay'&&+amount>balance(rows,u.id))throw Error('المبلغ أكبر من الدين المتبقي');
    return {kind,uid:u?.id||0,amount:+amount,note:note.trim(),date,ref:ref||crypto.randomUUID(),at:new Date().toISOString()};
  }
  function sample(){
    const names=['حيدر','سارة','علي','مصطفى','نور','أحمد','زينب','حسين','مريم','مهدي','بتول','منتظر','زهراء','كرار','فاطمة','يوسف','سيف','ندى','عباس','رنا','باسم','عمر','سلام','حسن'];
    const family=['التميمي','الجبوري','الكعبي','عبد الله','الشمري','العزاوي','الربيعي','الموسوي','اللامي','الدليمي','البياتي'];
    const locations=['المنصور','الكرادة','الجادرية','اليرموك','زيونة','الأعظمية'];
    const plans=[{id:1,name:'Basic • 25 Mbps',price:25000},{id:2,name:'Plus • 50 Mbps',price:35000},{id:3,name:'Max • 100 Mbps',price:55000}];
    const users=Array.from({length:128},(_,i)=>{
      const n=(i*41)%128,plan=plans[(i*7)%3];
      return {id:i+1,user:'demo.'+(101+i),name:names[i%24]+' '+family[(i*7)%11],zone:locations[(i*5)%6],phone:'',
        plan:plan.name,price:plan.price,date:day(n<14?n%4:n<109?4+n%26:-1-n%11),online:n<109&&n%5!==2,disabled:n>=123};
    });
    const rows=[];
    const daily=[5,4,7,9,5,8,10,4,6,8,5,12,7,8,9,4,6,8,11,4,8,5,8,7,11,6,9,6,10,8];
    let index=0;
    daily.forEach((n,d)=>{
      for(let j=0;j<n;j++){
        const u=users[(index++*5)%128];
        rows.unshift(entry(rows,j===4&&d%2?'debt':'cash',u,u.price,'تجديد اشتراك',day(d-29)));
      }
      if(d%3===1||d===29)rows.unshift(entry(rows,'expense',null,15000+5000*(d%5),d%2?'أجور صيانة':'مستلزمات الشبكة',day(d-29)));
    });
    return {users,rows,plans};
  }
  return {day,left,state,due,balance,cash,sum,entry,sample,value};
})();
if(typeof module!=='undefined')module.exports=Model;
