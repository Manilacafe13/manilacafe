import test from 'node:test';
import assert from 'node:assert/strict';
import {activeDeliveryQuote,deliveryAddressKey,displayDeliveryTerms} from '../src/utils/deliveryQuoteView.js';
import {policyForAddress,evaluateDelivery} from '../../backend/utils/smartDelivery.js';
const address={street:'Exempelgatan 12',city:'Göteborg',zipcode:'42100'};
const now=Date.now();
const quote={policy:policyForAddress('42100',4000),token:'signed-quote',zoneId:'west',expiresAt:now+60_000};
const record={key:deliveryAddressKey(address),quote};
test('quote is displayed only for original address, valid policy and expiration',()=>{
  assert.equal(activeDeliveryQuote(record,address,now),quote);
  assert.equal(activeDeliveryQuote(record,{...address,street:'Exempelgatan 14'},now),null);
  assert.equal(activeDeliveryQuote(record,address,quote.expiresAt),null);
  assert.equal(activeDeliveryQuote({...record,quote:{...quote,policy:{...quote.policy,minimum:-1}}},address,now),null);
  assert.equal(activeDeliveryQuote({...record,quote:{...quote,zoneId:'unknown'}},address,now),null);
});
test('display calculations agree with backend across postal areas and thresholds',()=>{
  for(const zip of ['42100','41480','41705','43130','41101','41517','42432','43330','43430']) {
    for(const d of [2000,3000,3001,7001,15000,20001,30000]) {
      const policy=policyForAddress(zip,d);
      for(const gross of [0,1,58.30,149.99,150,249.99,250,329.99,330,599.99,600,1000,20000,Math.max(0,policy.minimum-.01),policy.minimum]) {
        assert.deepEqual(displayDeliveryTerms({policy},gross),evaluateDelivery(policy,gross));
      }
    }
  }
});

test('a single item in the 3 km zone is immediately eligible for free delivery',()=>{
  const local={...quote,policy:policyForAddress('41480',2412)};
  assert.equal(local.policy.minimum,0);
  assert.equal(activeDeliveryQuote({key:deliveryAddressKey(address),quote:local},address,now),local);
  assert.deepEqual(displayDeliveryTerms(local,58.30),{fee:0,eligible:true,missing:0,free:true,untilFree:0});
});


test('Bergsjön and Angered both have a 330 kr minimum, even just over 20 km',()=>{
  for(const zipcode of ['415 17','424 32']) {
    const target={...address,zipcode};
    const outer={...quote,zoneId:'kungsbacka',policy:policyForAddress(zipcode,20159.186)};
    assert.equal(activeDeliveryQuote({key:deliveryAddressKey(target),quote:outer},target,now),outer);
    assert.equal(displayDeliveryTerms(outer,58.30).missing,271.70);
    assert.equal(displayDeliveryTerms(outer,330).eligible,true);
    assert.equal(displayDeliveryTerms(outer,330).fee,79);
    assert.equal(displayDeliveryTerms(outer,1499).free,false);
    assert.equal(displayDeliveryTerms(outer,1499).untilFree,null);
  }
});
