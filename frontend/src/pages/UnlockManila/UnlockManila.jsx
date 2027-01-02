import React,{useCallback,useContext,useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import axios from 'axios'
import {StoreContext} from '../../context/StoreContext'
import {useLandingSeo} from '../../utils/useLandingSeo'
import './UnlockManila.css'

const emptyTip={area:'',place:'',notes:'',website:''}
export default function UnlockManila({onLogin}){
  useLandingSeo('unlock')
  const {url,token}=useContext(StoreContext)
  const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('')
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('')
  const [tip,setTip]=useState(emptyTip),[tipStatus,setTipStatus]=useState(''),[tipError,setTipError]=useState('')
  const voteRevision=useRef(0),pending=useRef(false),tipPending=useRef(false),tipRequest=useRef(null)
  const headers=token?{token}:{}
  const refresh=useCallback(async(signal,background=false)=>{
    const revision=voteRevision.current
    if(!background){setLoading(true);setError('');setData(null)}
    try{
      const {data:result}=await axios.get(url+'/api/unlock-manila/areas',{headers:token?{token}:{},signal,timeout:10000})
      if(!result?.success)throw new Error('Invalid response')
      if(!signal?.aborted&&revision===voteRevision.current&&!pending.current)setData(result)
    }catch(e){if(!signal?.aborted&&!background)setError(e.response?.data?.message||'Vi kunde inte hämta omröstningen. Försök igen.')}
    finally{if(!signal?.aborted&&!background)setLoading(false)}
  },[url,token])
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'})},[])
  useEffect(()=>{
    const controller=new AbortController()
    refresh(controller.signal)
    const timer=setInterval(()=>{if(!pending.current&&document.visibilityState==='visible')refresh(controller.signal,true)},30000)
    setMessage('')
    return ()=>{controller.abort();clearInterval(timer)}
  },[refresh])
  const vote=async(area)=>{
    if(!token){onLogin();return}
    if(pending.current)return
    voteRevision.current++;pending.current=true;setBusy(true);setMessage('');setError('')
    try{
      const response=area?await axios.post(url+'/api/unlock-manila/vote',{area},{headers,timeout:10000}):
        await axios.delete(url+'/api/unlock-manila/vote',{headers,timeout:10000})
      if(!response.data?.success)throw new Error('Vote failed')
      setData(response.data)
      setMessage(area?'Tack! Din röst är registrerad.':'Din röst är borttagen.')
    }catch(e){setError(e.response?.data?.message||'Rösten kunde inte bekräftas. Ladda om och försök igen.')}
    finally{voteRevision.current++;pending.current=false;setBusy(false)}
  }
  const updateTip=e=>{
    setTip(v=>({...v,[e.target.name]:e.target.value}));setTipError('');setTipStatus('')
    tipRequest.current=null
  }
  const sendTip=async e=>{
    e.preventDefault()
    if(!token){onLogin();return}
    if(tipPending.current)return
    tipPending.current=true;setTipStatus('sending');setTipError('')
    try{
      if(!tipRequest.current)tipRequest.current=crypto.randomUUID()
      const response=await axios.post(url+'/api/unlock-manila/tips',{...tip,requestId:tipRequest.current},{headers,timeout:10000})
      if(!response.data?.success)throw new Error('Tip failed')
      setTipStatus('sent');setTip(emptyTip);tipRequest.current=null
    }catch(e){setTipError(e.response?.data?.message||'Tipset kunde inte bekräftas. Försök igen.');setTipStatus('')}
    finally{tipPending.current=false}
  }
  const areas=data?.areas||[]
  const total=areas.reduce((sum,a)=>sum+a.count,0)
  return <main className="unlock-page">
    <Link className="unlock-back" to="/">← Till menyn</Link>
    <section className="unlock-hero">
      <div>
        <p className="unlock-eyebrow">Unlock Manila</p>
        <h1>Manila Café,<br/>närmare dig.</h1>
        <p>Var vill du kunna köpa dina favoriter nästa gång? Rösta på ditt område och hjälp oss välja plats för framtida försäljningspunkter och lokala dessertlanseringar.</p>
        <a className="unlock-hero-button" href="#rosta">Rösta på ditt område →</a>
      </div>
      <div className="unlock-hero-image" aria-hidden="true"/>
    </section>
    <section className="unlock-poll" id="rosta">
      <div className="unlock-section-head">
        <div><h2>Vilket område står på tur?</h2><p>En röst per kundkonto. Du kan ändra eller ta bort din röst när du vill.</p></div>
        {data&&<div className="unlock-total"><strong>{total.toLocaleString('sv-SE')}</strong><span>registrerade röster</span></div>}
      </div>
      {loading&&<p role="status">Hämtar aktuella röster…</p>}
      {error&&<div className="unlock-error" role="alert">{error} <button type="button" onClick={()=>refresh()} disabled={busy}>Hämta igen</button></div>}
      {data&&<>
        {areas.length>0&&<p className="unlock-goal">Vårt första intressemål är {areas[0].goal} röster per område. Det hjälper oss prioritera nästa test – en etablering är inte garanterad.</p>}
        <div className="unlock-areas">{areas.map(a=>{
          const selected=data.myArea===a.id
          return <article className={'unlock-area'+(selected?' unlock-selected':'')} key={a.id}>
            <div className="unlock-area-title"><h3>{a.name}</h3><span>{a.count.toLocaleString('sv-SE')} / {a.goal}</span></div>
            <progress max={a.goal} value={Math.min(a.count,a.goal)} aria-label={'Intressemål för '+a.name}/>
            {a.count>=a.goal&&<p className="unlock-reached">Intressemål uppnått</p>}
            <button type="button" className={selected?'unlock-chosen':'unlock-vote'} disabled={busy||selected||loading} onClick={()=>vote(a.id)}>{selected?'Din röst ✓':data.myArea?'Flytta min röst hit':'Rösta här'}</button>
          </article>
        })}</div>
        {data.myArea&&<button className="unlock-text-button" type="button" disabled={busy} onClick={()=>vote(null)}>Ta bort min röst</button>}
        {!token&&<p className="unlock-login-note">Du kan se resultatet utan konto. <button className="unlock-text-button" type="button" onClick={onLogin}>Logga in eller skapa konto</button> för att rösta.</p>}
      </>}
      <p className="unlock-feedback" role="status">{message}</p>
    </section>
    <section className="unlock-next" aria-label="Vad händer härnäst?">
      <h2>Från röst till verklighet</h2>
      <div><article><h3>Ni väljer</h3><p>Vi ser var intresset finns genom riktiga röster.</p></article><article><h3>Vi testar</h3><p>Vi undersöker ytor och möjliga lokala dessertlanseringar.</p></article><article><h3>Vi återkommer</h3><p>Följ våra kanaler för bekräftade datum och platser.</p></article></div>
    </section>
    <section className="unlock-tip" id="tipsa">
      <div><h2>Vet du en perfekt plats?</h2><p>Tipsa om en offentlig entré, ledig kommersiell yta eller en annan plats där kunder enkelt kan nå oss. Vi undersöker tipset utan att publicera det.</p>
      <p>Har du själv en yta eller vill samarbeta med oss? <Link to="/foretag?typ=vending#offertforfragan">Erbjud en plats via Manila Business →</Link></p></div>
      <form className="unlock-tip-form" onSubmit={sendTip}>
        <label>Område<select required name="area" value={tip.area} onChange={updateTip} disabled={tipStatus==='sending'}><option value="">Välj område</option>{areas.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label>Platsens namn eller offentlig adress<input required name="place" value={tip.place} onChange={updateTip} maxLength={140} placeholder="T.ex. en lokal nära hållplatsen" disabled={tipStatus==='sending'}/></label>
        <label>Varför passar platsen? (valfritt)<textarea name="notes" value={tip.notes} onChange={updateTip} rows={3} maxLength={350} disabled={tipStatus==='sending'}/></label>
        <div className="unlock-trap" aria-hidden="true"><label>Webbplats<input name="website" value={tip.website} onChange={updateTip} tabIndex={-1} autoComplete="off"/></label></div>
        <small>Ange inte privatpersoners adresser eller kontaktuppgifter. Läs vår <Link to="/integritet">integritetspolicy</Link>.</small>
        {tipError&&<p role="alert" className="unlock-error">{tipError}</p>}
        {tipStatus==='sent'&&<p role="status" className="unlock-feedback">Tack! Vi har tagit emot ditt platstips.</p>}
        <button type={token?'submit':'button'} onClick={token?undefined:onLogin} className="unlock-vote" disabled={tipStatus==='sending'||!data}>{tipStatus==='sending'?'Skickar…':token?'Skicka platstips':'Logga in för att tipsa'}</button>
      </form>
    </section>
  </main>
}

