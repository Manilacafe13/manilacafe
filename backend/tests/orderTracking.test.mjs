import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrackingCode,verifyTrackingCode,orderTrackingLink,orderTrackingView,notificationText,buildStatusNotice,PICKUP_ADDRESS} from '../services/orderTracking.js';
import {flushOrderStatusNotices} from '../services/orderStatusNotifications.js';
import express from 'express';
import orderModel from '../models/orderModel.js';
import orderRouter from '../routes/orderRoute.js';
const key='MANILA_TEST_SECRET_ONLY',now=new Date('2026-12-26T14:00:00Z');
const order={_id:'a12345678901234567890123',payment:true,requestedDate:new Date('2026-12-26T12:00:00Z'),requestedTime:'16:00-16:20',deliveryMethod:'pickup',status:'Beställning mottagen',date:now,address:{firstName:'Private',email:'private@example.invalid',street:'Private street'},stripeSessionId:'cs_private'};
test('signed code is scoped, expiring, cannot be forged, unavailable for unpaid orders',()=>{
 const code=createTrackingCode(order,{key,now});
 assert.equal(verifyTrackingCode(code,{key,now}),order._id);
 assert.equal(verifyTrackingCode(code.replace('a123','b123'),{key,now}),null);
 assert.equal(verifyTrackingCode(code,{key:'other',now}),null);
 assert.equal(verifyTrackingCode(code,{key,now:new Date('2027-02-01')}),null);
 assert.equal(createTrackingCode({...order,payment:false},{key,now}),null);
 assert.equal(createTrackingCode(order,{key:'',now}),null);
 assert.match(orderTrackingLink(order,{key,now,frontendUrl:'https://www.manilacafe.se'}),/https:\/\/www\.manilacafe\.se\/sparning#v1\./);
});
test('public view exposes only fulfillment information, not payment/session/address of customer',()=>{
 const pickup=orderTrackingView(order);
 assert.equal(pickup.pickupAddress,PICKUP_ADDRESS);assert.equal(pickup.date,'2026-12-26');assert.equal(pickup.time,order.requestedTime);
 assert.equal(orderTrackingView({...order,deliveryMethod:'delivery'}).pickupAddress,null);
 assert.equal(orderTrackingView({...order,status:'Avbruten'}).pickupAddress,null);
 assert.equal(orderTrackingView({...order,payment:false}),null);
 assert.equal(orderTrackingView({...order,requestedDate:null}),null);
 const json=JSON.stringify(pickup);
 assert.ok(!json.includes('private')&&!json.includes('stripe')&&!json.includes(order._id)&&!json.includes('Private'));
});
test('only actual paid matching status transitions queue notices; ready message has address and time',()=>{
 const pending=buildStatusNotice(order,'Redo för upphämtning',now);
 assert.equal(pending.status,'Redo för upphämtning');assert.equal(pending.attempts,0);
 assert.equal(buildStatusNotice(order,order.status,now),null);
 assert.equal(buildStatusNotice(order,'Förbereds',now),null);
 assert.equal(buildStatusNotice({...order,payment:false},'Redo för upphämtning',now),null);
 const mail=notificationText({...order,status:'Redo för upphämtning'});
 assert.match(mail.subject,/klar att hämta/);assert.ok(mail.text.includes(PICKUP_ADDRESS)&&mail.text.includes(order.requestedTime));
 const delivery=notificationText({...order,deliveryMethod:'delivery',status:'På väg'});
 assert.match(delivery.subject,/på väg/);assert.ok(!delivery.text.includes(PICKUP_ADDRESS));
});
test('worker claims latest status, marks provider acknowledgement and retries failures',async()=>{
 const candidate={...order,status:'Redo för upphämtning',orderStatusNotice:buildStatusNotice(order,'Redo för upphämtning',now)};
 const writes=[];
 let failed=false;
 const model={find(){return {select(){return this},limit(){return this},lean:async()=>[candidate]}},findOneAndUpdate:async(filter,update)=>{assert.equal(filter['orderStatusNotice.eventId'],candidate.orderStatusNotice.eventId);assert.equal(update.$inc['orderStatusNotice.attempts'],1);return {...candidate,orderStatusNotice:{...candidate.orderStatusNotice,attempts:1}}},exists:async()=>true,updateOne:async(filter,update)=>writes.push({filter,update})};
 const sendMail=async(o,n)=>{assert.equal(n.eventId,candidate.orderStatusNotice.eventId);if(failed)throw Error('fixture');return 'mail-test'};
 assert.deepEqual(await flushOrderStatusNotices({model,sendMail,enabled:true,now}),{sent:1,failed:0});
 assert.equal(writes[0].update.$set['orderStatusNotice.providerId'],'mail-test');
 failed=true;
 assert.deepEqual(await flushOrderStatusNotices({model,sendMail,enabled:true,now}),{sent:0,failed:1});
 assert.ok(writes[1].update.$set['orderStatusNotice.nextAttemptAt'] instanceof Date);
 assert.deepEqual(await flushOrderStatusNotices({model,sendMail,enabled:false,now}),{sent:0,failed:0});
});
test('real tracking route requires a valid code, rejects unpaid orders, and projects safe fields (mock DB)',async()=>{
 const prev=process.env.ORDER_TRACKING_SECRET;process.env.ORDER_TRACKING_SECRET=key;
 const original=orderModel.findOne;let calls=0;let paid=true;
 orderModel.findOne=filter=>{calls++;assert.deepEqual(filter,{_id:order._id,payment:true});return {select(){return this},lean:async()=>paid?order:null}};
 const app=express();app.use(express.json());app.use('/api/order',orderRouter);
 const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
 try{
  const base='http://127.0.0.1:'+server.address().port+'/api/order/track';
  const send=code=>fetch(base,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})});
  let r=await send('invalid');assert.equal(r.status,404);assert.equal(calls,0);
  const recent={...order,requestedDate:new Date(Date.now()+86400000),date:new Date()};
  const code=createTrackingCode(recent,{key});
  r=await send(code);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
  const data=await r.json();assert.equal(data.data.pickupAddress,PICKUP_ADDRESS);assert.ok(!('address' in data.data));
  paid=false;r=await send(code);assert.equal(r.status,404);
 }finally{await new Promise(resolve=>server.close(resolve));orderModel.findOne=original;if(prev===undefined)delete process.env.ORDER_TRACKING_SECRET;else process.env.ORDER_TRACKING_SECRET=prev;}
});
