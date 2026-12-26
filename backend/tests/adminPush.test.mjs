import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceEvents,pushPayload,validPushToken,pushEnabled,flushAdminPush} from '../services/adminPush.js';
const id=n=>n.toString(16).padStart(24,'0');
const before=new Date('2026-12-26T13:00:00Z'),now=new Date('2026-12-26T14:00:00Z'),at=new Date('2026-12-26T13:30:00Z'),old=new Date('2026-12-25');
test('push sources include only paid orders, genuine business inquiries and customer chat messages',()=>{
 const events=sourceEvents([{_id:id(1),payment:true,paymentProcessedAt:at},{_id:id(2),payment:false,paymentProcessedAt:at},{_id:id(3),payment:true,paymentProcessedAt:old}], [{_id:id(4),kind:'business',createdAt:at},{_id:id(5),kind:'subscription',createdAt:at}],[{_id:id(6),createdAt:at,messages:[{role:'customer',_id:id(7),at},{role:'staff',_id:id(8),at},{role:'bot',_id:id(9),at}]}],before,now);
 assert.deepEqual(events.map(x=>x.kind).sort(),['chat','offer','order']);assert.equal(events.find(x=>x.kind==='chat').targetId,id(6));
});
test('duplicate source events are deduplicated and multiple customer messages have separate stable ids',()=>{
 const messages=[{role:'customer',_id:id(8),at},{role:'customer',_id:id(9),at},{role:'customer',_id:id(8),at}];
 const events=sourceEvents([],[],[{_id:id(7),createdAt:at,messages}],before,now);assert.equal(events.length,2);assert.notEqual(events[0].key,events[1].key);
});
test('started chat without a customer message is signaled; old or future activity not included',()=>{
 const events=sourceEvents([],[],[{_id:id(7),createdAt:at,messages:[]},{_id:id(8),createdAt:old,messages:[]},{_id:id(9),createdAt:new Date('2027-01-01'),messages:[]}],before,now);assert.equal(events.length,1);assert.equal(events[0].targetId,id(7));
});
test('push contains no personal data, only generic title and validated destination',()=>{
 const payload=pushPayload({token:'ExponentPushToken[abc123456789]'}, {kind:'chat',targetId:id(1),name:'Private name',text:'Sensitive chat'});
 assert.equal(payload.sound,'default');assert.deepEqual(payload.data,{kind:'chat',targetId:id(1)});assert.doesNotMatch(JSON.stringify(payload),/Private|Sensitive/);
 assert.equal(validPushToken(payload.to),true);assert.equal(validPushToken('https://example.test'),false);
});
test('push disabled by default, worker performs no database or provider work',async()=>{
 const previous=process.env.MANILA_ADMIN_PUSH_ENABLED;delete process.env.MANILA_ADMIN_PUSH_ENABLED;
 try{assert.equal(pushEnabled(),false);await flushAdminPush(now);}finally{if(previous!==undefined)process.env.MANILA_ADMIN_PUSH_ENABLED=previous;}
});

test('atomic claim sends once; subsequent poll with accepted ticket cannot resend',async()=>{
 const {deliverAdminPush}=await import('../services/adminPush.js');
 const {AdminPushDevice:Device,AdminPushDelivery:Delivery}=await import('../models/adminPushModel.js');
 const original={upsert:Delivery.updateOne,claim:Delivery.findOneAndUpdate,exists:Device.exists};
 let stored=null,sends=0;
 Delivery.updateOne=async(filter,update)=>{if(!stored&&update.$setOnInsert)stored={_id:filter._id,...update.$setOnInsert};if(update.$set)Object.assign(stored,update.$set);return {modifiedCount:1};};
 Delivery.findOneAndUpdate=(filter,update)=>({lean:async()=>{if(!stored||!filter.state.$in.includes(stored.state)||stored.nextAt>filter.nextAt.$lte)return null;Object.assign(stored,update.$set);stored.attempts+=update.$inc.attempts;return {...stored};}});
 Device.exists=async()=>true;
 const device={_id:id(77),token:'ExponentPushToken[abc123456789]',userId:id(78),activeFrom:before};
 const event={kind:'order',targetId:id(2),key:'order:'+id(2)+':paid',at};
 const send=async(path,payload)=>{sends++;assert.equal(path,'send');assert.equal(payload.title,'Ny betald beställning');return {status:'ok',id:'fixture-ticket'};};
 try{await deliverAdminPush(device,event,now,send);await deliverAdminPush(device,event,now,send);assert.equal(sends,1);assert.equal(stored.state,'accepted');assert.equal(stored.ticket,'fixture-ticket');}
 finally{Delivery.updateOne=original.upsert;Delivery.findOneAndUpdate=original.claim;Device.exists=original.exists;}
});
test('push endpoints require a current admin session and deny registration when disabled',async()=>{
 const {default:express}=await import('express'),{default:jwt}=await import('jsonwebtoken'),{default:router}=await import('../routes/adminRoute.js'),{default:User}=await import('../models/userModel.js');
 const prevSecret=process.env.JWT_SECRET,prevEnabled=process.env.MANILA_ADMIN_PUSH_ENABLED,original=User.findById;
 process.env.JWT_SECRET='isolated-push-test-secret';delete process.env.MANILA_ADMIN_PUSH_ENABLED;let role='user';
 User.findById=()=>({select:async()=>({_id:id(77),role})});
 const app=express();app.use(express.json());app.use('/api/admin',router);
 const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
 try{
  const path='http://127.0.0.1:'+server.address().port+'/api/admin/mobile-push',headers={Authorization:'Bearer '+jwt.sign({id:id(77)},process.env.JWT_SECRET),'Content-Type':'application/json'};
  assert.equal((await fetch(path)).status,401);assert.equal((await fetch(path,{headers})).status,403);
  role='admin';assert.equal((await (await fetch(path,{headers})).json()).data.enabled,false);
  assert.equal((await fetch(path+'/register',{method:'POST',headers,body:JSON.stringify({token:'ExponentPushToken[abc123456789]'})})).status,503);
 }finally{User.findById=original;await new Promise(r=>server.close(r));if(prevSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=prevSecret;if(prevEnabled===undefined)delete process.env.MANILA_ADMIN_PUSH_ENABLED;else process.env.MANILA_ADMIN_PUSH_ENABLED=prevEnabled;}
});
