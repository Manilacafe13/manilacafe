import test from 'node:test';
import assert from 'node:assert/strict';
import {extractTrackingCode,parseTrackedOrder,trackingProgress,previewTrackedOrder,fetchTrackedOrder,PICKUP_ADDRESS} from '../src/orderTracking.ts';
const code='v1.'+'a'.repeat(24)+'.1799000000.'+'x'.repeat(43);
const data={reference:'ABCDEF12',method:'pickup',date:'2026-12-26',time:'16:00-16:20',status:'Redo för upphämtning',pickupAddress:PICKUP_ADDRESS,contactPhone:'076-222 63 93',terminal:false};
test('order link extraction accepts a private fragment or raw code, never forwards arbitrary URL',()=>{
 assert.equal(extractTrackingCode('https://www.manilacafe.se/sparning#'+code),code);
 assert.equal(extractTrackingCode(code),code);
 assert.equal(extractTrackingCode('https://example.com/other#'+code),null);
 assert.equal(extractTrackingCode('not an order'),null);
});
test('tracking parser validates status and method and discards private fields',()=>{
 const p=parseTrackedOrder({success:true,data:{...data,privateAddress:'secret'}});
 assert.equal(p.pickupAddress,PICKUP_ADDRESS);assert.equal(p.terminal,false);assert.equal(p.privateAddress,undefined);
 assert.throws(()=>parseTrackedOrder({success:true,data:{...data,method:'delivery'}}));
 const delivery=parseTrackedOrder({success:true,data:{...data,method:'delivery',status:'På väg'}});
 assert.equal(delivery.pickupAddress,null);
 assert.equal(parseTrackedOrder({success:true,data:{...data,status:'Upphämtad'}}).terminal,true);
});
test('pickup and delivery demonstrations use separate truthful timelines',()=>{
 const p=previewTrackedOrder('pickup',2,'2026-12-26','16:00-16:20');
 assert.equal(p.status,'Redo för upphämtning');assert.equal(trackingProgress(p).active,2);assert.equal(p.reference,'TEST');
 const d=previewTrackedOrder('delivery',2,'2026-12-26','16:00-16:20');
 assert.equal(d.status,'På väg');assert.equal(d.pickupAddress,null);
});
test('tracking sends a read-only POST with code only in body, not URL',async()=>{
 const original=globalThis.fetch;
 try{globalThis.fetch=async (url,options)=>{assert.equal(url,'https://example.test/api/order/track');assert.equal(options.method,'POST');assert.deepEqual(JSON.parse(options.body),{code});return new Response(JSON.stringify({success:true,data}));};
 assert.equal((await fetchTrackedOrder('https://example.test',code,new AbortController().signal)).status,data.status);
 }finally{globalThis.fetch=original;}
});
