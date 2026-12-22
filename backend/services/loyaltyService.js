import mongoose from 'mongoose';
import { LoyaltySettings, LoyaltyAccount, LoyaltyReward, LoyaltyLedger } from '../models/loyaltyModel.js';
import { qualifies, milestoneTier } from './loyaltyRules.js';
import orderModel from '../models/orderModel.js';
export const getLoyaltySettings = async () => await LoyaltySettings.findById('main').lean() || { enabled:false, minimumOre:10000, firstCapOre:6000, secondCapOre:10000, firstProducts:[], secondProducts:[] };
export async function prepareLoyaltyAccount(userId) {
  // _id is a built-in unique index; concurrent first checkouts can race an upsert.
  try { await LoyaltyAccount.updateOne({ _id:userId }, { $setOnInsert:{count:0} }, {upsert:true}); }
  catch (e) { if (e.code !== 11000) throw e; }
}
export async function reserveReward(order, session) {
  if (!order.loyaltyRewardId) return;
  // Serialize against stamp reversal, even if a different reward is being reserved.
  const account = await LoyaltyAccount.findOneAndUpdate({_id:order.userId}, {$inc:{__v:1}}, {new:true,session});
  if (!account) throw new Error('LOYALTY_UNAVAILABLE');
  const reward = await LoyaltyReward.findOneAndUpdate({_id:order.loyaltyRewardId,userId:order.userId,state:'available',milestone:{$lte:account.count}},
    {$set:{state:'reserved',orderId:order._id,reservedAt:new Date()}},{new:true,session});
  if (!reward) throw new Error('LOYALTY_UNAVAILABLE');
  order.loyaltyReservationStatus = 'reserved';
  order.loyaltyReservedAt = new Date();
}
export async function redeemReward(order, session) {
  if (!order.loyaltyRewardId) return;
  if (order.loyaltyReservationStatus !== 'reserved') throw new Error('LOYALTY_RESERVATION_MISSING');
  const reward = await LoyaltyReward.findOneAndUpdate({_id:order.loyaltyRewardId,userId:order.userId,orderId:order._id,state:'reserved'},
    {$set:{state:'used',usedAt:new Date()}},{session,new:true});
  if (!reward) throw new Error('LOYALTY_REDEEM_FAILED');
  order.loyaltyReservationStatus = 'used';
}
export async function releaseReward(order, session) {
  if (order.loyaltyReservationStatus !== 'reserved') return;
  const account = await LoyaltyAccount.findOneAndUpdate({_id:order.userId},{$inc:{__v:1}},{new:true,session});
  if (!account) throw new Error('LOYALTY_ACCOUNT_MISSING');
  const reward = await LoyaltyReward.findOne({_id:order.loyaltyRewardId,userId:order.userId,orderId:order._id,state:'reserved'}).session(session);
  if (!reward) throw new Error('LOYALTY_RELEASE_FAILED');
  reward.state = reward.milestone <= account.count ? 'available' : 'revoked';
  reward.orderId = null; reward.reservedAt = null;
  await reward.save({session});
  order.loyaltyReservationStatus = 'released';
}
export async function earnStamp(order, session) {
  const config = order.loyaltyConfig;
  if (!config || order.loyaltyStampState === 'earned' || !qualifies(order, config.minimumOre)) return;
  const account = await LoyaltyAccount.findOneAndUpdate({_id:order.userId},{$inc:{count:1}},{session,new:true});
  if (!account) throw new Error('LOYALTY_ACCOUNT_MISSING');
  order.loyaltyStampVersion = (order.loyaltyStampVersion || 0) + 1;
  await LoyaltyLedger.create([{userId:order.userId,orderId:order._id,sequence:order.loyaltyStampVersion,kind:'earn',delta:1}],{session});
  order.loyaltyStampState = 'earned';
  if (account.count % 5 === 0) {
    const tier = milestoneTier(account.count);
    const prior = await LoyaltyReward.findOne({userId:order.userId,milestone:account.count}).session(session);
    if (prior) {
      if (prior.state === 'revoked') { prior.state='available'; await prior.save({session}); }
    } else {
      await LoyaltyReward.create([{userId:order.userId,milestone:account.count,
        capOre:tier===1?(config.firstCapOre ?? 6000):(config.secondCapOre ?? 10000),productIds:tier===1?config.firstProducts:config.secondProducts}],{session});
    }
  }
}
export async function reverseStamp(order, session) {
  if (order.loyaltyStampState !== 'earned') return;
  const account = await LoyaltyAccount.findOneAndUpdate({_id:order.userId,count:{$gt:0}},{$inc:{count:-1}},{session,new:true});
  if (!account) throw new Error('LOYALTY_ACCOUNT_MISSING');
  order.loyaltyStampVersion = (order.loyaltyStampVersion || 0) + 1;
  await LoyaltyLedger.create([{userId:order.userId,orderId:order._id,sequence:order.loyaltyStampVersion,kind:'reverse',delta:-1}],{session});
  order.loyaltyStampState = 'reversed';
  // Already paid or in-flight rewards are honored; re-earning cannot duplicate them.
  await LoyaltyReward.updateMany({userId:order.userId,milestone:{$gt:account.count},state:'available'},{$set:{state:'revoked'}},{session});
}
// Signed Stripe event; only the actual payment intent for this order is accepted.
export async function recordLoyaltyRefund(charge, stripe) {
  if (!charge || !Number.isSafeInteger(charge.amount_refunded) || charge.amount_refunded <= 0) return;
  const pi = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
  if (!pi) return;
  let target = await orderModel.findOne({stripePaymentIntentId:pi}).select('_id').lean();
  let matchedSessionId = null;
  if (!target) {
    // Older orders may only store their Checkout session, and the PaymentIntent
    // may not carry order metadata. Stripe can resolve the actual Checkout
    // session from its intent. Never reverse an unrelated order based on email
    // or an unverified metadata order ID.
    const sessions = await stripe.checkout.sessions.list({payment_intent:pi,limit:10});
    const matches = sessions.data.filter(s => (typeof s.payment_intent==='string'?s.payment_intent:s.payment_intent?.id)===pi);
    for (const checkout of matches) {
      target = await orderModel.findOne({stripeSessionId:checkout.id}).select('_id').lean();
      if (!target && mongoose.isValidObjectId(checkout.metadata?.orderId)) {
        target = await orderModel.findOne({_id:checkout.metadata.orderId,stripeSessionId:null,stripePaymentIntentId:null}).select('_id').lean();
      }
      if (target) {matchedSessionId=checkout.id;break;}
    }
  }
  if (!target) return; // Also remember refunds on pre-Rewards orders, before a historical import.
  const session = await mongoose.startSession();
  try { await session.withTransaction(async()=>{
    const order = await orderModel.findById(target._id).session(session);
    if (!order || (order.stripePaymentIntentId && order.stripePaymentIntentId !== pi) ||
        (matchedSessionId && order.stripeSessionId && order.stripeSessionId!==matchedSessionId)) return;
    if (order.loyaltyRefunded) return;
    order.loyaltyRefunded = true;
    await reverseStamp(order,session);
    await orderModel.updateOne({_id:order._id},{$set:{loyaltyRefunded:true,loyaltyStampState:order.loyaltyStampState,loyaltyStampVersion:order.loyaltyStampVersion}},{session});
  }); } finally { await session.endSession(); }
}
