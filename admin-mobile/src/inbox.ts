import {orderGroup,type Order} from './models.ts';
export type Kind='order'|'offer'|'chat';
export type Offer={id:string;name:string;company:string;email:string;phone:string;notes:string;people:string;businessType:string;city:string;status:string;offer:string;at:string;updatedAt:string};
export type Message={id:string;role:'customer'|'bot'|'staff';text:string;at:string};
export type Chat={id:string;name:string;phone:string;status:string;archived:boolean;at:string;createdAt:string;updatedAt:string;messages:Message[]};
export type Signal={key:string;kind:Kind;targetId:string;at:string;title:string;subtitle:string;waiting:boolean};
const obj=(x:unknown)=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
const str=(x:unknown)=>typeof x==='string'?x:'';
const id=(x:unknown)=>typeof x==='string'&&/^[a-f0-9]{24}$/i.test(x)?x:'';
const date=(x:unknown)=>typeof x==='string'&&Number.isFinite(Date.parse(x))?x:'';
export const labels={order:'Ordrar',offer:'Offerter',chat:'Chatt'};
export const titles={order:'Ny betald beställning',offer:'Ny offertförfrågan',chat:'Nytt kundmeddelande'};
export function parseOffers(raw:unknown):Offer[]{
 if(!Array.isArray(raw))throw Error('Offertlistan saknas.');
 return raw.map(x=>{const r=obj(x),key=id(r._id);if(!key||!date(r.createdAt)||!['new','contacted','offered','accepted','closed'].includes(str(r.status)))throw Error('Ogiltig offertförfrågan.');
 return {id:key,name:str(r.name),company:str(r.company),email:str(r.email),phone:str(r.phone),notes:str(r.notes),people:str(r.people),businessType:str(r.businessType),city:str(r.city),status:str(r.status),offer:str(r.offer),at:date(r.createdAt),updatedAt:date(r.updatedAt)};});
}
export function parseChats(raw:unknown):Chat[]{
 if(!Array.isArray(raw))throw Error('Chattlistan saknas.');
 return raw.map(x=>{const r=obj(x),key=id(r._id);if(!key||!Array.isArray(r.messages)||!['bot','needs_staff','staff','closed'].includes(str(r.status)))throw Error('Ogiltig chatt.');
 return {id:key,name:str(r.customerName),phone:str(r.customerPhone),status:str(r.status),archived:!!r.archivedAt,at:date(r.lastMessageAt)||date(r.updatedAt)||date(r.createdAt),createdAt:date(r.createdAt),updatedAt:date(r.updatedAt)||date(r.lastMessageAt)||date(r.createdAt),messages:r.messages.map((value,i)=>{const m=obj(value),role=str(m.role);if(!['customer','bot','staff'].includes(role)||!date(m.at))throw Error('Ogiltigt chattmeddelande.');return {id:id(m._id)||String(i)+':'+date(m.at),role:role as Message['role'],text:str(m.text),at:date(m.at)};})};});
}
export const needsChat=(c:Chat)=>{
 if(c.archived||c.status==='closed')return false;
 const last=c.messages.findLast(m=>m.role==='customer'||m.role==='staff');
 return c.status==='needs_staff'||last?.role==='customer'||(!last&&c.status==='bot');
};
export const taskCounts=(orders:Order[],offers:Offer[],chats:Chat[])=>({order:orders.filter(o=>o.paid&&orderGroup(o)!=='completed'&&orderGroup(o)!=='cancelled'&&o.status!=='Avbruten'&&!o.paused).length,offer:offers.filter(o=>o.status==='new').length,chat:chats.filter(needsChat).length});
export function signalsFor(orders:Order[],offers:Offer[],chats:Chat[]):Signal[]{
 const rows:Signal[]=[];
 for(const o of orders)if(o.paid&&o.status!=='Avbruten')rows.push({key:'order:'+o.id,kind:'order',targetId:o.id,at:o.paidAt||o.createdAt,title:titles.order,subtitle:'#'+o.id.slice(-8)+' · '+(o.method==='delivery'?'Leverans':'Avhämtning')+' · '+o.time,waiting:!['Upphämtad','Levererad'].includes(o.status)&&!o.paused});
 for(const o of offers)rows.push({key:'offer:'+o.id,kind:'offer',targetId:o.id,at:o.at,title:titles.offer,subtitle:o.company||o.name||'Företagsförfrågan',waiting:o.status==='new'});
 for(const c of chats){
  const messages=c.messages.filter(m=>m.role==='customer');
  if(messages.length){
   // One visible row per chat, refreshed on the latest customer message (never bot/staff replies).
   const last=messages.at(-1)!;
   rows.push({key:'chat:'+c.id+':'+last.id,kind:'chat',targetId:c.id,at:last.at,title:titles.chat,subtitle:c.name||'Webbchatt',waiting:needsChat(c)});
  }else if(c.createdAt)rows.push({key:'chat:'+c.id+':created',kind:'chat',targetId:c.id,at:c.createdAt,title:'Ny kundchatt',subtitle:c.name||'Webbchatt',waiting:needsChat(c)});
 }
 return rows.sort((a,b)=>b.at.localeCompare(a.at)||a.key.localeCompare(b.key));
}
export function notificationTarget(raw:unknown):{kind:Kind;targetId:string}|null{
 const r=obj(raw),key=id(r.targetId),kind=str(r.kind);
 return key&&['order','offer','chat'].includes(kind)?{kind:kind as Kind,targetId:key}:null;
}
export function newSignals(rows:Signal[],seen:ReadonlySet<string>){return rows.filter(r=>!seen.has(r.key));}
