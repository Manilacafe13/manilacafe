import {demoAppStats} from "./appStats.ts";
import {validateCapacity,validateCatalog,validateDiscount,validateLoyalty,type Management,type Closure,type Discount,type LoyaltyAdmin} from './management.ts';
import {parseOffers,parseChats,type Offer,type Chat,type Kind} from './inbox.ts';
import {parseOrders,parseProducts,parseCapacity,stockholmDay,validateMutation,kitchenUnits,type Order,type Mutation,type Recipe} from './models.ts';
import {ApiError,type AdminClient} from './api.ts';
const id=(n:number)=>n.toString(16).padStart(24,'0');
function tomorrow(date:string){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);}
export function demoOrders(now=new Date()){
 const today=stockholmDay(now),future=tomorrow(today);
 const make=(n:number,status:string,method:'pickup'|'delivery',time:string,items:unknown[],extra:Record<string,unknown>={})=>({_id:id(n),payment:true,status,deliveryMethod:method,requestedDate:today+'T12:00:00Z',requestedTime:time,createdAt:now.toISOString(),amount:207,address:{firstName:'Testkund',lastName:String.fromCharCode(64+n),email:'test@example.invalid',phone:'',street:method==='delivery'?'Exempeladress (test)':'',city:'Göteborg'},items,kitchenProgress:{version:0,checkedUnits:[],packed:false},workflowVersion:0,...extra});
 return parseOrders([
 make(1,'Betalning mottagen','pickup','16:00-16:20',[{_id:id(101),name:'Chicken Adobo',quantity:1,customizations:{removedIngredients:[{name:'Lök'}]}},{_id:id(102),name:'Mango Sago',quantity:2}],{amount:249}),
 make(2,'Förbereds','delivery','16:30-16:50',[{_id:id(103),name:'Pancit med räkor',quantity:1},{_id:id(104),name:'Ube cheesecake',quantity:1}],{kitchenProgress:{version:1,checkedUnits:['0:0'],packed:false},amount:216}),
 make(3,'Redo för upphämtning','pickup','17:00-17:20',[{_id:id(104),name:'Ube cheesecake',quantity:2}],{kitchenProgress:{version:3,checkedUnits:['0:0','0:1'],packed:true},amount:138}),
 make(4,'Beställning mottagen','pickup','12:00-12:20',[{_id:id(105),name:'Mango Float',quantity:3}],{requestedDate:future+'T12:00:00Z',kitchenPaused:true,workflowVersion:1,amount:150}),
 make(5,'Inväntar betalning','delivery','17:30-17:50',[{_id:id(102),name:'Mango Sago',quantity:2}],{payment:false,amount:116}),
 make(6,'Upphämtad','pickup','14:00-14:20',[{_id:id(101),name:'Chicken Adobo',quantity:1}],{kitchenProgress:{version:3,checkedUnits:['0:0'],packed:true},amount:137})
 ]);
}
export function createDemoClient(now=new Date()):AdminClient{
 let orders=demoOrders(now),sequence=1000;
 let offers:Offer[]=parseOffers([{_id:id(201),name:'Testföretag A',company:'Exempelkontoret',email:'test@example.invalid',status:'new',createdAt:now.toISOString(),updatedAt:now.toISOString(),notes:'Önskar offert för ett företagsevent.',people:'20',businessType:'events'}]);
 let chats:Chat[]=parseChats([{_id:id(301),customerName:'Testkund Chatt',status:'needs_staff',createdAt:now.toISOString(),lastMessageAt:now.toISOString(),messages:[{_id:id(302),role:'customer',text:'Hej! Kan jag beställa inför en födelsedag?',at:now.toISOString()}]}]);

 const copy=<T>(value:T):T=>JSON.parse(JSON.stringify(value));
 const recipes:Recipe[]=[]; // Deliberately do not invent actual cooking instructions.
 const products=parseProducts([{_id:id(101),name:'Chicken Adobo',category:'Maträtter',priceIncludingVat:137,sameDayStock:5,preparationMinutes:20},{_id:id(102),name:'Mango Sago',category:'Sago',priceIncludingVat:58,sameDayStock:12,preparationMinutes:10},{_id:id(103),name:'Pancit med räkor',category:'Maträtter',priceIncludingVat:147,sameDayStock:2,preparationMinutes:25},{_id:id(104),name:'Ube cheesecake',category:'Ube cake',priceIncludingVat:69,sameDayStock:0,preparationMinutes:15},{_id:id(105),name:'Mango Float',category:'Floats',priceIncludingVat:50,sameDayStock:8,preparationMinutes:10}]);
 let capacitySettings={staff:2,extra:0,driverWait:0},settingsVersion:string|null=null,closures:Closure[]=[],discounts:Discount[]=[];
 let loyalty:LoyaltyAdmin={settings:{enabled:false,minimumOre:10000,firstCapOre:6000,secondCapOre:10000,firstProducts:[],secondProducts:[]},version:null,products:products.map(p=>({id:p.id,name:p.name,price:p.price||0})),members:0,stamps:0};
 for(const p of products){p.description='Testprodukt – exempelbeskrivning.';p.updatedAt=now.toISOString();}
 const management:Management={
  capacity:async(current,draft)=>{validateCapacity(draft);if(current.settingsVersion!==settingsVersion)throw Error('Inställningarna har ändrats.');capacitySettings={...draft};settingsVersion=new Date().toISOString();},
  closures:async()=>copy(closures),previewClosure:async draft=>orders.filter(o=>o.date.startsWith(draft.date)&&o.paid).length,
  createClosure:async(draft,affected)=>{if(affected!==orders.filter(o=>o.date.startsWith(draft.date)&&o.paid).length)throw Error('Bokningarna har ändrats.');if(closures.some(c=>c.date===draft.date&&c.start===draft.start&&c.end===draft.end))throw Error('Stängningen finns redan.');closures.push({...draft,id:id(++sequence),updatedAt:new Date().toISOString()});},
  removeClosure:async c=>{closures=closures.filter(x=>x.id!==c.id);},
  catalog:async(p,draft)=>{validateCatalog(draft);const row=products.find(x=>x.id===p.id);if(!row||row.updatedAt!==p.updatedAt)throw Error('Produkten har ändrats.');Object.assign(row,{name:draft.name,category:draft.category,description:draft.description,price:draft.priceIncludingVat,prep:draft.preparationMinutes,archived:draft.archived,unavailable:draft.archived,updatedAt:new Date().toISOString()});},
  discounts:async()=>copy(discounts),createDiscount:async d=>{validateDiscount(d);if(discounts.some(x=>x.code===d.code))throw Error('Koden finns redan.');discounts.push({id:id(++sequence),code:d.code,type:d.type,value:d.value,minimum:d.minOrderAmount,limit:d.usageLimit,used:0,active:true,expiresAt:d.expiresAt});},
  toggleDiscount:async d=>{const x=discounts.find(x=>x.id===d.id);if(!x||x.active!==d.active)throw Error('Rabattkoden har ändrats.');x.active=!x.active;},
  loyalty:async()=>copy(loyalty),saveLoyalty:async(current,draft)=>{validateLoyalty(draft);if(current.version!==loyalty.version)throw Error('Lojalitetsinställningarna har ändrats.');loyalty={...loyalty,settings:copy(draft),version:new Date().toISOString()};}
 };
 return {appStats:async()=>demoAppStats(now),management,name:'Testpersonal',mode:'demo',canWrite:true,canWriteCases:true,canWriteStock:true,
 updateStock:async(p,stock)=>{const item=products.find(x=>x.id===p.id);if(!item||item.stock!==p.stock)throw Error("Lagret har ändrats.");item.stock=stock;},
 replyChat:async(chat,text)=>{if(!text.trim()||chat.archived||chat.status==='closed')throw Error('Chattsvaret är inte tillåtet.');chats=chats.map(c=>c.id===chat.id?{...c,status:'staff',updatedAt:new Date().toISOString(),messages:[...c.messages,{id:String(Date.now()),role:'staff',text:text.trim(),at:new Date().toISOString()}]}:c);},
 reviewOffer:async(q,status,text)=>{if(['offered','accepted'].includes(status)&&!text.trim())throw Error('Ange offerten först.');offers=offers.map(o=>o.id===q.id?{...o,status,offer:text.trim(),updatedAt:new Date().toISOString()}:o);},
 offers:async()=>copy(offers),chats:async()=>copy(chats),pushAvailable:async()=>false,registerPush:async()=>{throw Error('Push skickas inte i demoläge.');},unregisterPush:async()=>{},
 simulate:(kind:Kind)=>{const n=++sequence,at=new Date().toISOString();
  if(kind==='order'){const next={...copy(demoOrders(new Date())[0]),id:id(n),createdAt:at,paidAt:at,customer:{...demoOrders(new Date())[0].customer,name:'Ny testkund'}};orders=[next,...orders];}
  if(kind==='offer')offers=[...parseOffers([{_id:id(n),name:'Testföretag '+n,company:'Exempelföretag',email:'test@example.invalid',notes:'Önskar testoffert för event.',status:'new',createdAt:at,updatedAt:at}]),...offers];
  if(kind==='chat')chats=[...parseChats([{_id:id(n),customerName:'Ny testchatt',status:'needs_staff',createdAt:at,lastMessageAt:at,messages:[{_id:id(n+100000),role:'customer',text:'Det här är ett testmeddelande.',at}]}]),...chats];
 },
 orders:async()=>copy(orders),products:async()=>copy(products),
 capacity:async()=>parseCapacity({ ...capacitySettings,settingsVersion,work:45,activeOrders:orders.filter(o=>o.paid&&!o.paused&&['Betalning mottagen','Beställning mottagen','Förbereds'].includes(o.status)).length,driverQueue:orders.some(o=>o.status==='På väg')?15:0,asOf:now.toISOString(),closures}),
 recipes:async()=>copy(recipes),
 mutate:async(snapshot:Order,action:Mutation)=>{
  const current=orders.find(o=>o.id===snapshot.id);
  if(!current||current.status!==snapshot.status||current.kitchenVersion!==snapshot.kitchenVersion||current.workflowVersion!==snapshot.workflowVersion)throw new ApiError(409,'Testordern har ändrats. Uppdatera ordern.');
  validateMutation(current,action);const updated=copy(current);
  if(action.kind==='kitchen'){
   const checked=new Set(current.checked);
   if(action.action==='check'&&action.unitKey)checked.add(action.unitKey);
   if(action.action==='uncheck'&&action.unitKey)checked.delete(action.unitKey);
   updated.checked=kitchenUnits(current).filter(u=>checked.has(u.key)).map(u=>u.key);
   updated.packed=action.action==='pack';
   updated.kitchenVersion++;
  }else if(action.kind==='status'){
   updated.status=action.status;
   updated.notice=['Redo för upphämtning','På väg','Levererad','Upphämtad'].includes(action.status)?'Teststatus – inga kundmeddelanden skickas':null;
  }else{updated.paused=action.action==='pause';if(action.action==='reopen')updated.status='Förbereds';updated.workflowVersion++;}
  orders=orders.map(o=>o.id===updated.id?updated:o);
  return copy(updated);
 }};
}
