import React,{useContext,useEffect,useState} from 'react'
import {StoreContext} from '../../context/StoreContext'
import './TrackOrder.css'

const codePattern=/^v1\.[a-f0-9]{24}\.\d{10}\.[A-Za-z0-9_-]{43}$/
const extract=value=>{let code=value.trim();try{const u=new URL(code);if(u.pathname==='/sparning')code=u.hash.slice(1)}catch{}return codePattern.test(code)?code:''}
function progress(order){
  const pickup=order.method==='pickup'
  const steps=['Mottagen','Förbereds',pickup?'Redo att hämtas':'På väg',pickup?'Upphämtad':'Levererad']
  const active=order.status==='Förbereds'?1:['Redo för upphämtning','På väg'].includes(order.status)?2:['Upphämtad','Levererad'].includes(order.status)?3:0
  return {steps,active}
}
export default function TrackOrder({initialCode=''}) {
  const {url}=useContext(StoreContext)
  const [input,setInput]=useState('')
  const [code,setCode]=useState(extract(initialCode))
  const [order,setOrder]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(Boolean(initialCode))
  const [refresh,setRefresh]=useState(0)
  useEffect(()=>{
    if(!code)return
    let mounted=true,controller=null,timer=null
    const load=async()=>{
      controller?.abort()
      controller=new AbortController()
      const current=controller
      const timeout=setTimeout(()=>current.abort(),12000)
      try{
        const r=await fetch(url+'/api/order/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code}),cache:'no-store',signal:current.signal})
        const data=await r.json()
        if(!mounted||current.signal.aborted)return
        if(!r.ok||!data.success||!data.data)throw Error(data.message||'Kunde inte hämta orderstatus.')
        setOrder(data.data);setError('');setBusy(false)
        if(!data.data.terminal)timer=setTimeout(load,15000)
      }catch{if(mounted){setError('Kunde inte hämta status. Kontrollera länken eller försök igen.');setBusy(false)}}
      finally{clearTimeout(timeout)}
    }
    void load()
    return()=>{mounted=false;controller?.abort();clearTimeout(timer)}
  },[code,url,refresh])
  const submit=e=>{e.preventDefault();const next=extract(input);if(!next){setError('Använd den privata spårningslänken från orderbekräftelsen.');return}setOrder(null);setBusy(true);setError('');setCode(next);setRefresh(v=>v+1);setInput('')}
  const path=order?progress(order):null
  return <main className="mc-track">
    <div className="mc-track-brand">MANILA CAFÉ</div>
    <h1>Följ din beställning</h1>
    <p>Aktuell orderstatus direkt från köket.</p>
    {!code&&<form className="mc-track-panel" onSubmit={submit}><label htmlFor="mc-track-code">Din privata spårningslänk</label><input id="mc-track-code" type="password" autoComplete="off" autoCapitalize="none" value={input} onChange={e=>setInput(e.target.value)} placeholder="Klistra in länken från orderbekräftelsen" required/><button type="submit">Visa beställning</button></form>}
    {busy&&<p role="status">Hämtar beställningen…</p>}
    {error&&<div className="mc-track-panel" role="alert">{error}{code&&<button onClick={()=>{setBusy(true);setRefresh(v=>v+1)}}>Försök igen</button>}</div>}
    {order&&<div className="mc-track-panel">
      <small>Order #{order.reference} · {order.method==='pickup'?'Avhämtning':'Hemleverans'}</small>
      <h2 aria-live="polite">{order.status==='Redo för upphämtning'?'Din beställning är klar!':order.status==='På väg'?'Din beställning är på väg!':order.status}</h2>
      {order.status==='Betalning mottagen - lagerkontroll krävs'&&<p>Vi behöver kontrollera lagret innan vi kan bekräfta att allt är redo. Vi kontaktar dig vid behov.</p>}
      {order.status!=='Avbruten'&&<>
       <div className="mc-track-time"><small>Bokad {order.method==='pickup'?'avhämtning':'leverans'}</small><strong>{order.date} · {order.time}</strong>{order.pickupAddress&&<><p>{order.pickupAddress}</p><a target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(order.pickupAddress)}>Öppna vägbeskrivning</a></>}{order.method==='pickup'&&!order.terminal&&<p>{order.status==='Redo för upphämtning'?'Din beställning är färdigpackad. Hämta på avtalad tid.':'Hämta på din bokade tid. Vi meddelar dig när den är klar.'}</p>}</div><ol className="mc-track-steps">{path.steps.map((step,i)=><li key={step} data-state={i<path.active?'done':i===path.active?'current':'pending'}><span>{i<path.active?'✓':i+1}</span>{step}{i===path.active&&<small>Aktuell status</small>}</li>)}</ol></>}
      <p className="mc-track-muted">{order.terminal?'Beställningen är avslutad.':error?'Statusen kan vara inaktuell.':'Statusen uppdateras automatiskt var 15:e sekund.'}</p>
      <a href={'tel:'+order.contactPhone.replace(/[^\d+]/g,'')}>Kontakta Manila Café</a>
      {!order.terminal&&<button onClick={()=>setRefresh(v=>v+1)}>Uppdatera status</button>}
    </div>}
    {code&&<button className="mc-track-secondary" onClick={()=>{setCode('');setInput('');setOrder(null);setError('');setBusy(false)}}>Stäng beställning</button>}
    <a className="mc-track-home" href="/">Till Manila Café</a>
  </main>
}
