import test from 'node:test'
import assert from 'node:assert/strict'
import {projectPaidOrders,recentOrders,summarize,thresholdImpact,tripScenario} from '../src/pages/DeliveryLab/deliveryAnalysis.mjs'
const make=(id,change={})=>({_id:id,payment:true,status:'Levererad',deliveryMethod:'delivery',subtotal:100,vatAmount:6,amount:145,discountAmount:20,createdAt:'2026-12-10',address:{zipcode:'421 45',street:'Private street',firstName:'Private name'},...change})
test('keeps only paid non-cancelled valid order snapshots; excludes raw personal data',()=>{
 const result=projectPaidOrders([make('a'),make('b',{payment:false}),make('c',{status:'Avbruten'}),make('a'),make('x',{amount:100}),make('p',{deliveryMethod:'pickup',amount:106}),make('o',{address:{zipcode:'433 31'}}),make('z',{address:{zipcode:'?'}})])
 assert.equal(result.orders.length,4)
 assert.equal(result.excluded,1);assert.equal(result.duplicates,1)
 assert.deepEqual(result.orders.map(x=>x.area),['localProxy','pickup','outsideProxy','unknown'])
 assert.equal(result.orders[0].productCents,10600);assert.equal(result.orders[0].deliveryCents,3900)
 assert.equal(JSON.stringify(result).includes('Private'),false)
 assert.equal(result.orders[1].deliveryCents,0)
})
test('filter history by payment date first, cutoff inclusive, future not included',()=>{
 const orders=projectPaidOrders([make('a',{paymentProcessedAt:'2026-12-01'}),make('b',{createdAt:'2026-09-01'}),make('c',{createdAt:'2026-12-21'})]).orders
 assert.equal(recentOrders(orders,30,Date.parse('2026-12-20')).length,1)
 assert.equal(recentOrders(orders,0,Date.parse('2026-12-20')).length,2)
})
test('threshold tests product value, not fee, no false percentage for zero rows',()=>{
 const orders=projectPaidOrders([make('a'),make('b',{subtotal:200,vatAmount:12,amount:212})]).orders
 assert.deepEqual(thresholdImpact(orders,149),{count:2,eligible:1,below:1,eligiblePct:50,medianGap:43})
 assert.equal(thresholdImpact(orders,106).eligible,2)
 assert.equal(thresholdImpact([],199).eligiblePct,null)
 assert.equal(summarize(orders).median,159)
 assert.equal(summarize(orders).free,1)
})
test('route uses total km and time, excludes VAT from modeled income and computes required product value',()=>{
 const scenario=tripScenario({productGross:212,feeGross:53,km:6,minutes:18,costPerKm:2.25,hourly:180,margin:30,vat:6,target:20})
 assert.equal(scenario.tripCost,67.5);assert.equal(scenario.contribution,42.5)
 assert.equal(scenario.productNeeded,133);assert.equal(scenario.feeNeeded,30)
})
test('zero contribution rate has no invented product target, invalid values do not produce quotes',()=>{
 const data={productGross:199,feeGross:0,km:6,minutes:18,costPerKm:2.25,hourly:180,margin:0,vat:6,target:20}
 assert.equal(tripScenario(data).productNeeded,null)
 assert.equal(tripScenario({...data,margin:101}),null)
 assert.equal(tripScenario({...data,minutes:NaN}),null)
})
