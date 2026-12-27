// Expose only environment labels and the public checkout origin, never keys.
export function releaseEnvironment(env=process.env){
 const environment=['staging','production'].includes(env.MANILA_DEPLOYMENT_ENV)?env.MANILA_DEPLOYMENT_ENV:'unconfigured';
 const key=env.STRIPE_SECRET_KEY||'';
 const paymentMode=/^(sk|rk)_test_/.test(key)?'test':/^(sk|rk)_live_/.test(key)?'live':'unconfigured';
 let webOrigin=null;
 try{const u=new URL(env.FRONTEND_URL||'');if(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==='/')webOrigin=u.origin;}catch{}
 return {version:1,environment,paymentMode,webOrigin};
}

// An explicitly labeled server must never start with the other environment's payment key.
export function assertReleaseEnvironment(env=process.env){
 if(!env.MANILA_DEPLOYMENT_ENV)return; // Existing deployment unchanged until explicitly configured.
 const data=releaseEnvironment(env);
 const expected=data.environment==='staging'?'test':data.environment==='production'?'live':null;
 const liveHosts=new Set(['manilacafe.se','www.manilacafe.se','admin.manilacafe.se','manilacafe-api.onrender.com']);
 if(!expected||expected!==data.paymentMode||!data.webOrigin||(data.environment==='staging'&&liveHosts.has(new URL(data.webOrigin).hostname)))throw Error('Fel deploymentmiljö, Stripe-läge eller webb-origin. Serverstart stoppad.');
}
