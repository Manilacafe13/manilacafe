import React,{useEffect,useState} from 'react';
import axios from 'axios';
export default function KitchenCapacity({url}) {
  const [snapshot,setSnapshot]=useState(null);
  const [draft,setDraft]=useState(null);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState('');
  useEffect(()=>{
    let active=true;
    async function refresh(){try{const r=await axios.get(`${url}/api/order/capacity`,{timeout:5000}); if(active && r.data?.success)setSnapshot(r.data.data);}catch{if(active)setSnapshot(null);}}
    refresh();const t=setInterval(refresh,15000);return()=>{active=false;clearInterval(t);};
  },[url]);
  const value=draft || snapshot;
  const save=async()=>{
    setSaving(true);setMessage('');
    try{const token=localStorage.getItem('token');const r=await axios.patch(`${url}/api/order/capacity`,{staff:Number(value.staff),extra:Number(value.extra),driverWait:Number(value.driverWait)},{headers:{token,Authorization:`Bearer ${token}`},timeout:8000});if(!r.data?.success)throw Error('Save failed');setSnapshot(r.data.data);setDraft(null);setMessage('Sparat');}
    catch{setMessage('Kunde inte spara. Försök igen.');}finally{setSaving(false);}
  };
  return <section style={{border:'1px solid #e5ddeb',borderRadius:12,padding:14,margin:'12px 0'}}>
    <strong>Kökskapacitet</strong>
    {snapshot ? <p>{snapshot.activeOrders} ordrar i närtid · ca {Math.ceil(snapshot.work/snapshot.staff)} min aktiv kö · ca {snapshot.driverQueue || 0} min budkö</p> : <p>Kapaciteten kan inte hämtas just nu.</p>}
    {value && <details><summary>Justera kapacitet</summary><div style={{display:'flex',flexWrap:'wrap',gap:12,alignItems:'end',marginTop:10}}>
      {[['staff','Aktiva i köket',1,10],['extra','Extra väntetid (min)',0,240],['driverWait','Extra leveranstid (min)',0,240]].map(([key,label,min,max])=><label key={key} style={{display:'grid',gap:4}}>{label}<input type="number" min={min} max={max} step="1" value={value[key]} onChange={e=>setDraft({...value,[key]:e.target.value})} /></label>)}
      <button type="button" disabled={saving || !draft} onClick={save}>Spara</button>
    </div><small role="status">{message}</small></details>}
  </section>;
}
