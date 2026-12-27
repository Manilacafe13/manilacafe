import {releaseEnvironment} from "./releaseEnvironment.js";
import {createHash,randomBytes} from "node:crypto";
import Checkout from "../models/mobileCheckoutModel.js";
import Order from "../models/orderModel.js";
import {orderTrackingLink,orderTrackingView} from "./orderTracking.js";

export const hashKey = key => typeof key==="string" && /^[A-Za-z0-9_-]{43}$/.test(key) ? createHash("sha256").update(key).digest("hex") : null;
export const createKey = () => randomBytes(32).toString("base64url");
export function snapshot(items) {
  if(!Array.isArray(items)||!items.length||items.length>100)return null;
  const seen=new Set(),out=[];
  for(const item of items){
    if(!item||typeof item.itemId!=="string"||!/^[a-f0-9]{24}$/.test(item.itemId)||seen.has(item.itemId)||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>99||item.customizations!=null)return null;
    seen.add(item.itemId);out.push({itemId:item.itemId,quantity:item.quantity});
  }
  if(out.reduce((n,x)=>n+x.quantity,0)>200)return null;
  return out.sort((a,b)=>a.itemId.localeCompare(b.itemId));
}
export const validPreferredMethod=value=>value==="pickup"||value==="delivery";
export const matchesSnapshot=(a,b)=>{const x=snapshot(a),y=snapshot(b);return !!x&&!!y&&JSON.stringify(x)===JSON.stringify(y);};
export function checkoutOrigin(){
  if(process.env.MANILA_MOBILE_CHECKOUT_ENABLED!=="true"||!process.env.STRIPE_SECRET_KEY||!(process.env.ORDER_TRACKING_SECRET||process.env.JWT_SECRET))return null;
  const release=releaseEnvironment();
  if(process.env.MANILA_DEPLOYMENT_ENV&&((release.environment==="staging"&&release.paymentMode!=="test")||(release.environment==="production"&&release.paymentMode!=="live")||release.environment==="unconfigured"))return null;
  try {const u=new URL(process.env.FRONTEND_URL||"");return u.protocol==="https:"&&!u.username&&!u.password?u.origin:null;}catch{return null;}
}
export const stripeUrl=value=>{try{const u=new URL(value);return u.protocol==="https:"&&u.hostname==="checkout.stripe.com"&&!u.username&&!u.password&&!u.port?u.href:null;}catch{return null;}};
export async function findCheckout(key,kind,Model=Checkout){
  const hash=hashKey(key);if(!hash)return null;
  return Model.findOne({[kind==="web"?"webHash":"readHash"]:hash,expiresAt:{$gt:new Date()}}).lean();
}
export async function claimCheckout(checkout,id,session,Model=Checkout){
  const r=await Model.updateOne({_id:checkout._id,orderId:null,cancelled:false,expiresAt:{$gt:new Date()}},{$set:{orderId:id}},{session});
  if(r.modifiedCount!==1)throw new Error("MOBILE_CHECKOUT_CLAIMED");
}
export function checkoutState(checkout,order,{web=false}={}){
  if(!checkout)return {state:"expired"};
  if(checkout.cancelled)return {state:"cancelled"};
  if(!checkout.orderId)return {state:"ready",...(web?{items:checkout.items,...(validPreferredMethod(checkout.preferredMethod)?{preferredMethod:checkout.preferredMethod}:{})}: {})};
  if(order?.payment===true){
    const tracking=orderTrackingView(order),trackingLink=orderTrackingLink(order);
    return {state:"paid",...(!web&&tracking&&trackingLink?{tracking,trackingLink}:{})};
  }
  if(order?.payment===false&&order.mobilePaymentClosedAt&&order.status==="Avbruten"&&order.stripeSessionId)return {state:"cancelled"};
  // An absent Stripe ID or URL is ambiguous: do not unlock another purchase.
  const sessionUrl=stripeUrl(checkout.sessionUrl);
  return {state:"pending",...(web&&sessionUrl?{sessionUrl}:{})};
}
export async function readCheckout(checkout,web=false,Model=Order){
  const order=checkout?.orderId?await Model.findById(checkout.orderId).lean():null;
  return checkoutState(checkout,order,{web});
}
