const productionHosts=new Set(['manilacafe-api.onrender.com','manilacafe.se','www.manilacafe.se','admin.manilacafe.se']);
function origin(value,label){
 let u;
 try{u=new URL(value);}catch{throw Error(label+' måste vara en uttrycklig HTTPS-adress.');}
 if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||u.port)throw Error(label+' måste vara en HTTPS-origin utan sökväg.');
 return u;
}
function validateReleaseEnvironment(env,kind){
 const profile=env.EAS_BUILD_PROFILE;
 const channel=env.EXPO_PUBLIC_MANILA_RELEASE_CHANNEL;
 // Local development keeps its existing demo/read-only behavior.
 if(!channel&&!profile)return;
 if(profile&&!['preview','production'].includes(profile))throw Error('Okänd EAS-profil.');
 if(!['preview','production'].includes(channel)||(profile&&profile!==channel))throw Error('EAS-profil och release-kanal måste matcha.');
 if(env.EXPO_PUBLIC_MANILA_DEMO==='true')throw Error('Release får inte använda demoläge.');
 const api=origin(kind==='admin'?env.EXPO_PUBLIC_MANILA_ADMIN_API_URL:env.EXPO_PUBLIC_MANILA_API_URL,'API');
 const web=kind==='customer'?origin(env.EXPO_PUBLIC_MANILA_CHECKOUT_WEB_URL,'Kassans webbplats'):null;
 if(channel==='preview'&&(productionHosts.has(api.hostname)||(web&&productionHosts.has(web.hostname))))throw Error('Preview får inte använda Manila Cafés produktionsadresser.');
 if(channel==='production'&&env.MANILA_RELEASE_APPROVED!=='true')throw Error('Produktionsbygget kräver uttryckligt releasegodkännande.');
}
module.exports={validateReleaseEnvironment};
