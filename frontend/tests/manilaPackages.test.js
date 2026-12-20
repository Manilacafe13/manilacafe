import test from 'node:test';
import assert from 'node:assert/strict';
import { availablePackages, cartPackage, strategicComplement, packageTotal, addPackageItems } from '../src/utils/manilaPackages.js';

const p = (letter,name,category,price,stock=4,extra={}) => ({
  _id:letter.repeat(24),name,category,price,sameDayStock:stock,...extra
});
const adobo = p('a','Chicken Adobo','Maträtter',129);
const mango = p('b','Mango sago','Sago',55);
const latte = p('c','Ube Caramel Latte','Coffee',60);
const turon = p('d','Golden Turon & Ube Ice Cream','Dessert',79);
const passion = p('e','Passion Paradise','Kalla dryck',45);
const big = p('f','Big cake','Big Size',315);
const pancit = p('1','Pancit med räkor','Maträtter',139);
const champorado = p('2','Ube Champorado','Champorado',57);
const twirl = p('3','Ube Caramel Twirl','Kalla dryck',55);
const choco = p('4','Choco Sago','Sago',55);
const cheesecake = p('5','Ube cheesecake','Ube cake',65);
const bigCheesecake = p('6','Big size Ube cheesecake','Ube cake',315);
const banana = p('7','Biscoff Cinnamon Banana Float','Floats',75);
const sunshine = p('8','Mango Pineapple Sunshine','Kalla dryck',45);
const catalog = [adobo,mango,latte,turon,passion,big,pancit,champorado,twirl,choco,cheesecake,bigCheesecake,banana,sunshine];
const entry = (p,quantity=1,extra={}) => ({productId:p._id,quantity,...extra});
const cart = (...products) => products.map(p => entry(p));

