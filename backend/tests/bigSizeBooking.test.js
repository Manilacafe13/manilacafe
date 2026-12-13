import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingLeadHours, minimumBookingDate, bookingSelectionError, slotFits, eligibleSlots, estimate } from '../utils/availability.js';
const now = new Date('2026-12-10T12:30:00Z');
const big = hours => ({product:{category:'Big Size',bigSize:{leadHours:hours}},quantity:1});
const normal = {product:{category:'Sago'},quantity:1};
const error = (date,slot,mode,hours,at=now) => bookingSelectionError(date,slot,mode,hours,at);
test('24 hour Big Size can use next calendar day through date picker',()=>{
  const hours=bookingLeadHours([big(24),normal]);
  assert.equal(minimumBookingDate(hours,now),'2026-12-11');
  assert.ok(error('2026-12-11','13:15-13:30','large-order',hours));
  assert.equal(error('2026-12-11','13:30-13:45','large-order',hours),null);
  assert.ok(slotFits('2026-12-11','13:30-13:45',15,'pickup',now,hours));
});
test('booking guard rejects Big Size same-day and next-day modes',()=>{
  assert.ok(error('2026-12-10','14:00-14:15','same-day',24));
  assert.ok(error('2026-12-11','14:00-14:15','next-day',24));
  assert.ok(error('2026-12-12','13:15-13:30','large-order',48));
  assert.equal(error('2026-12-12','13:30-13:45','large-order',48),null);
});
test('mixed carts retain longest configured product lead, regardless of quantity',()=>{
  assert.equal(bookingLeadHours([normal,big(24),big(72)]),72);
  assert.equal(bookingLeadHours([{...normal,quantity:11},big(24)]),24);
  assert.equal(bookingLeadHours([{...normal,quantity:11},big(72)]),72);
  assert.equal(bookingLeadHours([{...normal,quantity:11}]),0);
});
test('ordinary checkout retains original date rules',()=>{
  assert.equal(minimumBookingDate(0,now),'2026-12-12');
  assert.ok(error('2026-12-11','15:00-15:15','large-order',0));
  assert.equal(error('2026-12-11','15:00-15:15','next-day',0),null);
  assert.equal(error('2026-12-10','15:00-15:15','same-day',0),null);
});
test('closed days, Friday delay, ETA and 7-day lead still enforced',()=>{
  assert.equal(eligibleSlots('2026-12-14',15,now,24).length,0);
  assert.equal(slotFits('2026-12-11','12:00-12:15',15,'pickup',now,24),false);
  assert.equal(slotFits('2026-12-12','13:30-13:45',100000,'delivery',now,48),false);
  assert.equal(minimumBookingDate(168,now),'2026-12-17');
  assert.equal(eligibleSlots('2026-12-16',15,now,168).length,0);
  assert.ok(eligibleSlots('2026-12-17',15,now,168).includes('13:30-13:45'));
});
test('actual elapsed time across DST and subsecond boundaries',()=>{
  const spring=new Date('2027-03-27T12:00:00Z');
  assert.ok(error('2027-03-28','13:45-14:00','large-order',24,spring));
  assert.equal(error('2027-03-28','14:00-14:15','large-order',24,spring),null);
  assert.ok(error('2026-12-12','13:30-13:45','large-order',48,new Date('2026-12-10T12:30:00.001Z')));
});

test('ordinary 11-product order uses ETA, not a fixed notice threshold',()=>{
  const lines=[{...normal,quantity:11}];
  const capacity={staff:2,work:0,extra:0};
  const eta=estimate(lines,capacity).pickup;
  assert.ok(eta>estimate([normal],capacity).pickup);
  assert.equal(bookingLeadHours(lines),0);
  assert.equal(error('2026-12-10','14:00-14:15','same-day',0),null);
  assert.equal(slotFits('2026-12-10','13:45-14:00',eta,'pickup',now),false);
  assert.equal(slotFits('2026-12-10','14:00-14:15',eta,'pickup',now),true);
  assert.ok(eligibleSlots('2026-12-10',eta,now).length>0);
  assert.equal(eligibleSlots('2026-12-14',eta,now).length,0);
});
