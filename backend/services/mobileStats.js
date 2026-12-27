import {createHmac,randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import Install from '../models/mobileInstallModel.js';
const DAY=86400000;
export const platforms=['ios','android'];
const key=()=>process.env.MANILA_APP_STATS_ENABLED==='true'&&String(process.env.MANILA_APP_STATS_SECRET||'').length>=32?process.env.MANILA_APP_STATS_SECRET:null;
export const statsEnabled=()=>!!key();
const sign=(payload,secret)=>createHmac('sha256',secret).update('manila-install-v1:'+payload).digest('base64url');
export function issueInstallToken(platform,secret=key()){
 if(!secret||!platforms.includes(platform))return null;
 const payload=platform+'.'+randomBytes(24).toString('base64url');
 return payload+'.'+sign(payload,secret);
}
export function identifyInstall(token,secret=key()){
 if(!secret||typeof token!=='string')return null;
 const m=/^(ios|android)\.([A-Za-z0-9_-]{32})\.([A-Za-z0-9_-]{43})$/.exec(token);if(!m)return null;
 const expected=Buffer.from(sign(m[1]+'.'+m[2],secret)),actual=Buffer.from(m[3]);
 if(expected.length!==actual.length||!timingSafeEqual(expected,actual))return null;
 return {id:createHash('sha256').update(m[1]+'.'+m[2]).digest('hex'),platform:m[1]};
}
export const stockholmDay=now=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export const previousDay=(day,n)=>new Date(new Date(day+'T12:00:00Z').getTime()-n*DAY).toISOString().slice(0,10);
export async function registerInstall(identity,now=new Date(),Model=Install){
 const day=stockholmDay(now),expiry=new Date(now.getTime()+400*DAY);
 const filter={_id:identity.id,platform:identity.platform},update={$setOnInsert:{firstDay:day},$max:{lastDay:day,expiresAt:expiry}};
 try{await Model.updateOne(filter,update,{upsert:true});}
 catch(e){if(e.code!==11000)throw e;await Model.updateOne(filter,update);}
}
export async function forgetInstall(identity,Model=Install){await Model.deleteOne({_id:identity.id,platform:identity.platform});}
export async function summarizeInstalls(now=new Date(),Model=Install){
 const today=stockholmDay(now),since7=previousDay(today,6),since30=previousDay(today,29),since365=previousDay(today,364);
 // Aggregate on the server. No installation identifier is ever returned to an administrator.
 const columns=await Model.aggregate([
  {$match:{expiresAt:{$gt:now}}},
  {$group:{_id:'$platform',registered:{$sum:1},newToday:{$sum:{$cond:[{$eq:['$firstDay',today]},1,0]}},new7:{$sum:{$cond:[{$gte:['$firstDay',since7]},1,0]}},new30:{$sum:{$cond:[{$gte:['$firstDay',since30]},1,0]}},new365:{$sum:{$cond:[{$gte:['$firstDay',since365]},1,0]}},active30:{$sum:{$cond:[{$gte:['$lastDay',since30]},1,0]}}}}
 ]);
 const daily=await Model.aggregate([{$match:{expiresAt:{$gt:now},firstDay:{$gte:previousDay(today,13),$lte:today}}},{$group:{_id:'$firstDay',count:{$sum:1}}}]);
 const byPlatform=Object.fromEntries(platforms.map(p=>{const row=columns.find(x=>x._id===p);return [p,Object.fromEntries(['registered','newToday','new7','new30','new365','active30'].map(k=>[k,row?.[k]||0]))];}));
 return {asOf:now.toISOString(),byPlatform,daily:Array.from({length:14},(_,i)=>{const date=previousDay(today,13-i);return {date,count:daily.find(x=>x._id===date)?.count||0};})};
}
