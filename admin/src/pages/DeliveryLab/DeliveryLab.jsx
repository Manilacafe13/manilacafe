import React, { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { projectPaidOrders, recentOrders, summarize, thresholdImpact, tripScenario } from './deliveryAnalysis.mjs'
import './DeliveryLab.css'

const currency = new Intl.NumberFormat('sv-SE', { style:'currency', currency:'SEK', maximumFractionDigits:0 })
const money = v => v == null ? '—' : currency.format(v)
const pct = v => v == null ? '—' : Math.round(v)+' %'
const thresholds = [99,149,199,249,299,349,399,499,599]
const defaults = {productGross:199,feeGross:0,km:6,minutes:18,costPerKm:2.25,hourly:180,margin:30,vat:6,target:20}
const routeFields = [
 ['productGross','Produktvärde inkl. moms (kr)',0,100000,.01],
 ['feeGross','Leveransavgifter inkl. moms (kr)',0,10000,.01],
 ['km','Hela rundan, inklusive retur (km)',0,1000,.1],
 ['minutes','Total tid inkl. överlämning (min)',0,1440,1],
 ['costPerKm','Bilkostnad (kr/km)',0,100,.01],
 ['hourly','Värde på arbetstid (kr/tim)',0,10000,1],
 ['margin','Antaget täckningsbidrag på netto (%)',0,100,1],
 ['vat','Antagen moms för modellen (%)',0,100,1],
 ['target','Önskat bidrag efter körning (kr)',0,10000,1]
]

export default function DeliveryLab({url}) {
 const [data,setData] = useState(null)
 const [error,setError] = useState('')
 const [loading,setLoading] = useState(true)
 const [refresh,setRefresh] = useState(0)
 const [days,setDays] = useState(30)
 const [area,setArea] = useState('all')
 const [input,setInput] = useState(defaults)
 useEffect(()=>{
   let active=true
   const controller=new AbortController()
   setLoading(true);setError('');setData(null)
   const token=localStorage.getItem('token')
   if (!token || !url) {
     setError('Logga in som administratör och kontrollera backend-adressen.');setLoading(false)
     return ()=>controller.abort()
   }
   axios.get(url.replace(/\/+$/,'')+'/api/order/list',{headers:{token,Authorization:'Bearer '+token},signal:controller.signal})
     .then(res=>{
       if(res.data?.success!==true)throw new Error('Beställningshistoriken kunde inte hämtas.')
       if(active)setData(projectPaidOrders(res.data.data))
     })
     .catch(()=>{if(active)setError('Beställningshistoriken kunde inte hämtas. Försök igen.')})
     .finally(()=>{if(active)setLoading(false)})
   return ()=>{active=false;controller.abort()}
 },[url,refresh])
 const observed=useMemo(()=>data?recentOrders(data.orders,days):[],[data,days])
 const delivery=observed.filter(o=>o.method==='delivery')
 const pickup=observed.filter(o=>o.method==='pickup')
 const subset=area==='all'?delivery:delivery.filter(o=>o.area===area)
 const hist=summarize(subset)
 const route=tripScenario(Object.fromEntries(routeFields.map(([key])=>[key,input[key]===''?NaN:Number(input[key])])))
 return (
  <main className="delivery-lab">
   <header className="delivery-lab-header">
    <div><h1>Leveransanalys</h1><p>Testa ordergränser på betalda beställningar och räkna på en leveransrunda.</p></div>
    <strong className="delivery-lab-mode">Endast analys – påverkar inte kassan</strong>
   </header>
   <section className="delivery-lab-panel" aria-labelledby="delivery-history">
    <div className="delivery-lab-heading"><h2 id="delivery-history">Tidigare beställningar</h2><button type="button" disabled={loading} onClick={()=>setRefresh(n=>n+1)}>Uppdatera</button></div>
    {loading?<p role="status">Hämtar betalda beställningar…</p>:error?<p role="alert">{error}</p>:data&&<>
     <div className="delivery-lab-controls">
      <label>Period<select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={30}>Senaste 30 dagar</option><option value={60}>Senaste 60 dagar</option><option value={90}>Senaste 90 dagar</option><option value={0}>All historik</option></select></label>
      <label>Leveransområde (historisk postnummergrupp)<select value={area} onChange={e=>setArea(e.target.value)}><option value="all">Alla hemleveranser</option><option value="localProxy">421 – ungefärligt närområde</option><option value="outsideProxy">Övriga postnummer</option><option value="unknown">Okänt postnummer</option></select></label>
     </div>
     <div className="delivery-lab-stats">
      <div><small>Hemleveranser ({area==='all'?'alla':'vald grupp'})</small><strong>{hist.count}</strong></div>
      <div><small>Median produktvärde</small><strong>{money(hist.median)}</strong></div>
      <div><small>Leveranser utan avgift</small><strong>{hist.free}</strong></div>
      <div><small>Avhämtningar (hela perioden)</small><strong>{pickup.length}</strong></div>
     </div>
     <p className="delivery-lab-note">Betalda, ej avbrutna order; produktvärdet är efter rabatt, exklusive leveransavgift. Postnummer 421 är INTE den nya 3 km-zonen. Ingen verklig körsträcka finns sparad i tidigare ordrar. Avstämning mot återbetalningar i Stripe krävs för bokföringsresultat.</p>
     {!!(data.excluded||data.duplicates)&&<p role="status">{data.excluded} betalda rader med ofullständiga belopp/datum och {data.duplicates} dubbletter uteslutna (hela orderhistoriken).</p>}
     <h3>Hur många hade nått en ny ordergräns?</h3>
     <div className="delivery-lab-table-scroll"><table><thead><tr><th>Ordergräns</th><th>Nådde gränsen</th><th>Under gränsen</th><th>Medianbelopp som saknades</th></tr></thead><tbody>
       {thresholds.map(min=>{const r=thresholdImpact(subset,min);return <tr key={min}><th scope="row">{money(min)}</th><td>{r.eligible} av {r.count} ({pct(r.eligiblePct)})</td><td>{r.below}</td><td>{money(r.medianGap)}</td></tr>})}
     </tbody></table></div>
     <p className="delivery-lab-note">Visar tidigare köpbeteende, inte prognos för hur många som skulle avstå eller lägga till produkter. Inga kundadresser visas eller skickas till karttjänst.</p>
    </>}
   </section>
   <section className="delivery-lab-panel" aria-labelledby="delivery-calculation">
    <h2 id="delivery-calculation">Räkna på en körning</h2>
    <p>Exempelvärden, inte uppmätta produktmarginaler eller körkostnader. Fyll i totalen för en ensam leverans eller hela en samordnad runda.</p>
    <div className="delivery-lab-fields">{routeFields.map(([key,label,min,max,step])=>
      <label key={key}>{label}<input type="number" min={min} max={max} step={step} value={input[key]} onChange={e=>{
        const value=e.target.value
        if(value==='' || (Number.isFinite(Number(value))&&Number(value)>=min&&Number(value)<=max))setInput(prev=>({...prev,[key]:value}))
      }}/></label>
    )}</div>
    {route?<div className="delivery-lab-stats" aria-live="polite">
       <div><small>Beräknad körkostnad</small><strong>{money(route.tripCost)}</strong></div>
       <div><small>Bidrag efter körning (scenario)</small><strong className={route.contribution<0?'negative':'positive'}>{money(route.contribution)}</strong></div>
       <div><small>Produktvärde för önskat bidrag</small><strong>{money(route.productNeeded)}</strong></div>
       <div><small>Avgift för önskat bidrag vid valt produktvärde</small><strong>{money(route.feeNeeded)}</strong></div>
     </div>:<p role="status">Fyll i giltiga värden för att beräkna rundan.</p>}
    <p className="delivery-lab-note">Modellen antar angiven marginal efter produktkostnader och rörliga betalningskostnader, före leverans. Det är inte nettovinst. Antagandet om samma momsfaktor för produkt och avgift är justerbart för kalkylen; verifiera mot bokföringen innan prissättning.</p>
    <button type="button" onClick={()=>setInput({...defaults})}>Återställ exempel</button>
   </section>
  </main>
 )
}
