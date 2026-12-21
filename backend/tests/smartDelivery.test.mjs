import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import {policyForAddress,priceAreaForPostcode,evaluateDelivery,quoteDelivery,verifyDeliveryQuote} from '../utils/smartDelivery.js';
const env={MANILA_SMART_DELIVERY_ENABLED:'true',MAPBOX_ACCESS_TOKEN:'test-token',MANILA_DELIVERY_QUOTE_SECRET:'example-test-secret-not-for-production-123'};
const address={street:'Exempelgatan 12',city:'Göteborg',zipcode:'421 00'};
const now=Date.now();
const feature=(overrides={})=>({geometry:{coordinates:[11.93,57.66]},properties:{feature_type:'address',name:'Exempelgatan 12',context:{country:{country_code:'SE'},postcode:{name:'42100'}},match_code:{confidence:'exact',address_number:'matched',street:'matched'},...overrides}});
function provider({features=[feature()],fallbackFeatures=features,distance=4500,duration=700,code='Ok'}={}) {
  const calls=[];
  const request=async(url,options)=>{
    calls.push(new URL(url));
    assert.equal(url.hostname,'api.mapbox.com');assert.equal(options.redirect,'error');
    if(url.pathname.includes('geocode')) return {ok:true,json:async()=>({features:url.searchParams.has('address_line1')?fallbackFeatures:features})};
    return {ok:true,json:async()=>({code,routes:[{distance,duration}]})};
  };
  return {calls,request};
}
const rules=[
  ['421 00','west',150,39],['426 50','west',150,39],['414 77','west',150,39],
  ['414 80','west',150,39],['414 83','west',150,39],['414 70','central',250,59],
  ['411 01','central',250,59],['412 56','central',250,59],['413 01','central',250,59],['416 50','central',250,59],
  ['417 05','hisingen',250,69],['418 30','hisingen',250,69],['422 41','hisingen',250,69],['423 32','hisingen',250,69],['425 31','hisingen',250,69],
  ['427 50','south',250,69],['428 30','south',250,69],['431 30','south',250,69],['436 50','south',250,69],['437 30','south',250,69],
  ['415 17','northeast',330,79],['424 32','northeast',330,79],['433 30','partille',600,110],['443 30','partille',600,110],
  ['434 30','kungsbacka',600,130],['439 30','kungsbacka',600,130]
];
test('approved pricing areas are based on postcode rather than the distance tiers',()=>{
  for (const [zip,area,minimum,fee] of rules) {
    assert.equal(priceAreaForPostcode(zip),area);
    for(const meters of [3000.01,5000,7000.01,10000,15000,20000.01,25000,30000]) {
      const policy=policyForAddress(zip,meters);
      assert.equal(policy.areaId,area);assert.equal(policy.minimum,minimum);assert.equal(policy.fee,fee);
      assert.equal(policy.freeFrom,null);assert.equal(policy.maxMeters,30000);assert.equal(policy.distanceMeters,Math.ceil(meters));
    }
  }
  for(const distance of [30000.01,-1,Infinity,NaN]) assert.equal(policyForAddress('42100',distance),null);
  for(const zip of ['','99999','12 34','43500','11122']) assert.equal(policyForAddress(zip,4000),null);
  assert.equal(policyForAddress('42100',3000).areaId,'local');
  assert.equal(policyForAddress('41480',2412).areaId,'local');
  assert.equal(policyForAddress('41705',1000).areaId,'hisingen');
  assert.equal(policyForAddress('43130',1000).minimum,250);
});
test('gross product value excluding fee, after discount, controls minimum; no unapproved free threshold',()=>{
  for (const [zip,,minimum,fee] of rules) {
    const p=policyForAddress(zip,12000);
    assert.deepEqual(evaluateDelivery(p,minimum-.01),{eligible:false,missing:.01,fee,free:false,untilFree:null});
    assert.deepEqual(evaluateDelivery(p,minimum),{eligible:true,missing:0,fee,free:false,untilFree:null});
    assert.equal(evaluateDelivery(p,20000).fee,fee);
    assert.equal(evaluateDelivery(p,20000).free,false);
  }
  assert.equal(evaluateDelivery(policyForAddress('42100',4000),NaN),null);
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
  assert.equal(result.status,'ok');assert.equal(result.policy.fee,39);assert.equal(result.zoneId,'west');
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
    assert.ok(calls.length===1||calls.length===2);
    assert.ok(calls.every(u=>u.pathname.includes("geocode")));
  }
});
test('manual outside, conservative ETA buckets and provider route failures',async()=>{
  for (const [options,status,zone] of [[{distance:30001},'manual'],[{distance:7500},'ok','east'],[{distance:20159.186,duration:1251.935},'ok','kungsbacka'],[{distance:30000,duration:3000},'ok','grabo'],[{distance:30000,duration:3001},'manual'],[{duration:1500},'ok','central'],[{code:'NoRoute'},'unavailable'],[{duration:0},'unavailable']]) {
    const {request}=provider(options);
    const result=await quoteDelivery(address,{env,request});
    assert.equal(result.status,status); if(zone) assert.equal(result.zoneId,zone);
  }
  const {request}=provider({distance:8000});
  const result=await quoteDelivery(address,{env:{...env,MANILA_SMART_DELIVERY_OUTER_TIERS:'obsolete'},request,now});
  assert.equal(result.policy.minimum,150);
  assert.equal(result.policy.fee,39);
  assert.ok(verifyDeliveryQuote(result.token,address,env,now));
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
  assert.equal(evaluateDelivery(policyForAddress('42100',3000.01),58.30).missing,91.70);
  assert.equal(evaluateDelivery(policyForAddress('42100',3000.01),150).fee,39);
});

