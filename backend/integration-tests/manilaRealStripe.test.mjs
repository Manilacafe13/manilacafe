import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Stripe from 'stripe';
import {nextOpenDate,stockholmParts,timeSlots} from '../utils/availability.js';
import {splitGross,menuGross} from '../utils/menuPricing.js';

const run=promisify(execFile);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitFor(fn,label,timeout=90000){
  const until=Date.now()+timeout;
  do {const value=await fn();if(value)return value;await sleep(250)}while(Date.now()<until);
  throw new Error('Timed out: '+label);
}
const close=server=>server?new Promise(resolve=>server.close(resolve)):Promise.resolve();
const start=async server=>{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});return 'http://127.0.0.1:'+server.address().port};

// Intentionally separate from the loopback fixture suite. No skipped-success
// result: this test must be run with an anonymous, temporary Stripe sandbox
// and disposable local Mongo replica set. No application modules are mocked.
test('Real Checkout + authentic Stripe webhooks + MongoDB Rewards transaction', {timeout:480000},async()=>{
  const uri=process.env.MANILA_REWARDS_TEST_MONGO_URI;
  assert.match(uri||'',/^mongodb:\/\/127\.0\.0\.1:\d+\//,'Only disposable loopback MongoDB is permitted');
  assert.ok(process.env.MANILA_STRIPE_SANDBOX_KEY_FILE,'Missing temporary sandbox key file');
  const key=(await readFile(process.env.MANILA_STRIPE_SANDBOX_KEY_FILE,'utf8')).trim();
  assert.match(key,/^rkcs_test_/,'Only an anonymous temporary Stripe sandbox key is permitted');
  const cli=process.env.MANILA_STRIPE_CLI;
  assert.ok(cli,'Missing official Stripe CLI');
  const profile=process.env.MANILA_STRIPE_SANDBOX_HOME;
  assert.ok(profile,'Missing isolated Stripe profile');
  const temp=await mkdtemp(join(tmpdir(),'manila-real-stripe-'));
  const config={JWT_SECRET:'manila_ci_sandbox_'+randomUUID(),STRIPE_SECRET_KEY:key,STRIPE_WEBHOOK_SECRET:'',FRONTEND_URL:'http://127.0.0.1:5173',MANILA_SMART_DELIVERY_ENABLED:'false',MANILA_SOLO_CHECKOUT_ENABLED:'false',RESEND_API_KEY:'',ORDER_EMAIL_FROM:''};
  const old=Object.fromEntries(Object.keys(config).map(k=>[k,process.env[k]]));
  Object.assign(process.env,config);
  const cliEnv={...process.env,HOME:profile,XDG_CONFIG_HOME:join(profile,'.config'),STRIPE_API_KEY:key};
  const stripe=new Stripe(key,{timeout:20000,maxNetworkRetries:1});
  const dbName='manila_real_stripe_test_'+randomUUID().replace(/-/g,'');
  let server,listener;
  const seen=new Map(),apiErrors=[];
  async function completeStripeCheckout(session){
    assert.equal(session.livemode,false);assert.match(session.id,/^cs_test_/);
    assert.equal(session.status,'open');assert.ok(Number.isSafeInteger(session.amount_total));
    // Adapt Stripe CLI's own checkout.session.completed fixture: use the
    // existing session created by Manila's real /api/order/place endpoint.
    // The test token and the synthetic billing address never use live cards.
    const fixture={_meta:{template_version:0},fixtures:[
      {name:'payment_page',path:'/v1/payment_pages/'+session.id,method:'get'},
      {name:'payment_method',path:'/v1/payment_methods',method:'post',params:{type:'card',card:{token:'tok_visa'},billing_details:{email:'stripe@example.com',name:'Manila system test',address:{line1:'Test address',postal_code:'94080',city:'South San Francisco',state:'CA',country:'US'}}}},
      {name:'payment_page_confirm',path:'/v1/payment_pages/'+session.id+'/confirm',method:'post',params:{payment_method:'${payment_method:id}',expected_amount:session.amount_total}}
    ]};
    const path=join(temp,'checkout-'+randomUUID()+'.json');
    await writeFile(path,JSON.stringify(fixture),{mode:0o600});
    try{await run(cli,['fixtures',path],{env:cliEnv,timeout:60000,maxBuffer:2*1024*1024});}
    catch(e){throw new Error('Stripe Checkout fixture failed (no sensitive output): '+(e.code||'unknown'));}
    const paid=await stripe.checkout.sessions.retrieve(session.id);
    assert.equal(paid.livemode,false);assert.equal(paid.status,'complete');assert.equal(paid.payment_status,'paid');
    assert.equal(paid.amount_total,session.amount_total);assert.equal(paid.currency,'sek');
    return paid;
  }
  try{
    const [{default:orderRouter},{default:loyaltyRouter},{default:plansRouter},{default:userRouter},{default:cartRouter},{stripeWebhook},{default:Order},{default:User},{default:Food},{LoyaltyReward,LoyaltyLedger}]=await Promise.all([
      import('../routes/orderRoute.js'),import('../routes/loyaltyRoute.js'),import('../routes/customerPlanRoute.js'),import('../routes/userRoute.js'),import('../routes/cartRoute.js'),import('../controllers/orderController.js'),import('../models/orderModel.js'),import('../models/userModel.js'),import('../models/foodmodel.js'),import('../models/loyaltyModel.js')
    ]);
    await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:10000});
    await Promise.all(Object.values(mongoose.models).map(model=>model.init()));
    const app=express();
    app.post('/api/stripe/webhook',express.raw({type:'application/json'}),(req,res)=>{
      const raw=Buffer.from(req.body),signature=req.headers['stripe-signature'];
      res.on('finish',()=>{
        // Only record successfully processed authentic webhook events. Never
        // print raw event data, signatures or credentials in CI.
        if(res.statusCode===200){
          const evt=JSON.parse(raw.toString());
          seen.set(evt.type+':'+evt.data.object.id,{raw,signature});
        }else if(res.statusCode>=500)apiErrors.push(res.statusCode);
      });
      return stripeWebhook(req,res);
    });
    app.use(express.json());
    app.use('/api/user',userRouter);app.use('/api/cart',cartRouter);app.use('/api/order',orderRouter);
    app.use('/api/loyalty',loyaltyRouter);app.use('/api/customer-plans',plansRouter);
    server=createServer(app);const base=await start(server);
    async function call(path,{method='GET',body,token,status=200}={}){
      const response=await fetch(base+path,{method,headers:{...(body!==undefined?{'content-type':'application/json'}:{}),...(token?{authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
      const data=await response.json();
      assert.equal(response.status,status,path+' '+String(data.message||''));return data;
    }
    function me(token){return call('/api/loyalty/me',{token})}
    async function replay(event){
      const response=await fetch(base+'/api/stripe/webhook',{method:'POST',headers:{'content-type':'application/json','stripe-signature':event.signature},body:event.raw});
      assert.equal(response.status,200);
    }
    async function received(type,id){return waitFor(()=>seen.get(type+':'+id),'authentic '+type)}
    const email='customer@example.invalid',password='FixturePass123!';
    await call('/api/user/register',{method:'POST',body:{name:'Test Customer',email,password},status:201});
    const {token}=await call('/api/user/login',{method:'POST',body:{email,password}});
    const customer=await User.findOne({email});
    const admin=await User.create({name:'Test Admin',email:'admin@example.invalid',password:'fixture-only',role:'admin'});
    const adminToken=jwt.sign({id:String(admin._id)},config.JWT_SECRET,{expiresIn:'1h'});
    const address={firstName:'Test',lastName:'Customer',email,phone:'0700000000'};
    const date=nextOpenDate(stockholmParts().date,[]),time=timeSlots(15,date,[]).at(-1);
    const [main,reward]=await Food.create([{name:'Test Pancit',description:'Fixture',price:113.21,image:'fixture.png',category:'Maträtter',sameDayStock:30,preparationMinutes:10},{name:'Test dessert',description:'Fixture',price:56.60,image:'fixture.png',category:'Desserter',sameDayStock:30,preparationMinutes:5}]);
    assert.equal(menuGross(main.price),120);assert.equal(menuGross(reward.price),60);
    assert.equal((await call('/api/loyalty/public')).enabled,false);
    await call('/api/loyalty/admin',{token,status:403});
    const settings={enabled:false,minimumOre:10000,firstCapOre:6000,secondCapOre:10000,firstProducts:[String(reward._id)],secondProducts:[String(reward._id)]};
    await call('/api/loyalty/admin',{method:'PUT',token:adminToken,body:settings});

    // Historical records in the disposable DB refer to genuine paid Stripe
    // test purchases, including one Checkout-only legacy order.
    async function historical(amount,{refund=false,sessionOnly=false}={}){
      const {net,vat}=splitGross(amount);
      const order=await Order.create({userId:customer._id,items:[{_id:main._id,name:main.name,price:main.price,quantity:1}],fulfillmentType:'next-day',deliveryMethod:'pickup',requestedDate:new Date(date+'T12:00:00Z'),requestedTime:time,subtotal:net,vatAmount:vat,amount,address,payment:true,status:'Upphämtad'});
      const metadata={orderId:String(order._id)};
      if(sessionOnly){
        const checkout=await stripe.checkout.sessions.create({mode:'payment',line_items:[{price_data:{currency:'sek',product_data:{name:'Historical test'},unit_amount:amount*100},quantity:1}],success_url:'https://example.com/success',cancel_url:'https://example.com/cancel',metadata});
        await completeStripeCheckout(checkout);order.stripeSessionId=checkout.id;
      }else{
        const pi=await stripe.paymentIntents.create({amount:amount*100,currency:'sek',payment_method:'pm_card_visa',payment_method_types:['card'],confirm:true,metadata});
        assert.equal(pi.livemode,false);assert.equal(pi.status,'succeeded');
        order.stripePaymentIntentId=pi.id;
        if(refund){const r=await stripe.refunds.create({payment_intent:pi.id});assert.equal(r.status,'succeeded');}
      }
      await order.save();return order;
    }
    const legacy=await historical(120,{sessionOnly:true});
    for(let i=0;i<8;i++)await historical(120);
    await historical(80);await historical(120,{refund:true});
    const preview=await call('/api/loyalty/admin/history',{token:adminToken});assert.equal(preview.candidates,11);
    let after=null,imported=0,below=0,refunded=0;
    do{
      const r=await call('/api/loyalty/admin/history',{method:'POST',token:adminToken,body:{version:preview.version,after}});
      imported+=r.imported;below+=r.below;refunded+=r.refunded;after=r.next;
    }while(after);
    assert.deepEqual([imported,below,refunded],[9,1,1]);
    assert.ok((await Order.findById(legacy._id)).stripePaymentIntentId);
    let current=await me(token);assert.equal(current.count,9);assert.equal(current.rewards.length,1);assert.equal(current.rewards[0].milestone,5);
    assert.equal((await call('/api/loyalty/admin/history',{method:'POST',token:adminToken,body:{version:preview.version,after:null}})).imported,0);
    console.log('PASS real Stripe historical purchases: exact paid value / old Checkout ID / refunds / 9 stamps / idempotent import');
    await call('/api/loyalty/admin',{method:'PUT',token:adminToken,body:{...settings,enabled:true}});

    // Stripe CLI forwards authentic signed external events to the same
    // unmodified Express /api/stripe/webhook handler and Mongo replica set.
    listener=spawn(cli,['listen','--events=checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,charge.refunded','--forward-to',base+'/api/stripe/webhook'],{env:cliEnv,stdio:['ignore','pipe','pipe']});
    let chunks='',ready=false,exited=false;
    const capture=buffer=>{
      chunks=(chunks+buffer.toString()).slice(-16000);
      const s=chunks.match(/whsec_[A-Za-z0-9]+/);
      if(s){process.env.STRIPE_WEBHOOK_SECRET=s[0];ready=true;}
    };
    listener.stdout.on('data',capture);listener.stderr.on('data',capture);
    listener.on('error',()=>exited=true);listener.on('close',()=>exited=true);
    await waitFor(()=>ready||exited,'Stripe CLI listener ready',45000);
    assert.equal(ready,true,'Stripe CLI did not receive sandbox webhook signing secret');
    console.log('PASS real Stripe webhook forwarder connected to application backend');

    const mainLine={_id:String(main._id),quantity:1},rewardLine={_id:String(reward._id),quantity:1};
    const payload={items:[mainLine],address,deliveryMethod:'pickup',fulfillmentType:'next-day',requestedDate:date,requestedTime:time,expectedProductTotal:120,expectedCheckoutTotal:120};
    async function place(body){
      const r=await call('/api/order/place',{method:'POST',token,body,status:201});
      const stored=await Order.findById(r.orderId);
      const session=await stripe.checkout.sessions.retrieve(stored.stripeSessionId);
      assert.equal(session.livemode,false);assert.equal(session.amount_total,Math.round(r.amount*100));
      assert.equal(session.metadata.orderId,r.orderId);
      return {id:r.orderId,session};
    }
    async function completeKitchen(orderId,lines){
      await call('/api/order/status',{method:'POST',token:adminToken,body:{orderId,status:'Upphämtad',expectedWorkflowVersion:0},status:409});
      let version=0;for(let i=0;i<lines.length;i++)for(let j=0;j<lines[i].quantity;j++){
        await call('/api/order/kitchen/'+orderId,{method:'PATCH',token:adminToken,body:{action:'check',unitKey:i+':'+j,expectedVersion:version++,expectedWorkflowVersion:0}});
      }
      await call('/api/order/kitchen/'+orderId,{method:'PATCH',token:adminToken,body:{action:'pack',expectedVersion:version,expectedWorkflowVersion:0}});
      await call('/api/order/status',{method:'POST',token:adminToken,body:{orderId,status:'Upphämtad',expectedWorkflowVersion:0}});
    }
    await call('/api/order/place',{method:'POST',token,body:{...payload,expectedProductTotal:1},status:409});
    const sale=await place(payload);
    await call('/api/order/verify',{method:'POST',body:{orderId:sale.id,sessionId:sale.session.id,success:true},status:400});
    const paid=await completeStripeCheckout(sale.session);
    const realEvent=await received('checkout.session.completed',sale.session.id);
    const order=await Order.findById(sale.id);assert.equal(order.payment,true);assert.equal(order.stripePaymentIntentId,paid.payment_intent);
    assert.equal((await me(token)).count,9,'payment itself must not give a stamp');
    await call('/api/order/verify',{method:'POST',body:{orderId:sale.id,sessionId:sale.session.id,success:true}});
    await replay(realEvent);
    await completeKitchen(sale.id,payload.items);
    current=await me(token);assert.equal(current.count,10);assert.deepEqual(current.rewards.map(r=>r.milestone),[5,10]);
    console.log('PASS real Checkout paid; authentic webhook persisted Mongo order; kitchen completion unlocked checkpoint 10');

    const [first,second]=current.rewards;
    const redemption={...payload,items:[mainLine,rewardLine],expectedProductTotal:180,expectedCheckoutTotal:120,loyaltyProductId:String(reward._id)};
    const cancelled=await place({...redemption,loyaltyRewardId:second.id});
    assert.equal((await LoyaltyReward.findById(second.id)).state,'reserved');
    await stripe.checkout.sessions.expire(cancelled.session.id);
    await received('checkout.session.expired',cancelled.session.id);
    assert.equal((await LoyaltyReward.findById(second.id)).state,'available');
    const cancelOrder=await Order.findById(cancelled.id);
    assert.equal(cancelOrder.payment,false);assert.equal(cancelOrder.loyaltyReservationStatus,'released');
    console.log('PASS real expired Checkout webhook released the reserved reward');

    const redeem=await place({...redemption,loyaltyRewardId:first.id});
    assert.equal(redeem.session.amount_total,12000,'only the 120 kr paid product must be charged');
    await call('/api/order/place',{method:'POST',token,body:{...redemption,loyaltyRewardId:first.id},status:409});
    const redeemed=await completeStripeCheckout(redeem.session);
    const redeemedEvent=await received('checkout.session.completed',redeem.session.id);
    assert.equal((await LoyaltyReward.findById(first.id)).state,'used');
    await replay(redeemedEvent);
    await completeKitchen(redeem.id,redemption.items);
    assert.equal((await me(token)).count,11);
    console.log('PASS discounted real Checkout redeemed reward exactly once; earned stamp only on fulfillment');

    async function refundPayment(checkout,{amount}={}){
      const pi=await stripe.paymentIntents.retrieve(checkout.payment_intent,{expand:['latest_charge']});
      assert.equal(pi.livemode,false);assert.ok(pi.latest_charge.id);
      const future=await stripe.refunds.create({payment_intent:pi.id,...(amount?{amount}:{})});
      assert.equal(future.status,'succeeded');
      // Refund events for different payment IDs are distinct. Here each
      // payment is refunded only once, so an earlier event cannot satisfy us.
      return received('charge.refunded',pi.latest_charge.id);
    }
    const partial=await refundPayment(paid,{amount:100});
    assert.equal((await me(token)).count,10);await replay(partial);assert.equal((await me(token)).count,10);
    const full=await refundPayment(redeemed);
    current=await me(token);assert.equal(current.count,9);assert.equal(current.rewards.length,0);
    assert.equal((await LoyaltyReward.findById(second.id)).state,'revoked');
    assert.equal((await LoyaltyReward.findById(first.id)).state,'used');
    await replay(full);assert.equal((await me(token)).count,9);
    assert.equal(await LoyaltyLedger.countDocuments({userId:customer._id,kind:'earn'}),11);
    assert.equal(await LoyaltyLedger.countDocuments({userId:customer._id,kind:'reverse'}),2);
    assert.equal(apiErrors.length,0);
    console.log('PASS authentic partial/full refund events reversed stamps, revoked unavailable reward and replay did not double count');
    console.log('REAL STRIPE + MONGOOSE E2E PASS: paid and expired Checkouts, history, checkpoints, redemption, refunds and ledger');
  }finally{
    listener?.kill('SIGTERM');
    await close(server);
    if(mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await rm(temp,{recursive:true,force:true});
    for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v}
  }
});
