import test from 'node:test';
import assert from 'node:assert/strict';
import { requiredLeadHours, eligibleSlots, slotFits, leadTimeFits } from '../utils/availability.js';
import { normalizeBigSize } from '../utils/bigSize.js';
const big = hours => ({product:{category:'Big Size',bigSize:{leadHours:hours}},quantity:1});
const normal = {product:{category:'Sago'},quantity:1};
test('manual Big Size metadata validated; default 48 hours',()=>{
  assert.deepEqual(normalizeBigSize({}),{leadHours:48,servings:'',size:''});
  assert.throws(()=>normalizeBigSize({leadHours:23}));
  assert.throws(()=>normalizeBigSize({leadHours:169}));
  assert.throws(()=>normalizeBigSize({leadHours:true}));
  assert.equal(normalizeBigSize({leadHours:'72',servings:' 8–12 personer '}).servings,'8–12 personer');
});
test('mixed carts use longest notice; regular products unchanged',()=>{
  assert.equal(requiredLeadHours([normal,big(24),big(72)]),72);
  assert.equal(requiredLeadHours([normal]),0);
  assert.equal(requiredLeadHours([big(undefined)]),48);
});
test('48 hours elapsed, kitchen ETA independently required',()=>{
  const now=new Date('2026-12-10T12:30:00Z');
  assert.equal(slotFits('2026-12-12','13:15-13:30',15,'pickup',now,48),false);
  assert.equal(slotFits('2026-12-12','13:30-13:45',15,'pickup',now,48),true);
  assert.equal(eligibleSlots('2026-12-11',15,now,48).length,0);
  assert.equal(eligibleSlots('2026-12-11',15,now).length>0,true);
  assert.equal(slotFits('2026-12-14','13:30-13:45',15,'pickup',now,48),false);
  assert.equal(slotFits('2026-12-12','13:30-13:45',100000,'pickup',now,48),false);
});
test('DST spring change respects real elapsed hours',()=>{
  const now = new Date('2027-03-27T12:00:00Z');
  assert.equal(leadTimeFits('2027-03-28','13:45-14:00',24,now),false);
  assert.equal(leadTimeFits('2027-03-28','14:00-14:15',24,now),true);
});
