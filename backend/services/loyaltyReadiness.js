// Fail closed for actual production activation; test environments use isolated signed CLI webhooks.
// Stripe endpoints are read only. Never return credentials, endpoint metadata or Stripe errors to clients.
export const requiredRewardsEvents=[
  'checkout.session.completed','checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed','checkout.session.expired','charge.refunded'
];
const liveKey=k=>/^(sk|rk)_live_/.test(k||'');
const production=env=>liveKey(env.STRIPE_SECRET_KEY)||env.NODE_ENV==='production'||
  (env.RENDER==='true'&&env.IS_PULL_REQUEST!=='true'&&env.RENDER_GIT_BRANCH==='main');
export async function rewardsActivationError({env=process.env,makeStripe,verifyMongo}){
  if(!production(env))return null;
  if(!liveKey(env.STRIPE_SECRET_KEY)||!/^whsec_/.test(env.STRIPE_WEBHOOK_SECRET||''))
    return 'Rewards kan inte aktiveras: Stripe live och webhookens signeringsnyckel måste vara konfigurerade.';
  let expected;
  try{
    const origin=new URL(env.MANILA_PUBLIC_API_URL||env.RENDER_EXTERNAL_URL||'https://manilacafe-api.onrender.com');
    if(origin.protocol!=='https:'||origin.username||origin.password)throw Error('invalid origin');
    expected=new URL('/api/order/webhook',origin.origin).href;
  }catch{return 'Rewards kan inte aktiveras: ogiltig offentlig API-adress.';}
  try{await verifyMongo();}
  catch{return 'Rewards kan inte aktiveras: MongoDB-transaktioner kunde inte verifieras.';}
  try{
    const stripe=makeStripe(env.STRIPE_SECRET_KEY);
    let cursor;
    // Each event must be enabled on one matching live endpoint (not an unrelated webhook).
    for(let page=0;page<20;page++){
      const result=await stripe.webhookEndpoints.list({limit:100,...(cursor?{starting_after:cursor}:{})});
      const match=result.data.some(endpoint=>endpoint.livemode===true&&endpoint.status==='enabled'&&endpoint.url===expected&&
        Array.isArray(endpoint.enabled_events)&&(endpoint.enabled_events.includes('*')||requiredRewardsEvents.every(event=>endpoint.enabled_events.includes(event))));
      if(match)return null;
      if(!result.has_more||!result.data.length)break;
      cursor=result.data.at(-1).id;
      if(!cursor)break;
    }
    return 'Rewards kan inte aktiveras: den aktiva Stripe-webhooken för /api/order/webhook måste ta emot slutförda, asynkrona, utgångna och återbetalda betalningar.';
  }catch{return 'Rewards kan inte aktiveras: Stripe-webhookens inställningar kunde inte verifieras. Kontrollera live-nyckelns läsbehörighet för webhook endpoints.';}
}
