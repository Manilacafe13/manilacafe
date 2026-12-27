import Order from '../models/orderModel.js';
import {CustomerPushDevice as Device,CustomerPushDelivery as Delivery} from '../models/adminPushModel.js';
import {verifyTrackingCode,noticeStatuses} from './orderTracking.js';
import {validPushToken,deliverAdminPush,expoRequest,receipts} from './adminPush.js';
export const customerPushEnabled=()=>process.env.MANILA_CUSTOMER_PUSH_ENABLED==='true'&&!!process.env.EXPO_CUSTOMER_ACCESS_TOKEN;
const fail=(status,message)=>Object.assign(Error(message),{status});
export async function registerCustomerPush(code,token,now=new Date()){
 if(!customerPushEnabled())throw fail(503,'Kundnotiser är inte aktiverade.');
 const orderId=verifyTrackingCode(code,{now});
 if(!orderId||!validPushToken(token))throw fail(400,'Ogiltig order eller enhet.');
 const order=await Order.findOne({_id:orderId,payment:true}).select('_id').lean();
 if(!order)throw fail(404,'Ordern finns inte.');
 const expiresAt=new Date(Number(code.split('.')[2])*1000);
 await Device.init();
 const existing=await Device.findOne({orderId,token}).lean();
 if(existing?.enabled&&existing.expiresAt>now)await Device.updateOne({_id:existing._id},{$set:{expiresAt}});
 else await Device.findOneAndUpdate({orderId,token},{$set:{activeFrom:now,enabled:true,expiresAt}},{upsert:true,new:true});
 return {expiresAt};
}
export async function unregisterCustomerPush(code,token){
 // Expired signed codes may revoke their old device only; they never grant read or write access.
 const orderId=verifyTrackingCode(code,{now:new Date(0)});
 if(!orderId||!validPushToken(token))throw fail(400,'Ogiltig order eller enhet.');
 await Device.updateOne({orderId,token},{$set:{enabled:false}});
}
export function customerEvents(order,activeFrom,now){
 if(order?.payment!==true)return [];
 return (order.customerPushEvents||[]).filter(e=>noticeStatuses.has(e.status)&&typeof e.eventId==='string'&&new Date(e.at)>new Date(activeFrom)&&new Date(e.at)<=now).map(e=>({key:'customer:'+order._id+':'+e.eventId,status:e.status,reference:String(order._id).slice(-8).toUpperCase()}));
}
export function customerPayload(device,event){
 const titles={'Redo för upphämtning':'Din beställning är klar!','På väg':'Din beställning är på väg!','Upphämtad':'Din beställning är hämtad','Levererad':'Din beställning är levererad','Avbruten':'Din beställning har avbrutits'};
 return {to:device.token,title:titles[event.status],body:'Öppna Manila Café för aktuell orderstatus.',sound:'default',priority:'high',channelId:'manila-customer-orders',ttl:3600,data:{kind:'customer-order',reference:event.reference}};
}
let running=false;
export async function flushCustomerPush(now=new Date()){
 if(!customerPushEnabled()||running)return;running=true;
 const send=(path,body)=>expoRequest(path,body,process.env.EXPO_CUSTOMER_ACCESS_TOKEN);
 try{
  await Promise.all([Device.init(),Delivery.init()]);
  const devices=await Device.find({enabled:true,expiresAt:{$gt:now}}).lean();
  const ids=[...new Set(devices.map(x=>String(x.orderId)))];
  const orders=await Order.find({_id:{$in:ids},payment:true}).select('_id payment customerPushEvents').lean(),map=new Map(orders.map(o=>[String(o._id),o]));
  const jobs=devices.flatMap(d=>customerEvents(map.get(String(d.orderId)),d.activeFrom,now).map(e=>({d,e})));
  for(let i=0;i<jobs.length;i+=10)await Promise.all(jobs.slice(i,i+10).map(({d,e})=>deliverAdminPush(d,e,now,send,{Device,Delivery,activeFields:{orderId:d.orderId},payload:customerPayload})));
  await receipts(now,send,{Device,Delivery});
 }finally{running=false;}
}
