// Display-only: backend verifies the signed address quote, exact products,
// discount and fee before creating Stripe Checkout.
const whole=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
export const deliveryAddressKey=address=>JSON.stringify([address?.street??'',address?.city??'',address?.zipcode??'']);
export function activeDeliveryQuote(record,address,now=Date.now()) {
  if (!record || record.key!==deliveryAddressKey(address) || !record.quote) return null;
  const {policy,zoneId,token,expiresAt}=record.quote;
  if (!policy || !whole(policy.distanceMeters,0,30000) || !whole(policy.maxMeters,policy.distanceMeters,30000) ||
      !whole(policy.minimum,0,10000) || !whole(policy.fee,0,2000) || (policy.freeFrom!==null && !whole(policy.freeFrom,policy.minimum,20000)) ||
      !['frolunda','west','central','east','northeast','partille-lerum','kungsbacka','grabo'].includes(zoneId) ||
      typeof token!=='string' || !token || !Number.isFinite(expiresAt) || expiresAt<=now) return null;
  return record.quote;
}
export function displayDeliveryTerms(quote,gross) {
  if (!quote || typeof gross!=='number' || !Number.isFinite(gross) || gross<0) return null;
  const p=quote.policy,cents=Math.round(gross*100);
  const missing=Math.max(0,p.minimum*100-cents)/100;
  const fee=p.freeFrom!==null && cents>=p.freeFrom*100?0:p.fee;
  return {fee,eligible:missing===0,missing,free:missing===0&&fee===0,
    untilFree:p.freeFrom===null?null:Math.max(0,p.freeFrom*100-cents)/100};
}

