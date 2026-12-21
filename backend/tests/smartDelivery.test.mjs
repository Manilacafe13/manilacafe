import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {policyForDistance,evaluateDelivery,quoteDelivery,verifyDeliveryQuote} from '../utils/smartDelivery.js';
const env={MANILA_SMART_DELIVERY_ENABLED:'true',MAPBOX_ACCESS_TOKEN:'test-token',MANILA_DELIVERY_QUOTE_SECRET:'example-test-secret-not-for-production-123'};
const address={street:'Exempelgatan 12',city:'Göteborg',zipcode:'421 00'};
const now=Date.now();
const feature=(overrides={})=>({geometry:{coordinates:[11.93,57.66]},properties:{feature_type:'address',name:'Exempelgatan 12',context:{country:{country_code:'SE'},postcode:{name:'42100'}},match_code:{confidence:'exact',address_number:'matched',street:'matched'},...overrides}});
function provider({features=[feature()],distance=4500,duration=700,code='Ok'}={}) {
  const calls=[];
  const request=async(url,options)=>{
    calls.push(url);
    assert.equal(url.hostname,'api.mapbox.com');assert.equal(options.redirect,'error');
    if(url.pathname.includes('geocode')) return {ok:true,json:async()=>({features})};
    return {ok:true,json:async()=>({code,routes:[{distance,duration}]})};
  };
  return {calls,request};
}
test('distance tiers round up across every approved boundary; outside defaults to manual',()=>{
  for (const [meters,max,min,fee,free] of [[0,3000,0,0,0],[3000,3000,0,0,0],[3000.01,5000,199,59,449],[5000,5000,199,59,449],[5000.01,7000,249,79,549],[7000,7000,249,79,549]]) {
    assert.deepEqual(policyForDistance(meters,env),{maxMeters:max,minimum:min,fee,freeFrom:free,distanceMeters:Math.ceil(meters)});
  }
  for(const distance of [7000.01,-1,Infinity,NaN]) assert.equal(policyForDistance(distance,env),null);
});
test('gross product value excluding fee, after discount, controls minimum and free delivery',()=>{
  for (const d of [2000,4000,6000]) {
    const p=policyForDistance(d,env);
    if(p.minimum>0) assert.equal(evaluateDelivery(p,p.minimum-.01).eligible,false);
    assert.equal(evaluateDelivery(p,p.minimum).eligible,true);
    assert.equal(evaluateDelivery(p,p.freeFrom).free,true);
    assert.equal(evaluateDelivery(p,p.freeFrom).fee,0);
    if(p.fee) assert.equal(evaluateDelivery(p,p.freeFrom-.01).fee,p.fee);
  }
  assert.equal(evaluateDelivery(policyForDistance(4000,env),NaN),null);
});
test('disabled, missing config, malformed address do not call provider',async()=>{
  const request=()=>assert.fail('provider invoked');
  assert.equal((await quoteDelivery(address,{request,env:{}})).status,'disabled');
  assert.equal((await quoteDelivery(address,{request,env:{...env,MAPBOX_ACCESS_TOKEN:''}})).status,'unavailable');
  assert.equal((await quoteDelivery({...address,street:'Exempelgatan'},{request,env})).status,'invalid');
});
test('exact geocode and driving route produce signed quote bound to address, policy and expiration',async()=>{
  const {request,calls}=provider();
  const result=await quoteDelivery({...address,email:'not-sent@example.invalid',phone:'not-sent',firstName:'not-sent'},{env,request,now});
  assert.equal(result.status,'ok');assert.equal(result.policy.fee,59);assert.equal(result.zoneId,'west');
  assert.equal(calls.length,2);
  assert.equal(calls[0].searchParams.get('q'),'exempelgatan 12, 421 00 göteborg');
  assert.equal(calls[0].searchParams.get('country'),'se');
  assert.ok(calls.every(u=>!u.href.includes('not-sent')));
  assert.equal(JSON.stringify(result).includes(env.MAPBOX_ACCESS_TOKEN),false);
  assert.equal(JSON.stringify(result).includes(env.MANILA_DELIVERY_QUOTE_SECRET),false);
  assert.deepEqual(verifyDeliveryQuote(result.token,address,env,now),{policy:result.policy,zoneId:result.zoneId,expiresAt:result.expiresAt});
  assert.ok(verifyDeliveryQuote(result.token,{...address,street:' EXEMPELGATAN   12 ',zipcode:'42100'},env,now));
  assert.equal(verifyDeliveryQuote(result.token,{...address,street:'Exempelgatan 14'},env,now),null);
  assert.equal(verifyDeliveryQuote(result.token+'x',address,env,now),null);
  assert.equal(verifyDeliveryQuote(result.token,address,env,result.expiresAt),null);
  assert.equal(verifyDeliveryQuote(result.token,address,{...env,MANILA_DELIVERY_QUOTE_SECRET:'changed-secret-should-not-validate-1234567'},now),null);
});
test('reject uncertain, wrong postcode, wrong address, and ambiguous geocoding before routing',async()=>{
  for (const features of [
    [feature({match_code:{confidence:'low',address_number:'matched',street:'matched'}})],
    [feature({context:{country:{country_code:'SE'},postcode:{name:'42111'}}})],
    [feature({name:'Exempelgatan 13'})],
    [feature(),{...feature(),geometry:{coordinates:[11.931,57.66]}}],
    []
  ]) {
    const {request,calls}=provider({features});
    assert.equal((await quoteDelivery(address,{env,request})).status,'invalid');
    assert.equal(calls.length,1);
  }
});
test('manual outside, conservative ETA buckets, route failures, no unauthorized custom tiers',async()=>{
  for (const [options,status,zone] of [[{distance:7500},'manual'],[{duration:1500},'ok','central'],[{code:'NoRoute'},'unavailable'],[{duration:0},'unavailable']]) {
    const {request}=provider(options);
    const result=await quoteDelivery(address,{env,request});
    assert.equal(result.status,status); if(zone) assert.equal(result.zoneId,zone);
  }
  assert.throws(()=>policyForDistance(8000,{...env,MANILA_SMART_DELIVERY_OUTER_TIERS:'[{"maxMeters":9000,"minimum":1,"fee":1,"freeFrom":1}]'}));
  const custom={...env,MANILA_SMART_DELIVERY_OUTER_TIERS:'[{"maxMeters":9000,"minimum":349,"fee":99,"freeFrom":749}]'};
  const {request}=provider({distance:8000});
  const result=await quoteDelivery(address,{env:custom,request,now});
  assert.equal(result.policy.minimum,349);
  assert.equal(verifyDeliveryQuote(result.token,address,env,now),null);
});
test('checkout validates quote and verified product total before creating order',()=>{
  const controller=readFileSync(new URL('../controllers/orderController.js',import.meta.url),'utf8');
  const i=controller.indexOf('verifyDeliveryQuote(req.body?.smartDeliveryQuote');
  const j=controller.indexOf('evaluateDelivery(smartDelivery.policy,productTotal)');
  const k=controller.indexOf('const newOrder = new orderModel',j);
  assert.ok(i>0&&j>i&&k>j);
  assert.ok(controller.indexOf('roundMoney(req.body.deliveryFee)',j)<k);
});

