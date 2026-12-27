import {extractTrackingCode,parseTrackedOrder,type TrackedOrder} from './orderTracking.ts';
export type Basket={itemId:string;quantity:number}[];
export type Pending={readKey:string;handoffUrl:string;expiresAt:string;items:Basket;accountBound?:boolean};
export type SavedOrder={code:string;order:TrackedOrder};
const keyPattern=/^[A-Za-z0-9_-]{43}$/;
export function parsePending(raw:unknown,origin:string,items:Basket):Pending{
 const x=raw as Record<string,unknown>;
 if(!x||typeof x.readKey!=='string'||!keyPattern.test(x.readKey)||typeof x.handoffUrl!=='string'||typeof x.expiresAt!=='string'||!Number.isFinite(Date.parse(x.expiresAt)))throw Error('Ogiltigt kassasvar.');
 const url=new URL(x.handoffUrl),expected=new URL(origin);
 if(url.origin!==expected.origin||url.protocol!=='https:'||url.username||url.password||url.pathname!=='/mobilkassa'||url.search||!keyPattern.test(url.hash.slice(1)))throw Error('Kassalänken tillhör inte Manila Café.');
 return {readKey:x.readKey,handoffUrl:url.href,expiresAt:x.expiresAt,items,...(x.accountBound===true?{accountBound:true}:{})};
}
export function parseStatus(raw:unknown):{state:'ready'|'pending'|'cancelled'|'expired'|'paid';saved?:SavedOrder}{
 const x=raw as Record<string,unknown>;
 if(!x||!['ready','pending','cancelled','expired','paid'].includes(String(x.state)))throw Error('Ogiltigt betalningssvar.');
 if(x.state==='paid'){
  const code=typeof x.trackingLink==='string'?extractTrackingCode(x.trackingLink):null;
  if(!code)throw Error('Betalningen är mottagen men spårningen är inte klar ännu.');
  const order=parseTrackedOrder({success:true,data:x.tracking});
  if(code.split('.')[1].slice(-8).toUpperCase()!==order.reference)throw Error('Orderreferensen matchar inte.');
  return {state:'paid',saved:{code,order}};
 }
 return {state:x.state as 'ready'|'pending'|'cancelled'|'expired'};
}
export async function mobileRequest(base:string,path:string,body?:object,token?:string){
 const url=new URL(base);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('Mobilkassan kräver säker HTTPS-anslutning.');
 const c=new AbortController(),timeout=setTimeout(()=>c.abort(),15000);
 try{const r=await fetch(base+'/api/mobile/checkout/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:c.signal,cache:'no-store',redirect:'error'});if(r.url&&new URL(r.url).origin!==new URL(base).origin)throw Error('Fel server.');if(!r.ok)throw Error('Mobilkassan kunde inte nås. Försök igen.');return await r.json();}finally{clearTimeout(timeout);}
}
