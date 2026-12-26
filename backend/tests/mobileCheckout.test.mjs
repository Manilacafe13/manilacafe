import test from 'node:test';
import assert from 'node:assert/strict';
import {snapshot,matchesSnapshot,createKey,hashKey,claimCheckout,checkoutState,stripeUrl} from '../services/mobileCheckout.js';
import {customerEvents,customerPayload} from '../services/customerPush.js';
const id='1234567890abcdef12345678',id2='bcdef0123456789012345678',item={itemId:id,quantity:2};
test('checkout only takes unique valid IDs and integer quantities; not client pricing or customization',()=>{
 assert.deepEqual(snapshot([{...item,price:0}]),[item]);assert.equal(snapshot([item,item]),null);assert.equal(snapshot([{...item,quantity:-1}]),null);assert.equal(snapshot([{...item,customizations:{}}]),null);assert.equal(matchesSnapshot([item,{itemId:id2,quantity:1}],[{itemId:id2,quantity:1},item]),true);assert.equal(matchesSnapshot([item],[{...item,quantity:3}]),false);
});
test('independent random checkout credentials are hashed and not interchangeable',()=>{const a=createKey(),b=createKey();assert.notEqual(a,b);assert.notEqual(hashKey(a),hashKey(b));assert.equal(hashKey('bad'),null);assert.equal(hashKey(a).length,64);});
test('only one transaction can claim the checkout',async()=>{
 let claimed=false;const Model={updateOne:async(filter,update,opts)=>{assert.equal(filter.orderId,null);assert.equal(filter.cancelled,false);assert.equal(opts.session,'session');assert.equal(update.$set.orderId,id);if(claimed)return {modifiedCount:0};claimed=true;return {modifiedCount:1};}};
 await claimCheckout({_id:id2},id,'session',Model);await assert.rejects(claimCheckout({_id:id2},id,'session',Model),/CLAIMED/);
});
test('status reveals nothing private and cannot call an incomplete payment paid',()=>{
 const checkout={orderId:id,items:[item],sessionUrl:'https://checkout.stripe.com/c/pay/cs_test_example'};
 assert.deepEqual(checkoutState(checkout,{payment:false,address:{street:'PRIVATE'}}),{state:'pending'});
 assert.deepEqual(checkoutState(checkout,null,{web:true}),{state:'pending',sessionUrl:checkout.sessionUrl});
 assert.deepEqual(checkoutState({...checkout,sessionUrl:'https://evil.example/checkout'},null,{web:true}),{state:'pending'});
 assert.deepEqual(checkoutState({...checkout,orderId:null},null),{state:'ready'});
 assert.deepEqual(checkoutState({...checkout,cancelled:true},null),{state:'cancelled'});
 assert.deepEqual(checkoutState(checkout,{payment:false,status:'Avbruten',stockReservationStatus:'reserved'}),{state:'pending'});
 assert.equal(stripeUrl('https://checkout.stripe.com.evil.example/'),null);
});
test('customer push events are paid, scoped to future registration, and secret free',()=>{
 const start=new Date('2026-12-26T10:00:00Z'),now=new Date('2026-12-26T11:00:00Z');
 const order={_id:id,payment:true,customerPushEvents:[{eventId:'a',status:'Redo för upphämtning',at:'2026-12-26T10:15:00Z'},{eventId:'b',status:'Upphämtad',at:'2026-12-26T10:20:00Z'},{eventId:'old',status:'På väg',at:'2026-12-26T09:00:00Z'}]};
 const events=customerEvents(order,start,now);assert.equal(events.length,2);assert.equal(customerEvents({...order,payment:false},start,now).length,0);
 const p=customerPayload({token:'ExponentPushToken[test-token-123]'},events[0]);assert.deepEqual(p.data,{kind:'customer-order',reference:'12345678'});assert.equal(p.title,'Din beställning är klar!');assert.ok(!JSON.stringify(p).includes(id));
});
