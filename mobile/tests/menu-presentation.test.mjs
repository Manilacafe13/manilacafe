import test from 'node:test';
import assert from 'node:assert/strict';
import {categoryLabel,featuredProducts,newProducts,productSections,representativeProduct,pairProducts} from '../src/menuPresentation.ts';
const p=(id,name,category,extra={})=>({id,name,category,description:'',priceIncludingVat:59,unavailable:false,sameDayStock:3,stickers:[],...extra});
const rows=[
 p('p','Pancit med räkor','Maträtter',{stickers:[{label:'Kundfavorit'}]}),
 p('a','Chicken Adobo','Maträtter'),
 p('u','Ube cheesecake','Ube cake',{stickers:[{label:'Populärast'}]}),
 p('old','Pandan Sago','Sago',{stickers:[{label:'Nyhet'}],sameDayStock:0}),
 p('n','Coconut Pineapple Sago','Sago',{stickers:[{label:'Nyhet'}]}),
 p('l','Ube Caramel Latte','Coffee'),
 p('b','Big size Ube cheesecake','Ube cake'),
 p('x','Slutsåld produkt','Floats',{unavailable:true,stickers:[{label:'Populärast'}]}),
];
test('all sections use original product IDs exactly once and keep real categories',()=>{
 const sections=productSections(rows,'all');
 assert.deepEqual(sections.map(s=>s.id),['meals','desserts','drinks','big-size']);
 assert.deepEqual(sections.flatMap(s=>s.items.map(p=>p.id)).sort(),rows.map(x=>x.id).sort());
 assert.equal(sections.find(s=>s.id==='big-size').items[0].id,'b');
 assert.equal(productSections(rows,'meals').length,1);
});
test('featured and new use only real admin stickers and available products',()=>{
 assert.deepEqual(featuredProducts(rows).map(p=>p.id).sort(),['p','u']);
 assert.deepEqual(newProducts(rows).map(p=>p.id),['n']);
 const dessert=productSections(rows,'desserts')[0].items;
 assert.equal(dessert[0].id,'u');
 assert.ok(dessert.findIndex(p=>p.id==='old')>dessert.findIndex(p=>p.id==='n'));
});
test('category art comes from the current product group, never another category',()=>{
 assert.equal(representativeProduct(rows,'desserts').id,'u');
 assert.equal(representativeProduct(rows,'drinks').id,'l');
 assert.equal(representativeProduct(rows.filter(p=>p.category!=='Coffee'),'drinks'),undefined);
});
test('display-only labels and grid/list rows preserve all IDs and prices',()=>{
 assert.equal(categoryLabel('Coffee'),'Kaffe');
 assert.equal(categoryLabel('Kalla dryck'),'Kalla drycker');
 assert.equal(categoryLabel('Sago'),'Sago');
 for(const n of [1,2])assert.deepEqual(pairProducts(rows,n).flat(),rows);
 assert.equal(pairProducts(rows.slice(0,3),2)[1].length,1);
});
