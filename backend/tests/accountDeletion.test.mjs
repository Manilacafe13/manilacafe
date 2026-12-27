import test from 'node:test';
import assert from 'node:assert/strict';
import {requestAccountDeletion} from '../services/accountDeletion.js';
const owner='a12345678901234567890123',now=new Date('2026-12-27T12:00:00Z');
const fake=()=>{
 let row=null,calls=0;
 const users={findOne:q=>{assert.deepEqual(q,{_id:owner,role:{$ne:'admin'}});return {select:()=>({lean:async()=>({_id:owner,email:'customer@example.invalid',password:'hash'})})};}};
 const requests={findOneAndUpdate:(q,u,o)=>{calls++;assert.deepEqual(q,{_id:owner});assert.deepEqual(o,{upsert:true,new:true});assert.deepEqual(u,{$setOnInsert:{email:'customer@example.invalid',requestedAt:now}});return {lean:async()=>row??=(u.$setOnInsert)};}};
 return {users,requests,compare:async(p,h)=>p==='correct'&&h==='hash',now,calls:()=>calls};
};
test('request requires owner credentials and never accepts arbitrary contact data',async()=>{
 const options=fake();
 await assert.rejects(requestAccountDeletion(owner,'wrong',options),{status:403});
 await assert.rejects(requestAccountDeletion('invalid','correct',options),{status:401});
 await assert.rejects(requestAccountDeletion(owner,{},options),{status:400});
 assert.equal(options.calls(),0);
 const a=await requestAccountDeletion(owner,'correct',options),b=await requestAccountDeletion(owner,'correct',options);
 assert.deepEqual(a,{email:'customer@example.invalid',requestedAt:now});
 assert.deepEqual(a,b);
});
test('admin and missing accounts cannot create a customer deletion request',async()=>{
 const options=fake();options.users.findOne=()=>({select:()=>({lean:async()=>null})});
 await assert.rejects(requestAccountDeletion(owner,'correct',options),{status:403});
 assert.equal(options.calls(),0);
});

test('HTTP deletion route requires customer JWT/password; only verified admin can read the queue',async()=>{
 const express=(await import('express')).default,jwt=(await import('jsonwebtoken')).default;
 const userRouter=(await import('../routes/userRoute.js')).default,adminRouter=(await import('../routes/adminRoute.js')).default;
 const User=(await import('../models/userModel.js')).default,Requests=(await import('../models/accountDeletionModel.js')).default;
 const bcrypt=(await import('bcrypt')).default,admin='b12345678901234567890123',password='fixture-password';
 const hash=await bcrypt.hash(password,4),secret='isolated-fixture-key',before=process.env.JWT_SECRET;
 process.env.JWT_SECRET=secret;
 const original={findOne:User.findOne,findById:User.findById,findOneAndUpdate:Requests.findOneAndUpdate,find:Requests.find,countDocuments:Requests.countDocuments};
 const rows=[];
 const query=data=>({select(){return this},sort(){return this},limit(){return this},lean:async()=>data});
 User.findOne=q=>query(q._id===owner?{_id:owner,email:'customer@example.invalid',password:hash}:null);
 User.findById=id=>({select:async()=>({_id:id,role:id===admin?'admin':'user'})});
 Requests.findOneAndUpdate=(q,u)=>{let r=rows.find(x=>x._id===q._id);if(!r){r={_id:q._id,...u.$setOnInsert};rows.push(r);}return query(r);};
 Requests.find=()=>query(rows);
 Requests.countDocuments=async()=>rows.length;
 const app=express();app.use(express.json());app.use('/user',userRouter);app.use('/admin',adminRouter);
 const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
 const request=async(path,id,body)=>{const r=await fetch('http://127.0.0.1:'+server.address().port+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(id?{Authorization:'Bearer '+jwt.sign({id,role:'admin'},secret)}:{})},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};};
 try{
  assert.equal((await request('/user/account-deletion',null,{password})).status,401);
  assert.equal((await request('/user/account-deletion',owner,{password:'wrong'})).status,403);
  assert.equal((await request('/user/account-deletion',admin,{password})).status,403);
  assert.equal((await request('/user/account-deletion',owner,{password,userId:admin,email:'evil@example.invalid'})).status,202);
  assert.equal((await request('/user/account-deletion',owner,{password})).status,202);
  assert.equal(rows.length,1);
  assert.equal((await request('/admin/account-deletions',owner)).status,403);
  const a=await request('/admin/account-deletions',admin);assert.equal(a.status,200);
  assert.deepEqual(a.data.data.items.map(x=>[x.id,x.email]),[[owner,'customer@example.invalid']]);
 }finally{
  await new Promise(resolve=>server.close(resolve));
  User.findOne=original.findOne;User.findById=original.findById;Requests.findOneAndUpdate=original.findOneAndUpdate;Requests.find=original.find;Requests.countDocuments=original.countDocuments;
  if(before===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=before;
 }
});
