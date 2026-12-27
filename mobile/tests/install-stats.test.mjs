import test from 'node:test';
import assert from 'node:assert/strict';
import {canCollectStats,parsePreference,validInstallToken,statisticsRequest} from '../src/installStats.ts';
test('statistics excludes Expo Go, web, dev, demo and disabled environments',()=>{
 const yes={flag:true,demo:false,dev:false,standalone:true,platform:'ios'};
 assert.equal(canCollectStats(yes),true);
 for(const x of [{flag:false},{demo:true},{dev:true},{standalone:false},{platform:'web'}])assert.equal(canCollectStats({...yes,...x}),false);
});
test('stats preference cannot transfer a token to a different API origin',()=>{
 const token='ios.'+'A'.repeat(32)+'.'+'B'.repeat(43),origin='https://api.example.test';
 assert.equal(validInstallToken(token),true);assert.equal(validInstallToken('bad'),false);
 const raw=JSON.stringify({origin,consent:'yes',token});
 assert.equal(parsePreference(raw,origin).token,token);
 assert.equal(parsePreference(raw,'https://different.example.test').token,null);
});
test('stats requests fail closed and never put installation ID in URL',async()=>{
 let called=0;const f=async(url,options)=>{called++;assert.equal(url,'https://api.example.test/api/mobile/stats/open');assert.equal(options.redirect,'error');assert.equal(options.body,'{"token":"test"}');return new Response('{"success":true}',{status:200});};
 await assert.rejects(statisticsRequest('http://api.example.test','open',{token:'test'},f));assert.equal(called,0);
 await statisticsRequest('https://api.example.test','open',{token:'test'},f);assert.equal(called,1);
});
