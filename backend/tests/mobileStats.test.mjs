import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import adminRouter from '../routes/adminRoute.js';
import statsRouter from '../routes/mobileStatsRoute.js';
import User from '../models/userModel.js';
import {issueInstallToken,identifyInstall,registerInstall,forgetInstall,summarizeInstalls,stockholmDay,statsEnabled} from '../services/mobileStats.js';
import {checkoutState,validPreferredMethod} from '../services/mobileCheckout.js';
const secret='test-stats-secret-not-a-production-secret';
test('installation tokens are platform-bound, signed, and hashed without account info',()=>{
 const token=issueInstallToken('ios',secret),identity=identifyInstall(token,secret);
 assert.equal(identity.platform,'ios');assert.equal(identity.id.length,64);
 assert.notEqual(issueInstallToken('ios',secret),token);
 assert.equal(identifyInstall(token.replace('ios','android'),secret),null);
 assert.equal(identifyInstall(token,'other-key'),null);assert.equal(issueInstallToken('web',secret),null);
 assert.ok(!JSON.stringify(identity).includes(token));
});
test('repeated open is a single upsert and concurrent duplicates safely retry; withdrawal scoped',async()=>{
 const token=issueInstallToken('android',secret),identity=identifyInstall(token,secret),now=new Date('2026-12-27T23:10:00Z');
 let first=true,seen=0;
 const Model={updateOne:async(filter,update,opts)=>{seen++;assert.deepEqual(filter,{_id:identity.id,platform:'android'});assert.equal(update.$setOnInsert.firstDay,'2026-12-28');assert.equal(update.$max.lastDay,'2026-12-28');if(first){first=false;assert.equal(opts.upsert,true);throw Object.assign(Error('dup'),{code:11000});}assert.equal(opts,undefined);},deleteOne:async filter=>{assert.equal(filter._id,identity.id);assert.equal(filter.platform,'android');}};
 await registerInstall(identity,now,Model);assert.equal(seen,2);await forgetInstall(identity,Model);
});
test('aggregate returns only counts, includes empty days and uses Swedish dates',async()=>{
 const now=new Date('2026-12-27T23:10:00Z');assert.equal(stockholmDay(now),'2026-12-28');
 let called=0;const Model={aggregate:async q=>{called++;assert.ok(q[0].$match.expiresAt.$gt instanceof Date);return called===1?[{_id:'ios',registered:4,newToday:2,new7:2,new30:3,new365:4,active30:3}]:[{_id:'2026-12-28',count:2}];}};
 const r=await summarizeInstalls(now,Model);assert.equal(r.byPlatform.ios.registered,4);assert.equal(r.byPlatform.android.registered,0);assert.equal(r.daily.length,14);assert.deepEqual(r.daily.at(-1),{date:'2026-12-28',count:2});assert.equal(called,2);
});
test('stats disabled by default; only verified database admins can read aggregates',async()=>{
 const original=User.findById,prev=process.env.JWT_SECRET,enabled=process.env.MANILA_APP_STATS_ENABLED,statsSecret=process.env.MANILA_APP_STATS_SECRET;let role='user';
 process.env.JWT_SECRET='isolated-only-test-secret';delete process.env.MANILA_APP_STATS_ENABLED;delete process.env.MANILA_APP_STATS_SECRET;
 User.findById=()=>({select:async()=>({_id:'a12345678901234567890123',role})});
 const app=express();app.use(express.json());app.use('/admin',adminRouter);app.use('/stats',statsRouter);
 const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
 try{
  const base='http://127.0.0.1:'+server.address().port,token=jwt.sign({id:'a12345678901234567890123',role:'admin',isAdmin:true},process.env.JWT_SECRET),headers={Authorization:'Bearer '+token};
  assert.equal(statsEnabled(),false);assert.equal((await fetch(base+'/admin/mobile-stats')).status,401);
  assert.equal((await fetch(base+'/admin/mobile-stats',{headers})).status,403);
  role='admin';const result=await fetch(base+'/admin/mobile-stats',{headers});assert.equal(result.status,200);assert.deepEqual((await result.json()).data,{enabled:false});
  assert.equal((await fetch(base+'/stats/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({platform:'ios'})})).status,503);
 }finally{await new Promise(resolve=>server.close(resolve));User.findById=original;for(const [k,v] of [['JWT_SECRET',prev],['MANILA_APP_STATS_ENABLED',enabled],['MANILA_APP_STATS_SECRET',statsSecret]])if(v===undefined)delete process.env[k];else process.env[k]=v;}
});
test('preferred method is a web-only UI preference, not part of checkout secrets/status',()=>{
 assert.equal(validPreferredMethod('pickup'),true);assert.equal(validPreferredMethod('shipping'),false);
 const checkout={items:[{itemId:'a12345678901234567890123',quantity:1}],preferredMethod:'pickup',userId:'PRIVATE'};
 assert.deepEqual(checkoutState(checkout,null,{web:true}),{state:'ready',items:checkout.items,preferredMethod:'pickup'});
 assert.deepEqual(checkoutState(checkout,null),{state:'ready'});
});
