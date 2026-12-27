export const CHANNEL=process.env.EXPO_PUBLIC_MANILA_RELEASE_CHANNEL;
export function validateRelease(raw:unknown,channel:string,webOrigin?:string){
 const x=raw as Record<string,unknown>|null;
 const expected=channel==='preview'?['staging','test']:channel==='production'?['production','live']:null;
 if(!expected||!x||x.version!==1||x.environment!==expected[0]||x.paymentMode!==expected[1]||(webOrigin&&x.webOrigin!==new URL(webOrigin).origin))throw Error('Servern tillhör inte rätt appmiljö.');
}
export async function verifyRelease(base:string,channel:string,webOrigin:string,signal:AbortSignal,fetcher=fetch){
 const url=new URL(base);if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Release kräver HTTPS.');
 const r=await fetcher(url.origin+'/api/mobile/release',{signal,cache:'no-store',redirect:'error'});
 if(!r.ok||r.url&&new URL(r.url).origin!==url.origin)throw Error('Appmiljön kunde inte verifieras.');
 validateRelease(await r.json(),channel,webOrigin);
}
