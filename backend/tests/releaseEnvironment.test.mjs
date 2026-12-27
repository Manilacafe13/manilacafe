import test from 'node:test';
import assert from 'node:assert/strict';
import {assertReleaseEnvironment,releaseEnvironment} from '../services/releaseEnvironment.js';
test('release metadata exposes only safe explicit labels, not secrets',()=>{
 const data=releaseEnvironment({MANILA_DEPLOYMENT_ENV:'staging',STRIPE_SECRET_KEY:'sk_test_example',FRONTEND_URL:'https://staging.example.test/'});
 assert.deepEqual(data,{version:1,environment:'staging',paymentMode:'test',webOrigin:'https://staging.example.test'});
 assert.deepEqual(releaseEnvironment({MANILA_DEPLOYMENT_ENV:'something',STRIPE_SECRET_KEY:'example',FRONTEND_URL:'http://test.example'}),{version:1,environment:'unconfigured',paymentMode:'unconfigured',webOrigin:null});
 assert.equal(releaseEnvironment({STRIPE_SECRET_KEY:'rk_live_example'}).paymentMode,'live');
});

test('labeled staging refuses live Stripe or the production website',()=>{
 const env={MANILA_DEPLOYMENT_ENV:'staging',STRIPE_SECRET_KEY:'sk_test_example',FRONTEND_URL:'https://staging.example.test'};
 assertReleaseEnvironment(env);assertReleaseEnvironment({});
 assert.throws(()=>assertReleaseEnvironment({...env,STRIPE_SECRET_KEY:'sk_live_example'}));
 assert.throws(()=>assertReleaseEnvironment({...env,FRONTEND_URL:'https://www.manilacafe.se'}));
 assert.throws(()=>assertReleaseEnvironment({...env,MANILA_DEPLOYMENT_ENV:'production'}));
});
