import test from 'node:test';
import assert from 'node:assert/strict';
import {activeDeliveryQuote,deliveryAddressKey,displayDeliveryTerms} from '../src/utils/deliveryQuoteView.js';
import {policyForDistance,evaluateDelivery} from '../../backend/utils/smartDelivery.js';
const address={street:'Exempelgatan 12',city:'Göteborg',zipcode:'42100'};
const now=Date.now();
const quote={policy:policyForDistance(4000,{}),token:'signed-quote',zoneId:'west',expiresAt:now+60_000};
const record={key:deliveryAddressKey(address),quote};
test('quote is displayed only for original address, valid policy and expiration',()=>{
  assert.equal(activeDeliveryQuote(record,address,now),quote);
  assert.equal(activeDeliveryQuote(record,{...address,street:'Exempelgatan 14'},now),null);
  assert.equal(activeDeliveryQuote(record,address,quote.expiresAt),null);
  assert.equal(activeDeliveryQuote({...record,quote:{...quote,policy:{...quote.policy,minimum:-1}}},address,now),null);
  assert.equal(activeDeliveryQuote({...record,quote:{...quote,zoneId:'unknown'}},address,now),null);
});
test('display calculations agree with backend across all tier thresholds',()=>{
  for(const d of [1000,3000,3001,5000,5001,7000,7001,10000,10001,15000,15001,20000,20001,25000,25001,30000]) {
    const policy=policyForDistance(d,{});
    for(const gross of [0,1,58.30,198.99,199,248.99,249,448.99,449,548.99,549,1000,Math.max(0,policy.minimum-.01),policy.minimum,Math.max(0,policy.freeFrom-.01),policy.freeFrom]) {
      assert.deepEqual(displayDeliveryTerms({policy},gross),evaluateDelivery(policy,gross));
    }
  }
});

test('a single item in the 3 km zone is immediately eligible for free delivery',()=>{
  const local={...quote,policy:policyForDistance(2412,{})};
  assert.equal(local.policy.minimum,0);
  assert.equal(activeDeliveryQuote({key:deliveryAddressKey(address),quote:local},address,now),local);
  assert.deepEqual(displayDeliveryTerms(local,58.30),{fee:0,eligible:true,missing:0,free:true,untilFree:0});
});


test('checkout uses the exact outer tier for a route just over 20 km',()=>{
  const outer={...quote,zoneId:'kungsbacka',policy:policyForDistance(20159.186,{})};
  assert.equal(activeDeliveryQuote({key:deliveryAddressKey(address),quote:outer},address,now),outer);
  assert.equal(displayDeliveryTerms(outer,58.30).missing,590.70);
  assert.equal(displayDeliveryTerms(outer,649).eligible,true);
  assert.equal(displayDeliveryTerms(outer,649).fee,169);
  assert.equal(displayDeliveryTerms(outer,1499).free,true);
});
