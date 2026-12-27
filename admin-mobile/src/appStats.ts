export type PlatformStats={registered:number;newToday:number;new7:number;new30:number;new365:number;active30:number};
export type AppStats={enabled:false}|{enabled:true;asOf:string;byPlatform:{ios:PlatformStats;android:PlatformStats};daily:{date:string;count:number}[]};
const record=(o:unknown)=>o&&typeof o==='object'?o as Record<string,unknown>:{};
const count=(n:unknown)=>{if(!Number.isSafeInteger(n)||Number(n)<0)throw Error('Ogiltig appstatistik.');return Number(n);};
function platform(raw:unknown):PlatformStats{
 const r=record(raw),p={registered:count(r.registered),newToday:count(r.newToday),new7:count(r.new7),new30:count(r.new30),new365:count(r.new365),active30:count(r.active30)};
 if(p.newToday>p.new7||p.new7>p.new30||p.new30>p.new365||p.new365>p.registered||p.active30>p.registered)throw Error('Statistiken är inkonsekvent.');return p;
}
export function parseAppStats(raw:unknown):AppStats{
 const r=record(raw);if(r.enabled===false)return {enabled:false};
 if(r.enabled!==true||typeof r.asOf!=='string'||!Number.isFinite(Date.parse(r.asOf))||!Array.isArray(r.daily)||r.daily.length!==14)throw Error('Appstatistiken är inte tillgänglig.');
 const p=record(r.byPlatform),daily=r.daily.map(x=>{const d=record(x);if(typeof d.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||!Number.isFinite(Date.parse(d.date)))throw Error('Ogiltigt datum.');return {date:d.date,count:count(d.count)};});
 if(new Set(daily.map(x=>x.date)).size!==14)throw Error('Ogiltig daglig statistik.');
 return {enabled:true,asOf:r.asOf,byPlatform:{ios:platform(p.ios),android:platform(p.android)},daily};
}
export function demoAppStats(now=new Date()):AppStats{
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 const daily=Array.from({length:14},(_,i)=>({date:new Date(new Date(day+'T12:00:00Z').getTime()-(13-i)*86400000).toISOString().slice(0,10),count:[2,3,1,7,5,4,10,5,8,2,11,8,14,9][i]}));
 return {enabled:true,asOf:now.toISOString(),byPlatform:{ios:{registered:193,newToday:6,new7:40,new30:106,new365:193,active30:142},android:{registered:102,newToday:3,new7:17,new30:51,new365:102,active30:73}},daily};
}
