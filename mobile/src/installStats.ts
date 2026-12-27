export type PlatformName='ios'|'android';
export type Consent='yes'|'no';
export type InstallPreference={consent:Consent|null;token:string|null;origin:string};
export const validInstallToken=(token:unknown):token is string=>typeof token==='string'&&/^(ios|android)\.[A-Za-z0-9_-]{32}\.[A-Za-z0-9_-]{43}$/.test(token);
export function canCollectStats({flag,demo,dev,standalone,platform}: {flag:boolean;demo:boolean;dev:boolean;standalone:boolean;platform:string}){
 return flag&&!demo&&!dev&&standalone&&(platform==='ios'||platform==='android');
}
export function parsePreference(raw:string|null,origin:string):InstallPreference{
 try{const x=JSON.parse(raw||'null');if(x?.origin===origin&&(x.consent==='yes'||x.consent==='no'))return {origin,consent:x.consent,token:validInstallToken(x.token)?x.token:null};}catch{}
 return {origin,consent:null,token:null};
}
export async function statisticsRequest(origin:string,path:'token'|'open'|'forget',body:object,fetcher=fetch){
 const url=new URL(origin);if(url.protocol!=='https:'||url.origin!==origin)throw Error('Ogiltig server.');
 const c=new AbortController(),timeout=setTimeout(()=>c.abort(),10000);
 try{const r=await fetcher(origin+'/api/mobile/stats/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',cache:'no-store',signal:c.signal});if(!r.ok||r.url&&new URL(r.url).origin!==origin)throw Error('Statistiken kunde inte uppdateras.');const data=await r.json();if(data.success!==true)throw Error('Statistiken kunde inte uppdateras.');return data;}
 finally{clearTimeout(timeout);}
}
