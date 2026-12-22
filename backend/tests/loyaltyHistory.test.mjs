import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {historicalEligibility,historicalFilter,verifyHistoricalPayment} from '../services/loyaltyHistoryRules.js';

const order=(extra={})=>({_id:'O',userId:'U',payment:true,status:'Levererad',subtotal:94.34,vatAmount:5.66,amount:139,stripePaymentIntentId:'pi_1',...extra});
const makeStripe=(extra={})=>({paymentIntents:{retrieve:async id=>({id,status:'succeeded',currency:'sek',amount_received:13900,metadata:{orderId:'O'},latest_charge:{paid:true,currency:'sek',amount:13900,amount_refunded:0,refunded:false,disputed:false},...extra})}});
test('Legacy qualifying order uses paid product value and excludes delivery exactly',()=>{
  assert.equal(historicalEligibility(order(),10000),'eligible');
  assert.equal(historicalEligibility(order({subtotal:94.33}),10000),'below');
  assert.equal(historicalEligibility(order({subtotal:70,vatAmount:4.2,amount:200}),10000),'below');
  for(const extra of [{userId:null},{payment:false},{status:'Avbruten'},{status:'Förbereds'},{loyaltyRefunded:true},{loyaltyConfig:{}},{loyaltyStampState:'earned'},{loyaltyStampState:'reversed'}]) assert.equal(historicalEligibility(order(extra),10000),'skip');
  for(const extra of [{subtotal:null},{vatAmount:undefined},{amount:99},{subtotal:NaN},{subtotal:'94.34'},{vatAmount:-1}])assert.equal(historicalEligibility(order(extra),10000),'review');
});
test('History query only selects account-linked completed paid unstamped orders, cursor is forward only',()=>{
  assert.deepEqual(historicalFilter('next'),{userId:{$ne:null},payment:true,status:{$in:['Upphämtad','Levererad']},loyaltyRefunded:{$ne:true},loyaltyConfig:null,loyaltyStampState:{$in:[null,'none']},_id:{$gt:'next'}});
});
test('Stripe proof requires exact amount, successful SEK payment, identity and no dispute/uncertain charge',async()=>{
  assert.equal(await verifyHistoricalPayment(order(),makeStripe()),'verified');
  for(const extra of [{status:'processing'},{currency:'usd'},{amount_received:13899},{metadata:{orderId:'other'}},{latest_charge:'ch_1'},{latest_charge:{paid:true,currency:'sek',amount:13900,amount_refunded:0,disputed:true}}])assert.equal(await verifyHistoricalPayment(order(),makeStripe(extra)),'review');
  assert.equal(await verifyHistoricalPayment(order(),{paymentIntents:{retrieve:async()=>{throw Error('offline')}}}),'review');
  assert.equal(await verifyHistoricalPayment(order({stripePaymentIntentId:undefined}),makeStripe()),'review');
});
test('Partial and full Stripe refunds are excluded, historical checkout session fallback works',async()=>{
  assert.equal(await verifyHistoricalPayment(order(),makeStripe({latest_charge:{paid:true,currency:'sek',amount:13900,amount_refunded:10,refunded:false}})),'refunded');
  assert.equal(await verifyHistoricalPayment(order(),makeStripe({latest_charge:{paid:true,currency:'sek',amount:13900,amount_refunded:13900,refunded:true}})),'refunded');
  const stripe={...makeStripe(),checkout:{sessions:{retrieve:async()=>({id:'cs_1',payment_status:'paid',currency:'sek',amount_total:13900,payment_intent:'pi_1',metadata:{orderId:'O'}})}}};
  assert.equal(await verifyHistoricalPayment(order({stripePaymentIntentId:undefined,stripeSessionId:'cs_1'}),stripe),'verified');
});
test('Legacy session proof must match its stored ID, SEK amount, and order; returns the verified payment ID for import',async()=>{
  const base=order({stripePaymentIntentId:undefined,stripeSessionId:'cs_1'});
  const session={id:'cs_1',currency:'sek',amount_total:13900,payment_status:'paid',payment_intent:'pi_1',metadata:{orderId:'O'}};
  const stripe=extra=>({...makeStripe(),checkout:{sessions:{retrieve:async()=>({...session,...extra})}}});
  assert.deepEqual(await verifyHistoricalPayment(base,stripe(),{includePaymentId:true}),{status:'verified',paymentIntentId:'pi_1'});
  for(const extra of [{id:'cs_other'},{currency:'usd'},{amount_total:13901},{payment_status:'unpaid'},{metadata:{orderId:'other'}}])assert.equal(await verifyHistoricalPayment(base,stripe(extra)),'review');
});
const source=(await readFile(new URL('../services/loyaltyHistoryService.js',import.meta.url),'utf8')).replace(/^import .*;\n/gm,'').replace(/\bexport /g,'');
test('Import is transactional, attaches original rule snapshot, preserves order pricing, and is idempotent',async()=>{
  const settings={updatedAt:new Date('2026-12-22'),minimumOre:10000,firstCapOre:6000,secondCapOre:10000,firstProducts:['A'],secondProducts:['B']};
  let stored=order(),earned=0,ended=0;
  const session={withTransaction:async fn=>fn(),endSession:async()=>ended++};
  const query=value=>({session:()=>({lean:async()=>structuredClone(value)})});
  const exists=()=>{const p=Promise.resolve(true);p.session=async()=>true;return p;};
  const sandbox={mongoose:{startSession:async()=>session},Order:{findById:()=>query(stored),exists:()=>({session:async()=>false}),updateOne:async(f,u,o)=>{assert.equal(o.session,session);Object.assign(stored,u.$set);}},User:{exists},LoyaltySettings:{findById:()=>query(settings)},prepareLoyaltyAccount:async()=>{},earnStamp:async(o,s)=>{assert.equal(s,session);earned++;o.loyaltyStampState='earned';o.loyaltyStampVersion=1},historicalEligibility,historicalFilter,verifyHistoricalPayment,Date,Error};
  const api=vm.runInNewContext(source+'\n({importHistoricalOrder})',sandbox);
  const old=structuredClone(stored);
  assert.equal(await api.importHistoricalOrder(old,settings,makeStripe()),'imported');
  assert.equal(stored.amount,139);assert.equal(stored.subtotal,94.34);assert.equal(stored.loyaltyConfig.firstProducts[0],'A');assert.equal(stored.loyaltyStampState,'earned');assert.equal(earned,1);
  assert.equal(await api.importHistoricalOrder(old,settings,makeStripe()),'skip');assert.equal(earned,1);assert.equal(ended,2);
  stored=order({loyaltyRefunded:true});
  assert.equal(await api.importHistoricalOrder(old,settings,makeStripe()),'skip');assert.equal(earned,1);
});
