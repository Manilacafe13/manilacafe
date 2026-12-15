import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {timeSlots,legacyTimeSlots,slotFits,eligibleSlots,nextOpenDate,isBusinessOpen,workingMinutes,businessHoursRows,slotClosed} from '../utils/availability.js';
const day='2026-12-16', next='2026-12-17';
const all={date:day,start:0,end:1440};
const part={date:day,start:780,end:960};
const now=new Date('2026-12-16T11:50:00Z'); // 12:50 Stockholm
const c=[part];
test('closed Wednesday; Thursday reopens; next booking skips Wednesday',()=>{
 assert.equal(timeSlots(15,day,[all]).length,0);
 assert.equal(legacyTimeSlots(day,[all]).length,0);
 assert.equal(nextOpenDate('2026-12-15',[all]),next);
 assert.ok(timeSlots(15,next,[all]).includes('10:00-10:15'));
 assert.equal(isBusinessOpen(now,[all]),false);
 assert.equal(isBusinessOpen(new Date('2026-12-17T09:00:00Z'),[all]),true);
});
test('partial closure removes intersecting 15-minute and legacy slots',()=>{
 const slots=timeSlots(15,day,c);
 assert.ok(slots.includes('12:45-13:00'));
 assert.ok(!slots.includes('13:00-13:15'));
 assert.ok(!slots.includes('15:45-16:00'));
 assert.ok(slots.includes('16:00-16:15'));
 assert.ok(!legacyTimeSlots(day,[{date:day,start:795,end:805}]).includes('13:00-14:00'));
 assert.equal(slotFits(day,'13:00-13:15',0,'pickup',now,0,c),false);
 assert.equal(slotFits(day,'13:00-14:00',0,'delivery',now,0,c),false);
});
test('closed hours cannot contribute to kitchen preparation',()=>{
 assert.equal(slotFits(day,'16:00-16:15',15,'pickup',now,0,c),false);
 assert.equal(slotFits(day,'16:15-16:30',15,'pickup',now,0,c),true);
 assert.equal(slotFits(next,'10:00-10:15',15,'pickup',now,0,[all]),false);
 assert.equal(slotFits(next,'10:15-10:30',15,'pickup',now,0,[all]),true);
 assert.ok(!eligibleSlots(day,15,now,0,c).includes('16:00-16:15'));
});
test('overlaps are merged for preparation; midnight slots are protected',()=>{
 assert.equal(workingMinutes(day,600,1020,[{date:day,start:720,end:840},{date:day,start:780,end:960}]),180);
 assert.equal(slotClosed('2026-12-18','23:45-00:00',[{date:'2026-12-18',start:1430,end:1440}]),true);
 assert.equal(isBusinessOpen(new Date('2026-12-16T12:00:00Z'),c),false);
 assert.equal(isBusinessOpen(new Date('2026-12-16T15:00:00Z'),c),true);
});
test('Big Size keeps elapsed lead time, closed target still blocked; ordinary hours unchanged',()=>{
 const before=new Date('2026-12-15T08:00:00Z');
 assert.equal(slotFits(day,'14:00-14:15',15,'pickup',before,24,[all]),false);
 assert.equal(slotFits(next,'14:00-14:15',15,'pickup',before,24,[all]),true);
 assert.ok(timeSlots(15,'2026-12-18').includes('12:40-13:00'));
 assert.equal(timeSlots(15,'2026-12-14').length,0);
 assert.equal(timeSlots(15,undefined,[all]).length,timeSlots().length);
 assert.ok(businessHoursRows().some(r=>r.hours==='Stängt'));
});
test('shared frontend and backend availability stay identical',()=>{
 assert.equal(readFileSync(new URL('../utils/availability.js',import.meta.url),'utf8'),readFileSync(new URL('../../frontend/src/context/availability.js',import.meta.url),'utf8'));
});
