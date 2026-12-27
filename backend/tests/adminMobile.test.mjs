import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import adminRouter from '../routes/adminRoute.js';
import userModel from '../models/userModel.js';
import orderModel from '../models/orderModel.js';
import {updateStatus,updateKitchenProgress} from '../controllers/orderController.js';
const orderId='a12345678901234567890123';
const fixture=()=>({_id:orderId,status:'Förbereds',payment:true,deliveryMethod:'pickup',items:[{name:'Sago',quantity:1}],workflowVersion:0,kitchenProgress:{version:2,checkedUnits:['0:0'],packed:true}});
const response=()=>({code:200,body:null,status(c){this.code=c;return this;},json(body){this.body=body;return this;}});
test('native capability route requires authenticated current database admin role',async()=>{
 const original=userModel.findById,prev=process.env.JWT_SECRET;let role='user';
 process.env.JWT_SECRET='isolated-admin-mobile-tests-not-production';
 userModel.findById=()=>({select:async()=>({_id:orderId,role})});
 const app=express();app.use('/api/admin',adminRouter);
 const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
 try{
  const path='http://127.0.0.1:'+server.address().port+'/api/admin/mobile-capabilities';
  const token=jwt.sign({id:orderId,role:'admin',isAdmin:true},process.env.JWT_SECRET);
  assert.equal((await fetch(path)).status,401);
  assert.equal((await fetch(path,{headers:{Authorization:'Bearer '+token}})).status,403);
  role='admin';const result=await fetch(path,{headers:{Authorization:'Bearer '+token}});assert.equal(result.status,200);assert.equal(result.headers.get('cache-control'),'no-store');assert.deepEqual((await result.json()).data,{version:1,orderWrites:true,caseWrites:true,stockWrites:true,operationsWrites:true,catalogWrites:true,promotionWrites:true});
 }finally{await new Promise(resolve=>server.close(resolve));userModel.findById=original;if(prev===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=prev;}
});
test('native status rejects stale status or kitchen version without a write',async()=>{
 const find=orderModel.findById,write=orderModel.findOneAndUpdate;let writes=0;
 orderModel.findById=async()=>fixture();orderModel.findOneAndUpdate=async()=>{writes++;throw Error('must not write');};
 try{for(const additional of [{expectedStatus:'Betalning mottagen',expectedKitchenVersion:2},{expectedKitchenVersion:1,expectedStatus:'Förbereds'}]){const res=response();await updateStatus({body:{orderId,status:'Redo för upphämtning',expectedWorkflowVersion:0,...additional}},res);assert.equal(res.code,409);}assert.equal(writes,0);}
 finally{orderModel.findById=find;orderModel.findOneAndUpdate=write;}
});
test('native kitchen update rejects stale status and retains atomic kitchen version filter',async()=>{
 const find=orderModel.findById,write=orderModel.findOneAndUpdate;let writes=0;
 orderModel.findById=async()=>fixture();orderModel.findOneAndUpdate=async(filter,update)=>{writes++;assert.equal(filter.status,'Förbereds');assert.deepEqual(filter.$or,[{'kitchenProgress.version':2}]);assert.equal(update.$inc['kitchenProgress.version'],1);return fixture();};
 try{
  const body={action:'unpack',expectedVersion:2,expectedWorkflowVersion:0,expectedStatus:'Betalning mottagen'};
  let res=response();await updateKitchenProgress({params:{orderId},body},res);assert.equal(res.code,409);assert.equal(writes,0);
  res=response();await updateKitchenProgress({params:{orderId},body:{...body,expectedStatus:'Förbereds'}},res);assert.equal(res.code,200);assert.equal(writes,1);
 }finally{orderModel.findById=find;orderModel.findOneAndUpdate=write;}
});
test('status updates atomically guard snapshot even when target is not a ready status',async()=>{
 const find=orderModel.findById,write=orderModel.findOneAndUpdate;let writes=0;
 orderModel.findById=async()=>({...fixture(),status:'Betalning mottagen'});orderModel.findOneAndUpdate=async(filter,update)=>{writes++;assert.equal(filter.status,'Betalning mottagen');assert.deepEqual(filter.$or,[{'kitchenProgress.version':2}]);assert.equal(update.$set.status,'Förbereds');return {...fixture(),status:'Förbereds'};};
 try{const res=response();await updateStatus({body:{orderId,status:'Förbereds',expectedStatus:'Betalning mottagen',expectedKitchenVersion:2,expectedWorkflowVersion:0}},res);assert.equal(res.code,200);assert.equal(writes,1);}
 finally{orderModel.findById=find;orderModel.findOneAndUpdate=write;}
});
