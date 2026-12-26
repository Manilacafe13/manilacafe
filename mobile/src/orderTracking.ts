export type OrderMethod='pickup'|'delivery';
export type OrderStatus='Betalning mottagen'|'Betalning mottagen - lagerkontroll krävs'|'Beställning mottagen'|'Förbereds'|'Redo för upphämtning'|'På väg'|'Upphämtad'|'Levererad'|'Avbruten';
export type TrackedOrder={reference:string;method:OrderMethod;date:string;time:string;status:OrderStatus;pickupAddress:string|null;contactPhone:string;updatedAt:string|null;terminal:boolean};
const statuses:OrderStatus[]=['Betalning mottagen','Betalning mottagen - lagerkontroll krävs','Beställning mottagen','Förbereds','Redo för upphämtning','På väg','Upphämtad','Levererad','Avbruten'];
const terminal=['Upphämtad','Levererad','Avbruten'];
const codePattern=/^v1\.[a-f0-9]{24}\.\d{10}\.[A-Za-z0-9_-]{43}$/;
export function extractTrackingCode(value:string){
 let code=value.trim();
 if(code.length>500)return null;
 try{const u=new URL(code);if((u.protocol==='https:'||u.protocol==='http:')&&u.pathname==='/sparning')code=u.hash.slice(1);}catch{/* bare code */}
 return codePattern.test(code)?code:null;
}
export function parseTrackedOrder(payload:unknown):TrackedOrder{
 if(!payload||typeof payload!=='object')throw Error('Ogiltigt ordersvar.');
 const root=payload as Record<string,unknown>,d=root.data as Record<string,unknown>|null;
 if(root.success!==true||!d||typeof d!=='object'||typeof d.reference!=='string'||!/^[A-F0-9]{8}$/.test(d.reference)||
 (d.method!=='pickup'&&d.method!=='delivery')||typeof d.status!=='string'||!statuses.includes(d.status as OrderStatus)||
 typeof d.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||typeof d.time!=='string'||d.time.length>40||
 typeof d.contactPhone!=='string'||!/^[\d+ -]{5,25}$/.test(d.contactPhone))throw Error('Ogiltigt ordersvar.');
 const status=d.status as OrderStatus;
 if((d.method==='pickup'&&['På väg','Levererad'].includes(status))||(d.method==='delivery'&&['Redo för upphämtning','Upphämtad'].includes(status)))throw Error('Orderstatus matchar inte leveranssättet.');
 return {reference:d.reference,method:d.method,date:d.date,time:d.time,status,
 pickupAddress:d.method==='pickup'&&status!=='Avbruten'&&typeof d.pickupAddress==='string'&&d.pickupAddress.length<=200?d.pickupAddress:null,
 contactPhone:d.contactPhone,updatedAt:typeof d.updatedAt==='string'?d.updatedAt:null,terminal:terminal.includes(status)};
}
export async function fetchTrackedOrder(base:string,code:string,signal:AbortSignal){
 if(!codePattern.test(code))throw Error('Ogiltig spårningslänk.');
 const r=await fetch(base+'/api/order/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code}),signal,cache:'no-store'});
 if(!r.ok)throw Error(r.status===404?'Spårningslänken är ogiltig eller inte aktiverad ännu.':'Orderstatus kan inte hämtas just nu.');
 return parseTrackedOrder(await r.json());
}
export function trackingSteps(method:OrderMethod){
 return ['Beställning mottagen','Förbereds',method==='pickup'?'Redo för upphämtning':'På väg',method==='pickup'?'Upphämtad':'Levererad'] as OrderStatus[];
}
export function trackingProgress(order:TrackedOrder){
 const steps=trackingSteps(order.method);
 const index=steps.indexOf(order.status);
 return {steps,active:order.status==='Avbruten'?-1:Math.max(0,index)};
}
export function trackingHeadline(order:TrackedOrder){
 if(order.status==='Redo för upphämtning')return 'Din beställning är klar!';
 if(order.status==='På väg')return 'Din beställning är på väg!';
 if(order.status==='Avbruten')return 'Beställningen har avbrutits';
 if(order.status==='Betalning mottagen - lagerkontroll krävs')return 'Vi kontrollerar din beställning';
 if(order.status==='Betalning mottagen')return 'Beställningen är mottagen';
 return order.status;
}
export const PICKUP_ADDRESS='Mandolingatan 13, 421 45 Västra Frölunda';
export function previewTrackedOrder(method:OrderMethod,step:number,date:string,time:string):TrackedOrder{
 const status=trackingSteps(method)[Math.max(0,Math.min(3,Math.floor(step)))];
 return {reference:'TEST',method,date,time,status,pickupAddress:method==='pickup'?PICKUP_ADDRESS:null,contactPhone:'076-222 63 93',updatedAt:null,terminal:terminal.includes(status)};
}
