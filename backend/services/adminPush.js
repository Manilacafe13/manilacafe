// Push delivery is opt-in. The normal checkout, inquiry and chat code paths are unchanged.
// Discover from persisted source records so a failed webhook or worker restart cannot lose a new event.
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Order from '../models/orderModel.js';
import Inquiry from '../models/customerPlanInquiry.js';
import User from '../models/userModel.js';
import {AdminPushDevice as Device,AdminPushDelivery as Delivery} from '../models/adminPushModel.js';
const AdminDevice=Device,AdminDelivery=Delivery;
const DAY=86400000,LOOKBACK=3*DAY,MAX_ATTEMPTS=5;
const titles={order:'Ny betald beställning',offer:'Ny offertförfrågan',chat:'Nytt kundmeddelande'};
const bodies={order:'Öppna Manila Admin och hantera ordern.',offer:'Öppna Manila Admin och granska förfrågan.',chat:'Öppna Manila Admin och läs kundchatten.'};
const objectId=x=>/^[a-f0-9]{24}$/i.test(String(x||''));
export const validPushToken=token=>typeof token==='string'&&/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,180}\]$/.test(token);
export const pushEnabled=()=>process.env.MANILA_ADMIN_PUSH_ENABLED==='true'&&!!process.env.EXPO_ACCESS_TOKEN;
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
export function sourceEvents(orders,inquiries,chats,since,now){
 const events=[];
 const add=(kind,targetId,key,at)=>{
  const date=new Date(at);if(!objectId(targetId)||!Number.isFinite(date.getTime())||date<since||date>now)return;
  events.push({kind,targetId:String(targetId),key:kind+':'+targetId+':'+key,at:date});
 };
 for(const o of orders)if(o.payment===true&&o.paymentProcessedAt)add('order',o._id,'paid',o.paymentProcessedAt);
 for(const q of inquiries)if(q.kind==='business'&&q.createdAt)add('offer',q._id,'created',q.createdAt);
 for(const c of chats){
  if(c.createdAt&&!c.messages?.some(m=>m.role==='customer'))add('chat',c._id,'created',c.createdAt);
  for(const m of c.messages||[])if(m.role==='customer'&&objectId(m._id))add('chat',c._id,String(m._id),m.at);
 }
 return [...new Map(events.map(e=>[e.key,e])).values()].sort((a,b)=>a.at-b.at||a.key.localeCompare(b.key));
}
export function pushPayload(device,event){
 return {to:device.token,title:titles[event.kind],body:bodies[event.kind],sound:'default',priority:'high',channelId:'manila-admin-events',ttl:3600,data:{kind:event.kind,targetId:event.targetId}};
}
export async function registerAdminPush(userId,token,now=new Date()){
 if(!pushEnabled())throw Object.assign(Error('Push är inte aktiverat på servern.'),{status:503});
 if(!validPushToken(token)||!objectId(userId))throw Object.assign(Error('Ogiltig enhet.'),{status:400});
 await Device.init();
 const expiresAt=new Date(now.getTime()+7*DAY);
 const previous=await Device.findOne({token}).lean();
 if(previous&&String(previous.userId)===String(userId)&&previous.enabled&&previous.expiresAt>now){
  await Device.updateOne({_id:previous._id,userId},{$set:{expiresAt}});
 }else{
  // Preserve the activation timestamp only for the same, still-authorized device.
  await Device.findOneAndUpdate({token},{$set:{userId,activeFrom:now,expiresAt,enabled:true}},{upsert:true,new:true,runValidators:true});
 }
 return {expiresAt};
}
export async function unregisterAdminPush(userId,token){
 if(!validPushToken(token))throw Object.assign(Error('Ogiltig enhet.'),{status:400});
 await Device.updateOne({token,userId},{$set:{enabled:false}});
}
async function discover(since,now){
 const Chat=mongoose.models.ManilaChatConversation;
 if(!Chat)throw Error('Chat model not initialized');
 const [orders,inquiries,chats]=await Promise.all([
  Order.find({payment:true,paymentProcessedAt:{$gte:since,$lte:now}}).select('_id payment paymentProcessedAt').lean(),
  Inquiry.find({kind:'business',createdAt:{$gte:since,$lte:now}}).select('_id kind createdAt').lean(),
  Chat.find({$or:[{createdAt:{$gte:since,$lte:now}},{lastMessageAt:{$gte:since,$lte:now}}]}).select('_id createdAt messages._id messages.role messages.at').lean()
 ]);
 return sourceEvents(orders,inquiries,chats,since,now);
}
export async function expoRequest(path,payload,accessToken=process.env.EXPO_ACCESS_TOKEN){
 const r=await fetch('https://exp.host/--/api/v2/push/'+path,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json',Authorization:'Bearer '+accessToken},body:JSON.stringify(payload),signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!r.ok)throw Error('Push provider unavailable');
 const data=await r.json();if(!data?.data)throw Error('Invalid push provider response');return data.data;
}
export async function deliverAdminPush(device,event,now,send=expoRequest,options={}){
 const Device=options.Device||AdminDevice,Delivery=options.Delivery||AdminDelivery;
 const activeFields=options.activeFields||{userId:device.userId};
 const payload=options.payload||pushPayload;
 const id=hash(String(device._id)+':'+new Date(device.activeFrom).toISOString()+':'+event.key),lease=crypto.randomUUID();
 try{
  await Delivery.updateOne({_id:id},{$setOnInsert:{deviceId:device._id,state:'pending',attempts:0,nextAt:now,expiresAt:new Date(now.getTime()+7*DAY)}},{upsert:true});
 }catch(e){if(e.code!==11000)throw e;}
 const claimed=await Delivery.findOneAndUpdate({_id:id,state:{$in:['pending','sending']},nextAt:{$lte:now},attempts:{$lt:MAX_ATTEMPTS}},{$set:{state:'sending',nextAt:new Date(now.getTime()+60000),lease},$inc:{attempts:1}},{new:true}).lean();
 if(!claimed)return;
 const active=await Device.exists({_id:device._id,enabled:true,expiresAt:{$gt:now},...activeFields,activeFrom:device.activeFrom});
 if(!active){await Delivery.updateOne({_id:id,lease},{$set:{state:'failed'}});return;}
 const retry=async()=>Delivery.updateOne({_id:id,lease},{$set:{state:claimed.attempts>=MAX_ATTEMPTS?'failed':'pending',nextAt:new Date(now.getTime()+Math.min(600000,15000*2**claimed.attempts))}});
 try{
  const result=await send('send',payload(device,event));
  const ticket=Array.isArray(result)?result[0]:result;
  if(ticket?.status==='ok'&&typeof ticket.id==='string'){
   await Delivery.updateOne({_id:id,lease},{$set:{state:'accepted',ticket:ticket.id,nextAt:new Date(now.getTime()+15*60000)}});return;
  }
  if(ticket?.details?.error==='DeviceNotRegistered'){
   await Device.updateOne({_id:device._id,activeFrom:device.activeFrom},{$set:{enabled:false}});
   await Delivery.updateOne({_id:id,lease},{$set:{state:'failed'}});return;
  }
  if(ticket?.status==='error'&&ticket.details?.error!=='MessageRateExceeded'){
   await Delivery.updateOne({_id:id,lease},{$set:{state:'failed'}});return;
  }
  await retry();
 }catch{await retry();}
}
export async function receipts(now,send=expoRequest,options={}){
 const Device=options.Device||AdminDevice,Delivery=options.Delivery||AdminDelivery;
 const batch=await Delivery.find({state:'accepted',nextAt:{$lte:now},ticket:{$type:'string'}}).limit(100).lean();
 if(!batch.length)return;
 const result=await send('getReceipts',{ids:batch.map(d=>d.ticket)});
 for(const d of batch){
  const receipt=result[d.ticket];if(!receipt){await Delivery.updateOne({_id:d._id,state:'accepted'},{$set:{nextAt:new Date(now.getTime()+15*60000)}});continue;}
  if(receipt.details?.error==='DeviceNotRegistered')await Device.updateOne({_id:d.deviceId,activeFrom:{$lte:d.createdAt}},{$set:{enabled:false}});
  await Delivery.updateOne({_id:d._id,state:'accepted'},{$set:{state:receipt.status==='ok'?'delivered':'failed'}});
 }
}
let running=false;
export async function flushAdminPush(now=new Date()){
 if(!pushEnabled()||running)return;
 running=true;
 try{
  await Promise.all([Device.init(),Delivery.init()]);
  const devices=await Device.find({enabled:true,expiresAt:{$gt:now}}).lean();
  if(!devices.length)return;
  const ids=[...new Set(devices.map(d=>String(d.userId)))];
  const admins=await User.find({_id:{$in:ids},role:'admin'}).select('_id').lean(),allowed=new Set(admins.map(u=>String(u._id)));
  const active=devices.filter(d=>allowed.has(String(d.userId)));
  for(const d of devices.filter(d=>!allowed.has(String(d.userId))))await Device.updateOne({_id:d._id},{$set:{enabled:false}});
  if(!active.length)return;
  const since=new Date(Math.max(now.getTime()-LOOKBACK,Math.min(...active.map(d=>new Date(d.activeFrom).getTime()))));
  const events=await discover(since,now);
  // Cap concurrent provider requests; persisted records allow next runs to recover.
  const jobs=active.flatMap(device=>events.filter(e=>e.at>new Date(device.activeFrom)).map(event=>({device,event,id:hash(String(device._id)+':'+new Date(device.activeFrom).toISOString()+':'+event.key)})));
  const due=[];
  for(let i=0;i<jobs.length;i+=500){const part=jobs.slice(i,i+500);const known=await Delivery.find({_id:{$in:part.map(j=>j.id)}}).select('_id state attempts nextAt').lean();const map=new Map(known.map(d=>[d._id,d]));due.push(...part.filter(j=>{const d=map.get(j.id);return !d||(['pending','sending'].includes(d.state)&&d.attempts<MAX_ATTEMPTS&&d.nextAt<=now);}));}
  for(let i=0;i<due.length;i+=10)await Promise.all(due.slice(i,i+10).map(({device,event})=>deliverAdminPush(device,event,now)));
  await receipts(now);
 }finally{running=false;}
}
