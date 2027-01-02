import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import {randomUUID} from 'node:crypto';
import mongoose from 'mongoose';
import {AreaVote,LocationTip} from '../models/unlockManila.js';
import Users from '../models/userModel.js';
import router from '../routes/unlockManilaRoute.js';

test('Unlock API: genuine account votes, moving and removing votes, private tips and admin review',async()=>{
  const customer='bbbbbbbbbbbbbbbbbbbbbbbb', second='cccccccccccccccccccccccc', admin='aaaaaaaaaaaaaaaaaaaaaaaa';
  const secret='isolated-unlock-test-'+randomUUID(), prior=process.env.JWT_SECRET;
  process.env.JWT_SECRET=secret;
  const votes=new Map(),tips=[];
  const query=data=>({select(){return this},sort(){return this},skip(n){data=data.slice(n);return this},limit(n){data=data.slice(0,n);return this},lean:async()=>data});
  const originals=[];
  const replace=(obj,key,value)=>{originals.push([obj,key,obj[key]]);obj[key]=value;};
  replace(Users,'exists',async({_id})=>[customer,second,admin].includes(_id)?{_id}:null);
  replace(Users,'findById',id=>({select:async()=>({_id:id,role:id===admin?'admin':'user'})}));
  replace(AreaVote,'aggregate',async()=>Object.entries([...votes.values()].reduce((counts,area)=>(counts[area]=(counts[area]||0)+1,counts),{})).map(([_id,count])=>({_id,count})));
  replace(AreaVote,'findById',id=>query(votes.has(id)?{area:votes.get(id)}:null));
  replace(AreaVote,'updateOne',async({_id},{$set})=>{votes.set(_id,$set.area);});
  replace(AreaVote,'deleteOne',async({_id})=>votes.delete(_id));
  replace(LocationTip,'init',async()=>{});
  replace(LocationTip,'create',async fields=>{
    if(tips.some(t=>t.requestId===fields.requestId))throw Object.assign(new Error('duplicate'),{code:11000});
    tips.push({...fields,_id:new mongoose.Types.ObjectId().toString(),reviewed:false,createdAt:new Date()});
  });
  const clean=({requestId,...t})=>t;
  replace(LocationTip,'find',()=>query(tips.map(clean)));
  replace(LocationTip,'countDocuments',async(filter)=>filter?tips.filter(t=>t.reviewed===filter.reviewed).length:tips.length);
  replace(LocationTip,'findByIdAndUpdate',(id,{$set})=>{const t=tips.find(x=>x._id===id);if(t)Object.assign(t,$set);return query(t?clean(t):null);});
  const app=express();app.use(express.json());app.use('/api/unlock-manila',router);
  const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s))});
  const base='http://127.0.0.1:'+server.address().port+'/api/unlock-manila';
  const token=id=>jwt.sign({id,role:'admin'},secret);
  async function req(path,method='GET',body,id){
    const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(id?{Authorization:'Bearer '+token(id)}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {status:r.status,data:await r.json()};
  }
  const count=(r,id)=>r.data.areas.find(a=>a.id===id).count;
  try{
    assert.equal(count(await req('/areas'),'angered'),0);
    assert.equal((await req('/vote','POST',{area:'angered'})).status,401);
    assert.equal((await req('/vote','POST',{area:'angered'},'dddddddddddddddddddddddd')).status,401);
    assert.equal((await req('/vote','POST',{area:'bad'},customer)).status,400);
    assert.equal(count(await req('/vote','POST',{area:'angered'},customer),'angered'),1);
    assert.equal(count(await req('/vote','POST',{area:'angered'},customer),'angered'),1);
    assert.equal(count(await req('/vote','POST',{area:'angered'},second),'angered'),2);
    const moved=await req('/vote','POST',{area:'hisingen'},customer);
    assert.equal(moved.data.myArea,'hisingen');assert.equal(count(moved,'angered'),1);assert.equal(count(moved,'hisingen'),1);
    const view=await req('/areas');assert.equal(view.data.myArea,null);assert.equal(view.data.tips,undefined);
    assert.equal((await req('/areas','GET',null,customer)).data.myArea,'hisingen');
    const removed=await req('/vote','DELETE',null,customer);assert.equal(removed.data.myArea,null);assert.equal(count(removed,'hisingen'),0);
    const tip={area:'angered',place:'Offentlig entré',notes:'Nära hållplats',requestId:randomUUID(),reviewed:true};
    assert.equal((await req('/tips','POST',tip)).status,401);
    assert.equal((await req('/tips','POST',tip,customer)).status,201);
    assert.equal((await req('/tips','POST',tip,customer)).data.success,true);assert.equal(tips.length,1);assert.equal(tips[0].reviewed,false);assert.equal(tips[0].userId,undefined);
    assert.equal((await req('/admin')).status,401);assert.equal((await req('/admin','GET',null,customer)).status,403);
    const list=await req('/admin','GET',null,admin);assert.equal(list.data.newTips,1);assert.equal(list.data.tips[0].requestId,undefined);
    const id=list.data.tips[0]._id;
    assert.equal((await req('/admin/tips/'+id,'PATCH',{reviewed:true},customer)).status,403);
    assert.equal((await req('/admin/tips/'+id,'PATCH',{reviewed:true},admin)).data.tip.reviewed,true);
    assert.equal((await req('/admin','GET',null,admin)).data.newTips,0);
  }finally{
    await new Promise(resolve=>server.close(resolve));
    for(const [obj,key,value] of originals)obj[key]=value;
    if(prior===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=prior;
  }
});
