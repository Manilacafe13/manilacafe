import test from 'node:test';
import assert from 'node:assert/strict';
import {bookingOptions,defaultBooking} from '../src/checkoutChoices.ts';
const product={id:'a',name:'Sago',category:'Sago',description:'Drink',priceIncludingVat:55,unavailable:false,sameDayStock:3,preparationMinutes:10};
const cap={staff:2,work:0,extra:0,driverQueue:0,driverWait:0,closures:[]};
test('checkout lists earliest eligible slot, skips closures and avoids out-of-stock today',()=>{
 const now=new Date('2026-12-27T10:00:00+01:00');
 const opts=bookingOptions([{product,quantity:4}],cap,'pickup',now);
 assert.equal(opts[0].day,'2026-12-27');assert.equal(opts[0].slots.length,0);
 assert.equal(opts[1].slots.length,0); // Monday
 const choice=defaultBooking(opts,null,null);
 assert.equal(choice.date,opts[2].day);assert.equal(choice.slot,opts[2].slots[0]);
 const d=bookingOptions([{product,quantity:1}],cap,'delivery',now);
 assert.ok(d[0].slots.length);assert.ok(d[0].slots[0]>=bookingOptions([{product,quantity:1}],cap,'pickup',now)[0].slots[0]);
});
test('lost customer-selected time never silently books a different interval or day',()=>{
 const opts=[{day:'2026-12-27',slots:['16:00-16:15']},{day:'2026-12-29',slots:['16:00-16:15']}];
 assert.deepEqual(defaultBooking(opts,'2026-12-27','15:00-15:15'),{date:'2026-12-27',slot:''});
 assert.deepEqual(defaultBooking(opts,'2026-12-28','16:00-16:15'),{date:'2026-12-28',slot:''});
});
