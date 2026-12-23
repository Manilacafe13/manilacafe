import { useContext, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { StoreContext } from '../../context/StoreContext'
import { menuPrice } from '../../utils/menuPricing'
import './Rewards.css'
import { useLandingSeo } from '../../utils/useLandingSeo'
const sek=v=>Number(v).toLocaleString('sv-SE',{maximumFractionDigits:2})
export default function Rewards({onLogin}) {
  useLandingSeo('loyalty')
  const {token,url,food_list=[],vatRate=.06}=useContext(StoreContext)
  const [state,setState]=useState(null), [error,setError]=useState(''), [retry,setRetry]=useState(0)
  const heading=useRef(null)
  useEffect(()=>{window.scrollTo({top:0,left:0,behavior:'instant'});heading.current?.focus({preventScroll:true})},[])
  useEffect(()=>{
    const controller=new AbortController()
    setState(null);setError('')
    axios.get(`${url}/api/loyalty/${token?'me':'public'}`,{...(token?{headers:{token}}:{}),signal:controller.signal,timeout:12000})
      .then(r=>{if(!controller.signal.aborted){if(r.data?.success===true)setState(r.data);else setError('Kunde inte ladda lojalitetsprogrammet. Försök igen.')}})
      .catch(()=>{if(!controller.signal.aborted)setError('Kunde inte ladda lojalitetsprogrammet. Försök igen.')})
    return ()=>controller.abort()
  },[token,url,retry])
  const progress=(state?.count||0)%10
  const productNames=ids=>(ids||[]).map(id=>food_list.find(p=>String(p._id)===String(id))?.name).filter(Boolean).join(', ')
  return <main className="mr-page">
    <Link className="mr-back" to="/">← Till menyn</Link>
    <header className="mr-hero"><h1 tabIndex={-1} ref={heading}>Lojalitetsprogram</h1><p>Ditt digitala stämpelkort hos Manila Café. När programmet är aktivt kan kvalificerade beställningar låsa upp utvalda belöningar.</p></header>
    <section className="mr-panel mr-intro">
      <h2>Så blir du stammis</h2>
      <ol className="mr-steps"><li><strong>Skapa ett konto</strong><span>Ditt digitala stämpelkort hör till ditt kundkonto.</span></li><li><strong>Beställ dina favoriter</strong><span>När programmet är aktivt ger en betald och slutförd kvalificerad beställning en stämpel.</span></li><li><strong>Lås upp belöningar</strong><span>Vid 5 och 10 stämplar kan utvalda produkter bli dina belöningar.</span></li></ol>
    </section>
    {error?<section className="mr-panel" role="alert"><p>{error}</p><button className="mr-button" onClick={()=>setRetry(r=>r+1)}>Försök igen</button></section>:!state?<p className="mr-panel" role="status">Laddar lojalitetsprogrammet…</p>:<>
      {!state.enabled&&<p className="mr-panel" role="status">Lojalitetsprogrammet är inte aktivt just nu. Du kan inte samla nya stämplar eller använda belöningar medan programmet är pausat. {token?'Tidigare intjänade belöningar finns kvar.':'Välkommen att beställa som vanligt.'}</p>}
      {state.enabled&&!token&&<section className="mr-panel"><h2>Bli stammis</h2><p>Logga in eller skapa ett kostnadsfritt kundkonto för att samla stämplar när du beställer.</p><button className="mr-button" type="button" onClick={onLogin}>Logga in / skapa konto</button></section>}
      {token&&<section className="mr-panel"><div className="mr-card-heading"><h2>Ditt stämpelkort</h2><strong>{progress} av 10</strong></div><p>{state.count||0} intjänade stämplar totalt</p>
        <div className="mr-stamps" aria-label={`${progress} av 10 stämplar`}>{Array.from({length:10},(_,i)=><div key={i} className={'mr-stamp'+(i<progress?' filled':'')}><span>{i<progress?'✓':i+1}</span><small>{i===4?'Belöning 1':i===9?'Belöning 2':' '}</small></div>)}</div>
        {state.enabled&&<p>{progress<5?5-progress:10-progress} kvalificerade beställningar kvar till nästa belöning.</p>}
        {state.enabled&&<p>En stämpel registreras när din betalda beställning hämtats eller levererats.</p>}
      </section>}
      <section className="mr-panel"><h2>{state.enabled?'Belöningar och villkor':'Planerade belöningar och villkor'}</h2>{!state.enabled&&<p>Villkoren visas som förhandsinformation och kan ändras innan programmet aktiveras.</p>}<div className="mr-levels"><article><strong>5 stämplar</strong><span>En utvald produkt, upp till {sek(state.firstCapOre/100)} kr</span>{productNames(state.firstProducts)&&<small>{productNames(state.firstProducts)}</small>}</article><article><strong>10 stämplar</strong><span>En utvald produkt, upp till {sek(state.secondCapOre/100)} kr</span>{productNames(state.secondProducts)&&<small>{productNames(state.secondProducts)}</small>}</article></div><p>När programmet är aktivt får du en stämpel per betald och slutförd beställning på minst {sek(state.minimumOre/100)} kr i produktvärde efter rabatter. Leveransavgift räknas inte. En belöning per beställning; kan inte kombineras med rabattkod eller Manila Solo. Lägg en kvalificerad produkt i varukorgen och välj belöningen i kassan. Återbetalda köp räknas inte.</p></section>
      {token&&<section className="mr-panel"><h2>Dina belöningar</h2>{!state.rewards?.length?<p>Inga upplåsta belöningar ännu.</p>:state.rewards.map(r=>{
        const products=r.productIds.map(id=>food_list.find(p=>String(p._id)===String(id))).filter(p=>p&&Number(menuPrice(p,vatRate))>0&&Math.round(Number(menuPrice(p,vatRate))*100)<=r.capOre)
        return <article key={r.id} className="mr-reward"><strong>{r.milestone%10===0?'Belöning – nivå 2':'Belöning – nivå 1'}</strong><p>Värde upp till {sek(r.capOre/100)} kr · {r.state==='reserved'?'Reserverad i en pågående betalning':'Tillgänglig'}</p><small>{products.length?products.map(p=>p.name).join(', '):'Inga valbara produkter hittades just nu. Kontakta oss vid frågor.'}</small></article>
      })}{state.enabled&&<Link className="mr-button" to="/">Till menyn</Link>}</section>}
    </>}
    <section className="mr-panel mr-menu-cta"><h2>Hitta dina favoriter</h2><p>Upptäck våra filippinska desserter, maträtter och drycker i Göteborg.</p><Link className="mr-button" to="/">Till menyn</Link></section>
  </main>
}
