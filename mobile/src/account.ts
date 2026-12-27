import {extractTrackingCode,parseTrackedOrder,type TrackedOrder} from './orderTracking.ts';
const obj=(x:unknown)=>x&&typeof x==='object'?x as Record<string,unknown>:{};
const s=(x:unknown)=>typeof x==='string'?x:'';
export type HistoryOrder={reference:string;date:string;status:string;amount:number|null;items:{name:string;quantity:number}[];code:string|null;tracking:TrackedOrder|null};
export type Account={name:string;orders:HistoryOrder[];deletionRequestedAt?:string};
export type Rewards={count:number;enabled:boolean;rewards:{milestone:number;capOre:number;state:string}[]};
export class AccountError extends Error{readonly status:number;constructor(status:number,message:string){super(message);this.status=status;}}
export async function accountRequest(base:string,path:string,token?:string,body?:object,signal?:AbortSignal,fetcher=fetch){
 const url=new URL(base);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('Kontot kräver säker HTTPS-anslutning.');
 const c=new AbortController(),timeout=setTimeout(()=>c.abort(),15000),abort=()=>c.abort();if(signal?.aborted)c.abort();signal?.addEventListener('abort',abort,{once:true});
 try{
  const response=await fetcher(url.origin+path,{method:body?'POST':'GET',headers:{Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:c.signal,redirect:'error',cache:'no-store'});
  if(response.url&&new URL(response.url).origin!==url.origin)throw Error('Kontoservern matchar inte.');
  if(!response.ok)throw new AccountError(response.status,response.status===401?'Inloggningen är inte giltig. Logga in igen.':response.status===429?'För många försök. Vänta en stund.':response.status===403&&path==='/api/user/account-deletion'?'Lösenordet kunde inte bekräftas.':response.status===409&&path==='/api/user/register'?'Det finns redan ett konto med den e-postadressen.':response.status===400&&path==='/api/user/register'?'Kontrollera namn, e-post och lösenord.':'Kontot kunde inte hämtas.');
  const result=obj(await response.json());if(result.success!==true)throw Error('Ogiltigt kontosvar.');return result;
 }finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
}
export function parseAccount(raw:unknown):Account{
 const a=obj(raw);if(!s(a.name)||!Array.isArray(a.orders))throw Error('Ogiltigt kontosvar.');
 const orders=a.orders.slice(0,100).map(o=>{
  const r=obj(o),reference=s(r.reference);if(!/^[A-F0-9]{8}$/.test(reference))throw Error('Ogiltig orderreferens.');
  const code=s(r.code),tracking=code&&extractTrackingCode(code)===code&&code.split('.')[1].slice(-8).toUpperCase()===reference?parseTrackedOrder({success:true,data:r.tracking}):null;
  if(tracking&&tracking.reference!==reference)throw Error('Fel orderreferens.');
  return {reference,date:s(r.date),status:s(r.status),amount:typeof r.amount==='number'&&Number.isFinite(r.amount)&&r.amount>=0?r.amount:null,items:Array.isArray(r.items)?r.items.flatMap(x=>{const i=obj(x);return s(i.name)&&Number.isInteger(i.quantity)&&Number(i.quantity)>0?[{name:s(i.name),quantity:Number(i.quantity)}]:[];}):[],code:tracking?code:null,tracking};
 });
 const deletionRequestedAt=s(a.deletionRequestedAt);
 return {name:s(a.name),orders,...(deletionRequestedAt&&Number.isFinite(Date.parse(deletionRequestedAt))?{deletionRequestedAt}:{})};
}
export function parseRewards(raw:unknown):Rewards{
 const r=obj(raw);if(typeof r.enabled!=='boolean'||!Number.isSafeInteger(r.count)||Number(r.count)<0||!Array.isArray(r.rewards))throw Error('Ogiltigt belöningssaldo.');
 return {enabled:r.enabled,count:Number(r.count),rewards:r.rewards.flatMap(x=>{const o=obj(x);return Number.isSafeInteger(o.milestone)&&Number.isSafeInteger(o.capOre)&&Number(o.capOre)>0&&['available','reserved'].includes(s(o.state))?[{milestone:Number(o.milestone),capOre:Number(o.capOre),state:s(o.state)}]:[];})};
}
