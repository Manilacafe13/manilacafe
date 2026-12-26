import {createHmac,timingSafeEqual,randomUUID} from "node:crypto";

// Public pickup point as listed on Manila Café's contact page. Never return the customer's address.
export const PICKUP_ADDRESS = "Mandolingatan 13, 421 45 Västra Frölunda";
export const CONTACT_PHONE = "076-222 63 93";
const TOKEN_PATTERN = /^v1\.([a-f0-9]{24})\.(\d{10})\.([A-Za-z0-9_-]{43})$/;
const DAY = 86400;
const secret = () => process.env.ORDER_TRACKING_SECRET || process.env.JWT_SECRET || "";
const sign = (payload,key) => createHmac("sha256",key).update("manila:customer-order-tracking:v1\0"+payload).digest("base64url");
const idOf = order => String(order?._id || "").toLowerCase();
const timestamp = date => Math.floor(new Date(date).getTime()/1000);
export const terminalStatuses = new Set(["Upphämtad","Levererad","Avbruten"]);
export const noticeStatuses = new Set(["Redo för upphämtning","På väg","Upphämtad","Levererad","Avbruten"]);

export function createTrackingCode(order,{key=secret(),now=new Date()}={}) {
  const id=idOf(order);
  if(!key||order?.payment!==true||!/^[a-f0-9]{24}$/.test(id))return null;
  const requested=timestamp(order.requestedDate),paid=timestamp(order.paymentProcessedAt || order.date || order.createdAt);
  const known=[requested,paid].filter(t=>Number.isFinite(t)&&t>0);
  if(!known.length)return null;
  const expires=Math.max(...known)+30*DAY;
  if(expires<=timestamp(now)||String(expires).length!==10)return null;
  const payload=`v1.${id}.${expires}`;
  return payload+"."+sign(payload,key);
}
export function verifyTrackingCode(value,{key=secret(),now=new Date()}={}) {
  if(typeof value!=="string"||!key)return null;
  const m=TOKEN_PATTERN.exec(value);
  if(!m||Number(m[2])<=timestamp(now))return null;
  const payload=`v1.${m[1]}.${m[2]}`;
  const expected=Buffer.from(sign(payload,key),"ascii"),actual=Buffer.from(m[3],"ascii");
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;
  return m[1];
}
export function orderTrackingLink(order,options={}) {
  const code=createTrackingCode(order,options);
  if(!code)return null;
  const base=(options.frontendUrl||process.env.FRONTEND_URL||"https://www.manilacafe.se").trim();
  try {
    const url=new URL(base);
    if(url.protocol!=="https:"&&!(url.protocol==="http:"&&["localhost","127.0.0.1"].includes(url.hostname)))return null;
    // Fragment keeps the bearer code out of HTTP URL logs and Referrer headers.
    return new URL("/sparning",url.origin).href+"#"+code;
  }catch{return null;}
}
export function orderTrackingView(order) {
  if(order?.payment!==true)return null;
  if(!["pickup","delivery"].includes(order.deliveryMethod))return null;
  if(!order.requestedDate)return null;
  const date=new Date(order.requestedDate);
  if(!Number.isFinite(date.getTime()))return null;
  const requestedDate=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Stockholm",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
  const validStatus=["Betalning mottagen","Betalning mottagen - lagerkontroll krävs","Beställning mottagen","Förbereds","Redo för upphämtning","Upphämtad","På väg","Levererad","Avbruten"];
  if(!validStatus.includes(order.status))return null;
  const status=order.status;
  if(!/^[a-f0-9]{24}$/.test(idOf(order)))return null;
  if(order.deliveryMethod==="pickup"&&["På väg","Levererad"].includes(status)||order.deliveryMethod==="delivery"&&["Redo för upphämtning","Upphämtad"].includes(status))return null;
  return {
    reference:idOf(order).slice(-8).toUpperCase(),
    method:order.deliveryMethod,
    date:requestedDate,
    time:String(order.requestedTime||""),
    status,
    pickupAddress:order.deliveryMethod==="pickup"&&status!=="Avbruten"?PICKUP_ADDRESS:null,
    contactPhone:CONTACT_PHONE,
    updatedAt:order.updatedAt instanceof Date?order.updatedAt.toISOString():null,
    terminal:terminalStatuses.has(status)
  };
}
export function buildStatusNotice(order,status,now=new Date()) {
  if(order?.payment!==true||order.status===status||!noticeStatuses.has(status))return null;
  return {eventId:randomUUID(),status,attempts:0,nextAttemptAt:now,sentAt:null,leaseUntil:null,claimId:null};
}
export function notificationText(order) {
  const view=orderTrackingView(order);
  if(!view||!noticeStatuses.has(view.status))return null;
  const {status,reference,date,time,pickupAddress}=view;
  const titles={
    "Redo för upphämtning":"Din beställning är klar att hämta!",
    "På väg":"Din beställning är på väg!",
    "Upphämtad":"Din beställning har hämtats",
    "Levererad":"Din beställning har levererats",
    "Avbruten":"Din beställning har avbrutits"
  };
  const lines=[titles[status],`Order #${reference}`];
  if(status==="Redo för upphämtning")lines.push(`Avhämtning: ${pickupAddress}`,`Bokad tid: ${date}, ${time}`,"Välkommen att hämta din beställning enligt avtalad tid.");
  if(status==="På väg")lines.push(`Bokad leveranstid: ${date}, ${time}`,"Vi är på väg till din leveransadress.");
  if(status==="Avbruten")lines.push("Kontakta oss om du har frågor kring beställningen eller återbetalningen.");
  const link=orderTrackingLink(order);
  if(link)lines.push("Följ din beställning: "+link);
  lines.push(`Manila Café · ${CONTACT_PHONE}`);
  return {subject:titles[status]+" – Manila Café",text:lines.join("\n\n")};
}
