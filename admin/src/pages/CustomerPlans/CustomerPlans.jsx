import React,{useCallback,useEffect,useState} from 'react'
import axios from 'axios'
import './CustomerPlans.css'

const statusNames={new:'Ny',contacted:'Kontaktad',offered:'Offert skickad',accepted:'Accepterad',closed:'Avslutad'}
const kindNames={subscription:'Privat plan',business:'Företag'}
const labels={weekly:'Varje vecka',monthly:'Varje månad',desserts:'Desserter',meals:'Maträtter',drinks:'Drycker',mixed:'Mix',pickup:'Avhämtning',delivery:'Leverans',office:'Kontorsfika',events:'Event & möten',recurring:'Återkommande',resale:'Återförsäljning',vending:'Caféautomat',other:'Övrigt'}
const header=()=>({Authorization:`Bearer ${localStorage.getItem('token')}`})
const date=v=>new Date(v).toLocaleString('sv-SE',{dateStyle:'short',timeStyle:'short'})
function RequestCard({item,onSave,busy}){
  const [status,setStatus]=useState(item.status)
  const [offer,setOffer]=useState(item.offer||'')
  const [editing,setEditing]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{setStatus(item.status);setOffer(item.offer||'')},[item.updatedAt,item.status,item.offer])
  const sendLink='mailto:'+encodeURIComponent(item.email)+'?subject='+encodeURIComponent('Din förfrågan hos Manila Café')+'&body='+encodeURIComponent(`Hej ${item.name},\n\n${offer||'Tack för din förfrågan! Vi återkommer gärna med ett upplägg.'}\n\nVänliga hälsningar,\nManila Café`)
  async function save(e){
    e.preventDefault();setError('')
    if(['offered','accepted'].includes(status)&&!offer.trim()){setError('Skriv det godkända eller skickade prisförslaget först.');return}
    try{await onSave(item,{status,offer,expectedUpdatedAt:item.updatedAt});setEditing(false)}catch(e){setError(e.response?.data?.message||'Kunde inte spara. Försök igen.')}
  }
  return <article className="cpa-card">
    <div className="cpa-card-head"><div><p>{kindNames[item.kind]} · {date(item.createdAt)}</p><h2>{item.company||item.name}</h2><span>{item.kind==='subscription'?[labels[item.frequency],labels[item.selection],labels[item.fulfillment]].filter(Boolean).join(' · '):labels[item.businessType]}</span></div><span className={'cpa-status cpa-status-'+item.status}>{statusNames[item.status]}</span></div>
    <dl className="cpa-details">
      {item.company&&<div><dt>Kontakt</dt><dd>{item.name}</dd></div>}
      <div><dt>E-post</dt><dd><a href={'mailto:'+encodeURIComponent(item.email)}>{item.email}</a></dd></div>
      {item.phone&&<div><dt>Telefon</dt><dd><a href={'tel:'+item.phone.replace(/[^+0-9]/g,'')}>{item.phone}</a></dd></div>}
      {item.city&&<div><dt>Område</dt><dd>{item.city}</dd></div>}
      {item.people&&<div><dt>Antal/volym</dt><dd>{item.people}</dd></div>}
    </dl>
    {item.notes&&<div className="cpa-notes"><strong>Önskemål</strong><p>{item.notes}</p></div>}
    {!editing&&item.offer&&<div className="cpa-notes"><strong>Sparat prisförslag</strong><p>{item.offer}</p></div>}
    <div className="cpa-card-actions"><button type="button" className="cpa-button" onClick={()=>setEditing(v=>!v)}>{editing?'Stäng':'Hantera förfrågan'}</button><a className="cpa-link" href={sendLink}>Öppna mejlutkast</a></div>
    {editing&&<form className="cpa-editor" onSubmit={save}>
      <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}>{Object.entries(statusNames).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
      <label>Prisförslag / överenskommelse<textarea value={offer} onChange={e=>setOffer(e.target.value)} maxLength={1800} rows={5} placeholder="Innehåll och mängd per period, pris inklusive moms, eventuella leveransavgifter, startdatum, betalning och villkor för ändring eller avbokning."/></label>
      <p className="cpa-help">Spara här och kontakta kunden via mejl. Markera accepterad först när kunden faktiskt har godkänt. Betalning hanteras separat via ordinarie beställning eller överenskommen betalning – statusen debiterar inte kunden.</p>
      {error&&<p role="alert" className="cpa-error">{error}</p>}
      <button type="submit" className="cpa-button" disabled={busy}>{busy?'Sparar…':'Spara ändringar'}</button>
    </form>}
  </article>
}
export default function CustomerPlans({url}){
  const [filter,setFilter]=useState(''),[kind,setKind]=useState(''),[page,setPage]=useState(1)
  const [data,setData]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0)
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError('');setData(null)
    axios.get(`${url}/api/customer-plans/admin`,{headers:header(),params:{status:filter||undefined,kind:kind||undefined,page},signal:controller.signal}).then(r=>{if(!controller.signal.aborted)setData(r.data)}).catch(e=>{if(!controller.signal.aborted)setError(e.response?.data?.message||'Kunde inte ladda förfrågningar.')}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return ()=>controller.abort()
  },[url,filter,kind,page,refresh])
  const save=useCallback(async(item,review)=>{
    setBusy(true)
    try{
      const response=await axios.patch(`${url}/api/customer-plans/admin/${item._id}`,review,{headers:header()})
      setData(d=>d?{...d,items:d.items.map(x=>x._id===item._id?response.data.item:x)}:d)
      setRefresh(r=>r+1)
      window.dispatchEvent(new Event('manilacafe:customer-plans-updated'))
    }finally{setBusy(false)}
  },[url])
  return <main className="cpa-page">
    <div className="cpa-heading"><div><h1>Kundplaner & företag</h1><p>Hantera återkommande beställningar, offerter och samarbeten i ett flöde.</p></div><button className="cpa-button cpa-secondary" onClick={()=>setRefresh(r=>r+1)}>Uppdatera</button></div>
    <div className="cpa-metrics">{Object.entries(statusNames).filter(([id])=>id!=='closed').map(([id,label])=><button key={id} type="button" aria-pressed={filter===id} className={'cpa-metric'+(filter===id?' active':'')} onClick={()=>{setFilter(filter===id?'':id);setPage(1)}}><span>{label}</span><strong>{data?data.counts?.[id]||0:'–'}</strong></button>)}</div>
    <div className="cpa-filters"><label>Typ<select value={kind} onChange={e=>{setKind(e.target.value);setPage(1)}}><option value="">Alla</option>{Object.entries(kindNames).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
    <label>Status<select value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}><option value="">Alla</option>{Object.entries(statusNames).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label></div>
    {error&&<p role="alert" className="cpa-error">{error}</p>}
    {loading?<p role="status">Laddar förfrågningar…</p>:data?<><p className="cpa-total">{data.total} {data.total===1?'förfrågan':'förfrågningar'}</p>{data.items.length===0?<div className="cpa-empty">Inga förfrågningar i det här urvalet.</div>:<div className="cpa-list">{data.items.map(item=><RequestCard key={item._id} item={item} onSave={save} busy={busy}/>)}</div>}{data.total>25&&<div className="cpa-pagination"><button className="cpa-button cpa-secondary" disabled={page<=1} onClick={()=>setPage(v=>v-1)}>Föregående</button><span>Sida {page}</span><button className="cpa-button cpa-secondary" disabled={page*25>=data.total} onClick={()=>setPage(v=>v+1)}>Nästa</button></div>}</>:null}
  </main>
}
