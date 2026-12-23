import test from 'node:test';
import assert from 'node:assert/strict';
import {rewardsActivationError,requiredRewardsEvents} from '../services/loyaltyReadiness.js';
const env={NODE_ENV:'production',STRIPE_SECRET_KEY:'sk_live_fixture_only_not_real',STRIPE_WEBHOOK_SECRET:'whsec_fixture_only_not_real',RENDER_EXTERNAL_URL:'https://test.example.invalid'};
const endpoint={id:'we_fixture',livemode:true,status:'enabled',url:'https://test.example.invalid/api/order/webhook',enabled_events:requiredRewardsEvents};
const ready=(overrides={})=>({env,verifyMongo:async()=>{},makeStripe:()=>({webhookEndpoints:{list:async()=>({data:[endpoint],has_more:false})}}),...overrides});
test('Rewards activation checks real production mode without live credentials in tests',async()=>{
  const shouldNotRun=()=>{throw Error('should not access Stripe or DB')};
  assert.equal(await rewardsActivationError({env:{NODE_ENV:'test',STRIPE_SECRET_KEY:'rkcs_test_fixture'},verifyMongo:shouldNotRun,makeStripe:shouldNotRun}),null);
  assert.match(await rewardsActivationError(ready({env:{...env,STRIPE_SECRET_KEY:'sk_test_fixture'}})),/Stripe live/);
  assert.match(await rewardsActivationError(ready({env:{...env,STRIPE_WEBHOOK_SECRET:''}})),/signeringsnyckel/);
  assert.match(await rewardsActivationError(ready({env:{...env,RENDER_EXTERNAL_URL:'http://test.example.invalid'}})),/API-adress/);
});
test('Production activation requires working transactions and all events on the correct enabled live endpoint',async()=>{
  assert.equal(await rewardsActivationError(ready()),null);
  assert.match(await rewardsActivationError(ready({verifyMongo:async()=>{throw Error('internal fixture');}})),/MongoDB-transaktioner/);
  for(const bad of [{...endpoint,status:'disabled'},{...endpoint,livemode:false},{...endpoint,url:'https://unrelated.example.invalid/api/order/webhook'},{...endpoint,enabled_events:requiredRewardsEvents.filter(e=>e!=='charge.refunded')}]) {
    const result=await rewardsActivationError(ready({makeStripe:()=>({webhookEndpoints:{list:async()=>({data:[bad],has_more:false})}})}));
    assert.match(result,/måste ta emot/);
  }
  assert.equal(await rewardsActivationError(ready({makeStripe:()=>({webhookEndpoints:{list:async()=>({data:[{...endpoint,enabled_events:['*']}],has_more:false})}})})),null);
});
test('Production readiness handles paginated Stripe results and redacts provider errors',async()=>{
  let calls=0;
  assert.equal(await rewardsActivationError(ready({makeStripe:()=>({webhookEndpoints:{list:async params=>{
    calls++;
    if(calls===1)return {data:[{...endpoint,id:'we_other',url:'https://other.example.invalid/api/order/webhook'}],has_more:true};
    assert.equal(params.starting_after,'we_other');
    return {data:[endpoint],has_more:false};
  }}})})),null);
  assert.equal(calls,2);
  const error=await rewardsActivationError(ready({makeStripe:()=>({webhookEndpoints:{list:async()=>{throw Error('internal secret fixture');}}})}));
  assert.match(error,/kunde inte verifieras/);assert.doesNotMatch(error,/internal secret/);
});
