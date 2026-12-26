import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCatalog} from '../src/catalog.ts';
import {addBundle,bundlesFor,productGroup,searchMenu,fetchLoyalty,fetchCapacity,fetchFuture} from '../src/experience.ts';
import {eligibleSlots,requiredLeadHours,isBusinessOpen} from '../src/availability.js';
const p=(id,name,category,priceIncludingVat,sameDayStock=3)=>({id,name,category,priceIncludingVat,sameDayStock,unavailable:false,description:''});
const menu=[p('p','Pancit med räkor','Maträtter',147),p('q','Passion Paradise','Kalla dryck',48),p('t','Golden Turon & Ube Ice Cream','Turon',84),p('l','Ube Caramel Latte','Coffee',64),p('u','Ube cheesecake','Ube cake',69),p('b','Biscoff Cinnamon Banana Float','Floats',80),p('m','Mango Pineapple Sunshine','Kalla dryck',48),p('s','Big size Ube cheesecake','Ube cake',334)];
test('all four storefront packages have real gross totals',()=>{
 const bundles=bundlesFor(menu,{});
 assert.deepEqual(bundles.map(b=>b.totalOre),[19500,29500,13300,12800]);
 assert.equal(bundles.length,4);
});
test('packages add atomically only with stock and room',()=>{
 const products=menu.slice(0,2);
 assert.deepEqual(addBundle(products,{p:3}),{p:3});
 assert.deepEqual(addBundle(products,{p:1}),{p:2,q:1});
 assert.deepEqual(addBundle([products[0],{...products[1],sameDayStock:0}],{}),{});
});
test('mobile menu groups and search include all real products without duplicates',()=>{
 assert.equal(productGroup(menu[7]),'big-size');
 assert.equal(productGroup(menu[0]),'meals');
 assert.equal(productGroup(menu[1]),'drinks');
 assert.equal(searchMenu(menu,'all',null,'').length,menu.length);
 assert.deepEqual(searchMenu(menu,'meals',null,'rakor').map(p=>p.id),['p']);
 assert.equal(searchMenu(menu,'desserts','Ube cake','ube').length,1);
});
test('real storefront sticker and stock parse without inventing fields',()=>{
 const [product]=parseCatalog({success:true,data:[{_id:'a',name:'Ube',description:'',category:'Ube cake',priceIncludingVat:69,price:65,sameDayStock:0,productStickers:[{label:'Nyhet',background:'#FCE0E8',color:'#92254C'},{label:'Bad color',background:'bad'}]}]});
 assert.equal(product.priceIncludingVat,69);assert.equal(product.sameDayStock,0);
 assert.equal(product.stickers[0].background,'#FCE0E8');assert.equal(product.stickers[1].background,undefined);
 assert.equal(product.unavailable,false);
});
test('public info is fetched read-only, preserves pause and live vote count',async()=>{
 const original=globalThis.fetch;
 const payloads={'/api/loyalty/public':{success:true,enabled:false,minimumOre:10000,firstCapOre:6000,secondCapOre:10000},'/api/order/capacity':{success:true,data:{asOf:'2026-12-26T18:44:00Z',work:0,staff:2,closures:[]}},'/api/future-product/list':{success:true,data:[{_id:'future',name:'Buko Pandan Pandesal',voteCount:4}]}};
 try{globalThis.fetch=async (url,options)=>{assert.equal(options.method,'GET');return new Response(JSON.stringify(payloads[new URL(url).pathname]));};const c=new AbortController();const base='https://example.test';
 assert.equal((await fetchLoyalty(base,c.signal)).enabled,false);assert.equal((await fetchCapacity(base,c.signal)).staff,2);assert.equal((await fetchFuture(base,c.signal))[0].voteCount,4);
 }finally{globalThis.fetch=original;}
});
test('shared opening rules exclude monday, friday before 12:40, and closures',()=>{
 const now=new Date('2026-12-25T10:00:00Z');
 assert.equal(eligibleSlots('2026-12-28',15,now).length,0);
 assert.ok(eligibleSlots('2026-12-25',15,now).every(t=>t>='12:40'));
 assert.ok(eligibleSlots('2026-12-25',15,now,0,[{date:'2026-12-25',start:800,end:1440}]).every(t=>t<'13:15'));
 assert.equal(isBusinessOpen(new Date('2026-12-28T15:00:00Z')),false);
 assert.equal(requiredLeadHours([{product:{category:'Big Size',bigSize:{leadHours:48}},quantity:1}]),48);
});
