import { createHmac, timingSafeEqual } from "node:crypto";

// Owner-approved gross SEK by verified postal area. Delivery distance is
// used solely for the approved local free zone, service limit and scheduling.
const AREA_TERMS = Object.freeze({
  local: Object.freeze({areaId:"local",areaLabel:"Tynnered – Axel Dahlströms torg",minimum:0,fee:0,freeFrom:0}),
  west: Object.freeze({areaId:"west",areaLabel:"Frölunda / Västra Göteborg",minimum:150,fee:39,freeFrom:null}),
  hisingen: Object.freeze({areaId:"hisingen",areaLabel:"Hisingen",minimum:250,fee:69,freeFrom:null}),
  south: Object.freeze({areaId:"south",areaLabel:"Mölndal / Södra Göteborg",minimum:250,fee:69,freeFrom:null}),
  central: Object.freeze({areaId:"central",areaLabel:"Centrala Göteborg",minimum:250,fee:59,freeFrom:null}),
  northeast: Object.freeze({areaId:"northeast",areaLabel:"Nordöstra Göteborg",minimum:330,fee:79,freeFrom:null}),
  partille: Object.freeze({areaId:"partille",areaLabel:"Partille / Lerum",minimum:600,fee:110,freeFrom:null}),
  kungsbacka: Object.freeze({areaId:"kungsbacka",areaLabel:"Kungsbacka",minimum:600,fee:130,freeFrom:null})
});
const SERVICE_MAX_METERS=30000;
const LOCAL_MAX_METERS=3000;
const ORIGIN = [11.915791,57.6565884];
const QUOTE_LIFETIME = 30 * 60 * 1000;
const canonical = value => String(value ?? "").trim().normalize("NFC").toLowerCase().replace(/\s+/g," ");
const streetKey = value => canonical(value).replace(/(\d) (\p{L})$/u,"$1$2");
const zipOf = value => String(value ?? "").replace(/\s/g,"");
const amountCents = v => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 10000000 ? Math.round(v*100) : null;
const safeInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
export const smartDeliveryEnabled = (env = process.env) => env.MANILA_SMART_DELIVERY_ENABLED === "true";
// Postal codes are verified against the Mapbox address feature before this
// function is used for a quote. Never accept a caller-selected area/district.
// An unlisted area stays manual rather than automatically using a cheaper zone.
export function priceAreaForPostcode(zipcode) {
  const zip=zipOf(zipcode);
  if (!/^\d{5}$/.test(zip)) return null;
  const prefix=zip.slice(0,3);
  const number=Number(zip);
  // Högsbo (including Marklandsgatan and Axel Dahlströms torg) belongs to the
  // western zone. The rest of the 414 area (Majorna) is central.
  if (["421","426"].includes(prefix) || (number>=41477 && number<=41483)) return "west";
  if (["417","418","422","423","425"].includes(prefix)) return "hisingen";
  if (["427","428","431","436","437"].includes(prefix)) return "south";
  if (["411","412","413","414","416"].includes(prefix)) return "central";
  if (["415","424"].includes(prefix)) return "northeast";
  if (["433","443"].includes(prefix)) return "partille";
  if (["434","439"].includes(prefix)) return "kungsbacka";
  return null;
}
export function policyForAddress(zipcode,meters) {
  if (!Number.isFinite(meters) || meters<0 || meters>SERVICE_MAX_METERS) return null;
  const area=priceAreaForPostcode(zipcode);
  if (!area) return null;
  const distanceMeters=Math.ceil(meters);
  const local=area==="west" && distanceMeters<=LOCAL_MAX_METERS;
  const terms=AREA_TERMS[local?"local":area];
  return {...terms,maxMeters:local?LOCAL_MAX_METERS:SERVICE_MAX_METERS,distanceMeters};
}
export function evaluateDelivery(policy, productGross) {
  const product=amountCents(productGross);
  if (!policy || product==null || !safeInt(policy.minimum,0,10000) || !safeInt(policy.fee,0,2000) ||
      (policy.freeFrom!==null && !safeInt(policy.freeFrom,policy.minimum,20000))) return null;
  const missing=Math.max(0,policy.minimum*100-product);
  const fee=policy.freeFrom!==null && product>=policy.freeFrom*100 ? 0 : policy.fee;
  return {eligible:missing===0,missing:missing/100,fee,free:missing===0 && fee===0,
    untilFree:policy.freeFrom===null ? null : Math.max(0,policy.freeFrom*100-product)/100};
}
function normalizedAddress(address) {
  if (!address || typeof address.street!=="string" || typeof address.city!=="string" || typeof address.zipcode!=="string") return null;
  const street=streetKey(address.street),city=canonical(address.city),zipcode=zipOf(address.zipcode);
  if (!street || street.length>150 || !city || city.length>100 || !/^\d{5}$/.test(zipcode) ||
      !/\d/.test(street) || !/\p{L}/u.test(street) || !/\p{L}/u.test(city) || city.length<2 || /[;\n\r]/.test(address.street+address.city)) return null;
  if ((street+" "+city+" "+zipcode).length>256 || (street+" "+city+" "+zipcode).split(/\s+/).length>20) return null;
  return {street,city,zipcode};
}
const signature = (key, message) => createHmac("sha256",key).update(message).digest("base64url");
const addressTag = (key,address) => signature(key, JSON.stringify(address));
function getSecret(env) {
  const secret=env.MANILA_DELIVERY_QUOTE_SECRET;
  if (typeof secret!=="string" || secret.length<32) throw new Error("Leveransberäkningen är inte konfigurerad.");
  return secret;
}
const equalSig=(a,b)=>typeof a==="string"&&typeof b==="string"&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
function zoneForRoute(meters, durationSeconds) {
  // Existing shared availability model uses these conservative travel buckets.
  const mins=Math.ceil(durationSeconds/60);
  const floor=meters<=3000?10:meters<=5000?15:meters<=7000?25:meters<=10000?30:meters<=15000?35:meters<=20000?40:meters<=25000?45:50;
  const need=Math.max(mins,floor);
  return [[10,"frolunda"],[15,"west"],[25,"central"],[30,"east"],[35,"northeast"],[40,"partille-lerum"],[45,"kungsbacka"],[50,"grabo"]].find(([m])=>m>=need)?.[1] || null;
}
function makeQuote(address,distanceMeters,durationSeconds, env,now) {
  const secret=getSecret(env),policy=policyForAddress(address.zipcode,distanceMeters);
  const zoneId=policy && zoneForRoute(policy.distanceMeters,Math.ceil(durationSeconds));
  if (!policy || !zoneId) return null;
  const expiresAt=now+QUOTE_LIFETIME;
  const payload=Buffer.from(JSON.stringify({version:2,distanceMeters:policy.distanceMeters,durationSeconds:Math.ceil(durationSeconds),expiresAt,address:addressTag(secret,address),policy})).toString("base64url");
  return {policy,zoneId,expiresAt,token:payload+"."+signature(secret,payload)};
}
// Quote is tied to exact normalized address and current policy; verify with
// server-owned secret, never trust submitted distance, tier, fee or cart total.
export function verifyDeliveryQuote(token,address,env=process.env,now=Date.now()) {
  try {
    if (typeof token!=="string" || token.length>2200 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return null;
    const secret=getSecret(env),normalized=normalizedAddress(address);
    if (!normalized) return null;
    const [encoded,sig]=token.split(".");
    if (!equalSig(sig,signature(secret,encoded))) return null;
    const data=JSON.parse(Buffer.from(encoded,"base64url").toString("utf8"));
    if (data.version!==2 || !safeInt(data.expiresAt,now+1,now+QUOTE_LIFETIME) ||
        !equalSig(data.address,addressTag(secret,normalized)) || !safeInt(data.durationSeconds,1,3600)) return null;
    const policy=policyForAddress(normalized.zipcode,data.distanceMeters);
    if (!policy || JSON.stringify(data.policy)!==JSON.stringify(policy)) return null;
    const zoneId=zoneForRoute(policy.distanceMeters,data.durationSeconds);
    return zoneId ? {policy,zoneId,expiresAt:data.expiresAt} : null;
  } catch { return null; }
}
async function requestJson(url,request) {
  const r=await request(url,{signal:AbortSignal.timeout(7000),redirect:"error",headers:{Accept:"application/json"}});
  if (!r.ok) throw new Error("Karttjänsten kunde inte beräkna leverans.");
  return r.json();
}
function exactAddressFeature(feature,address) {
  const p=feature?.properties,ctx=p?.context,match=p?.match_code;
  const coordinate=feature?.geometry?.coordinates;
  // A medium confidence may be due to postal town/municipality naming.
  // Never relax house number, street, postcode, country or uniqueness.
  const allowedConfidence=["exact","high"].includes(match?.confidence) ||
    (match?.confidence==="medium" && match?.postcode==="matched" &&
      [ctx?.place?.name,ctx?.locality?.name,ctx?.district?.name].some(n=>canonical(n)===address.city));
  const structured=ctx?.address;
  const name=structured?.street_name && structured?.address_number != null
    ? streetKey(structured.street_name+" "+structured.address_number) : streetKey(p?.name);
  if (p?.feature_type!=="address" || !allowedConfidence ||
      match?.address_number!=="matched" || match?.street!=="matched" ||
      canonical(ctx?.country?.country_code)!=="se" || zipOf(ctx?.postcode?.name)!==address.zipcode ||
      name!==address.street || !Array.isArray(coordinate) || coordinate.length!==2 ||
      !coordinate.every(Number.isFinite) || Math.abs(coordinate[0])>180 || Math.abs(coordinate[1])>90) return null;
  return coordinate;
}
function uniqueCoordinates(result,address) {
  const matching=(Array.isArray(result?.features)?result.features:[]).map(f=>exactAddressFeature(f,address)).filter(Boolean);
  return [...new Set(matching.map(c=>c.join(",")))];
}
const manualDelivery=() => ({
  status:"manual",
  message:"Adressen är bekräftad, men vi kan inte erbjuda automatisk hemleverans dit. Välj avhämtning eller kontakta oss för en planerad leverans."
});
export async function quoteDelivery(rawAddress, {env=process.env,request=fetch,now=Date.now()}={}) {
  if (!smartDeliveryEnabled(env)) return {status:"disabled"};
  const address=normalizedAddress(rawAddress);
  if (!address) return {status:"invalid",message:"Ange en komplett gatuadress med husnummer och femsiffrigt postnummer."};
  try {
    getSecret(env);
    const token=env.MAPBOX_ACCESS_TOKEN;
    if (typeof token!=="string" || !token.trim()) throw new Error("Karttjänsten är inte konfigurerad.");
    const q=new URL("https://api.mapbox.com/search/geocode/v6/forward");
    // Mapbox Smart Address Match expects Swedish postal codes as NNN NN.
    // Keep the canonical five digits for address tags and equality checks.
    const providerZip=address.zipcode.slice(0,3)+" "+address.zipcode.slice(3);
    const common={country:"se",types:"address",autocomplete:"false",limit:"5",proximity:ORIGIN.join(","),access_token:token};
    q.search=new URLSearchParams({...common,q:address.street+", "+providerZip+" "+address.city}).toString();
    let unique=uniqueCoordinates(await requestJson(q,request),address);
    // Only fall back when the first query found no verified address. Do not
    // disambiguate multiple real matches by guessing or searching again.
    if (unique.length===0) {
      const fallback=new URL(q.origin+q.pathname);
      fallback.search=new URLSearchParams({...common,address_line1:address.street,postcode:providerZip,place:address.city}).toString();
      unique=uniqueCoordinates(await requestJson(fallback,request),address);
    }
    if (unique.length!==1) return {status:"invalid",message:"Vi kunde inte bekräfta adressen. Kontrollera gata, nummer och postnummer."};
    if (!priceAreaForPostcode(address.zipcode)) return manualDelivery();
    const coordinate=unique[0];
    const [lon,lat]=coordinate.split(",").map(Number);
    // This coarse gate is strictly outside 30 km. Avoid paid routing calls
    // to confirmed addresses far from the service area.
    if (Math.abs(lon-ORIGIN[0])>0.7 || Math.abs(lat-ORIGIN[1])>0.4) return manualDelivery();
    const routeUrl=new URL("https://api.mapbox.com/directions/v5/mapbox/driving/"+ORIGIN.join(",")+";"+coordinate);
    routeUrl.search=new URLSearchParams({overview:"false",alternatives:"false",steps:"false",access_token:token}).toString();
    const result=await requestJson(routeUrl,request);
    const route=result.routes?.[0];
    if (result.code!=="Ok" || !Number.isFinite(route?.distance) || route.distance<0 || !Number.isFinite(route.duration) || route.duration<=0) return {status:"unavailable",message:"Vi kunde inte beräkna en körbar väg till adressen."};
    const quote=makeQuote(address,route.distance,route.duration,env,now);
    if (!quote) return manualDelivery();
    return {status:"ok",...quote};
  } catch { return {status:"unavailable",message:"Leveransberäkningen är tillfälligt otillgänglig. Försök igen eller välj avhämtning."}; }
}


