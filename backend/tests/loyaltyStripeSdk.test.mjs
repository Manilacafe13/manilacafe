import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import Stripe from 'stripe';
import {verifyHistoricalPayment} from '../services/loyaltyHistoryRules.js';

// Official Stripe SDK + loopback payment fixtures. Never sends a request to
// Stripe or accesses a real account. This is separate from real sandbox E2E.
test('Stripe SDK validates historical paid/refunded/wrong amount sessions via isolated HTTP',async t=>{
  const requests=[];
  const server=createServer((req,res)=>{
    const u=new URL(req.url,'http://127.0.0.1');
    requests.push(u.pathname);
    res.setHeader('content-type','application/json');
    const orderId='507f1f77bcf86cd799439011';
    const responseFor=pi=>({id:pi,object:'payment_intent',status:pi==='pi_pending'?'processing':'succeeded',currency:'sek',amount_received:pi==='pi_wrong'?9999:10000,metadata:{orderId},latest_charge:{id:'ch_test',object:'charge',paid:true,currency:'sek',amount:pi==='pi_wrong'?9999:10000,amount_refunded:pi==='pi_refunded'?500:0,refunded:false,disputed:false}});
    if(u.pathname==='/v1/checkout/sessions/cs_old') res.end(JSON.stringify({id:'cs_old',object:'checkout.session',payment_status:'paid',currency:'sek',amount_total:10000,payment_intent:'pi_paid',metadata:{orderId}}));
    else if(u.pathname.startsWith('/v1/payment_intents/'))res.end(JSON.stringify(responseFor(u.pathname.split('/').pop())));
    else {res.statusCode=404;res.end(JSON.stringify({error:{message:'Unexpected fixture request'}}));}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const stripe=new Stripe('sk_test_LOCAL_FIXTURE_NOT_A_REAL_KEY',{protocol:'http',host:'127.0.0.1',port:server.address().port,maxNetworkRetries:0,timeout:5000});
  const base={_id:'507f1f77bcf86cd799439011',amount:100};
  assert.equal(await verifyHistoricalPayment({...base,stripeSessionId:'cs_old'},stripe),'verified');
  assert.equal(await verifyHistoricalPayment({...base,stripePaymentIntentId:'pi_refunded'},stripe),'refunded');
  assert.equal(await verifyHistoricalPayment({...base,stripePaymentIntentId:'pi_pending'},stripe),'review');
  assert.equal(await verifyHistoricalPayment({...base,stripePaymentIntentId:'pi_wrong'},stripe),'review');
  assert.equal(requests.length,5);
});
test('Stripe SDK accepts a correctly signed refund webhook and rejects a tampered payload',()=>{
  const stripe=new Stripe('sk_test_LOCAL_FIXTURE_NOT_A_REAL_KEY');
  const secret='whsec_local_fixture_only';
  const payload=JSON.stringify({id:'evt_fixture',object:'event',type:'charge.refunded',livemode:false,data:{object:{id:'ch_fixture',amount_refunded:10000,payment_intent:'pi_fixture'}}});
  const signature=stripe.webhooks.generateTestHeaderString({payload,secret});
  const event=stripe.webhooks.constructEvent(payload,signature,secret);
  assert.equal(event.type,'charge.refunded');assert.equal(event.data.object.amount_refunded,10000);
  assert.throws(()=>stripe.webhooks.constructEvent(payload.replace('10000','0'),signature,secret));
  assert.throws(()=>stripe.webhooks.constructEvent(payload,signature,'wrong-secret'));
});
