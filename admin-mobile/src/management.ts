import type {Product,Capacity} from './models.ts';
export type Closure={id:string;date:string;start:number;end:number;message:string;updatedAt:string};
export type ClosureDraft=Omit<Closure,'id'|'updatedAt'>;
export type CapacityDraft={staff:number;extra:number;driverWait:number};
export type CatalogDraft={name:string;description:string;category:string;priceIncludingVat:number;preparationMinutes:number;archived:boolean};
export type Discount={id:string;code:string;type:'percentage'|'fixed';value:number;minimum:number;limit:number|null;used:number;active:boolean;expiresAt:string|null};
export type DiscountDraft={code:string;type:'percentage'|'fixed';value:number;minOrderAmount:number;usageLimit:number|null;expiresAt:string|null};
export type LoyaltyDraft={enabled:boolean;minimumOre:number;firstCapOre:number;secondCapOre:number;firstProducts:string[];secondProducts:string[]};
export type LoyaltyAdmin={settings:LoyaltyDraft;version:string|null;products:{id:string;name:string;price:number}[];members:number;stamps:number};
export type Management={
 capacity:(current:Capacity,draft:CapacityDraft)=>Promise<void>;
 closures:()=>Promise<Closure[]>;previewClosure:(draft:ClosureDraft)=>Promise<number>;createClosure:(draft:ClosureDraft,affected:number)=>Promise<void>;removeClosure:(closure:Closure)=>Promise<void>;
 catalog:(product:Product,draft:CatalogDraft)=>Promise<void>;
 discounts:()=>Promise<Discount[]>;createDiscount:(draft:DiscountDraft)=>Promise<void>;toggleDiscount:(discount:Discount)=>Promise<void>;
 loyalty:()=>Promise<LoyaltyAdmin>;saveLoyalty:(current:LoyaltyAdmin,draft:LoyaltyDraft)=>Promise<void>;
};
const obj=(x:unknown)=>x&&typeof x==='object'?x as Record<string,unknown>:{};
const str=(x:unknown)=>typeof x==='string'?x:'';
const id=(x:unknown)=>/^[a-f0-9]{24}$/i.test(str(x))?str(x):'';
const num=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)?x:NaN;
const integer=(x:unknown,min:number,max:number)=>Number.isInteger(x)&&Number(x)>=min&&Number(x)<=max;
export function minuteFromInput(value:string,allowEnd=false){if(allowEnd&&value==='24:00')return 1440;const m=/^(\d{2}):(\d{2})$/.exec(value);return m&&Number(m[1])<24&&Number(m[2])<60?Number(m[1])*60+Number(m[2]):null;}
export function validClosure(d:ClosureDraft){return /^\d{4}-\d{2}-\d{2}$/.test(d.date)&&Number.isFinite(Date.parse(d.date))&&new Date(d.date).toISOString().slice(0,10)===d.date&&integer(d.start,0,1439)&&integer(d.end,1,1440)&&d.start<d.end&&d.message.length<=240;}
export function validateCapacity(d:CapacityDraft){if(!integer(d.staff,1,10)||!integer(d.extra,0,240)||!integer(d.driverWait,0,240))throw Error('Ange 1–10 personal och väntetid 0–240 minuter.');}
export function validateCatalog(d:CatalogDraft){if(!d.name.trim()||d.name.length>100||!d.description.trim()||d.description.length>1000||!d.category.trim()||d.category.length>100||!integer(d.priceIncludingVat,1,100000)||!integer(d.preparationMinutes,0,720)||typeof d.archived!=='boolean')throw Error('Kontrollera produktuppgifterna. Pris ska vara heltal i kronor.');}
export function parseClosures(raw:unknown):Closure[]{if(!Array.isArray(raw))throw Error('Stängningar saknas.');return raw.map(x=>{const r=obj(x),d={id:id(r._id),date:str(r.date),start:num(r.start),end:num(r.end),message:str(r.message),updatedAt:str(r.updatedAt)};if(!d.id||!validClosure(d)||!Number.isFinite(Date.parse(d.updatedAt)))throw Error('Stängning saknar giltig version.');return d;});}
export function parseDiscounts(raw:unknown):Discount[]{if(!Array.isArray(raw))throw Error('Rabattlistan saknas.');return raw.map(x=>{const r=obj(x),type=r.type;if(!id(r._id)||!str(r.code)||!(type==='fixed'||type==='percentage')||!(num(r.value)>0)||typeof r.isActive!=='boolean')throw Error('Ogiltig rabattkod.');return {id:id(r._id),code:str(r.code),type,value:num(r.value),minimum:num(r.minOrderAmount)||0,limit:r.usageLimit==null?null:num(r.usageLimit),used:num(r.usedCount)||0,active:r.isActive,expiresAt:str(r.expiresAt)||null};});}
export function validateDiscount(d:DiscountDraft){if(!/^[A-Z0-9_-]{1,50}$/.test(d.code)||!(d.value>0)||!Number.isFinite(d.value)||(d.type==='percentage'&&d.value>100)||!Number.isFinite(d.minOrderAmount)||d.minOrderAmount<0||d.usageLimit!==null&&!integer(d.usageLimit,1,1000000)||d.expiresAt!==null&&(!Number.isFinite(Date.parse(d.expiresAt))||Date.parse(d.expiresAt)<=Date.now()))throw Error('Kontrollera kod, rabatt, gräns och datum.');}
export function parseLoyalty(raw:unknown):LoyaltyAdmin{
 const r=obj(raw),s=obj(r.settings),stats=obj(r.stats),ids=(x:unknown)=>Array.isArray(x)?x.map(id).filter(Boolean):[];
 const settings={enabled:s.enabled===true,minimumOre:num(s.minimumOre),firstCapOre:num(s.firstCapOre),secondCapOre:num(s.secondCapOre),firstProducts:ids(s.firstProducts),secondProducts:ids(s.secondProducts)};
 if(typeof s.enabled!=='boolean'||!integer(settings.minimumOre,10000,1000000)||!integer(settings.firstCapOre,100,10000)||!integer(settings.secondCapOre,100,10000)||!Array.isArray(r.products))throw Error('Ogiltiga lojalitetsinställningar.');
 const version=s.settingsVersion===null?null:str(s.settingsVersion);if(version!==null&&!Number.isFinite(Date.parse(version)))throw Error('Version för lojalitetsinställningar saknas.');
 return {settings,version,products:r.products.flatMap(x=>{const p=obj(x);return id(p._id)&&str(p.name)&&num(p.priceIncludingVat)>0?[{id:id(p._id),name:str(p.name),price:num(p.priceIncludingVat)}]:[];}),members:num(stats.members)||0,stamps:num(stats.stamps)||0};
}
export function validateLoyalty(d:LoyaltyDraft){if(typeof d.enabled!=='boolean'||!integer(d.minimumOre,10000,1000000)||!integer(d.firstCapOre,100,10000)||!integer(d.secondCapOre,100,10000)||d.firstCapOre>d.secondCapOre||d.enabled&&(!d.firstProducts.length||!d.secondProducts.length))throw Error('Ange giltiga nivåer och belöningsprodukter.');}

export function stockholmExpiry(value:string):string|null {
 if(!value.trim())return null;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)return 'invalid';
 const noon=new Date(value+'T12:00:00Z');
 const offset=new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Stockholm',timeZoneName:'shortOffset'}).formatToParts(noon).find(p=>p.type==='timeZoneName')?.value;
 return offset==='GMT+2'?value+'T23:59:59+02:00':offset==='GMT+1'?value+'T23:59:59+01:00':'invalid';
}
