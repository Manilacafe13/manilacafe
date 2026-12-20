import test from 'node:test';
import assert from 'node:assert/strict';
import {grossAmount, displayMoney, menuSection, discoverTastes, productPairing} from '../src/utils/manilaJourney.js';

const p=(id,name,category,price,stock=4)=>({_id:id.repeat(24),name,category,price,sameDayStock:stock});
const adobo=p('a','Chicken Adobo','Maträtter',129);
const latte=p('b','Ube Caramel Latte','Coffee',60);
const turon=p('c','Golden Turon & Ube Ice Cream','Dessert',79);
const passion=p('d','Passion Paradise','Kalla dryck',45);
const mango=p('e','Mango Sago','Sago',55);
const big=p('f','Ube Cheesecake','Big Size',315);
const catalog=[adobo,latte,turon,passion,mango,big];
const entry=(p,quantity=1)=>({productId:p._id,quantity});

test('gross display mirrors existing VAT rounding without changing source prices',()=>{
  assert.equal(grossAmount(55,.06),58.30);
  assert.equal(grossAmount(60,.06),63.60);
  assert.equal(grossAmount(129,.06),136.74);
  assert.equal(grossAmount(129.99,.06),137.79);
  assert.equal(grossAmount(0,.06),0);
  assert.equal(grossAmount(null,.06),null);
  assert.equal(grossAmount(-1,.06),null);
  assert.equal(grossAmount(55,-1),null);
  assert.equal(displayMoney(58.3),'58,30 kr');
});
test('category links keep every product in the correct menu section',()=>{
  assert.equal(menuSection(adobo).id,'meal-menu');
  assert.equal(menuSection(latte).id,'drink-menu');
  assert.equal(menuSection(passion).id,'drink-menu');
  assert.equal(menuSection(mango).id,'explore-menu');
  assert.equal(menuSection(big).id,'big-size-display');
});
test('taste discovery uses only unique live eligible products with the original objects',()=>{
  assert.deepEqual(discoverTastes(catalog).map(s=>s.product),[latte,turon,passion]);
  assert.deepEqual(discoverTastes([...catalog,{...latte,_id:'1'.repeat(24)}]).map(s=>s.product),[turon,passion]);
  assert.deepEqual(discoverTastes([{...latte,sameDayStock:0},{...turon,available:false},passion]).map(s=>s.product),[passion]);
  assert.equal(discoverTastes([{...latte,category:'Big Size'}]).length,0);
});
test('product journey is discovery before the base item is chosen and optional add after',()=>{
  assert.deepEqual(productPairing(adobo,catalog,[]),{product:latte,canAdd:false});
  assert.deepEqual(productPairing(adobo,catalog,[entry(adobo)]),{product:latte,canAdd:true});
  assert.deepEqual(productPairing(adobo,catalog,[entry(adobo),entry(latte)]),{product:turon,canAdd:true});
  assert.equal(productPairing(adobo,catalog,[entry(adobo),entry(latte),entry(turon)]),null);
  assert.equal(productPairing(big,catalog,[]),null);
  assert.equal(productPairing(adobo,catalog,[{...entry(adobo),invalidCustomization:true}]),null);
  assert.equal(productPairing(adobo,[adobo,mango],[]),null);
});
