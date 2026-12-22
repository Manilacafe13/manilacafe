import { moneyOre, qualifies } from './loyaltyRules.js';

// Old orders must have verifiable, stored financial amounts: never use the
// current menu price, delivery-inclusive total, or customer's email to infer a stamp.
export function historicalEligibility(order, minimumOre) {
  if (!order?.userId || order.payment !== true ||
      !['Upphämtad','Levererad'].includes(order.status) || order.loyaltyRefunded ||
      order.loyaltyConfig || ![undefined,null,'none'].includes(order.loyaltyStampState)) return 'skip';
  if (![order.subtotal,order.vatAmount,order.amount].every(n=>typeof n==='number' && Number.isFinite(n) && n>=0) ||
      ![order.subtotal,order.vatAmount,order.amount].map(moneyOre).every(Number.isSafeInteger) ||
      moneyOre(order.amount)<moneyOre(order.subtotal)+moneyOre(order.vatAmount)) return 'review';
  return qualifies(order,minimumOre)?'eligible':'below';
}

export function historicalFilter(after) {
  return {
    userId:{$ne:null},payment:true,status:{$in:['Upphämtad','Levererad']},
    loyaltyRefunded:{$ne:true},loyaltyConfig:null,loyaltyStampState:{$in:[null,'none']},
    ...(after?{_id:{$gt:after}}:{})
  };
}

// Read-only verification against the immutable Stripe purchase. Historical
// refunds may have occurred before the Rewards webhook was installed.
export async function verifyHistoricalPayment(order,stripe,{includePaymentId=false}={}) {
  try {
    let piId=order.stripePaymentIntentId;
    if (!piId && order.stripeSessionId) {
      const session=await stripe.checkout.sessions.retrieve(order.stripeSessionId);
      if (session.id!==order.stripeSessionId || session.payment_status!=='paid' || session.currency!=='sek' ||
          session.amount_total!==moneyOre(order.amount) || (session.metadata?.orderId && session.metadata.orderId!==String(order._id))) return 'review';
      piId=typeof session.payment_intent==='string'?session.payment_intent:session.payment_intent?.id;
    }
    if (!piId) return 'review';
    const intent=await stripe.paymentIntents.retrieve(piId,{expand:['latest_charge']});
    const charge=intent.latest_charge;
    if (intent.id!==piId || intent.status!=='succeeded' || intent.currency!=='sek' ||
        intent.amount_received!==moneyOre(order.amount) ||
        (intent.metadata?.orderId && intent.metadata.orderId!==String(order._id)) ||
        !charge || typeof charge!=='object' || charge.paid!==true ||
        charge.currency!=='sek' || charge.amount!==intent.amount_received ||
        charge.disputed || !Number.isSafeInteger(charge.amount_refunded)) return 'review';
    if (charge.refunded || charge.amount_refunded>0) return 'refunded';
    return includePaymentId?{status:'verified',paymentIntentId:piId}:'verified';
  } catch {
    // Includes old/test-mode/unknown payments and network failures. Never credit
    // an uncertain payment; a later run can retry these candidates.
    return 'review';
  }
}
