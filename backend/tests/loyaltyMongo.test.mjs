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
