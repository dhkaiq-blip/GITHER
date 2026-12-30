'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const nodeCrypto=require('node:crypto');
const m=require('../web/model.js');
global.CryptoJS=require('../web/core.js');
require('../web/md5.js');
const sas=require('../web/sas.js');
test('Upcoming means today through day three inclusive, active only',()=>{
  for(const x of [-3,-1,0,1,2,3,4,8])assert.equal(m.due({date:m.day(x)}),x>=0&&x<=3);
  for(const v of [{disabled:true},{expired:true}])assert.equal(m.due({date:m.day(1),...v}),false);
  assert.equal(m.due({date:''}),false);
  assert.equal(m.day(3,new Date(2026,11,30)),'2027-01-02');
});
test('Cash and debt are distinct, invalid repayments blocked',()=>{
  const u={id:4},a=[m.entry([],'debt',u,10000,'')];
  a.push(m.entry(a,'repay',u,3000,''),m.entry(a,'expense',null,900,''));
  assert.equal(m.balance(a,4),7000);assert.equal(m.sum(a,m.cash),3000);
  assert.throws(()=>m.entry(a,'repay',u,7001,''));
  for(const n of [-1,0,1.5,NaN])assert.throws(()=>m.entry(a,'cash',u,n,''));
});
test('HTTPS base normalization and unsafe destinations',()=>{
  assert.equal(sas.endpoint('example.org:8443/admin/'),'https://example.org:8443/admin/api/index.php/api/');
  for(const s of ['http://example.org','https://a:b@example.org','file:///bad','https://example.org?q=z','https://example.org/other'])assert.throws(()=>sas.endpoint(s));
});
// Independent round-trip against OpenSSL-compatible SAS4 wire format on synthetic data.
function read(wire){
  const data=Buffer.from(wire,'base64');
  assert.equal(data.subarray(0,8).toString(),'Salted__');
  const blocks=[];let prev=Buffer.alloc(0);
  for(let i=0;i<3;i++){
    prev=nodeCrypto.createHash('md5').update(prev).update('abcdefghijuklmno0123456789012345').update(data.subarray(8,16)).digest();blocks.push(prev);
  }
  const decipher=nodeCrypto.createDecipheriv('aes-256-cbc',Buffer.concat(blocks.slice(0,2)),blocks[2]);
  return JSON.parse(Buffer.concat([decipher.update(data.subarray(16)),decipher.final()]).toString());
}
test('Simulated SAS4 session, pagination, customer creation, quote, explicit activation, logout',async()=>{
  const actions=[];
  const api=sas.client('example.org',async(url,token,wire)=>{
    const path=url.split('/api/').pop(),p=wire?read(wire):null;
    const ok=data=>({status:200,body:JSON.stringify(data)});
    actions.push(path);
    if(path==='login'){
      assert.equal(p.username,'مدير');assert.equal(p.password,'fixture');return ok({status:200,token:'sample'});
    }
    assert.equal(token,'sample');
    if(path==='auth')return ok({client:{id:4,username:'test',site_id:3}});
    if(path==='index/user')return ok({current_page:p.page,last_page:2,total:2,data:[{id:p.page,username:'u'+p.page,online_status:1,enabled:1,profile_details:{name:'P'},password:'omit'}]});
    if(path==='list/profile/4')return ok({data:[{id:7,name:'P'}]});
    if(path==='user'){assert.equal(p.parent_id,4);assert.equal(p.site_id,3);return ok({status:200})}
    if(path==='user/activationData/1')return ok({data:{username:'u1',profile_name:'P',required_amount:'100 IQD'}});
    if(path==='user/activate'){assert.equal(p.transaction_id,'sample-id');assert.equal(p.user_id,'1');return ok({status:200})}
    throw Error('Unexpected request');
  });
  const owner=await api.login('مدير','fixture');
  const list=await api.list();assert.equal(list.length,2);assert.equal(list[0].password,undefined);
  assert.equal((await api.profiles(owner.id))[0].id,7);
  await api.create(owner,{user:'u3',plan:7,password:'test',name:'x'});
  assert.equal((await api.quote(list[0])).price,'100 IQD');
  assert.equal(actions.includes('user/activate'),false);
  await api.activate(list[0],true,'sample-id');
  api.close();await assert.rejects(()=>api.list());
});
test('Rejected login and malformed responses fail closed',async()=>{
  for(const response of [{status:401,body:'{}'},{status:200,body:'<html>'},{status:200,body:'{"status":403}'}]){
    const api=sas.client('example.org',async()=>response);
    await assert.rejects(()=>api.login('test','fixture'));
  }
});