test('four curated packages use current product prices and avoid actively pushing weak estimated-margin sago', () => {
  const combos=availablePackages(catalog);
  assert.deepEqual(combos.map(b=>b.key),['pancit-passion','manila-maltid','ube-duo','banana-sunshine']);
  assert.deepEqual(combos.map(b=>b.products.map(p=>p._id)),[
    [pancit._id,passion._id],[pancit._id,turon._id,latte._id],[cheesecake._id,latte._id],[banana._id,sunshine._id]
  ]);
  assert.deepEqual(combos.map(b=>packageTotal(b.products,.06)),[195.04,294.68,132.5,127.2]);
});
test('uses current catalog price and VAT, rejects invalid prices', () => {
  const revised=catalog.map(p=>p===latte?{...p,price:61.5}:p);
  assert.equal(packageTotal(availablePackages(revised)[1].products,.06),296.27);
  assert.equal(packageTotal([mango],.12),61.6);
  assert.equal(packageTotal([{...mango,price:null}],.06),null);
  assert.equal(packageTotal([mango],-1),null);
});
test('missing, zero stock, unavailable, wrong category and ambiguous product omit whole package', () => {
  for (const bad of [null,{...latte,sameDayStock:0},{...latte,isAvailable:false},
    {...latte,category:'Big Size'},{...latte,price:null}]) {
    const next=catalog.filter(p=>p!==latte); if(bad) next.push(bad);
    assert.deepEqual(availablePackages(next).map(b=>b.key),['pancit-passion','banana-sunshine']);
  }
  assert.deepEqual(availablePackages([...catalog,{...latte,_id:'9'.repeat(24)}]).map(b=>b.key),['pancit-passion','banana-sunshine']);
});
test('subtracts ordinary and customized cart quantity from same-day stock and quantity limit', () => {
  const full=[entry(turon,3),entry(turon,1,{isCustomized:true})];
  assert.deepEqual(availablePackages(catalog,full).map(b=>b.key),['pancit-passion','ube-duo','banana-sunshine']);
  const high=catalog.map(p=>p===latte?{...p,sameDayStock:200}:p);
  assert.deepEqual(availablePackages(high,[entry(latte,99)]).map(b=>b.key),['pancit-passion','banana-sunshine']);
});
test('exactly one missing item offered, never an unsolicited main course', () => {
  assert.equal(cartPackage(catalog,cart(adobo)),null);
  assert.equal(strategicComplement(catalog,cart(adobo)),latte);
  assert.deepEqual(cartPackage(catalog,cart(pancit,latte)).missing,[turon]);
  assert.deepEqual(cartPackage(catalog,cart(adobo,latte)).missing,[cheesecake]);
  assert.equal(strategicComplement(catalog,cart(adobo,latte)),turon);
  assert.deepEqual(cartPackage(catalog,cart(pancit)).missing,[passion]);
  assert.deepEqual(cartPackage(catalog,cart(cheesecake)).missing,[latte]);
  assert.deepEqual(cartPackage(catalog,cart(latte)).missing,[cheesecake]);
  assert.deepEqual(cartPackage(catalog,cart(banana)).missing,[sunshine]);
  assert.deepEqual(cartPackage(catalog,cart(sunshine)).missing,[banana]);
  assert.equal(cartPackage(catalog,cart(passion)),null);
});
test('no repeat after a complete package, no recommendation on complete dessert/drink pair or Big Size', () => {
  for (const entries of [cart(pancit,turon,latte),cart(pancit,passion),cart(cheesecake,latte),cart(banana,sunshine),
    cart(mango,latte),cart(big),[entry(adobo,1,{invalidCustomization:true})],[]]) {
    assert.equal(cartPackage(catalog,entries),null);
    assert.equal(strategicComplement(catalog,entries),null);
  }
});
test('shortlisted fallback avoids weak-margin and unknown products, respects present groups and stock', () => {
  assert.equal(strategicComplement(catalog,cart(mango)),latte);
  const noLatte=catalog.map(p=>p===latte?{...p,sameDayStock:0}:p);
  assert.equal(strategicComplement(noLatte,cart(adobo)),twirl);
  assert.equal(strategicComplement([adobo,mango,choco],cart(adobo)),null);
  assert.equal(strategicComplement([latte,mango,choco],cart(latte)),null);
  assert.equal(strategicComplement([latte,turon,mango],cart(latte)),turon);
});
test('normal add action invoked once per distinct ID; catches partial failure without auto-retry', async () => {
  const calls=[];
  const result=await addPackageItems([turon,latte],async id=>{calls.push(id);});
  assert.deepEqual(result,{success:true,added:2});
  assert.deepEqual(calls,[turon._id,latte._id]);
  const rejected=await addPackageItems([turon,latte],async id=>{if(id===latte._id)throw Error('network');});
  assert.deepEqual(rejected,{success:false,added:1});
  assert.deepEqual(await addPackageItems([turon,turon],()=>{throw Error('must not add');}),{success:false,added:0});
  assert.deepEqual(await addPackageItems([{...turon,sameDayStock:0}],()=>{throw Error('must not add');}),{success:false,added:0});
});

test('live Pancit title and legacy alias resolve uniquely; Ube Duo never uses Big Size', () => {
  const legacy = {...pancit,name:'Pancit'};
  assert.equal(availablePackages(catalog.map(p=>p===pancit?legacy:p))[0].products[0],legacy);
  assert.deepEqual(availablePackages([...catalog,{...legacy,_id:'9'.repeat(24)}]).map(b=>b.key),['ube-duo','banana-sunshine']);
  const onlyBig = catalog.filter(p=>p!==cheesecake);
  assert.equal(availablePackages(onlyBig).some(b=>b.key==='ube-duo'),false);
  const sameTitleBig = {...bigCheesecake,name:cheesecake.name,category:'Big Size'};
  assert.equal(availablePackages([...catalog,sameTitleBig]).find(b=>b.key==='ube-duo').products[0],cheesecake);
  assert.equal(cartPackage(catalog,cart(bigCheesecake)),null);
});
test('new tropical combination disappears when either component cannot be sold', () => {
  for (const product of [banana,sunshine]) {
    const next = catalog.map(p=>p===product?{...p,sameDayStock:0}:p);
    assert.equal(availablePackages(next).some(b=>b.key==='banana-sunshine'),false);
    assert.equal(availablePackages(catalog,[entry(product,4)]).some(b=>b.key==='banana-sunshine'),false);
  }
});
