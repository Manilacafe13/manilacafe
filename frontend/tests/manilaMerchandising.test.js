import test from 'node:test';
import assert from 'node:assert/strict';
import { orderMenuProducts, relatedProducts, selectCartComplement, productLink, productImage } from '../src/utils/manilaMerchandising.js';
const p = (id, name, category, stock = 4, extra = {}) => ({ _id:id, name, category, price:55, sameDayStock:stock, ...extra });
const meal = p('a','Chicken Adobo','Maträtter');
const dessert = p('b','Mango Sago','Sago');
const drink = p('c','Ube Caramel Latte','Coffee');
const empty = p('d','Pandan Sago','Sago',0);
const unknown = p('e','New recipe','Sago');
const big = p('f','Big cake','Big Size');
const cart = (...products) => products.map(product => ({ productId:product._id, quantity:1 }));
const catalog = [unknown, empty, dessert, drink, big, meal];
test('available featured products lead without hiding future orders or mutating input', () => {
  assert.deepEqual(orderMenuProducts([unknown, empty, dessert]), [dessert, unknown, empty]);
  assert.deepEqual(orderMenuProducts([empty, big], 'big-size'), [empty, big]);
  assert.deepEqual(catalog,[unknown,empty,dessert,drink,big,meal]);
});
test('recommendations are unique and only from eligible catalog products', () => {
  assert.deepEqual(relatedProducts(meal,catalog), [dessert,drink]);
  assert.deepEqual(relatedProducts(big,catalog), []);
  assert.deepEqual(relatedProducts(meal,[empty,big]), []);
  assert.deepEqual(relatedProducts(meal,[dessert,{...dessert},drink]), [dessert,drink]);
});
test('completes pairings without forced additions, repeats or endless prompts', () => {
  assert.equal(selectCartComplement(catalog,cart(meal)),dessert);
  assert.equal(selectCartComplement(catalog,cart(meal,dessert)),drink);
  assert.equal(selectCartComplement(catalog,cart(dessert)),drink);
  assert.equal(selectCartComplement(catalog,cart(meal,dessert,drink)),null);
  assert.equal(selectCartComplement(catalog,cart(big)),null);
  assert.equal(selectCartComplement(catalog,cart(p('missing','x','Maträtter'))),null);
  assert.equal(selectCartComplement([meal,empty],cart(meal)),null);
});
test('unavailable, zero-priced, missing stock and disabled excluded', () => {
  for (const bad of [{...dessert,available:false},{...dessert,isAvailable:false},{...dessert,price:0},{...dessert,sameDayStock:undefined}])
    assert.equal(selectCartComplement([meal,bad],cart(meal)),null);
});
test('existing product route and original image URL conventions', () => {
  assert.equal(productLink(meal),'/matratt/chicken-adobo');
  assert.equal(productLink(drink),'/dessert/ube-caramel-latte');
  assert.equal(productImage({...meal,image:'https://img.example/abc.png'},'https://api.example'),'https://img.example/abc.png');
  assert.equal(productImage({...meal,image:'abc.png'},'https://api.example/'),'https://api.example/images/abc.png');
});
