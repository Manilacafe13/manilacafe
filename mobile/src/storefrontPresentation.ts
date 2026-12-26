import type {Product} from './catalog.ts';
import {normalize,type Group,type Capacity} from './experience.ts';
import {estimate,eligibleSlots,stockholmParts,preparationMinutes} from './availability.js';

export type StoreGroup=Exclude<Group,'all'>;
export const storefrontGroups:{id:StoreGroup;label:string;title:string;description:string}[]=[
 {id:'meals',label:'Maträtter',title:'Filippinska maträtter',description:'Välj en klassiker från Filippinerna.'},
 {id:'desserts',label:'Desserter',title:'Sött & tropiskt',description:'Krämigt, fruktigt eller krispigt – välj det du är sugen på.'},
 {id:'drinks',label:'Drycker',title:'Kalla drycker & kaffe',description:'Njut av ube, kaffe och friska tropiska smaker.'},
 {id:'big-size',label:'Big Size',title:'Big Size',description:'Stora smaker för stora tillfällen. Upptäck våra filippinska favoriter i större format.'},
];
const norm=(value:string)=>normalize(value).replace(/siningang/g,'sinigang');
export function storefrontGroup(p:Product):StoreGroup{
 const category=norm(p.category);
 if(category==='big size')return 'big-size';
 if(['matratter','pancit','chicken adobo','sinigang'].includes(category))return 'meals';
 if(['coffee','shakes','kalla dryck','kalla drycker'].includes(category))return 'drinks';
 return 'desserts';
}
const priority=['chicken adobo','pancit','ube caramel latte','ube caramel twirl','biscoff cinnamon banana float','golden turon ube ice cream','champorado','ube champorado','ube cheesecake','passion paradise'];
const rank=(p:Product)=>{const index=priority.indexOf(norm(p.name));return index<0?priority.length:index;};
const eligible=(p:Product)=>!p.unavailable&&Number.isInteger(p.sameDayStock)&&(p.sameDayStock??0)>0&&p.priceIncludingVat>0&&!p.bigSize&&storefrontGroup(p)!=='big-size';
// Matches the website's stable merchandising order; do not make new sales rankings.
export function storefrontOrder(items:Product[],group:StoreGroup){
 return group==='big-size'?[...items]:items.map((p,index)=>({p,index})).sort((a,b)=>Number(eligible(b.p))-Number(eligible(a.p))||rank(a.p)-rank(b.p)||a.index-b.index).map(x=>x.p);
}
export type StoreCategory={key:string;label:string;asset?:string;sample?:Product};
const config:Record<StoreGroup,{key:string;label:string;asset:string}[]>={
 meals:[{key:'sinigang',label:'Sinigang',asset:'menu_7'},{key:'chicken adobo',label:'Chicken Adobo',asset:'menu_13'},{key:'pancit',label:'Pancit',asset:'menu_14'}],
 desserts:[{key:'floats',label:'Floats',asset:'menu_2'},{key:'halo halo',label:'Halo-Halo',asset:'menu_10'},{key:'ube cake',label:'Ube cake',asset:'menu_8'},{key:'turon',label:'Turon',asset:'menu_5'},{key:'taho',label:'Taho',asset:'menu_19'},{key:'sago',label:'Sago',asset:'menu_17'},{key:'champorado',label:'Champorado',asset:'menu_32'}],
 drinks:[{key:'coffee',label:'Coffee',asset:'menu_11'},{key:'shakes',label:'Shakes',asset:'menu_30'},{key:'kalla dryck',label:'Kalla drycker',asset:'menu_31'}],
 'big-size':[],
};
export function categoryMatches(p:Product,group:StoreGroup,key:string){
 if(group==='meals')return norm(p.name).includes(key)||norm(p.category)===key;
 const cat=norm(p.category);
 return key==='kalla dryck'?cat==='kalla dryck'||cat==='kalla drycker':cat===key;
}
export function storefrontCategories(items:Product[],group:StoreGroup):StoreCategory[]{
 const products=items.filter(p=>storefrontGroup(p)===group);
 if(group==='big-size')return [];
 const known=config[group].filter(c=>products.some(p=>categoryMatches(p,group,c.key)));
 const covered=new Set(products.filter(p=>known.some(c=>categoryMatches(p,group,c.key))).map(p=>p.id));
 const extra=new Map<string,StoreCategory>();
 for(const product of products){
  if(covered.has(product.id))continue;
  const key=norm(product.category);
  if(!extra.has(key))extra.set(key,{key,label:product.category,sample:product});
 }
 return [...known,...extra.values()];
}
export function storefrontFilter(products:Product[],group:StoreGroup,category:string|null,query=''){
 const needle=norm(query);
 return storefrontOrder(products.filter(p=>storefrontGroup(p)===group&&(!category||categoryMatches(p,group,category))&&(!needle||norm([p.name,p.category,p.description].join(' ')).includes(needle))),group);
}
export function storefrontSections(products:Product[],group:Group,category:string|null,query=''){
 return storefrontGroups.filter(g=>group==='all'||group===g.id).map(g=>({...g,items:storefrontFilter(products,g.id,group==='all'?null:category,query)})).filter(s=>s.items.length);
}
const tasteDefinitions=[
 {key:'ube',title:'Ube – vår lila smak',text:'Lila jams med en mjuk, rund och söt smak. Prova den i vår latte.',name:'ube caramel latte',group:'drinks'},
 {key:'turon',title:'Krispig filippinsk klassiker',text:'Varm, krispig banan möter kall ube-glass i vår Golden Turon.',name:'golden turon ube ice cream',group:'desserts'},
 {key:'passion',title:'Tropiskt & friskt',text:'En frisk passionsfruktsdryck som passar till en smakrik måltid.',name:'passion paradise',group:'drinks'},
];
export function storefrontTastes(products:Product[]){
 return tasteDefinitions.flatMap(({name,group,...story})=>{
  const matches=products.filter(p=>norm(p.name)===name&&storefrontGroup(p)===group);
  return matches.length===1&&eligible(matches[0])?[{...story,product:matches[0]}]:[];
 });
}
export function storefrontHeroTimes(products:Product[],capacity:Capacity|null,now=new Date()){
 const fast=products.find(p=>eligible(p)&&preparationMinutes(p)===15);
 if(!capacity||!fast)return {pickup:null,delivery:null};
 const day=stockholmParts(now).date;
 const eta=estimate([{product:fast,quantity:1}],capacity,'frolunda');
 const pickup=eligibleSlots(day,eta.pickup,now,0,capacity.closures)[0]?.split('-')[0]??null;
 const delivery=eligibleSlots(day,eta.delivery,now,0,capacity.closures)[0]?.split('-')[0]??null;
 return {pickup,delivery};
}
