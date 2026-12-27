import {parseAppStats,type AppStats} from "./appStats.ts";
import {parseClosures,parseDiscounts,parseLoyalty,validateCapacity,validClosure,validateCatalog,validateDiscount,validateLoyalty,type Management} from './management.ts';
import {parseOffers,parseChats,type Offer,type Chat} from './inbox.ts';
import {parseOrders,parseOrder,parseProducts,parseCapacity,parseRecipes,validateMutation,type Order,type Product,type Capacity,type Recipe,type Mutation} from './models.ts';
export const DEFAULT_API='https://manilacafe-api.onrender.com';
export type DeletionRequests={total:number;items:{id:string;email:string;requestedAt:string}[]};
export type AdminClient={
 deletionRequests?:(signal?:AbortSignal)=>Promise<DeletionRequests>;
 appStats:(signal?:AbortSignal)=>Promise<AppStats>;management:Management|null;name:string;mode:'demo'|'connected';canWrite:boolean;canWriteCases:boolean;canWriteStock:boolean;
 updateStock:(product:Product,stock:number)=>Promise<void>;
 replyChat:(chat:Chat,text:string)=>Promise<void>;reviewOffer:(offer:Offer,status:string,text:string)=>Promise<void>;
 offers:(signal?:AbortSignal)=>Promise<Offer[]>; chats:(signal?:AbortSignal)=>Promise<Chat[]>;
 pushAvailable:(signal?:AbortSignal)=>Promise<boolean>;registerPush:(token:string,signal?:AbortSignal)=>Promise<void>;unregisterPush:(token:string)=>Promise<void>;
 simulate?:(kind:'order'|'offer'|'chat')=>void;
 orders:(signal?:AbortSignal)=>Promise<Order[]>;
 products:(signal?:AbortSignal)=>Promise<Product[]>;
 capacity:(signal?:AbortSignal)=>Promise<Capacity>;
 recipes:(signal?:AbortSignal)=>Promise<Recipe[]>;
 mutate:(order:Order,action:Mutation,signal?:AbortSignal)=>Promise<Order>;
};
type Fetcher=typeof fetch;
type Json=Record<string,unknown>;
export class ApiError extends Error{status:number;constructor(status:number,message:string){super(message);this.status=status;this.name='ApiError';}}
function record(x:unknown):Json {if(!x||typeof x!=='object'||Array.isArray(x))throw new ApiError(502,'Ogiltigt svar från servern.');return x as Json;}
export function apiOrigin(value:string){
 const url=new URL(value);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')throw Error('Adminanslutning kräver en HTTPS-server utan sökväg.');
 return url.origin;
}
const errorMessage=(status:number)=>status===401?'Inloggningen har upphört eller uppgifterna är felaktiga.':status===403?'Administratörsbehörighet krävs.':status===409?'Ordern har ändrats eller åtgärden är inte längre tillåten. Uppdatera ordern.':status===429?'För många försök. Vänta en stund.':status===404?'Funktionen eller ordern finns inte på servern.':status>=500?'Servern är tillfälligt otillgänglig.':'Servern avvisade åtgärden.';
type Request={method?:'GET'|'POST'|'PATCH'|'PUT'|'DELETE';body?:unknown;token?:string;signal?:AbortSignal};
async function rawRequest(base:string,path:string,options:Request={},fetcher:Fetcher=fetch):Promise<unknown>{
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
 const cancel=()=>controller.abort();
 if(options.signal?.aborted)controller.abort();
 options.signal?.addEventListener('abort',cancel,{once:true});
 try {
  let response:Response;
  try {response=await fetcher(base+path,{method:options.method??'GET',headers:{Accept:'application/json',...(options.body!==undefined?{'Content-Type':'application/json'}:{}),...(options.token?{Authorization:'Bearer '+options.token}:{})},...(options.body!==undefined?{body:JSON.stringify(options.body)}:{}),redirect:'error',cache:'no-store',signal:controller.signal});}
  catch{throw new ApiError(0,'Ingen säker kontakt med servern. Kontrollera anslutningen.');}
  if(response.url&&new URL(response.url).origin!==base)throw new ApiError(0,'Anslutningen pekade om till en annan server.');
  if(!response.ok)throw new ApiError(response.status,errorMessage(response.status));
  try{return await response.json();}catch{throw new ApiError(502,'Servern gav inget giltigt JSON-svar.');}
 }finally{clearTimeout(timeout);options.signal?.removeEventListener('abort',cancel);}
}
async function request(base:string,path:string,options:Request={},fetcher:Fetcher=fetch):Promise<Json>{
 const json=record(await rawRequest(base,path,options,fetcher));if(json.success!==true)throw new ApiError(400,'Servern kunde inte bekräfta åtgärden.');return json;
}
export function mutationRequest(order:Order,action:Mutation):{path:string;method:'POST'|'PATCH';body:Json}{
 validateMutation(order,action);
 if(action.kind==='kitchen')return {path:'/api/order/kitchen/'+order.id,method:'PATCH',body:{action:action.action,...(action.unitKey?{unitKey:action.unitKey}:{}),expectedVersion:order.kitchenVersion,expectedWorkflowVersion:order.workflowVersion,expectedStatus:order.status}};
 if(action.kind==='status')return {path:'/api/order/status',method:'POST',body:{orderId:order.id,status:action.status,expectedWorkflowVersion:order.workflowVersion,expectedKitchenVersion:order.kitchenVersion,expectedStatus:order.status}};
 return {path:'/api/order/workflow',method:'PATCH',body:{orderId:order.id,action:action.action,expectedVersion:order.workflowVersion,expectedStatus:order.status}};
}
export async function connectAdmin(email:string,password:string,{base=DEFAULT_API,enableWrites=false,fetcher=fetch,signal,channel}:{base?:string;enableWrites?:boolean;fetcher?:Fetcher;signal?:AbortSignal;channel?:string}={}):Promise<AdminClient>{
 const origin=apiOrigin(base);
 if(channel){const metadata=record(await rawRequest(origin,'/api/mobile/release',{signal},fetcher));const expected=channel==='preview'?['staging','test']:channel==='production'?['production','live']:null;if(!expected||metadata.version!==1||metadata.environment!==expected[0]||metadata.paymentMode!==expected[1])throw new ApiError(403,'Servern tillhör inte rätt appmiljö.');}
 const login=await request(origin,'/api/admin/login',{method:'POST',body:{email:email.trim().toLowerCase(),password},signal},fetcher);
 const token=typeof login.token==='string'?login.token:'';
 if(!token||token.length>8192)throw new ApiError(401,'Inget giltigt administratörs-ID.');
 const call=(path:string,opts:Request={})=>request(origin,path,{...opts,token},fetcher);
 const verification=await call('/api/admin/verify',{signal});
 const verified=record(verification.user);
 if(verified.role!=='admin'||verified.isAdmin!==true)throw new ApiError(403,'Administratörsbehörighet krävs.');
 const user=record(login.user);
 const name=typeof user.name==='string'&&user.name.trim()?user.name.trim():'Administratör';
 let canWrite=false,canWriteCases=false,canWriteStock=false,canManage=false;
 if(enableWrites){
  try{const caps=record((await call('/api/admin/mobile-capabilities',{signal})).data);canWrite=caps.version===1&&caps.orderWrites===true;canWriteCases=caps.version===1&&caps.caseWrites===true;canWriteStock=caps.version===1&&caps.stockWrites===true;canManage=caps.version===1&&caps.operationsWrites===true&&caps.catalogWrites===true&&caps.promotionWrites===true;}
  catch(e){if(e instanceof ApiError&&[401,403].includes(e.status))throw e;/* Fail closed: existing backend remains read-only. */}
 }
 const management:Management|null=canManage?{
  capacity:async(current,draft)=>{validateCapacity(draft);if(current.settingsVersion===undefined)throw Error('Version saknas. Uppdatera driftinställningarna.');await call('/api/order/capacity',{method:'PATCH',body:{...draft,expectedSettingsVersion:current.settingsVersion}});},
  closures:async()=>parseClosures((await call('/api/admin/closures')).data),
  previewClosure:async draft=>{if(!validClosure(draft))throw Error('Ogiltigt datum eller tidsintervall.');const r=await call('/api/admin/closures/preview',{method:'POST',body:draft});if(!Number.isInteger(r.affectedOrders)||Number(r.affectedOrders)<0)throw Error('Bokningskontrollen misslyckades.');return Number(r.affectedOrders);},
  createClosure:async(draft,affected)=>{if(!validClosure(draft)||!Number.isInteger(affected)||affected<0)throw Error('Förhandsgranska stängningen först.');await call('/api/admin/closures',{method:'POST',body:{...draft,expectedAffectedOrders:affected}});},
  removeClosure:async closure=>{await call('/api/admin/closures/'+closure.id,{method:'DELETE',body:{expectedUpdatedAt:closure.updatedAt}});},
  catalog:async(product,draft)=>{validateCatalog(draft);if(!product.updatedAt)throw Error('Uppdatera produktlistan först.');await call('/api/food/mobile-admin/'+product.id,{method:'PATCH',body:{...draft,expectedUpdatedAt:product.updatedAt}});},
  discounts:async()=>parseDiscounts((await call('/api/discount/list')).discounts),
  createDiscount:async draft=>{validateDiscount(draft);await call('/api/discount/create',{method:'POST',body:draft});},
  toggleDiscount:async discount=>{await call('/api/discount/toggle/'+discount.id,{method:'PATCH',body:{expectedActive:discount.active}});},
  loyalty:async()=>parseLoyalty(await call('/api/loyalty/admin')),
  saveLoyalty:async(current,draft)=>{validateLoyalty(draft);await call('/api/loyalty/admin',{method:'PUT',body:{...draft,expectedSettingsVersion:current.version}});}
 }:null;
 return {deletionRequests:async signal=>{
  const data=record((await call('/api/admin/account-deletions',{signal})).data);
  if(!Number.isSafeInteger(data.total)||Number(data.total)<0||!Array.isArray(data.items))throw new ApiError(502,'Ogiltigt svar för kontoradering.');
  const items=data.items.map(item=>{const x=record(item);if(typeof x.id!=='string'||!/^[a-f0-9]{24}$/i.test(x.id)||typeof x.email!=='string'||typeof x.requestedAt!=='string'||!Number.isFinite(Date.parse(x.requestedAt)))throw new ApiError(502,'Ogiltig begäran.');return {id:x.id,email:x.email,requestedAt:x.requestedAt};});
  return {total:Number(data.total),items};
 },appStats:async signal=>parseAppStats((await call("/api/admin/mobile-stats",{signal})).data),management,name,mode:'connected',canWrite,canWriteCases,canWriteStock,
  updateStock:async(product,stock)=>{
   if(!canWriteStock||product.stock===null||product.inventoryEpoch==null||!Number.isInteger(stock)||stock<0||stock>10000)throw new ApiError(400,'Lagerändringen är inte giltig.');
   const result=await call('/api/food/stock',{method:'POST',body:{id:product.id,sameDayStock:stock,expectedStock:product.stock,expectedInventoryEpoch:product.inventoryEpoch}});
   if(record(result.data)._id!==product.id)throw new ApiError(502,'Lagerändringen kunde inte bekräftas.');
  },
  replyChat:async(chat,text)=>{
   if(!canWriteCases||!chat.updatedAt||chat.archived||chat.status==='closed'||!text.trim()||text.length>1000)throw new ApiError(400,'Chattsvar är inte tillåtet.');
   const result=record(await rawRequest(origin,'/api/chat/staff/conversations/'+chat.id+'/reply',{method:'POST',token,body:{text:text.trim(),expectedUpdatedAt:chat.updatedAt}},fetcher));
   if(result.status!=='staff'||!Array.isArray(result.messages))throw new ApiError(502,'Chattsvaret kunde inte bekräftas.');
  },
  reviewOffer:async(offer,status,text)=>{
   if(!canWriteCases||!offer.updatedAt||!['new','contacted','offered','accepted','closed'].includes(status)||text.length>1800||(['offered','accepted'].includes(status)&&!text.trim()))throw new ApiError(400,'Offertändringen är inte giltig.');
   const result=await call('/api/customer-plans/admin/'+offer.id,{method:'PATCH',body:{status,offer:text.trim(),expectedUpdatedAt:offer.updatedAt}});
   if(record(result.item)._id!==offer.id)throw new ApiError(502,'Offertändringen kunde inte bekräftas.');
  },
  offers:async signal=>{
   const all:Offer[]=[];let total=0;
   for(let page=1;page<=10;page++){
    const response=await call('/api/customer-plans/admin?kind=business&page='+page,{signal});
    all.push(...parseOffers(response.items));total=Number(response.total);
    if(!Number.isSafeInteger(total)||total<0)throw new ApiError(502,'Felaktigt antal förfrågningar.');
    if(all.length>=total)return all;
   }
   throw new ApiError(503,'Fler än 250 offertförfrågningar – använd adminhemsidan tills listan kan pagineras.');
  },
  chats:async signal=>parseChats(await rawRequest(origin,'/api/chat/staff/conversations',{token,signal},fetcher)),
  pushAvailable:async signal=>{try{return record((await call('/api/admin/mobile-push',{signal})).data).enabled===true;}catch(e){if(e instanceof ApiError&&e.status===404)return false;throw e;}},
  registerPush:async (pushToken,signal)=>{await call('/api/admin/mobile-push/register',{method:'POST',body:{token:pushToken},signal});},
  unregisterPush:async pushToken=>{await call('/api/admin/mobile-push/unregister',{method:'POST',body:{token:pushToken}});},
  orders:async signal=>parseOrders((await call('/api/order/list',{signal})).data),
  products:async signal=>parseProducts((await call(canManage?'/api/food/mobile-admin':'/api/food/list',{signal})).data),
  capacity:async signal=>parseCapacity((await call('/api/order/capacity',{signal})).data),
  recipes:async signal=>parseRecipes((await call('/api/kitchen-recipe/list',{signal})).data),
  mutate:async(order,action,signal)=>{
   if(!canWrite)throw new ApiError(403,'Orderändringar är inte aktiverade för denna anslutning.');
   const req=mutationRequest(order,action);
   const payload=await call(req.path,{method:req.method,body:req.body,signal});
   const updated=parseOrder(payload.data);
   if(updated.id!==order.id)throw new ApiError(502,'Servern svarade med fel order.');
   return updated;
  }
 };
}
