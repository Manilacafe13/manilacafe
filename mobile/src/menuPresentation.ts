import type {Product} from './catalog.ts';
import {groups,normalize,orderedProducts,productGroup,type Group} from './experience.ts';

const popularLabels=new Set(['popularast','kundfavorit','bestseller','best seller']);
export const isPopular=(p:Product)=>p.stickers?.some(s=>popularLabels.has(normalize(s.label)))??false;
export const isNew=(p:Product)=>p.stickers?.some(s=>normalize(s.label)==='nyhet')??false;
const available=(p:Product)=>!p.unavailable&&p.sameDayStock!==0;
export function featuredProducts(products:Product[]){
 return orderedProducts(products.filter(p=>available(p)&&isPopular(p)));
}
export function newProducts(products:Product[]){
 return orderedProducts(products.filter(p=>available(p)&&isNew(p)));
}
// Friendly labels are display-only: filtering still uses the original category values.
export function categoryLabel(category:string){
 const key=normalize(category);
 const labels:Record<string,string>={'coffee':'Kaffe','kalla dryck':'Kalla drycker','kalla drycker':'Kalla drycker','floats':'Floats','ube cake':'Ube cake','matratter':'Maträtter'};
 return labels[key]??category;
}
export function menuOrdered(products:Product[]) {
 return orderedProducts(products).sort((a,b)=>Number(available(b))-Number(available(a))||Number(isPopular(b))-Number(isPopular(a))||Number(isNew(b))-Number(isNew(a)));
}
export function productSections(products:Product[],group:Group){
 return groups.filter(g=>g.id!=='all'&&(group==='all'||group===g.id)).flatMap(g=>{
  const items=menuOrdered(products.filter(p=>productGroup(p)===g.id));
  return items.length?[{id:g.id,title:g.label,items}]:[];
 });
}
const representative:Record<Exclude<Group,'all'>,string[]>={
 meals:['pancit med rakor','chicken adobo'],
 desserts:['ube cheesecake','biscoff cinnamon banana float','mango sago'],
 drinks:['ube caramel latte','passion paradise'],
 'big-size':['big size ube cheesecake'],
};
export function representativeProduct(products:Product[],group:Exclude<Group,'all'>) {
 const items=menuOrdered(products.filter(p=>productGroup(p)===group&&available(p)));
 return representative[group].map(name=>items.find(p=>normalize(p.name)===name)).find(Boolean)??items[0];
}
export function pairProducts(items:Product[],columns:1|2) {
 const rows:Product[][]=[];
 for(let i=0;i<items.length;i+=columns)rows.push(items.slice(i,i+columns));
 return rows;
}
