import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../release-config.cjs';
import {validateRelease,verifyRelease} from '../src/release.ts';
const env={EXPO_PUBLIC_MANILA_RELEASE_CHANNEL:'preview',EAS_BUILD_PROFILE:'preview',EXPO_PUBLIC_MANILA_API_URL:'https://staging-api.example.test',EXPO_PUBLIC_MANILA_CHECKOUT_WEB_URL:'https://staging.example.test'};
test('signed preview requires separate explicit HTTPS origins and production requires approval',()=>{
 config.validateReleaseEnvironment({},'customer');
 config.validateReleaseEnvironment(env,'customer');
 for(const change of [{EXPO_PUBLIC_MANILA_API_URL:'https://manilacafe-api.onrender.com'},{EXPO_PUBLIC_MANILA_CHECKOUT_WEB_URL:'https://www.manilacafe.se'},{EXPO_PUBLIC_MANILA_API_URL:'http://staging.example.test'},{EXPO_PUBLIC_MANILA_API_URL:undefined},{EAS_BUILD_PROFILE:'production'},{EXPO_PUBLIC_MANILA_DEMO:'true'}])assert.throws(()=>config.validateReleaseEnvironment({...env,...change},'customer'));
 const prod={...env,EAS_BUILD_PROFILE:'production',EXPO_PUBLIC_MANILA_RELEASE_CHANNEL:'production'};
 assert.throws(()=>config.validateReleaseEnvironment(prod,'customer'));
 config.validateReleaseEnvironment({...prod,MANILA_RELEASE_APPROVED:'true'},'customer');
});
test('release API must confirm correct environment, Stripe mode and checkout website',async()=>{
 const good={version:1,environment:'staging',paymentMode:'test',webOrigin:'https://staging.example.test'};
 validateRelease(good,'preview',good.webOrigin);
 for(const d of [{environment:'production'},{paymentMode:'live'},{webOrigin:'https://www.manilacafe.se'},{version:2}])assert.throws(()=>validateRelease({...good,...d},'preview',good.webOrigin));
 await verifyRelease('https://staging-api.example.test','preview',good.webOrigin,new AbortController().signal,async()=>new Response(JSON.stringify(good)));
});
