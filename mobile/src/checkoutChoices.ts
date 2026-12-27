import {eligibleSlots,estimate,requiredLeadHours,stockholmParts} from './availability.js';
import type {Capacity} from './experience.ts';
import type {Product} from './catalog.ts';
export type Method='pickup'|'delivery';
export type BookingOption={day:string;slots:string[]};
export function bookingOptions(lines:{product:Product;quantity:number}[],capacity:Capacity,method:Method,now=new Date(),days=8):BookingOption[]{
 const today=stockholmParts(now).date,lead=requiredLeadHours(lines),minutes=estimate(lines,capacity)[method];
 const limited=lines.some(l=>l.product.sameDayStock!==undefined&&l.quantity>l.product.sameDayStock);
 return Array.from({length:days},(_,i)=>{const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+i);const day=d.toISOString().slice(0,10);return {day,slots:day===today&&limited?[]:eligibleSlots(day,minutes,now,lead,capacity.closures)};});
}
export function defaultBooking(options:BookingOption[],requestedDay:string|null,requestedSlot:string|null){
 const day=requestedDay?options.find(o=>o.day===requestedDay):options.find(o=>o.slots.length);
 if(!day)return {date:requestedDay||'',slot:''};
 if(!day.slots.length)return {date:day.day,slot:''};
 // A customer-selected interval disappearing must not silently change into another time.
 if(requestedDay===day.day&&requestedSlot&&!day.slots.includes(requestedSlot))return {date:day.day,slot:''};
 return {date:day.day,slot:requestedSlot&&day.slots.includes(requestedSlot)?requestedSlot:day.slots[0]};
}
