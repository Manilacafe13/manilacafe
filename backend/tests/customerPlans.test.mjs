import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {normalizeInquiry,normalizeReview} from '../services/customerPlans.js';
const base={kind:'subscription',requestId:randomUUID(),name:' Test Kund ',email:' TEST@EXAMPLE.COM ',acknowledged:true,frequency:'weekly',selection:'mixed',fulfillment:'pickup',people:'1'};
test('Valid weekly and monthly interest is normalized without starting an order or payment',()=>{
  const item=normalizeInquiry({...base,price:1,status:'accepted',payment:true,userId:'fake'});
  assert.equal(item.name,'Test Kund');assert.equal(item.email,'test@example.com');
  assert.equal(item.frequency,'weekly');
  for(const key of ['price','status','payment','userId'])assert.equal(key in item,false);
  assert.equal(normalizeInquiry({...base,frequency:'monthly'}).frequency,'monthly');
});
test('Delivery requests require only area; pickup needs no address; reject invalid input',()=>{
  assert.equal(normalizeInquiry(base).city,'');
  assert.throws(()=>normalizeInquiry({...base,fulfillment:'delivery'}),/leveransområde/);
  assert.equal(normalizeInquiry({...base,fulfillment:'delivery',city:'Göteborg'}).city,'Göteborg');
  for(const extra of [{email:'invalid'},{name:''},{acknowledged:false},{requestId:'wrong'},{frequency:'yearly'},{people:'999'},{notes:'a'.repeat(1201)},{website:'spam'},{phone:'<script>'}])assert.throws(()=>normalizeInquiry({...base,...extra}));
});
test('All five business opportunities are available and company and description are required',()=>{
  for(const businessType of ['office','events','recurring','resale','vending','other']){
    const item=normalizeInquiry({...base,kind:'business',company:'Test AB',businessType,notes:'Tjugo personer'});
    assert.equal(item.company,'Test AB');assert.equal(item.businessType,businessType);assert.equal('frequency'in item,false);
  }
  assert.throws(()=>normalizeInquiry({...base,kind:'business',company:'',businessType:'office',notes:'text'}));
  assert.throws(()=>normalizeInquiry({...base,kind:'business',company:'Test AB',businessType:'office',notes:''}));
});
test('Review requires an actual offer and never accepts injected financial or customer data',()=>{
  assert.deepEqual(normalizeReview({status:'contacted',offer:'',email:'bad',paid:true}),{status:'contacted',offer:''});
  assert.throws(()=>normalizeReview({status:'accepted',offer:''}));
  assert.throws(()=>normalizeReview({status:'offered',offer:''}));
  assert.throws(()=>normalizeReview({status:'paid',offer:'100 kr'}));
  assert.deepEqual(normalizeReview({status:'offered',offer:'  250 kr/vecka inkl. moms  '}),{status:'offered',offer:'250 kr/vecka inkl. moms'});
});
