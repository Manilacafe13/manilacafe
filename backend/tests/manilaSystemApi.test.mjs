import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import StripeSdk from 'stripe';
import {nextOpenDate,stockholmParts,timeSlots} from '../utils/availability.js';
import {splitGross,menuGross} from '../utils/menuPricing.js';
const uri=process.env.MANILA_REWARDS_TEST_MONGO_URI;

const close=server=>server?new Promise(resolve=>server.close(resolve)):Promise.resolve();
const start=async server=>{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});return 'http://127.0.0.1:'+server.address().port};

// Real routers, controllers, Stripe SDK, JWT auth and MongoDB transactions.
// Only the external payment provider is simulated. No live credentials are used.
test('System API: registration, historical Rewards, checkout, kitchen, refund, Business inbox and paused subscriptions', {skip:!uri,timeout:180000}, async t=>{
  assert.match(uri,/^mongodb:\/\/127\.0\.0\.1:\d+\//,'Only disposable loopback MongoDB is permitted');
  const dbName='manila_system_test_'+randomUUID().replace(/-/g,'');
  const sessionById=new Map(), intents=new Map();
  let requests=0, apiServer, stripeServer;
  const env={JWT_SECRET:'manila_fixture_only_'+randomUUID(),STRIPE_SECRET_KEY:'sk_test_LOCAL_FIXTURE_NOT_A_REAL_KEY',STRIPE_WEBHOOK_SECRET:'whsec_manila_fixture',FRONTEND_URL:'http://127.0.0.1:5173',MANILA_SMART_DELIVERY_ENABLED:'false',MANILA_SOLO_CHECKOUT_ENABLED:'false',RESEND_API_KEY:'',ORDER_EMAIL_FROM:''};
  const oldEnv=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]));
  Object.assign(process.env,env);
  try{
    stripeServer=createServer(async(req,res)=>{
      const url=new URL(req.url,'http://127.0.0.1');
      res.setHeader('content-type','application/json');
      const send=(object,status=200)=>{res.statusCode=status;res.end(JSON.stringify(object));};
      requests++;
      if(req.method==='POST'&&url.pathname==='/v1/checkout/sessions'){
        let body='';for await(const chunk of req)body+=chunk;
        const params=new URLSearchParams(body);
        const orderId=params.get('metadata[orderId]');
        let total=0;
        for(const [key,value] of params)if(/^line_items\[\d+\]\[price_data\]\[unit_amount\]$/.test(key)){
          const index=key.match(/^line_items\[(\d+)\]/)[1];
          total+=Number(value)*Number(params.get('line_items['+index+'][quantity]'));
        }
        if(!orderId||!Number.isSafeInteger(total)||total<=0)return send({error:{message:'Bad checkout fixture'}},400);
        const id='cs_test_'+randomUUID().replace(/-/g,'');
        const pi='pi_'+randomUUID().replace(/-/g,'');
        const session={id,object:'checkout.session',metadata:{orderId},currency:'sek',amount_total:total,payment_status:'unpaid',status:'open',payment_intent:pi,url:'http://127.0.0.1:5173/test-checkout/'+id};
        sessionById.set(id,session);
        intents.set(pi,{id:pi,object:'payment_intent',status:'requires_payment_method',currency:'sek',amount_received:0,metadata:{orderId},latest_charge:null});
        return send(session);
      }
      if(req.method==='GET'&&url.pathname==='/v1/checkout/sessions'){
        return send({object:'list',data:[...sessionById.values()].filter(s=>s.payment_intent===url.searchParams.get('payment_intent')),has_more:false});
      }
      if(req.method==='GET'&&url.pathname.startsWith('/v1/checkout/sessions/')){
        const session=sessionById.get(url.pathname.split('/').pop());return session?send(session):send({error:{message:'unknown fixture session'}},404);
      }
      if(req.method==='GET'&&url.pathname.startsWith('/v1/payment_intents/')){
        const intent=intents.get(url.pathname.split('/').pop());return intent?send(intent):send({error:{message:'unknown fixture intent'}},404);
      }
      return send({error:{message:'Unexpected local Stripe request'}},404);
    });
    await start(stripeServer);
    // Replace only the Stripe client constructor after importing the actual SDK.
    // The production SDK still constructs requests and validates webhook signatures.
    const LoopbackStripe=function(key,options={}){
      assert.equal(key,env.STRIPE_SECRET_KEY);
      return new StripeSdk(key,{...options,protocol:'http',host:'127.0.0.1',port:stripeServer.address().port,maxNetworkRetries:0,timeout:5000});
    };
    t.mock.module('stripe',{defaultExport:LoopbackStripe});
    const [{default:orderRouter},{default:loyaltyRouter},{default:plansRouter},{default:userRouter},{default:cartRouter},{stripeWebhook},{default:Order},{default:User},{default:Food},{default:Discount},{default:Inquiry},{LoyaltyReward}]=await Promise.all([
      import('../routes/orderRoute.js'),import('../routes/loyaltyRoute.js'),import('../routes/customerPlanRoute.js'),import('../routes/userRoute.js'),import('../routes/cartRoute.js'),import('../controllers/orderController.js'),import('../models/orderModel.js'),import('../models/userModel.js'),import('../models/foodmodel.js'),import('../models/discountModel.js'),import('../models/customerPlanInquiry.js'),import('../models/loyaltyModel.js')
    ]);
    await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:10000});
    await Promise.all(Object.values(mongoose.models).map(model=>model.init()));
    const app=express();
    app.post('/api/stripe/webhook',express.raw({type:'application/json'}),stripeWebhook);
    app.use(express.json());
    app.use('/api/user',userRouter);app.use('/api/cart',cartRouter);app.use('/api/order',orderRouter);
    app.use('/api/loyalty',loyaltyRouter);app.use('/api/customer-plans',plansRouter);
    apiServer=createServer(app);const base=await start(apiServer);
    async function call(path,{method='GET',body,token,status=200}={}){
      const response=await fetch(base+path,{method,headers:{...(body!==undefined?{'content-type':'application/json'}:{}),...(token?{authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
      const raw=await response.text();assert.equal(response.status,status,path+' '+raw);
      try{return JSON.parse(raw)}catch{return raw}
    }
    const sdk=new StripeSdk(env.STRIPE_SECRET_KEY);
    async function event(type,object,{bad=false}={}){
      const payload=JSON.stringify({id:'evt_'+randomUUID(),object:'event',livemode:false,type,data:{object}});
      const signature=sdk.webhooks.generateTestHeaderString({payload,secret:bad?'bad-secret':env.STRIPE_WEBHOOK_SECRET});
      const response=await fetch(base+'/api/stripe/webhook',{method:'POST',headers:{'content-type':'application/json','stripe-signature':signature},body:payload});
      assert.equal(response.status,bad?400:200,await response.text());
    }
    // Real registration/login, authorizations and cart operations.
    const email='customer@example.invalid',password='FixturePass123!';
    assert.ok((await call('/api/user/register',{method:'POST',body:{name:'Test Customer',email,password},status:201})).token);
    const {token}=await call('/api/user/login',{method:'POST',body:{email,password}});
    const customer=await User.findOne({email});
    const admin=await User.create({name:'Test Admin',email:'admin@example.invalid',password:'fixture-only',role:'admin'});
    const adminToken=jwt.sign({id:String(admin._id)},env.JWT_SECRET,{expiresIn:'1h'});
    const guestResponse=await call('/api/loyalty/public');assert.equal(guestResponse.enabled,false);
    await call('/api/loyalty/admin',{token,status:403});
    await call('/api/order/list',{token,status:403});
    const [main,reward]=await Food.create([{name:'Test Pancit',description:'Fixture',price:113.21,image:'fixture.png',category:'Maträtter',sameDayStock:30,preparationMinutes:10},{name:'Test dessert',description:'Fixture',price:56.60,image:'fixture.png',category:'Desserter',sameDayStock:30,preparationMinutes:5}]);
    assert.equal(menuGross(main.price),120);assert.equal(menuGross(reward.price),60);
    const cart=await call('/api/cart/add',{method:'POST',token,body:{itemId:String(main._id)}});assert.equal(cart.total,120);
    const config={enabled:false,minimumOre:10000,firstCapOre:6000,secondCapOre:10000,firstProducts:[String(reward._id)],secondProducts:[String(reward._id)]};
    assert.ok((await call('/api/loyalty/admin',{method:'PUT',token:adminToken,body:config})).success);
    const address={firstName:'Test',lastName:'Customer',email,phone:'0700000000'};
    const date=nextOpenDate(stockholmParts().date,[]);
    const time=timeSlots(15,date,[]).at(-1);
    // Seed valid historical paid orders, plus low-value, refunded and guest candidates.
    async function history(amount,{refunded=false,userId=customer._id,sessionOnly=false}={}){
      const {net,vat}=splitGross(amount);
      const pi='pi_history_'+randomUUID().replace(/-/g,'');
      const cs='cs_test_legacy_'+randomUUID().replace(/-/g,'');
      const order=await Order.create({userId,items:[{_id:main._id,name:main.name,price:main.price,quantity:1}],fulfillmentType:'next-day',deliveryMethod:'pickup',requestedDate:new Date(date+'T12:00:00Z'),requestedTime:time,subtotal:net,vatAmount:vat,amount,address,payment:true,status:'Upphämtad',...(sessionOnly?{stripeSessionId:cs}:{stripePaymentIntentId:pi})});
      intents.set(pi,{id:pi,object:'payment_intent',status:'succeeded',currency:'sek',amount_received:Math.round(amount*100),metadata:sessionOnly?{}:{orderId:String(order._id)},latest_charge:{paid:true,currency:'sek',amount:Math.round(amount*100),amount_refunded:refunded?100:0,refunded:false,disputed:false}});
      if(sessionOnly)sessionById.set(cs,{id:cs,object:'checkout.session',metadata:{},currency:'sek',amount_total:Math.round(amount*100),payment_status:'paid',status:'complete',payment_intent:pi});
      return order;
    }
    const sessionOnly=await history(120,{sessionOnly:true});
    const oldRefund=await history(120,{sessionOnly:true});
    const oldRefundCheckout=sessionById.get(oldRefund.stripeSessionId);
    intents.get(oldRefundCheckout.payment_intent).latest_charge.amount_refunded=100;
    await event('charge.refunded',{payment_intent:oldRefundCheckout.payment_intent,amount_refunded:100});
    assert.equal((await Order.findById(oldRefund._id)).loyaltyRefunded,true,'a refund must find a legacy session even when intent metadata is absent');
    for(let i=0;i<4;i++)await history(120);
    await history(80);await history(120,{refunded:true});await history(120,{userId:null});
    await call('/api/loyalty/admin/history',{token,status:403});
    const preview=await call('/api/loyalty/admin/history',{token:adminToken});assert.equal(preview.candidates,7);
    let after=null,imported=0,below=0,refunded=0;
    do{
      const result=await call('/api/loyalty/admin/history',{method:'POST',token:adminToken,body:{version:preview.version,after}});
      imported+=result.imported;below+=result.below;refunded+=result.refunded;after=result.next;
    }while(after);
    assert.deepEqual([imported,below,refunded],[5,1,1]);
    assert.equal((await Order.findById(sessionOnly._id)).stripePaymentIntentId,sessionById.get(sessionOnly.stripeSessionId).payment_intent,'the verified intent must be persisted for future refunds and uniqueness');
    const initial=await call('/api/loyalty/me',{token});assert.equal(initial.count,5);assert.equal(initial.rewards.length,1);
    const replay=await call('/api/loyalty/admin/history',{method:'POST',token:adminToken,body:{version:preview.version,after:null}});assert.equal(replay.imported,0);
    await call('/api/loyalty/admin',{method:'PUT',token:adminToken,body:{...config,enabled:true}});
    // Live checkout through real routes and Stripe SDK, with simulated processor.
    const mainLine={_id:String(main._id),quantity:1},rewardLine={_id:String(reward._id),quantity:1};
    const payload={items:[mainLine],address,deliveryMethod:'pickup',fulfillmentType:'next-day',requestedDate:date,requestedTime:time,expectedProductTotal:120,expectedCheckoutTotal:120};
    await call('/api/order/place',{method:'POST',token,body:{...payload,expectedProductTotal:1},status:409});
    async function place(body){const r=await call('/api/order/place',{method:'POST',token,body,status:201});const stored=await Order.findById(r.orderId);return {r,stored,session:sessionById.get(stored.stripeSessionId)}}
    function pay(session){session.payment_status='paid';session.status='complete';intents.set(session.payment_intent,{id:session.payment_intent,object:'payment_intent',status:'succeeded',currency:'sek',amount_received:session.amount_total,metadata:session.metadata,latest_charge:{paid:true,currency:'sek',amount:session.amount_total,amount_refunded:0}});}
    async function complete(orderId,lines){
      await call('/api/order/status',{method:'POST',token:adminToken,body:{orderId,status:'Upphämtad',expectedWorkflowVersion:0},status:409});
      let version=0;for(let i=0;i<lines.length;i++)for(let j=0;j<lines[i].quantity;j++){
        await call('/api/order/kitchen/'+orderId,{method:'PATCH',token:adminToken,body:{action:'check',unitKey:i+':'+j,expectedVersion:version++,expectedWorkflowVersion:0}});
      }
      await call('/api/order/kitchen/'+orderId,{method:'PATCH',token:adminToken,body:{action:'pack',expectedVersion:version,expectedWorkflowVersion:0}});
      await call('/api/order/status',{method:'POST',token:adminToken,body:{orderId,status:'Upphämtad',expectedWorkflowVersion:0}});
    }
    const redemption={...payload,items:[mainLine,rewardLine],expectedProductTotal:180,expectedCheckoutTotal:120,loyaltyRewardId:initial.rewards[0].id,loyaltyProductId:String(reward._id)};
    await Discount.create({code:'TEST10',type:'fixed',value:10,minOrderAmount:100,usageLimit:10});
    await call('/api/order/place',{method:'POST',token,body:{...redemption,discountCode:'TEST10'},status:400});
    const reserved=await place(redemption);
    assert.equal(reserved.r.amount,120);assert.equal(reserved.session.amount_total,12000);
    assert.equal((await LoyaltyReward.findById(initial.rewards[0].id)).state,'reserved');
    await call('/api/order/place',{method:'POST',token,body:redemption,status:409});
    await call('/api/order/verify',{method:'POST',body:{orderId:reserved.r.orderId,sessionId:reserved.session.id,success:true},status:400});
    pay(reserved.session);
    await event('checkout.session.completed',reserved.session,{bad:true});
    await call('/api/order/verify',{method:'POST',body:{orderId:reserved.r.orderId,sessionId:reserved.session.id,success:true}});
    await event('checkout.session.completed',reserved.session);
    assert.equal((await LoyaltyReward.findById(initial.rewards[0].id)).state,'used');
    assert.equal((await call('/api/loyalty/me',{token})).count,5);
    assert.deepEqual((await User.findById(customer._id)).cartData,{});
    await complete(reserved.r.orderId,redemption.items);
    assert.equal((await call('/api/loyalty/me',{token})).count,6);
    // Four ordinary paid orders unlock the next checkpoint, one using a discount.
    let last;
    for(let i=0;i<4;i++){
      const body=i===0?{...payload,discountCode:'TEST10',expectedCheckoutTotal:110}:payload;
      last=await place(body);pay(last.session);await event('checkout.session.completed',last.session);
      await complete(last.r.orderId,body.items);
    }
    let me=await call('/api/loyalty/me',{token});assert.equal(me.count,10);assert.equal(me.rewards.length,1);assert.equal(me.rewards[0].milestone,10);
    assert.equal((await Discount.findOne({code:'TEST10'})).usedCount,1);
    const second=me.rewards[0];const cancel=await place({...redemption,loyaltyRewardId:second.id});
    cancel.session.status='expired';
    await event('checkout.session.expired',cancel.session);
    assert.equal((await LoyaltyReward.findById(second.id)).state,'available');
    const refund=intents.get(last.session.payment_intent);refund.latest_charge.amount_refunded=12000;
    await event('charge.refunded',{payment_intent:last.session.payment_intent,amount_refunded:12000});
    await event('charge.refunded',{payment_intent:last.session.payment_intent,amount_refunded:12000});
    me=await call('/api/loyalty/me',{token});assert.equal(me.count,9);assert.equal(me.rewards.length,0);
    assert.equal((await LoyaltyReward.findById(second.id)).state,'revoked');
    // Business receives no payment; private subscriptions are postponed and legacy rows stay hidden.
    const inquiryBase={name:'Test Customer',email,phone:'0700000000',acknowledged:true,requestId:randomUUID()};
    const sub={...inquiryBase,kind:'subscription',frequency:'weekly',selection:'mixed',fulfillment:'pickup',people:'2'};
    const before=requests;
    await call('/api/customer-plans/inquiries',{method:'POST',body:sub,status:403});
    assert.equal(await Inquiry.countDocuments(),0);
    const legacy=await Inquiry.create(sub);
    const business={...inquiryBase,requestId:randomUUID(),kind:'business',company:'Test AB',businessType:'office',people:'10',notes:'Kontorsfika'};
    await call('/api/customer-plans/inquiries',{method:'POST',body:business,status:201});
    await call('/api/customer-plans/inquiries',{method:'POST',body:business,status:200});
    await call('/api/customer-plans/admin',{token,status:403});
    const inbox=await call('/api/customer-plans/admin',{token:adminToken});assert.equal(inbox.total,1);assert.equal(inbox.counts.new,1);
    const item=inbox.items[0];assert.equal(item.kind,'business');
    const badge=await call('/api/customer-plans/admin/count',{token:adminToken});assert.equal(badge.count,1);
    await call('/api/customer-plans/admin?kind=subscription',{token:adminToken,status:400});
    await call('/api/customer-plans/admin/'+legacy._id,{method:'PATCH',token:adminToken,body:{status:'closed',expectedUpdatedAt:legacy.updatedAt.toISOString()},status:409});
    assert.equal((await Inquiry.findById(legacy._id)).status,'new');
    await call('/api/customer-plans/admin/'+item._id,{method:'PATCH',token:adminToken,body:{status:'accepted',offer:'Kontorsfika 10 personer, 600 kr. Avhämtning.',expectedUpdatedAt:item.updatedAt}});
    assert.equal(await Inquiry.countDocuments({status:'accepted'}),1);assert.equal(requests,before,'inquiries must never call Stripe');
    console.log('E2E: real MongoDB + API + Stripe SDK loopback: order paid/fulfilled/redeemed/refunded; Business, paused subscriptions and admin permissions verified');
  }finally{
    await close(apiServer);await close(stripeServer);
    if(mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    for(const [key,value] of Object.entries(oldEnv)){if(value===undefined)delete process.env[key];else process.env[key]=value}
  }
});
