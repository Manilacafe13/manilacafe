import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { qualifies, grossUnitOre, rewardDiscount, milestoneTier } from '../services/loyaltyRules.js';
const order = (extra={})=>({_id:'O',userId:'U',payment:true,status:'Levererad',subtotal:94.34,vatAmount:5.66,loyaltyStampState:'none',loyaltyConfig:{minimumOre:10000,firstProducts:['S'],secondProducts:['P']},...extra});
test('Earn threshold uses actually paid products incl VAT, excludes delivery, rejects guests or unfinished/refunded orders',()=>{
  assert.equal(qualifies(order(),10000),true);
  for(const extra of [{userId:null},{payment:false},{status:'Förbereds'},{status:'Avbruten'},{loyaltyRefunded:true},{subtotal:94.33,amount:200}]) assert.equal(qualifies(order(extra),10000),false);
  assert.equal(qualifies(order({status:'Upphämtad'}),10000),true);
});
test('Reward value is one real product, in öre, with exact paid minimum',()=>{
  assert.equal(grossUnitOre(51.89),5500);
  const base={reward:{state:'available',productIds:['S'],capOre:5500},productId:'S',items:[{_id:'S',price:51.89,quantity:3}],totalOre:15500,minimumOre:10000};
  assert.equal(rewardDiscount(base),5500);
  assert.equal(rewardDiscount({...base,totalOre:15499}),0);
  assert.equal(rewardDiscount({...base,reward:{...base.reward,capOre:5499}}),0);
  assert.equal(rewardDiscount({...base,productId:'P'}),0);
  assert.equal(rewardDiscount({...base,items:[{...base.items[0],customizations:{extras:[]}}]}),0);
  assert.equal(rewardDiscount({...base,items:[{...base.items[0],bundleKey:'solo-1'}]}),0);
  for(const state of ['reserved','used','revoked']) assert.equal(rewardDiscount({...base,reward:{...base.reward,state}}),0);
});
test('Every five orders unlocks alternating tiers, including next cycle',()=>{
  assert.deepEqual([5,10,15,20].map(milestoneTier),[1,2,1,2]);
});
// Mocked service contracts execute actual source; Mongo transaction concurrency is not simulated.
const source=(await readFile(new URL('../services/loyaltyService.js',import.meta.url),'utf8')).replace(/^import .*;\n/gm,'').replace(/\bexport /g,'');
function fixture(){
  const accounts={U:{_id:'U',count:0},V:{_id:'V',count:50}}; const rewards=[],ledger=[];
  const query=(rows,filter)=>rows.find(r=>matches(r,filter));
  function matches(r,f){return Object.entries(f).every(([k,v])=>typeof v==='object'&&v!==null ? (v.$lte!==undefined?r[k]<=v.$lte:v.$gt!==undefined?r[k]>v.$gt:false):r[k]===v)}
  function apply(r,update){if(!r)return null;for(const [k,v] of Object.entries(update.$inc||{}))r[k]=(r[k]||0)+v;Object.assign(r,update.$set||{});return r;}
  const model=rows=>({findOneAndUpdate:async(f,u)=>apply(query(rows,f),u),findOne:f=>({session:async()=>query(rows,f)}),updateMany:async(f,u)=>rows.filter(r=>matches(r,f)).forEach(r=>apply(r,u)),create:async docs=>{for(const d of docs)rows.push({...d,_id:`R${rows.length}`,state:'available',save:async()=>{}})}});
  const sandbox={LoyaltyAccount:model(Object.values(accounts)),LoyaltyReward:model(rewards),LoyaltyLedger:{create:async docs=>{for(const d of docs){assert.ok(!ledger.some(x=>x.orderId===d.orderId&&x.sequence===d.sequence));ledger.push(d)}}},qualifies,milestoneTier,Date,Error};
  const service=vm.runInNewContext(source+'\n({earnStamp,reverseStamp,reserveReward,releaseReward,redeemReward})',sandbox);
  return {accounts,rewards,ledger,service};
}
async function earnN(f,n){const orders=[];for(let i=0;i<n;i++){const o=order({_id:`O${i}`});await f.service.earnStamp(o,null);orders.push(o)}return orders;}
test('5 and 10 orders unlock exactly one reward each; duplicate completion does not earn again',async()=>{
  const f=fixture(),orders=await earnN(f,10); await f.service.earnStamp(orders[9],null);
  assert.equal(f.accounts.U.count,10);assert.equal(f.ledger.length,10);assert.deepEqual(f.rewards.map(r=>[r.milestone,r.capOre]),[[5,6000],[10,10000]]);
});
test('Reopening reverses credit, recompletion restores same entitlement; refund prevents new credit',async()=>{
  const f=fixture(),orders=await earnN(f,5);const o=orders[4];await f.service.reverseStamp(o,null);await f.service.reverseStamp(o,null);
  assert.equal(f.accounts.U.count,4);assert.equal(f.rewards[0].state,'revoked');await f.service.earnStamp(o,null);
  assert.equal(f.accounts.U.count,5);assert.equal(f.rewards.length,1);assert.equal(f.rewards[0].state,'available');
  o.loyaltyRefunded=true;await f.service.reverseStamp(o,null);await f.service.earnStamp(o,null);assert.equal(f.accounts.U.count,4);assert.equal(f.rewards[0].state,'revoked');
});
test('Reservation is personal, one use only, release restores entitlement, payment consumes it',async()=>{
  const f=fixture();await earnN(f,5);const r=f.rewards[0]; const o=order({_id:'pay1',loyaltyRewardId:r._id});
  await assert.rejects(f.service.reserveReward({...o,userId:'V'},null),/LOYALTY_UNAVAILABLE/);
  await f.service.reserveReward(o,null);assert.equal(r.state,'reserved');await assert.rejects(f.service.reserveReward({...o,_id:'pay2'},null),/LOYALTY_UNAVAILABLE/);
  await f.service.releaseReward(o,null);assert.equal(r.state,'available');
  await f.service.reserveReward(o,null);await f.service.redeemReward(o,null);assert.equal(r.state,'used');await assert.rejects(f.service.reserveReward({...o,_id:'pay3'},null),/LOYALTY_UNAVAILABLE/);
});
test('Reversal while reserved preserves the checkout; expired reservation becomes revoked, not usable',async()=>{
  const f=fixture(),orders=await earnN(f,5);const r=f.rewards[0];const o=order({_id:'pay1',loyaltyRewardId:r._id});await f.service.reserveReward(o,null);
  await f.service.reverseStamp(orders[4],null);assert.equal(r.state,'reserved');await f.service.releaseReward(o,null);assert.equal(r.state,'revoked');
  await f.service.earnStamp(orders[4],null);assert.equal(r.state,'available');assert.equal(f.rewards.length,1);
});
test('Used reward cannot be minted again when the same milestone is regained',async()=>{
  const f=fixture(),orders=await earnN(f,5);const r=f.rewards[0];const o=order({_id:'pay1',loyaltyRewardId:r._id});await f.service.reserveReward(o,null);await f.service.redeemReward(o,null);
  await f.service.reverseStamp(orders[4],null);await f.service.earnStamp(orders[4],null);assert.equal(r.state,'used');assert.equal(f.rewards.length,1);
});
test('Reward uses exact gross snapshot from the current whole-price catalogue',()=>{
  assert.equal(grossUnitOre(55),5800);
  const fields={reward:{state:'available',productIds:['S'],capOre:6000},productId:'S',items:[{_id:'S',price:54.72,priceIncludingVat:58,quantity:1}],totalOre:15800,minimumOre:10000};
  assert.equal(rewardDiscount(fields),5800);
  assert.equal(rewardDiscount({...fields,reward:{...fields.reward,capOre:5500}}),0);
  assert.equal(rewardDiscount({...fields,totalOre:15799}),0);
});
test('Approved cap is recorded at unlock and old reward remains unchanged',async()=>{
  const f=fixture(),orders=[];
  for(let i=0;i<5;i++){const o=order({_id:'N'+i,loyaltyConfig:{minimumOre:10000,firstProducts:['S'],secondProducts:['P'],firstCapOre:6000,secondCapOre:10000}});orders.push(o);await f.service.earnStamp(o,null)}
  assert.equal(f.rewards[0].capOre,6000);
  await f.service.reverseStamp(orders[4],null);
  orders[4].loyaltyConfig.firstCapOre=6500;
  await f.service.earnStamp(orders[4],null);
  assert.equal(f.rewards[0].capOre,6000);
});