test('each verified postal area produces a signed price irrespective of ETA bucket',async()=>{
  for (const [zipcode,area,min,fee] of rules) {
    const target={...address,zipcode};
    const features=[feature({context:{country:{country_code:'SE'},postcode:{name:zipcode}}})];
    const {request}=provider({distance:20159.186,duration:1251.935,features});
    const result=await quoteDelivery(target,{request,env,now});
    assert.equal(result.status,'ok');assert.equal(result.policy.areaId,area);
    assert.equal(result.zoneId,'kungsbacka'); // travel bucket only, not price
    assert.deepEqual(verifyDeliveryQuote(result.token,target,env,now),{policy:result.policy,zoneId:result.zoneId,expiresAt:result.expiresAt});
    assert.equal(result.policy.minimum,min);assert.equal(result.policy.fee,fee);
    assert.equal(evaluateDelivery(result.policy,min-.01).eligible,false);
    assert.equal(evaluateDelivery(result.policy,min).fee,fee);
    assert.equal(evaluateDelivery(result.policy,20000).fee,fee);
    assert.equal(verifyDeliveryQuote(result.token,{...target,zipcode:'11122'},env,now),null);
  }
});
test('confirmed but unlisted postal area is manual and not routed',async()=>{
  const target={...address,zipcode:'43500'};
  const {request,calls}=provider({features:[feature({context:{country:{country_code:'SE'},postcode:{name:'43500'}}})]});
  const result=await quoteDelivery(target,{request,env,now});
  assert.equal(result.status,'manual');assert.equal(calls.length,1);assert.equal(result.token,undefined);
});
test('structured fallback retries only nonmatching geocodes, without weakening verification',async()=>{
  const structured=feature({name:'12 Exempelgatan',context:{country:{country_code:'SE'},postcode:{name:'421 00'},address:{street_name:'Exempelgatan',address_number:'12'},place:{name:'Göteborg'}},match_code:{confidence:'medium',street:'matched',address_number:'matched',postcode:'matched'}});
  const {request,calls}=provider({features:[],fallbackFeatures:[structured]});
  const result=await quoteDelivery(address,{request,env,now});
  assert.equal(result.status,'ok'); assert.equal(calls.length,3);
  assert.ok(calls[0].searchParams.has('q'));
  assert.equal(calls[1].searchParams.get('address_line1'),'exempelgatan 12');
  assert.equal(calls[1].searchParams.get('postcode'),'421 00');
  assert.equal(calls[1].searchParams.get('place'),'göteborg');
  assert.equal(calls[1].searchParams.has('q'),false);
  for(const candidate of [
    {...structured,properties:{...structured.properties,context:{...structured.properties.context,postcode:{name:'421 01'}}}},
    {...structured,properties:{...structured.properties,context:{...structured.properties.context,address:{street_name:'Exempelgatan',address_number:'13'}}}},
    {...structured,properties:{...structured.properties,context:{...structured.properties.context,place:{name:'Malmö'}}}},
    {...structured,properties:{...structured.properties,match_code:{...structured.properties.match_code,address_number:'plausible'}}},
    {...structured,properties:{...structured.properties,context:{...structured.properties.context,country:{country_code:'NO'}}}}
  ]) {
    const {request,calls}=provider({features:[],fallbackFeatures:[candidate]});
    assert.equal((await quoteDelivery(address,{request,env,now})).status,'invalid');
    assert.equal(calls.length,2);
  }
  const multiple=provider({features:[feature(),{...feature(),geometry:{coordinates:[11.931,57.66]}}]});
  assert.equal((await quoteDelivery(address,{request:multiple.request,env,now})).status,'invalid');
  assert.equal(multiple.calls.length,1);
});
test('Swedish house suffix and Unicode spacing are normalized without matching another building',async()=>{
  const {request}=provider({features:[feature({name:'Exempelgatan 12 A'})]});
  const result=await quoteDelivery({...address,street:'Exempelgatan 12A'},{request,env,now});
  assert.equal(result.status,'ok');
  assert.ok(verifyDeliveryQuote(result.token,{...address,street:'Exempelgatan 12 A'},env,now));
  assert.equal(verifyDeliveryQuote(result.token,{...address,street:'Exempelgatan 12 B'},env,now),null);
});
test('confirmed but out-of-range addresses return manual not invalid; no pointless provider call',async()=>{
  const far=provider({features:[{...feature(),geometry:{coordinates:[18.1,59.3]}}]});
  const result=await quoteDelivery(address,{request:far.request,env,now});
  assert.equal(result.status,'manual');assert.match(result.message,/Adressen är bekräftad/);
  assert.equal(far.calls.length,1);
  assert.equal(result.token,undefined);
  const localButSlow=provider({distance:20159.186,duration:3600});
  assert.equal((await quoteDelivery(address,{request:localButSlow.request,env,now})).status,'manual');
});
test('provider and missing configuration failure do not guess a delivery price',async()=>{
  for(const request of [async()=>{throw new Error('test network error')},async()=>({ok:false})]){
    const result=await quoteDelivery(address,{request,env,now});
    assert.equal(result.status,'unavailable');assert.equal(result.token,undefined);
  }
  const {request,calls}=provider();
  assert.equal((await quoteDelivery(address,{request,env:{...env,MANILA_DELIVERY_QUOTE_SECRET:''},now})).status,'unavailable');
  assert.equal(calls.length,0);
});


test('old distance quotes are not accepted after the area policy change',async()=>{
  const {request}=provider();
  const result=await quoteDelivery(address,{request,env,now});
  const [encoded]=result.token.split('.');
  const data=JSON.parse(Buffer.from(encoded,'base64url').toString('utf8'));
  data.version=1;
  const old=Buffer.from(JSON.stringify(data)).toString('base64url');
  const signature=createHmac('sha256',env.MANILA_DELIVERY_QUOTE_SECRET).update(old).digest('base64url');
  assert.equal(verifyDeliveryQuote(old+'.'+signature,address,env,now),null);
});
