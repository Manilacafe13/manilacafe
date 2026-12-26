import {randomUUID} from "node:crypto";
import {Resend} from "resend";
import orderModel from "../models/orderModel.js";
import {notificationText,noticeStatuses} from "./orderTracking.js";

const MAX_ATTEMPTS=8;
const claimCriteria=now=>({payment:true,$expr:{$eq:["$status","$orderStatusNotice.status"]},"orderStatusNotice.status":{$in:[...noticeStatuses]},"orderStatusNotice.sentAt":null,
  "orderStatusNotice.nextAttemptAt":{$lte:now},"orderStatusNotice.attempts":{$lt:MAX_ATTEMPTS},
  $or:[{"orderStatusNotice.leaseUntil":null},{"orderStatusNotice.leaseUntil":{$lte:now}}]});
async function send(order,notice) {
  const content=notificationText(order);
  const to=String(order.address?.email||"").trim();
  if(!content||!to)throw Error("Status notice missing recipient or content");
  const resend=new Resend(process.env.RESEND_API_KEY);
  const {data,error}=await resend.emails.send({from:process.env.ORDER_EMAIL_FROM,to:[to],...content},
    {idempotencyKey:`order-status-${order._id}-${notice.eventId}`});
  if(error||!data?.id)throw Error("Email provider did not confirm delivery request");
  return data.id;
}
// Durable, lease-claimed notice queue; workers can safely run on multiple server instances.
// Latest status replaces superseded notices, so old "ready" messages aren't intentionally sent later.
export async function flushOrderStatusNotices({model=orderModel,sendMail=send,now=new Date(),enabled=!!(process.env.RESEND_API_KEY&&process.env.ORDER_EMAIL_FROM)}={}) {
  if(!enabled)return {sent:0,failed:0};
  const candidates=await model.find(claimCriteria(now)).select("_id status orderStatusNotice").limit(15).lean();
  let sent=0,failed=0;
  for(const candidate of candidates) {
    const eventId=candidate.orderStatusNotice?.eventId;
    if(!eventId||candidate.status!==candidate.orderStatusNotice.status)continue;
    const claimId=randomUUID();
    const filter={...claimCriteria(now),_id:candidate._id,status:candidate.status,"orderStatusNotice.eventId":eventId};
    const claimed=await model.findOneAndUpdate(filter,{$set:{"orderStatusNotice.claimId":claimId,"orderStatusNotice.leaseUntil":new Date(now.getTime()+120000)},$inc:{"orderStatusNotice.attempts":1}},{new:true});
    if(!claimed)continue;
    const owned={_id:candidate._id,status:candidate.status,"orderStatusNotice.eventId":eventId,"orderStatusNotice.claimId":claimId};
    try {
      // Only the current successful status transition is eligible.
      if(!await model.exists(owned))continue;
      const providerId=await sendMail(claimed,claimed.orderStatusNotice);
      await model.updateOne(owned,{$set:{"orderStatusNotice.sentAt":new Date(),"orderStatusNotice.providerId":providerId,"orderStatusNotice.leaseUntil":null,"orderStatusNotice.claimId":null}});
      sent++;
    }catch{
      failed++;
      const delay=Math.min(30*60_000,30_000*2**Math.max(0,claimed.orderStatusNotice.attempts-1));
      await model.updateOne(owned,{$set:{"orderStatusNotice.nextAttemptAt":new Date(Date.now()+delay),"orderStatusNotice.leaseUntil":null,"orderStatusNotice.claimId":null}});
      console.warn("Order status notification failed; retry scheduled.");
    }
  }
  return {sent,failed};
}
