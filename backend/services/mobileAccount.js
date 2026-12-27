import {createTrackingCode,orderTrackingView} from "./orderTracking.js";
const oid=x=>/^[a-f0-9]{24}$/i.test(String(x||""));
export function accountOrder(order,ownerId,options={}){
  if(!order||order.payment!==true||!oid(ownerId)||String(order.userId)!==String(ownerId)||!oid(order._id))return null;
  const tracking=orderTrackingView(order),code=createTrackingCode(order,options);
  const items=Array.isArray(order.items)?order.items.slice(0,100).flatMap(i=>typeof i.name==="string"&&Number.isInteger(i.quantity)&&i.quantity>0?[{name:i.name.slice(0,100),quantity:i.quantity}]:[]):[];
  return {reference:String(order._id).slice(-8).toUpperCase(),date:String(order.requestedDate||order.createdAt||""),status:String(order.status||""),amount:Number.isFinite(order.amount)?order.amount:null,items,...(tracking&&code?{code,tracking}:{})};
}
