import mongoose from 'mongoose';
import Order from '../models/orderModel.js';
import User from '../models/userModel.js';
import { LoyaltySettings,LoyaltyAccount,LoyaltyReward,LoyaltyLedger } from '../models/loyaltyModel.js';
import { prepareLoyaltyAccount,earnStamp } from './loyaltyService.js';
import { historicalEligibility,historicalFilter,verifyHistoricalPayment } from './loyaltyHistoryRules.js';

export const historyBatchSize=5;
const snapshot=settings=>({
  minimumOre:settings.minimumOre,firstCapOre:settings.firstCapOre??6000,
  secondCapOre:settings.secondCapOre??10000,
  firstProducts:settings.firstProducts,secondProducts:settings.secondProducts
});
export const historyVersion=settings=>settings?.updatedAt?new Date(settings.updatedAt).toISOString():null;

export async function countHistoryCandidates(){
  return Order.countDocuments(historicalFilter());
}

// The Mongo transaction writes only the loyalty fields on the old order.
// It shares the same ledger, account and unique milestone indexes as live checkout.
export async function importHistoricalOrder(candidate,settings,stripe){
  const config=snapshot(settings);
  const classification=historicalEligibility(candidate,config.minimumOre);
  if(classification!=='eligible')return classification;
  if(!await User.exists({_id:candidate.userId}))return 'review';
  const proof=await verifyHistoricalPayment(candidate,stripe,{includePaymentId:true});
  if(proof?.status!=='verified')return proof;
  await prepareLoyaltyAccount(candidate.userId);
  const session=await mongoose.startSession();
  let outcome='skip';
  try {
    await session.withTransaction(async()=>{
      outcome='skip';
      const order=await Order.findById(candidate._id).session(session).lean();
      const activeSettings=await LoyaltySettings.findById('main').session(session).lean();
      if(historyVersion(activeSettings)!==historyVersion(settings))throw new Error('HISTORY_SETTINGS_CHANGED');
      if(!order || historicalEligibility(order,config.minimumOre)!=='eligible' ||
         String(order.userId)!==String(candidate.userId) ||
         order.amount!==candidate.amount || order.subtotal!==candidate.subtotal || order.vatAmount!==candidate.vatAmount ||
         order.stripePaymentIntentId!==candidate.stripePaymentIntentId || order.stripeSessionId!==candidate.stripeSessionId) return;
      if(!await User.exists({_id:order.userId}).session(session)){outcome='review';return;}
      // A session-only legacy order must permanently claim its verified intent.
      // The order model's unique payment-intent index prevents a second order
      // from consuming the same historical payment.
      if(await Order.exists({_id:{$ne:order._id},stripePaymentIntentId:proof.paymentIntentId}).session(session)){outcome='review';return;}
      order.loyaltyConfig=config;
      await earnStamp(order,session);
      if(order.loyaltyStampState!=='earned')return;
      await Order.updateOne({_id:order._id},{$set:{
        loyaltyConfig:config,loyaltyStampState:order.loyaltyStampState,
        loyaltyStampVersion:order.loyaltyStampVersion,loyaltyImportedAt:new Date(),
        stripePaymentIntentId:proof.paymentIntentId
      }},{session,runValidators:true});
      outcome='imported';
    });
    return outcome;
  }catch(error){
    if(error.code===11000&&error.keyPattern?.stripePaymentIntentId)return 'review';
    throw error;
  }finally{await session.endSession();}
}

export async function importHistoryBatch({settings,after,stripe}){
  await Promise.all([Order,LoyaltySettings,LoyaltyAccount,LoyaltyReward,LoyaltyLedger].map(model=>model.init()));
  const orders=await Order.find(historicalFilter(after)).select('_id userId payment status subtotal vatAmount amount loyaltyConfig loyaltyRefunded loyaltyStampState stripeSessionId stripePaymentIntentId').sort({_id:1}).limit(historyBatchSize+1).lean();
  const results={imported:0,below:0,refunded:0,review:0,skip:0};
  const reviewOrderIds=[];
  for(const order of orders.slice(0,historyBatchSize)){
    const result=await importHistoricalOrder(order,settings,stripe);
    results[result]++;
    if(result==='review')reviewOrderIds.push(String(order._id));
  }
  return {...results,reviewOrderIds,next:orders.length>historyBatchSize?String(orders[historyBatchSize-1]._id):null};
}
