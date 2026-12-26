import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apiBase, filterCatalog, formatPrice, menuPrice, parseCatalog, productImage, fetchCatalog } from '../src/catalog.ts';

const row = { _id:'a', name:'Ube Cake', category:'Ube cake', price: 61.32, priceIncludingVat: 65, description:'Ube' };
test('uses server gross price without adding VAT twice', () => { assert.equal(menuPrice(row), 65); });
test('legacy price fallback matches storefront rounding', () => { assert.equal(menuPrice({price:61.32}), 65); assert.equal(menuPrice({price:-1}), null); });
test('parses only valid unique products; preserves unavailable flag', () => {
  const list = parseCatalog({success:true, data:[row, row, {_id: 'bad'}, {...row,_id:'b',available:false}]});
  assert.equal(list.length,2); assert.equal(list[1].unavailable,true);
});
test('failed API response is not mistaken for an empty list', () => { assert.throws(() => parseCatalog({success:false,data:[]})); });
test('search and categories filter together', () => { const list=parseCatalog({success:true,data:[row]}); assert.equal(filterCatalog(list,'Ube cake','uBE').length,1); assert.equal(filterCatalog(list,'Floats','ube').length,0); });
test('API config defaults to offline demo; requires explicit server', () => { assert.equal(apiBase(undefined),null); assert.equal(apiBase('https://staging.example.com/'),'https://staging.example.com'); assert.equal(apiBase('http://192.168.1.20:4000'),'http://192.168.1.20:4000'); assert.throws(()=>apiBase('http://example.com')); assert.throws(()=>apiBase('https://example.com/api')); });
test('image URL resolves only HTTPS or backend-owned relative images', () => { assert.equal(productImage('https://cdn.example.com/photo.png',null),'https://cdn.example.com/photo.png'); assert.equal(productImage('a.png','https://staging.example.com'),'https://staging.example.com/images/a.png'); assert.equal(productImage('//evil.example.com/a.png','https://staging.example.com'),undefined); });
test('uses Swedish customer price formatting', () => { assert.equal(formatPrice(65),'65 kr'); assert.equal(formatPrice(65.5),'65,5 kr'); });
test('catalog is a read-only GET and rejects failure', async t => {
  const mock=t.mock.method(globalThis,'fetch',async (url, options)=>{assert.equal(url,'https://staging.example.com/api/food/list');assert.equal(options.method,'GET');return new Response(JSON.stringify({success:true,data:[row]}));});
  assert.equal((await fetchCatalog('https://staging.example.com'))[0].priceIncludingVat,65);
  mock.mock.mockImplementation(async()=>new Response('',{status:503}));
  await assert.rejects(fetchCatalog('https://staging.example.com'));
});
