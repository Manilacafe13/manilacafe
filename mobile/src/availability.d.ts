import type {Product} from './catalog';
import type {Capacity,Closure} from './experience';
export function preparationMinutes(product:Product):number;
export function stockholmParts(now?:Date):{date:string;time:string};
export function openingHours(date:string):{weekday:number;open:number;close:number;firstSlot:number}|null;
export function isBusinessOpen(now?:Date,closures?:Closure[]):boolean;
export function estimate(lines:{product:Product;quantity:number}[],capacity?:Partial<Capacity>,zone?:string):{pickup:number;delivery:number};
export function requiredLeadHours(lines:{product:Product;quantity:number}[]):number;
export function eligibleSlots(date:string,minutes:number,now?:Date,leadHours?:number,closures?:Closure[]):string[];
