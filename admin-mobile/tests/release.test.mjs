import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../release-config.cjs';
import {connectAdmin} from '../src/api.ts';
test('admin build preview cannot target production or omit API',()=>{
 const env={EAS_BUILD_PROFILE:'preview',EXPO_PUBLIC_MANILA_RELEASE_CHANNEL:'preview',EXPO_PUBLIC_MANILA_ADMIN_API_URL:'https://staging.example.test'};
 config.validateReleaseEnvironment(env,'admin');
 assert.throws(()=>config.validateReleaseEnvironment({...env,EXPO_PUBLIC_MANILA_ADMIN_API_URL:'https://manilacafe-api.onrender.com'},'admin'));
 assert.throws(()=>config.validateReleaseEnvironment({...env,EXPO_PUBLIC_MANILA_ADMIN_API_URL:''},'admin'));
});
test('admin preview verifies staging before sending credentials',async()=>{
 let calls=0;
 await assert.rejects(connectAdmin('admin@example.invalid','not-a-real-password',{channel:'preview',base:'https://staging.example.test',fetcher:async(url,options)=>{
  calls++;assert.equal(url,'https://staging.example.test/api/mobile/release');assert.equal(options.method,'GET');assert.equal(options.body,undefined);
  return new Response(JSON.stringify({version:1,environment:'production',paymentMode:'live'}));
 }}),/rätt appmiljö/);
 assert.equal(calls,1);
});
