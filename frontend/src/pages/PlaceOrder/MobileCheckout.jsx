import React,{useContext,useEffect,useState} from 'react';
import {StoreContext} from '../../context/StoreContext';
import PlaceOrder from './PlaceOrder';
import axios from 'axios';

const validKey=key=>typeof key==='string'&&/^[A-Za-z0-9_-]{43}$/.test(key);
const stripeUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='checkout.stripe.com'&&!u.username&&!u.password&&!u.port?u.href:null;}catch{return null;}};
export default function MobileCheckout({initialKey,onLogin}){
  const store=useContext(StoreContext),[result,setResult]=useState(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    if(!validKey(initialKey)){setError('Öppna kassan från Manila Café-appen igen.');return;}
    const c=new AbortController();
    axios.post(store.url+'/api/mobile/checkout/cart',{webKey:initialKey},{signal:c.signal,timeout:15000})
      .then(({data})=>setResult(data)).catch(()=>{if(!c.signal.aborted)setError('Kassan kunde inte hämtas. Försök igen.');});
    return()=>c.abort();
  },[store.url,initialKey,attempt]);
  const cartItems=Object.fromEntries((result?.state==='ready'&&Array.isArray(result.items)?result.items:[]).map(x=>[x.itemId,x.quantity]));
  return <main className="app" style={{maxWidth:1000,margin:'0 auto',padding:'20px 10px'}}>
    <header style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,marginBottom:20}}>
      <div><h1 style={{color:'#7040a0',fontSize:24}}>Manila Café</h1><p>Mobilkassa</p></div>
      {!store.token&&result?.state==='ready'&&<button type="button" onClick={onLogin}>Logga in</button>}
    </header>
    {error?<><p role="alert">{error}</p>{validKey(initialKey)&&<button onClick={()=>{setError('');setAttempt(x=>x+1);}}>Försök igen</button>}</>:!result?<p>Hämtar din varukorg…</p>:result.state==='ready'?
      <StoreContext.Provider value={{...store,cartItems,customizedCartItems:{},getCustomizedCartEntries:()=>[],manilaSolo:null,getManilaSoloOrderPayload:()=>null}}>
        <PlaceOrder mobileCheckoutKey={initialKey}/>
      </StoreContext.Provider>:<>
        <h2>{result.state==='paid'?'Betalningen är mottagen':result.state==='pending'?'Betalning påbörjad':'Kassan är inte längre aktiv'}</h2>
        <p>Återgå till appen för aktuell orderstatus.</p>
        {result.state==='pending'&&stripeUrl(result.sessionUrl)&&<p><a href={stripeUrl(result.sessionUrl)}>Fortsätt till betalningen</a></p>}
        <p><a href="manilacafe://track">Öppna Manila Café-appen</a></p>
      </>}
  </main>;
}