test('Swedish postcodes are formatted for Mapbox even when checkout sends five digits',async()=>{
  for (const zipcode of ['42100','421 00',' 421 00 ']) {
    const {request,calls}=provider();
    const result=await quoteDelivery({...address,zipcode},{env,request,now});
    assert.equal(result.status,'ok');
    assert.equal(calls[0].searchParams.get('q'),'exempelgatan 12, 421 00 göteborg');
    assert.ok(verifyDeliveryQuote(result.token,address,env,now));
  }
});

test('free local zone accepts a single small product without minimum, while outer rules remain unchanged',async()=>{
  for(const distance of [0,629,2412,3000]) {
    const {request}=provider({distance,duration:Math.max(1,Math.ceil(distance/5))});
    const result=await quoteDelivery(address,{env,request,now});
    assert.equal(result.status,'ok');
    assert.equal(result.policy.minimum,0);
    assert.equal(result.policy.freeFrom,0);
    assert.deepEqual(evaluateDelivery(result.policy,58.30),{eligible:true,missing:0,fee:0,free:true,untilFree:0});
    assert.deepEqual(verifyDeliveryQuote(result.token,address,env,now),{policy:result.policy,zoneId:result.zoneId,expiresAt:result.expiresAt});
  }
  assert.equal(evaluateDelivery(policyForDistance(3000.01,env),58.30).missing,140.70);
  assert.equal(evaluateDelivery(policyForDistance(3000.01,env),199).fee,59);
  assert.equal(evaluateDelivery(policyForDistance(5000.01,env),249).fee,79);
});
