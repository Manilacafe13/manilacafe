export type Method='pickup'|'delivery'|'unknown';
export type Group='active'|'paused'|'pending'|'completed'|'cancelled'|'review';
export type OrderItem={id:string;name:string;quantity:number;flavor:string;choices:string[];bundleKey:string;valid:boolean};
export type Order={id:string;status:string;paid:boolean;method:Method;date:string;time:string;createdAt:string;paidAt:string;amount:number|null;
 customer:{name:string;email:string;phone:string;street:string;city:string;zipcode:string};items:OrderItem[];bundles:string[];
 paused:boolean;workflowVersion:number;kitchenVersion:number;checked:string[];packed:boolean;valid:boolean;etaReview:boolean;
 notice:string|null};
export type Product={description?:string;updatedAt?:string;archived?:boolean;id:string;name:string;category:string;price:number|null;stock:number|null;inventoryEpoch?:number|null;prep:number|null;unavailable:boolean};
export type Capacity={settingsVersion?:string|null;staff:number;work:number;activeOrders:number;extra:number;driverWait:number;driverQueue:number;asOf:string;closures:{date:string;message:string;start:number|null;end:number|null}[]};
export type Recipe={id:string;name:string;foodId:string;ingredients:string[];steps:string[]};
export const STATUS=['Inväntar betalning','Betalning mottagen','Betalning mottagen - lagerkontroll krävs','Beställning mottagen','Förbereds','Redo för upphämtning','Upphämtad','På väg','Levererad','Avbruten'] as const;
const closed=new Set(['Upphämtad','Levererad','Avbruten']);
export const groups:{id:Group;label:string}[]=[{id:'active',label:'Pågående'},{id:'paused',label:'Vilande'},{id:'pending',label:'Obetalda'},{id:'completed',label:'Arkiv'},{id:'cancelled',label:'Avbrutna'},{id:'review',label:'Kontroll'}];
const obj=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
const arr=(x:unknown):unknown[]=>Array.isArray(x)?x:[];
const str=(x:unknown)=>typeof x==='string'?x.trim():'';
const id=(x:unknown)=>{const s=str(x)||str(obj(x)._id);return /^[a-f0-9]{24}$/i.test(s)?s:'';};
const integer=(x:unknown,min:number,max:number):number|null=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max?x:null;
const money=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
const dateValue=(x:unknown)=>typeof x==='string'&&Number.isFinite(Date.parse(x))?x:'';
export const formatMoney=(n:number|null)=>n===null?'Belopp saknas':new Intl.NumberFormat('sv-SE',{style:'currency',currency:'SEK'}).format(n);
export const reference=(o:Order)=>'#'+o.id.slice(-8).toUpperCase();
export const stockholmDay=(date=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export function formatDay(date:string){return dateValue(date)?new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',day:'numeric',month:'short',year:'numeric'}).format(new Date(date)):'Datum saknas';}
export function requestedDay(o:Order){return o.date?stockholmDay(new Date(o.date)):'';}
export function dateKind(o:Order,today=stockholmDay()){const date=requestedDay(o);return !date?'Datum saknas':date<today?'Försenad':date===today?'Idag':'Kommande';}
function parseChoices(item:Record<string,unknown>){
 const raw=obj(item.customizations);const choices:string[]=[];
 let valid=true;
 for(const entry of arr(raw.removedIngredients)){const name=str(obj(entry).name);if(name)choices.push('UTAN '+name);else valid=false;}
 for(const entry of arr(raw.extras)){const e=obj(entry),name=str(e.name),quantity=integer(e.quantity,1,1000);if(!name||quantity===null){valid=false;choices.push('Extra: kontrollera sparat kundval');}else choices.push('EXTRA '+quantity+' × '+name);}
 if((raw.removedIngredients!==undefined&&raw.removedIngredients!==null&&!Array.isArray(raw.removedIngredients))||(raw.extras!==undefined&&raw.extras!==null&&!Array.isArray(raw.extras)))valid=false;
 return {choices,valid};
}
function parseItem(raw:unknown):OrderItem{
 const i=obj(raw),quantity=integer(i.quantity,1,1000),name=str(i.name),custom=parseChoices(i);
 return {id:id(i.foodId)||id(i.productId)||id(i._id)||id(i.id),name:name||'Produktnamn saknas',quantity:quantity??0,flavor:str(i.flavor),choices:custom.choices,bundleKey:str(i.bundleKey),valid:!!name&&quantity!==null&&custom.valid};
}
export function parseOrder(value:unknown):Order{
 const x=obj(value),orderId=id(x._id);if(!orderId)throw Error('Ogiltigt order-ID i serverns svar.');
 const items=arr(x.items).map(parseItem),k=obj(x.kitchenProgress),address=obj(x.address),notice=obj(x.orderStatusNotice);
 const workflowVersion=x.workflowVersion===undefined||x.workflowVersion===null?0:integer(x.workflowVersion,0,Number.MAX_SAFE_INTEGER);
 const kitchenVersion=k.version===undefined||k.version===null?0:integer(k.version,0,Number.MAX_SAFE_INTEGER);
 const method:Method=x.deliveryMethod==='pickup'||x.deliveryMethod==='delivery'?x.deliveryMethod:'unknown';
 const status=str(x.status)||'Status saknas',knownStatus=STATUS.includes(status as typeof STATUS[number]);
 const checked=arr(k.checkedUnits).filter((v):v is string=>typeof v==='string');
 const count=items.reduce((n,i)=>n+i.quantity,0);
 const noticeState=notice.status===status?(notice.sentAt?'E-post accepterad av leverantören':Number(notice.attempts)>=8?'Avisering misslyckades – kontakta kunden manuellt':Number(notice.attempts)>0?'Avisering skickas eller försöker igen':'Kundavisering köad'):null;
 const order:Order={id:orderId,status,paid:x.payment===true,method,date:dateValue(x.requestedDate),time:str(x.requestedTime),createdAt:dateValue(x.createdAt)||dateValue(x.date),paidAt:dateValue(x.paymentProcessedAt),amount:money(x.amount),
 customer:{name:[str(address.firstName),str(address.lastName)].filter(Boolean).join(' ')||'Namn saknas',email:str(address.email),phone:str(address.phone),street:str(address.street),city:str(address.city),zipcode:str(address.zipcode)},
 items,bundles:arr(x.bundles).map(b=>str(obj(b).name)).filter(Boolean),paused:x.kitchenPaused===true,workflowVersion:workflowVersion??0,kitchenVersion:kitchenVersion??0,checked,packed:k.packed===true,
 valid:knownStatus&&typeof x.payment==='boolean'&&method!=='unknown'&&items.length>0&&items.every(i=>i.valid)&&count>0&&count<=1000&&workflowVersion!==null&&kitchenVersion!==null,
 etaReview:x.etaNeedsReview===true,notice:noticeState};
 const allowed=new Set(kitchenUnits(order).map(u=>u.key));
 if(checked.length!==arr(k.checkedUnits).length||new Set(checked).size!==checked.length||checked.some(key=>!allowed.has(key))||(order.packed&&checked.length!==allowed.size))order.valid=false;
 if((method==='pickup'&&['På väg','Levererad'].includes(status))||(method==='delivery'&&['Redo för upphämtning','Upphämtad'].includes(status)))order.valid=false;
 return order;
}
export function parseOrders(value:unknown):Order[]{
 if(!Array.isArray(value))throw Error('Orderlistan saknas i serverns svar.');
 const orders=value.map(parseOrder);if(new Set(orders.map(o=>o.id)).size!==orders.length)throw Error('Dubbletter i orderlistan.');return orders;
}
export function orderGroup(o:Order):Group{
 if(o.status==='Avbruten')return 'cancelled';if(!o.valid)return 'review';
 if(['Upphämtad','Levererad'].includes(o.status))return 'completed';if(!o.paid)return 'pending';if(o.paused)return 'paused';return 'active';
}
export const kitchenUnits=(o:Order)=>o.items.reduce<{key:string;item:OrderItem;index:number}[]>((units,item,row)=>{
 if(units.length+item.quantity>1000)return units;
 for(let unit=0;unit<item.quantity;unit++)units.push({key:row+':'+unit,item,index:unit+1});return units;
},[]);
export function kitchenReady(o:Order){const units=kitchenUnits(o),checked=new Set(o.checked);return o.valid&&units.length>0&&checked.size===units.length&&units.every(u=>checked.has(u.key))&&o.packed;}
export const canPrepare=(o:Order)=>o.valid&&o.paid&&!o.paused&&!closed.has(o.status)&&o.status!=='Betalning mottagen - lagerkontroll krävs';
export const canPause=(o:Order)=>canPrepare(o)&&['Betalning mottagen','Beställning mottagen','Förbereds','Redo för upphämtning'].includes(o.status);
export const canResume=(o:Order)=>o.valid&&o.paid&&o.paused&&['Betalning mottagen','Beställning mottagen','Förbereds','Redo för upphämtning'].includes(o.status);
export const canReopen=(o:Order)=>o.valid&&o.paid&&['Levererad','Upphämtad'].includes(o.status);
export type NextStatus={status:string;label:string;requiresPack:boolean;confirm:string|null};
export function nextStatus(o:Order):NextStatus|null{
 if(!canPrepare(o))return null;
 if(['Betalning mottagen','Beställning mottagen'].includes(o.status))return {status:'Förbereds',label:'Börja förbereda',requiresPack:false,confirm:null};
 if(o.status==='Förbereds')return o.method==='pickup'?{status:'Redo för upphämtning',label:'Markera klar för upphämtning',requiresPack:true,confirm:'Beställningen blir redo för avhämtning och kunden kan se den nya statusen.'}:{status:'På väg',label:'Markera som på väg',requiresPack:true,confirm:'Bekräfta att leveransen faktiskt har påbörjats.'};
 if(o.status==='Redo för upphämtning')return {status:'Upphämtad',label:'Bekräfta upphämtad',requiresPack:true,confirm:'Bekräfta att kunden har tagit emot beställningen.'};
 if(o.status==='På väg')return {status:'Levererad',label:'Bekräfta levererad',requiresPack:true,confirm:'Bekräfta att kunden har mottagit leveransen.'};
 return null;
}
export type Mutation={kind:'kitchen';action:'check'|'uncheck'|'pack'|'unpack';unitKey?:string}|{kind:'status';status:string}|{kind:'workflow';action:'pause'|'resume'|'reopen'};
export function validateMutation(o:Order,m:Mutation){
 if(m.kind==='kitchen'){
  if(!canPrepare(o))throw Error('Ordern kan inte ändras i köket.');
  const units=kitchenUnits(o),keys=new Set(units.map(u=>u.key));
  if((m.action==='check'||m.action==='uncheck')&&(!m.unitKey||!keys.has(m.unitKey)))throw Error('Ogiltig produktenhet.');
  if(m.action==='pack'&&(o.checked.length!==units.length||!units.every(u=>o.checked.includes(u.key))||!units.length))throw Error('Bocka av alla produkter före packning.');
 }else if(m.kind==='status'){
  const next=nextStatus(o);if(!next||m.status!==next.status)throw Error('Statusen matchar inte nästa ordersteg.');
  if(next.requiresPack&&!kitchenReady(o))throw Error('Kontrollera alla produkter och packningen först.');
 }else{
  if(m.action==='pause'&&!canPause(o)||m.action==='resume'&&!canResume(o)||m.action==='reopen'&&!canReopen(o))throw Error('Orderåtgärden är inte tillåten.');
 }
}
export function sortedOrders(orders:Order[],group:Group){
 return orders.filter(o=>orderGroup(o)===group).sort((a,b)=>{
 if(group==='completed'||group==='cancelled')return b.createdAt.localeCompare(a.createdAt);
 const key=(o:Order)=>(requestedDay(o)||'9999-12-31')+'T'+(/^\d{2}:\d{2}/.exec(o.time)?.[0]||'23:59');
 return key(a).localeCompare(key(b))||a.id.localeCompare(b.id);});
}
export function parseProducts(value:unknown):Product[]{
 if(!Array.isArray(value))throw Error('Produktlista saknas.');
 return value.map(raw=>{const p=obj(raw),productId=id(p._id);if(!productId||!str(p.name))throw Error('Ogiltig produkt.');
 return {id:productId,description:str(p.description),updatedAt:dateValue(p.updatedAt),archived:p.archived===true,name:str(p.name),category:str(p.category),price:money(p.priceIncludingVat),stock:integer(p.sameDayStock,0,10000),inventoryEpoch:p.inventoryEpoch===undefined?0:integer(p.inventoryEpoch,0,Number.MAX_SAFE_INTEGER),prep:integer(p.preparationMinutes,0,720),unavailable:p.archived===true||p.unavailable===true||p.available===false||p.isAvailable===false};});
}
export function parseCapacity(value:unknown):Capacity{
 const p=obj(value);const staff=integer(p.staff,1,10),work=integer(p.work,0,10000000),activeOrders=integer(p.activeOrders,0,1000000),extra=integer(p.extra,0,240),driverWait=integer(p.driverWait,0,240),driverQueue=integer(p.driverQueue,0,60);
 if(staff===null||work===null||activeOrders===null||extra===null||driverWait===null||driverQueue===null)throw Error('Kapacitetsuppgifter saknas.');
 return {settingsVersion:p.settingsVersion===null?null:dateValue(p.settingsVersion)||undefined,staff,work,activeOrders,extra,driverWait,driverQueue,asOf:dateValue(p.asOf),closures:arr(p.closures).map(c=>{const x=obj(c);return {date:str(x.date),message:str(x.message),start:integer(x.start,0,1440),end:integer(x.end,0,1440)};})};
}
export function parseRecipes(value:unknown):Recipe[]{
 if(!Array.isArray(value))throw Error('Receptlista saknas.');
 return value.map(item=>{const r=obj(item);return {id:id(r._id),foodId:id(r.foodId),name:str(r.name),ingredients:arr(r.ingredients).map(x=>typeof x==='string'?x:[obj(x).amount??obj(x).quantity,obj(x).unit,obj(x).name].filter(v=>v!==undefined&&v!==null&&String(v).trim()).join(' ')).filter(Boolean),steps:arr(r.steps).map(x=>str(x)||str(obj(x).text)).filter(Boolean)};});
}
export function recipeFor(item:OrderItem,recipes:Recipe[]){
 return (item.id?recipes.find(r=>r.foodId===item.id):undefined)??recipes.find(r=>r.name&&r.name.toLocaleLowerCase('sv-SE')===item.name.toLocaleLowerCase('sv-SE'))??null;
}
