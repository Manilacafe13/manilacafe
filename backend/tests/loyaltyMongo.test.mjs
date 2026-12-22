import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
// Opt-in only. Supply a separate TEST replica set, never the production URI.
const uri=process.env.MANILA_REWARDS_TEST_MONGO_URI;
test('Mongo integration: concurrent completion, unique rewards, competing reservations and reversal', {skip:!uri,timeout:120000}, async()=>{
  const {default:mongoose}=await import('mongoose');
  const {LoyaltyAccount,LoyaltyReward,LoyaltyLedger,LoyaltySettings}=await import('../models/loyaltyModel.js');
  const {default:Order}=await import('../models/orderModel.js');
  const {prepareLoyaltyAccount,earnStamp,reverseStamp,reserveReward,releaseReward,redeemReward}=await import('../services/loyaltyService.js');
  const dbName=`manila_rewards_test_${randomUUID().replace(/-/g,'')}`;
  await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:10000});
  const tx=async fn=>{const s=await mongoose.startSession();try{return await s.withTransaction(()=>fn(s));}finally{await s.endSession();}};
  try{
    await Promise.all([Order,LoyaltyAccount,LoyaltyReward,LoyaltyLedger,LoyaltySettings].map(m=>m.init()));
    const userId=new mongoose.Types.ObjectId(), productId=new mongoose.Types.ObjectId();
    await prepareLoyaltyAccount(userId);
    const base={userId,items:[{_id:productId,name:'Sago test',price:94.34,quantity:1}],fulfillmentType:'next-day',deliveryMethod:'pickup',requestedDate:new Date(),requestedTime:Order.schema.path('requestedTime').enumValues[0],subtotal:94.34,vatAmount:5.66,amount:100,address:{firstName:'Test',lastName:'Test',email:'test@example.invalid',phone:'0700000000'},payment:true,status:'Levererad',loyaltyConfig:{minimumOre:10000,firstProducts:[productId],secondProducts:[productId]}};
    const orders=await Order.create(Array.from({length:10},()=>({...base})));
    const earn=id=>tx(async s=>{const o=await Order.findById(id).session(s);await earnStamp(o,s);await o.save({session:s});});
    await Promise.all([earn(orders[0]._id),earn(orders[0]._id),earn(orders[1]._id)]);
    for(const o of orders.slice(2)) await earn(o._id);
    assert.equal((await LoyaltyAccount.findById(userId)).count,10);
    assert.equal(await LoyaltyLedger.countDocuments(),10);
    const rewards=await LoyaltyReward.find({userId}).sort({milestone:1});
    assert.deepEqual(rewards.map(r=>r.milestone),[5,10]);
    const a=await Order.create({...base,payment:false,status:'Inväntar betalning',loyaltyRewardId:rewards[1]._id});
    const b=await Order.create({...base,payment:false,status:'Inväntar betalning',loyaltyRewardId:rewards[1]._id});
    const reserve=id=>tx(async s=>{const o=await Order.findById(id).session(s);await reserveReward(o,s);await o.save({session:s});});
    const attempts=await Promise.allSettled([reserve(a._id),reserve(b._id)]);
    assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);
    const winner=attempts[0].status==='fulfilled'?a:b;
    await tx(async s=>{const o=await Order.findById(orders[9]._id).session(s);await reverseStamp(o,s);await o.save({session:s});});
    await tx(async s=>{const o=await Order.findById(winner._id).session(s);await releaseReward(o,s);await o.save({session:s});});
    assert.equal((await LoyaltyReward.findById(rewards[1]._id)).state,'revoked');
    await earn(orders[9]._id);
    assert.equal((await LoyaltyReward.findById(rewards[1]._id)).state,'available');
    await reserve(winner._id);
    await tx(async s=>{const o=await Order.findById(winner._id).session(s);await redeemReward(o,s);o.payment=true;await o.save({session:s});});
    assert.equal((await LoyaltyReward.findById(rewards[1]._id)).state,'used');
    assert.equal(await LoyaltyReward.countDocuments({userId}),2);
  }finally{
    // The test only ever creates and drops its randomly named temporary database.
    if(mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

test('Mongo history: historical payments, concurrent import, checkpoints and replay', {skip:!uri,timeout:120000}, async()=>{
  const {default:mongoose}=await import('mongoose');
  const {default:Order}=await import('../models/orderModel.js');
  const {default:User}=await import('../models/userModel.js');
  const {LoyaltyAccount,LoyaltyReward,LoyaltyLedger,LoyaltySettings}=await import('../models/loyaltyModel.js');
  const {importHistoricalOrder}=await import('../services/loyaltyHistoryService.js');
  const dbName=`manila_rewards_test_${randomUUID().replace(/-/g,'')}`;
  await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:10000});
  try {
    await Promise.all([Order,User,LoyaltyAccount,LoyaltyReward,LoyaltyLedger,LoyaltySettings].map(m=>m.init()));
    const user=await User.create({name:'Test User',email:'test@example.invalid',password:'fake-password'});
    const a=new mongoose.Types.ObjectId(), b=new mongoose.Types.ObjectId();
    const settings=(await LoyaltySettings.create({_id:'main',enabled:false,minimumOre:10000,firstCapOre:6000,secondCapOre:10000,firstProducts:[a],secondProducts:[b]})).toObject();
    const base={userId:user._id,items:[{_id:b,name:'Test produkt',price:94.34,quantity:1}],fulfillmentType:'next-day',deliveryMethod:'pickup',requestedDate:new Date(),requestedTime:Order.schema.path('requestedTime').enumValues[0],subtotal:94.34,vatAmount:5.66,amount:100,address:{firstName:'Test',lastName:'Test',email:'test@example.invalid',phone:'0700000000'},payment:true,status:'Upphämtad'};
    const orders=await Order.create(Array.from({length:11},(_,i)=>({...base,stripePaymentIntentId:'pi_'+i})));
    const candidates=orders.map(o=>o.toObject());
    const stripe={paymentIntents:{retrieve:async id=>({id,status:'succeeded',currency:'sek',amount_received:10000,latest_charge:{paid:true,currency:'sek',amount:10000,amount_refunded:id==='pi_10'?100:0}})}};
    const results=await Promise.all([importHistoricalOrder(candidates[0],settings,stripe),importHistoricalOrder(candidates[0],settings,stripe)]);
    assert.deepEqual(results.sort(),['imported','skip']);
    for(const o of candidates.slice(1,10)) assert.equal(await importHistoricalOrder(o,settings,stripe),'imported');
    assert.equal(await importHistoricalOrder(candidates[10],settings,stripe),'refunded');
    assert.equal(await importHistoricalOrder(candidates[0],settings,stripe),'skip');
    assert.equal((await LoyaltyAccount.findById(user._id)).count,10);
    assert.equal(await LoyaltyLedger.countDocuments(),10);
    const rewards=await LoyaltyReward.find({userId:user._id}).sort({milestone:1}).lean();
    assert.deepEqual(rewards.map(r=>[r.milestone,r.capOre,String(r.productIds[0])]),[[5,6000,String(a)],[10,10000,String(b)]]);
    assert.equal((await Order.findById(orders[0]._id)).amount,100);
    assert.ok((await Order.findById(orders[0]._id)).loyaltyImportedAt);
    // Even if inconsistent legacy references resolve to the same PaymentIntent,
    // a payment that already belongs to one order cannot create another stamp.
    const duplicate=await Order.create({...base,stripeSessionId:'cs_duplicate'});
    const duplicateStripe={...stripe,checkout:{sessions:{retrieve:async()=>({id:'cs_duplicate',currency:'sek',amount_total:10000,payment_status:'paid',payment_intent:'pi_0'})}}};
    assert.equal(await importHistoricalOrder(duplicate.toObject(),settings,duplicateStripe),'review');
    assert.equal((await LoyaltyAccount.findById(user._id)).count,10);
    assert.equal((await Order.findById(duplicate._id)).loyaltyStampState,'none');

  }finally{
    if(mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
