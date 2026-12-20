import test from 'node:test';
import assert from 'node:assert/strict';
import { availablePackages, cartPackage, packageTotal, addPackageItems } from '../src/utils/manilaPackages.js';

const p = (letter,name,category,price,stock=4,extra={}) => ({
  _id:letter.repeat(24),name,category,price,sameDayStock:stock,...extra
});
const adobo = p('a','Chicken Adobo','Maträtter',129);
const mango = p('b','Mango sago','Sago',55);
const latte = p('c','Ube Caramel Latte','Coffee',60);
const cake = p('d','Ube cheesecake','Ube Cake',65);
const passion = p('e','Passion Paradise','Kalla dryck',45);
const big = p('f','Big cake','Big Size',315);
const catalog = [adobo,mango,latte,cake,passion,big];
const entry = (p,quantity=1,extra={}) => ({productId:p._id,quantity,...extra});
const cart = (...products) => products.map(p => entry(p));

test('three packages use exact existing catalog products, no custom prices', () => {
  const combos=availablePackages(catalog);
  assert.deepEqual(combos.map(b=>b.key),['manila-maltid','ube-duo','tropisk-duo']);
  assert.deepEqual(combos.map(b=>b.products.map(p=>p._id)),[
    [adobo._id,mango._id,latte._id],[cake._id,latte._id],[mango._id,passion._id]
  ]);
  assert.deepEqual(combos.map(b=>packageTotal(b.products,.06)),[258.64,132.5,106]);
});
test('uses current catalog price and VAT, rejects invalid prices', () => {
  const revised=catalog.map(p=>p===latte?{...p,price:61.5}:p);
  assert.equal(packageTotal(availablePackages(revised)[0].products,.06),260.23);
  assert.equal(packageTotal([mango],.12),61.6);
  assert.equal(packageTotal([{...mango,price:null}],.06),null);
  assert.equal(packageTotal([mango],-1),null);
});
test('missing, zero stock, unavailable, wrong category and ambiguous product omit whole package', () => {
  for (const bad of [null,{...latte,sameDayStock:0},{...latte,isAvailable:false},
    {...latte,category:'Big Size'},{...latte,price:null}]) {
    const next=catalog.filter(p=>p!==latte); if(bad) next.push(bad);
    assert.deepEqual(availablePackages(next).map(b=>b.key),['tropisk-duo']);
  }
  assert.deepEqual(availablePackages([...catalog,{...latte,_id:'1'.repeat(24)}]).map(b=>b.key),['tropisk-duo']);
});
test('subtracts ordinary and customized cart quantity from same-day stock and quantity limit', () => {
  const full=[entry(mango,3),entry(mango,1,{isCustomized:true})];
  assert.deepEqual(availablePackages(catalog,full).map(b=>b.key),['ube-duo']);
  const high=catalog.map(p=>p===latte?{...p,sameDayStock:200}:p);
  assert.deepEqual(availablePackages(high,[entry(latte,99)]).map(b=>b.key),['tropisk-duo']);
});
test('only missing items suggested; no duplicate, complete package or Big Size prompt', () => {
  assert.deepEqual(cartPackage(catalog,cart(adobo)).missing,[mango,latte]);
  assert.deepEqual(cartPackage(catalog,cart(adobo,mango)).missing,[latte]);
  assert.deepEqual(cartPackage(catalog,cart(mango)).missing,[passion]);
  assert.deepEqual(cartPackage(catalog,cart(cake)).missing,[latte]);
  assert.equal(cartPackage(catalog,cart(adobo,mango,latte)),null);
  assert.equal(cartPackage(catalog,cart(cake,latte)),null);
  assert.equal(cartPackage(catalog,cart(big)),null);
  assert.equal(cartPackage(catalog,[entry(adobo,1,{invalidCustomization:true})]),null);
  assert.equal(cartPackage(catalog,[]),null);
});
test('does not upsell a main meal to dessert-only customers just to complete a package', () => {
  assert.equal(cartPackage(catalog,cart(mango,latte)),null);
  assert.equal(cartPackage([adobo,mango,latte],cart(mango,latte)),null);
});
test('normal add action invoked once per distinct ID; catches partial failure without auto-retry', async () => {
  const calls=[];
  const result=await addPackageItems([mango,latte],async id=>{calls.push(id);});
  assert.deepEqual(result,{success:true,added:2});
  assert.deepEqual(calls,[mango._id,latte._id]);
  const rejected=await addPackageItems([mango,latte],async id=>{if(id===latte._id)throw Error('network');});
  assert.deepEqual(rejected,{success:false,added:1});
  assert.deepEqual(await addPackageItems([mango,mango],()=>{throw Error('must not add');}),{success:false,added:0});
  assert.deepEqual(await addPackageItems([{...mango,sameDayStock:0}],()=>{throw Error('must not add');}),{success:false,added:0});
});
