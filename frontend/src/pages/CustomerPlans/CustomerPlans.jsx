import React, {useContext,useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import axios from 'axios'
import {StoreContext} from '../../context/StoreContext'
import './CustomerPlans.css'
import { useLandingSeo } from '../../utils/useLandingSeo'

const planOptions=[
  {id:'weekly',title:'Varje vecka',description:'En återkommande beställning för din vardag.'},
  {id:'monthly',title:'Varje månad',description:'En tropisk stund att se fram emot.'}
]
const businessOptions=[
  ['office','Kontorsfika'],['events','Event & möten'],['recurring','Återkommande beställningar'],
  ['resale','Återförsäljning'],['vending','Caféautomater'],['other','Annat samarbete']
]
const initial={frequency:'weekly',selection:'mixed',fulfillment:'pickup',people:'1',businessType:'office',
  name:'',email:'',phone:'',company:'',city:'',notes:'',website:'',acknowledged:false}
const newId=()=>crypto.randomUUID()
export default function CustomerPlans({kind='business'}) {
  const {url}=useContext(StoreContext)
  const business=kind==='business'
  useLandingSeo(business?'business':'home')
  const [values,setValues]=useState({...initial,people:business?'':'1'})
  const [status,setStatus]=useState('idle')
  const [error,setError]=useState('')
  const requestId=useRef(null), pending=useRef(false), submitted=useRef(null)
  const heading=useRef(null)
  useEffect(()=>{window.scrollTo({top:0,left:0,behavior:'instant'});heading.current?.focus({preventScroll:true})},[])
  function update(event){
    const {name,type,value,checked}=event.target
    setValues(v=>({...v,[name]:type==='checkbox'?checked:value}))
    setError('')
  }
  async function submit(event){
    event.preventDefault()
    if(pending.current)return
    pending.current=true;setStatus('sending');setError('')
    const draft={...values,kind}
    const snapshot=JSON.stringify(draft)
    // Keep idempotency key on retry, but use a fresh one if the actual request changes.
    if(!requestId.current||submitted.current!==snapshot){requestId.current=newId();submitted.current=snapshot}
    try {
      const result=await axios.post(`${url}/api/customer-plans/inquiries`,{...draft,requestId:requestId.current},{timeout:20000})
      if(result.data?.success!==true)throw new Error('inquiry failed')
      setStatus('success')
    } catch(e) {
      setError(e.response?.data?.message || 'Vi kunde inte bekräfta att förfrågan skickades. Försök igen – samma förfrågan registreras inte två gånger.')
      setStatus('idle')
    } finally {pending.current=false}
  }
  const input=(name,label,opts={})=><label className="cp-field">{label}<input name={name} value={values[name]} onChange={update} {...opts}/></label>
  return <main className="cp-page">
    <Link to="/" className="cp-back">← Till menyn</Link>
    <div className="cp-hero">
      <div>
        <h1 ref={heading} tabIndex={-1}>{business?'Företag & event':'Vecko- & månadsplaner'}</h1>
        <p>{business?'Beställ filippinskt kontorsfika, desserter och mat till möten, företagsevent och arbetsplatser i Göteborg. Vi tar fram ett anpassat förslag efter era önskemål.':'Dina favoriter, varje vecka eller månad. Vi planerar en återkommande beställning som passar dig – utan att du behöver lägga samma order varje gång.'}</p>
        {business&&<a href="#offertforfragan" className="cp-hero-cta">Be om offert <span aria-hidden="true">→</span></a>}
      </div>
      <div className="cp-hero-aside"><strong>{business?'Göteborg, Partille & Kungsbacka':'Din rytm. Dina favoriter.'}</strong><span>{business?'Avhämtning i Västra Frölunda eller leverans enligt överenskommelse.':'Du godkänner pris och upplägg först.'}</span></div>
    </div>
    {business&&<section className="cp-services" aria-label="Våra företagslösningar">
      <article><h2>Kontorsfika &amp; möten</h2><p>Överraska kollegorna med filippinska desserter, drycker och fika till arbetsdagen eller nästa möte.</p></article>
      <article><h2>Event &amp; företagsbeställningar</h2><p>Mat och sötsaker till personalaktiviteter, kundträffar och andra tillfällen. Vi anpassar efter antal och tillgänglighet.</p></article>
      <article><h2>Återkommande samarbeten</h2><p>Fråga oss om regelbundna företagsleveranser, återförsäljning eller caféautomater.</p></article>
    </section>}
    {status==='success'?<section id="offertforfragan" className="cp-panel cp-success" role="status"><h2>Tack för din förfrågan!</h2><p>Vi återkommer till den e-postadress du angav med nästa steg. {business?'Ingen beställning är bindande innan ni godkänt vårt erbjudande.':'Ingen prenumeration har startat och inga pengar har dragits.'}</p><Link className="cp-primary" to="/">Fortsätt till menyn</Link></section>:
    <div className="cp-layout">
      <form id="offertforfragan" className="cp-panel cp-form" onSubmit={submit}>
        <h2>{business?'Offertförfrågan':'Välj ditt upplägg'}</h2>
        {business?<fieldset className="cp-fieldset"><legend>Vad är ni intresserade av?</legend><div className="cp-choice-grid">{businessOptions.map(([id,label])=><label key={id} className={'cp-choice'+(values.businessType===id?' chosen':'')}><input name="businessType" type="radio" value={id} checked={values.businessType===id} onChange={update}/><span>{label}</span></label>)}</div></fieldset>:
        <>
          <fieldset className="cp-fieldset"><legend>Hur ofta?</legend><div className="cp-choice-grid">{planOptions.map(p=><label key={p.id} className={'cp-choice'+(values.frequency===p.id?' chosen':'')}><input type="radio" name="frequency" value={p.id} checked={values.frequency===p.id} onChange={update}/><span><strong>{p.title}</strong><small>{p.description}</small></span></label>)}</div></fieldset>
          <div className="cp-fields"><label className="cp-field">Vad vill du ha?<select name="selection" value={values.selection} onChange={update}><option value="mixed">Mix av favoriter</option><option value="desserts">Desserter</option><option value="meals">Maträtter</option><option value="drinks">Drycker</option></select></label>
          <label className="cp-field">För hur många?<select name="people" value={values.people} onChange={update}><option value="1">1 person</option><option value="2">2 personer</option><option value="3-4">3–4 personer</option><option value="5+">5 eller fler</option></select></label></div>
          <fieldset className="cp-fieldset"><legend>Hur vill du få beställningen?</legend><div className="cp-choice-grid">{[['pickup','Avhämtning'],['delivery','Hemleverans']].map(([id,label])=><label className={'cp-choice'+(values.fulfillment===id?' chosen':'')} key={id}><input type="radio" name="fulfillment" value={id} checked={values.fulfillment===id} onChange={update}/><span>{label}</span></label>)}</div></fieldset>
          {values.fulfillment==='delivery'&&input('city','Leveransområde eller ort',{required:true,maxLength:100,placeholder:'T.ex. Västra Frölunda'})}
        </>}
        {business&&input('company','Företagsnamn',{required:true,maxLength:150,autoComplete:'organization'})}
        {business&&<div className="cp-fields">{input('city','Ort eller område (valfritt)',{maxLength:100})}{input('people','Antal personer / volym (valfritt)',{maxLength:80,placeholder:'T.ex. 20 personer'})}</div>}
        <label className="cp-field">{business?'Beskriv ert behov':'Önskemål (valfritt)'}<textarea name="notes" value={values.notes} onChange={update} rows={3} maxLength={1200} required={business} placeholder={business?'Vilket upplägg, antal eller datum har ni i åtanke?':'Favoriter, önskad dag eller ungefärlig mängd.'}/></label>
        <h3>Kontaktuppgifter</h3>
        <div className="cp-fields">{input('name','Namn',{required:true,maxLength:100,autoComplete:'name'})}{input('email','E-post',{type:'email',required:true,maxLength:254,autoComplete:'email'})}</div>
        {input('phone','Telefon (valfritt)',{type:'tel',maxLength:30,autoComplete:'tel'})}
        <div className="cp-trap" aria-hidden="true"><label>Webbplats<input name="website" value={values.website} onChange={update} tabIndex={-1} autoComplete="off"/></label></div>
        <label className="cp-consent"><input name="acknowledged" type="checkbox" required checked={values.acknowledged} onChange={update}/><span>Jag vill bli kontaktad om min förfrågan. Se vår <Link to="/integritet" target="_blank" rel="noopener noreferrer">integritetspolicy</Link>.</span></label>
        {error&&<p role="alert" className="cp-error">{error}</p>}
        <button type="submit" className="cp-primary" disabled={status==='sending'}>{status==='sending'?'Skickar…':business?'Skicka offertförfrågan':'Skicka intresseanmälan'}</button>
        <p className="cp-note">Ingen betalning, bindningstid eller automatisk beställning skapas nu.</p>
      </form>
      <aside className="cp-panel cp-explainer"><h2>Så går det till</h2><ol>
        <li><strong>{business?'Skicka era önskemål':'Välj vecka eller månad'}</strong><span>{business?'Välj typ av samarbete, volym och önskemål.':'Berätta vad du gillar och hur ofta.'}</span></li>
        <li><strong>Vi tar fram ett förslag</strong><span>Vi bekräftar innehåll, pris inklusive eventuella avgifter och tillgänglighet.</span></li>
        <li><strong>Du godkänner först</strong><span>{business?'Vi kommer överens om leverans och betalning.':'Vi kommer överens om beställningar och betalning innan planen börjar.'}</span></li>
      </ol><hr/><p>Vill du hellre beställa som vanligt? <Link to="/">Till vår meny</Link>.</p></aside>
    </div>}
    {business&&<section className="cp-panel cp-faq" aria-label="Vanliga frågor om företagsbeställningar">
      <h2>Vanliga frågor</h2>
      <details><summary>Var kan ni leverera företagsbeställningar?</summary><p>Vi utgår från Västra Frölunda och erbjuder avhämtning eller leverans i Göteborg, Partille och Kungsbacka, enligt överenskommelse.</p></details>
      <details><summary>Vad kostar kontorsfika eller mat till ett event?</summary><p>Priset beror på produkter, antal och leverans. Skicka en förfrågan så bekräftar vi pris och kapacitet innan ni bestämmer er.</p></details>
      <details><summary>Är offertförfrågan bindande?</summary><p>Nej. Ingen beställning eller betalning skapas när ni skickar formuläret.</p></details>
      <p>Nyfiken på våra produkter? <Link to="/">Se hela menyn</Link>.</p>
    </section>}
  </main>
}
