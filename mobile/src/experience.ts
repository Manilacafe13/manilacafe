import type {Product} from './catalog.ts';
import {MAX_QUANTITY,quantityOf,setQuantity,unitOre,type Quantities} from './cart.ts';

export const PUBLIC_API='https://manilacafe-api.onrender.com';
export const WEBSITE=process.env.EXPO_PUBLIC_MANILA_CHECKOUT_WEB_URL||'https://www.manilacafe.se';
export const normalize=(v:string)=>v.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
export type Group='all'|'meals'|'desserts'|'drinks'|'big-size';
export const groups:{id:Group;label:string}[]=[{id:'all',label:'Alla'},{id:'meals',label:'Maträtter'},{id:'desserts',label:'Desserter'},{id:'drinks',label:'Drycker'},{id:'big-size',label:'Big Size'}];
export function productGroup(p:Product):Exclude<Group,'all'> {
  const cat=normalize(p.category);
  if(cat==='big size'||normalize(p.name).startsWith('big size ')||p.bigSize)return 'big-size';
  if(cat==='matratter'||cat==='pancit'||cat==='chicken adobo'||cat==='sinigang')return 'meals';
  if(['coffee','shakes','kalla dryck','kalla drycker'].includes(cat))return 'drinks';
  return 'desserts';
}
const priority=['chicken adobo','pancit med rakor','pancit','ube caramel latte','ube caramel twirl','biscoff cinnamon banana float','golden turon ube ice cream','champorado','ube champorado','ube cheesecake','passion paradise'];
const rank=(p:Product)=>{const index=priority.indexOf(normalize(p.name));return index<0?priority.length:index;};
export const inStock=(p:Product)=>!p.unavailable&&(p.sameDayStock??0)>0;
export function orderedProducts(products:Product[]) {
  return [...products].sort((a,b)=>Number(inStock(b))-Number(inStock(a))||rank(a)-rank(b));
}
export function searchMenu(products:Product[],group:Group,category:string|null,query:string) {
  const needle=normalize(query);
  return orderedProducts(products.filter(p=>(group==='all'||group===productGroup(p))&&(!category||normalize(p.category)===normalize(category))&&(!needle||normalize([p.name,p.category,p.description].join(' ')).includes(needle))));
}
export type Bundle={key:string;title:string;description:string;products:Product[];totalOre:number;canAdd:boolean};
const defs=[
  {key:'pancit-passion',title:'Pancit & Passion',description:'En varm maträtt med en frisk passionsdryck.',names:[['pancit med rakor','pancit'],['passion paradise']]},
  {key:'manila-maltid',title:'Manila Signatur',description:'Pancit med räkor, krispig turon, ube-glass och latte.',names:[['pancit med rakor','pancit'],['golden turon ube ice cream'],['ube caramel latte']]},
  {key:'ube-duo',title:'Ube Duo',description:'Krämig Ube Cheesecake tillsammans med vår ube-latte.',names:[['ube cheesecake'],['ube caramel latte']]},
  {key:'banana-sunshine',title:'Tropisk Duo',description:'Krämig Biscoff Banana Float med en frisk mango- och ananasdryck.',names:[['biscoff cinnamon banana float'],['mango pineapple sunshine']]},
];
export function canAddBundle(products:Product[],cart:Quantities) {
  return products.length>0&&new Set(products.map(p=>p.id)).size===products.length&&products.every(p=>inStock(p)&&productGroup(p)!=='big-size'&&p.priceIncludingVat>0&&quantityOf(cart,p.id)<Math.min(MAX_QUANTITY,p.sameDayStock??0));
}
export function bundlesFor(products:Product[],cart:Quantities):Bundle[] {
  return defs.flatMap(d=>{
    const expected:Record<string,string[]>={'pancit-passion':['meals','drinks'],'manila-maltid':['meals','desserts','drinks'],'ube-duo':['desserts','drinks'],'banana-sunshine':['desserts','drinks']};
    const candidates=d.names.map((names,i)=>products.filter(p=>names.includes(normalize(p.name))&&productGroup(p)===expected[d.key][i]));
    if(candidates.some(matches=>matches.length!==1))return [];
    const items=candidates.map(matches=>matches[0]);
    if(items.some(p=>!inStock(p)||productGroup(p)==='big-size')||new Set(items.map(p=>p.id)).size!==items.length)return [];
    return [{key:d.key,title:d.title,description:d.description,products:items,totalOre:items.reduce((s,p)=>s+unitOre(p),0),canAdd:canAddBundle(items,cart)}];
  });
}
export function addBundle(products:Product[],cart:Quantities) {
  if(!canAddBundle(products,cart))return cart;
  return products.reduce((next,p)=>setQuantity(next,p.id,quantityOf(next,p.id)+1),cart);
}
export function relatedProducts(product:Product,products:Product[]) {
  const type=productGroup(product);
  if(type==='big-size')return [];
  const wanted=type==='meals'?['desserts','drinks']:type==='drinks'?['desserts','meals']:['drinks','meals'];
  const candidates=orderedProducts(products.filter(p=>p.id!==product.id&&inStock(p)&&rank(p)<priority.length));
  return wanted.flatMap(group=>{const match=candidates.find(p=>productGroup(p)===group);return match?[match]:[];});
}
export type LoyaltyPublic={enabled:boolean;minimumOre:number;firstCapOre:number;secondCapOre:number};
export type Closure={date:string;start:number;end:number;message?:string};
export type Capacity={work:number;staff:number;extra:number;driverQueue:number;driverWait:number;closures:Closure[];asOf?:string};
export type FutureProduct={id:string;name:string;description:string;image?:string;voteCount:number;category?:string};
const o=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'?v as Record<string,unknown>:{};
const n=(v:unknown,fallback=0)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:fallback;
async function get(base:string,path:string,signal:AbortSignal) {
  const response=await fetch(base+path,{method:'GET',headers:{Accept:'application/json'},signal});
  if(!response.ok)throw Error('API-fel');
  const data=o(await response.json());
  if(data.success!==true)throw Error('API-fel');
  return data;
}
export async function fetchLoyalty(base:string,signal:AbortSignal):Promise<LoyaltyPublic> {
  const d=await get(base,'/api/loyalty/public',signal);
  if(typeof d.enabled!=='boolean'||[d.minimumOre,d.firstCapOre,d.secondCapOre].some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0))throw Error('Ogiltiga villkor');
  return {enabled:d.enabled,minimumOre:n(d.minimumOre),firstCapOre:n(d.firstCapOre),secondCapOre:n(d.secondCapOre)};
}
export async function fetchCapacity(base:string,signal:AbortSignal):Promise<Capacity> {
  const d=o((await get(base,'/api/order/capacity',signal)).data);
  if(!d.asOf||!Array.isArray(d.closures))throw Error('Ogiltig kapacitet');
  const closures=d.closures.flatMap((entry:unknown)=>{const c=o(entry);return typeof c.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(c.date)&&typeof c.start==='number'&&typeof c.end==='number'&&c.start>=0&&c.end<=1440&&c.start<c.end?[{date:c.date,start:c.start,end:c.end,message:typeof c.message==='string'?c.message:undefined}]:[];});
  return {work:n(d.work),staff:n(d.staff,2),extra:n(d.extra),driverQueue:n(d.driverQueue),driverWait:n(d.driverWait),closures,asOf:typeof d.asOf==='string'?d.asOf:undefined};
}
export async function fetchFuture(base:string,signal:AbortSignal):Promise<FutureProduct[]> {
  const d=await get(base,'/api/future-product/list',signal);
  if(!Array.isArray(d.data))throw Error('Ogiltigt sortiment');
  return d.data.flatMap((entry:unknown)=>{const p=o(entry);return typeof p._id==='string'&&typeof p.name==='string'?[{id:p._id,name:p.name,description:typeof p.description==='string'?p.description:'',image:typeof p.image==='string'?p.image:undefined,voteCount:n(p.voteCount),category:typeof p.category==='string'?p.category:undefined}]:[];});
}
