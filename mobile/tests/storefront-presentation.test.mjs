import test from 'node:test';
import assert from 'node:assert/strict';
import {storefrontGroup,storefrontSections,storefrontCategories,storefrontFilter,storefrontTastes,storefrontHeroTimes} from '../src/storefrontPresentation.ts';
const p=(id,name,category,stock=4)=>({id,name,category,priceIncludingVat:69,sameDayStock:stock,unavailable:false,description:''});
const menu=[p('big-name','Big size Ube cheesecake','Ube cake'),p('p','Pancit','Maträtter'),p('l','Ube Caramel Latte','Coffee'),p('cake','Ube cheesecake','Ube cake'),p('adobo','Chicken Adobo','Maträtter'),p('s','Sinigang','Maträtter'),p('future','Pandesal','Pandesal'),p('b','Party tray','Big Size'),p('pass','Passion Paradise','Kalla dryck'),p('t','Golden Turon & Ube Ice Cream','Turon'),p('sago','Mango Sago','Sago')];
test('website category is authoritative; all products displayed once in site order',()=>{
 assert.equal(storefrontGroup(menu[0]),'desserts');
 assert.equal(storefrontGroup(menu[7]),'big-size');
 const sections=storefrontSections(menu,'all',null);
 assert.deepEqual(sections.map(s=>s.id),['meals','desserts','drinks','big-size']);
 assert.equal(new Set(sections.flatMap(s=>s.items.map(p=>p.id))).size,menu.length);
 assert.deepEqual(sections[0].items.map(p=>p.id),['adobo','p','s']);
 assert.equal(storefrontSections(menu.filter(p=>p.id!=='b'),'all',null).some(s=>s.id==='big-size'),false);
});
test('original round category images follow site order; new categories stay visible',()=>{
 assert.deepEqual(storefrontCategories(menu,'meals').map(c=>c.asset),['menu_7','menu_13','menu_14']);
 const desserts=storefrontCategories(menu,'desserts');
 assert.deepEqual(desserts.map(c=>c.key),['ube cake','turon','sago','pandesal']);
 assert.equal(desserts.at(-1).sample.id,'future');
 assert.deepEqual(storefrontFilter(menu,'meals','pancit').map(p=>p.id),['p']);
 assert.equal(storefrontFilter(menu,'desserts','ube cake','cheesecake').length,2);
});
test('site taste stories refer to actual eligible products and their real prices',()=>{
 const stories=storefrontTastes(menu);
 assert.deepEqual(stories.map(s=>s.product.id),['l','t','pass']);
 assert.equal(stories[0].product.priceIncludingVat,69);
 assert.equal(storefrontTastes(menu.map(p=>p.id==='l'?{...p,sameDayStock:0}:p)).length,2);
});
test('hero timing is absent without capacity or on closed days',()=>{
 assert.deepEqual(storefrontHeroTimes(menu,null),{pickup:null,delivery:null});
 const capacity={asOf:'2026-12-28T10:00:00Z',work:0,staff:2,closures:[]};
 assert.deepEqual(storefrontHeroTimes(menu,capacity,new Date('2026-12-28T10:00:00Z')),{pickup:null,delivery:null});
});
