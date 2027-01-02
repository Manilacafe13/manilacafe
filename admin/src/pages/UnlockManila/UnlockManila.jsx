import React,{useEffect,useState} from 'react'
import axios from 'axios'
import './UnlockManila.css'

const headers=()=>({Authorization:'Bearer '+localStorage.getItem('token')})
export default function UnlockManila({url}){
  const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true)
  const [page,setPage]=useState(1),[refresh,setRefresh]=useState(0),[busy,setBusy]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    setLoading(true);setError('');setData(null)
    axios.get(url+'/api/unlock-manila/admin',{headers:headers(),params:{page},signal:controller.signal,timeout:10000})
      .then(({data:result})=>{if(!result?.success)throw new Error('Invalid response');if(!controller.signal.aborted)setData(result)})
      .catch(e=>{if(!controller.signal.aborted)setError(e.response?.data?.message||'Kunde inte hämta statistiken.')})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return ()=>controller.abort()
  },[url,page,refresh])
  const mark=async tip=>{
    setBusy(tip._id);setError('')
    try{
      const {data:result}=await axios.patch(url+'/api/unlock-manila/admin/tips/'+tip._id,{reviewed:!tip.reviewed},{headers:headers(),timeout:10000})
      if(!result?.success)throw new Error('Update failed');setRefresh(n=>n+1)
    }catch(e){setError(e.response?.data?.message||'Kunde inte ändra status.')}
    finally{setBusy('')}
  }
  const areas=[...(data?.areas||[])].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'sv'))
  const totalVotes=areas.reduce((sum,a)=>sum+a.count,0)
  return <main className="unlock-admin">
    <div className="ua-head"><div><h1>Unlock Manila</h1><p>Se geografiskt intresse och inkomna platstips inför nästa etablering.</p></div><button type="button" onClick={()=>setRefresh(n=>n+1)} disabled={loading||!!busy}>Uppdatera</button></div>
    {error&&<p role="alert" className="ua-error">{error}</p>}
    {loading&&<p role="status">Hämtar statistik…</p>}
    {data&&<>
      <div className="ua-metrics"><article><span>Aktiva röster</span><strong>{totalVotes}</strong></article><article><span>Nya platstips</span><strong>{data.newTips}</strong></article><article><span>Platstips totalt</span><strong>{data.total}</strong></article></div>
      <section className="ua-panel"><h2>Efterfrågan per område</h2><p>Röster är intresse, inte beställningar eller garanterad efterfrågan.</p>
        <div className="ua-table">{areas.map(a=><div key={a.id} className="ua-row"><span>{a.name}</span><progress max={Math.max(a.goal,a.count)} value={a.count} aria-label={'Röster i '+a.name}/><strong>{a.count} / {a.goal}</strong></div>)}</div>
      </section>
      <section className="ua-panel"><h2>Platstips</h2>
        {!data.tips.length&&<p>Inga tips på den här sidan.</p>}
        <div className="ua-tips">{data.tips.map(tip=><article key={tip._id}><div className="ua-tip-head"><div><h3>{tip.place}</h3><span>{areas.find(a=>a.id===tip.area)?.name||tip.area} · {new Date(tip.createdAt).toLocaleDateString('sv-SE')}</span></div><span className={'ua-status'+(tip.reviewed?' done':'')}>{tip.reviewed?'Hanterad':'Ny'}</span></div>
          {tip.notes&&<p>{tip.notes}</p>}
          <button type="button" disabled={!!busy} onClick={()=>mark(tip)}>{busy===tip._id?'Sparar…':tip.reviewed?'Markera som ny':'Markera som hanterad'}</button>
        </article>)}</div>
        {data.total>25&&<div className="ua-pagination"><button type="button" disabled={page<=1||!!busy} onClick={()=>setPage(v=>v-1)}>Föregående</button><span>Sida {page}</span><button type="button" disabled={page*25>=data.total||!!busy} onClick={()=>setPage(v=>v+1)}>Nästa</button></div>}
      </section>
    </>}
  </main>
}

