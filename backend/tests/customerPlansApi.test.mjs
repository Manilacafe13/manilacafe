import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import {randomUUID} from 'node:crypto';
import mongoose from 'mongoose';
import Inquiry from '../models/customerPlanInquiry.js';
import Users from '../models/userModel.js';
import router from '../routes/customerPlanRoute.js';

// Exercise the real Express route and real JWT/role middleware, with an in-memory
// model stub. No production database, real customer, mail or payment is used.
test('HTTP contract: Business submissions, paused subscriptions, protected inbox and optimistic save',async()=>{
  const admin='aaaaaaaaaaaaaaaaaaaaaaaa', customer='bbbbbbbbbbbbbbbbbbbbbbbb';
  const secret='isolated-plan-test-only-'+randomUUID();
  const prior=process.env.JWT_SECRET;process.env.JWT_SECRET=secret;
  const rows=[];
  const from=filter=>rows.filter(r=>Object.entries(filter||{}).every(([k,v])=>k==='updatedAt'?String(r[k])===String(v):String(r[k])===String(v)));
  const query=(data)=>({select(){return this},sort(){return this},skip(n){data=data.slice(n);return this},limit(n){data=data.slice(0,n);return this},lean:async()=>data});
  const originals={init:Inquiry.init,create:Inquiry.create,find:Inquiry.find,countDocuments:Inquiry.countDocuments,aggregate:Inquiry.aggregate,findOneAndUpdate:Inquiry.findOneAndUpdate,findById:Users.findById};
  Inquiry.init=async()=>{};
  Inquiry.create=async(fields)=>{
    if(rows.some(r=>r.requestId===fields.requestId))throw Object.assign(new Error('duplicate'),{code:11000});
    const item={...fields,_id:new mongoose.Types.ObjectId().toString(),status:'new',offer:'',createdAt:new Date(),updatedAt:new Date()};rows.push(item);return item;
  };
  Inquiry.find=filter=>query(from(filter));
  Inquiry.countDocuments=async filter=>from(filter).length;
  Inquiry.aggregate=async pipeline=>Object.entries(from(pipeline[0].$match).reduce((o,r)=>(o[r.status]=(o[r.status]||0)+1,o),{})).map(([_id,count])=>({_id,count}));
  Inquiry.findOneAndUpdate=(filter,update)=>{
    const row=from(filter)[0];
    if(row){Object.assign(row,update.$set);for(const k of Object.keys(update.$unset||{}))delete row[k];row.updatedAt=new Date(row.updatedAt.getTime()+1000)}
    return query(row||null);
  };
  Users.findById=id=>({select:async()=>({_id:id,role:id===admin?'admin':'user'})});
  const app=express();app.use(express.json());app.use('/api/customer-plans',router);
  const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))});
  const base='http://127.0.0.1:'+server.address().port+'/api/customer-plans';
  const token=id=>jwt.sign({id,role:'admin'},secret);
  async function req(path,method='GET',body,auth){
    const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {status:r.status,data:await r.json()};
  }
  try{
    const sub={kind:'subscription',requestId:randomUUID(),name:'Testperson',email:'test@example.invalid',frequency:'weekly',selection:'mixed',fulfillment:'pickup',people:'1',acknowledged:true};
    assert.equal((await req('/inquiries','POST',sub)).status,403);assert.equal(rows.length,0);
    // Legacy rows are retained but must not be surfaced or modified by Business.
    const legacy=await Inquiry.create(sub);
    const body={...sub,requestId:randomUUID(),kind:'business',company:'Test AB',businessType:'office',notes:'Kontorsfika',status:'accepted'};
    assert.equal((await req('/inquiries','POST',body)).status,201);
    assert.equal((await req('/inquiries','POST',body)).data.success,true);assert.equal(rows.length,2);assert.equal(rows[1].status,'new');
    assert.equal((await req('/inquiries','POST',{...body,requestId:randomUUID(),email:'broken'})).status,400);
    assert.equal((await req('/admin')).status,401);
    assert.equal((await req('/admin','GET',null,token(customer))).status,403);
    const list=await req('/admin','GET',null,token(admin));assert.equal(list.data.total,1);assert.equal(list.data.counts.new,1);assert.equal(list.data.items[0].kind,'business');
    assert.equal((await req('/admin/count','GET',null,token(admin))).data.count,1);
    assert.equal((await req('/admin?kind=subscription','GET',null,token(admin))).status,400);
    assert.equal((await req('/admin/'+legacy._id,'PATCH',{status:'closed',expectedUpdatedAt:legacy.updatedAt},token(admin))).status,409);assert.equal(legacy.status,'new');
    const item=list.data.items[0],update={status:'offered',offer:'100 kr, förslag ej debiterat',expectedUpdatedAt:item.updatedAt};
    assert.equal((await req('/admin/'+item._id,'PATCH',update,token(customer))).status,403);
    assert.equal((await req('/admin/'+item._id,'PATCH',update,token(admin))).data.item.status,'offered');
    assert.equal((await req('/admin/'+item._id,'PATCH',update,token(admin))).status,409);
  } finally{
    await new Promise(resolve=>server.close(resolve));
    for(const [k,v] of Object.entries(originals))if(k==='findById')Users[k]=v;else Inquiry[k]=v;
    if(prior===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=prior;
  }
});
