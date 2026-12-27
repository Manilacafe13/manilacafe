import test from 'node:test';
import assert from 'node:assert/strict';
import {accountRequest,parseAccount,parseRewards,AccountError} from '../src/account.ts';
test('account parser validates references and reward balances',()=>{
 assert.deepEqual(parseAccount({name:'Test',orders:[{reference:'A1234567',amount:65,items:[{name:'Sago',quantity:1},{name:'Bad',quantity:-1}]}]}).orders[0].items,[{name:'Sago',quantity:1}]);
 assert.throws(()=>parseAccount({name:'Test',orders:[{reference:'invalid'}]}));
 assert.equal(parseRewards({enabled:true,count:10,rewards:[]}).count,10);
 assert.throws(()=>parseRewards({enabled:true,count:-1,rewards:[]}));
});
test('authenticated account request fails closed on insecure origin and redirects',async()=>{
 let called=0;const api=async(url,opts)=>{called++;assert.equal(url,'https://api.example.test/api/user/mobile-account');assert.equal(opts.headers.Authorization,'Bearer test');assert.equal(opts.redirect,'error');return new Response(JSON.stringify({success:true,data:{name:'Test',orders:[]}}),{status:200});};
 await assert.rejects(accountRequest('http://api.example.test','/api/user/mobile-account','test',undefined,undefined,api));assert.equal(called,0);
 await accountRequest('https://api.example.test','/api/user/mobile-account','test',undefined,undefined,api);assert.equal(called,1);
 await assert.rejects(accountRequest('https://api.example.test','/api/user/mobile-account','test',undefined,undefined,async()=>new Response('{}',{status:401})),e=>e instanceof AccountError&&e.status===401);
});
