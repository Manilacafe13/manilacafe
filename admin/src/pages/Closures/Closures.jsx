import React,{useState,useEffect,useCallback} from 'react';
import axios from 'axios';
import './Closures.css';
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const time=m=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
const minutes=s=>{const [h,m]=s.split(':').map(Number);return h*60+m;};
const blank=()=>({date:today(),allDay:true,start:'10:00',end:'22:00',midnight:false,message:''});
export default function Closures({url}){
  const [form,setForm]=useState(blank),[rows,setRows]=useState([]),[editing,setEditing]=useState(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const endpoint=`${url}/api/admin/closures`;
  const config=()=>({headers:{Authorization:`Bearer ${localStorage.getItem('token')}`},timeout:10000});
  const load=useCallback(async()=>{setLoading(true);try{const r=await axios.get(endpoint,config());setRows(r.data.data);}catch(e){setError(e.response?.data?.message || 'Kunde inte hämta stängningar.');}finally{setLoading(false);}},[endpoint]);
  useEffect(()=>{load();},[load]);
  const change=(key,value)=>setForm(f=>({...f,[key]:value}));
  const reset=()=>{setEditing(null);setForm(blank());};
  const save=async e=>{e.preventDefault();setError('');setNotice('');const start=form.allDay?0:minutes(form.start),end=form.allDay||form.midnight?1440:minutes(form.end);if(!form.date||form.date<today()||!Number.isInteger(start)||!Number.isInteger(end)||start>=end){setError('Välj ett giltigt datum och en sluttid efter starttiden.');return;}setBusy(true);try{const body={date:form.date,start,end,message:form.message};const r=editing?await axios.put(`${endpoint}/${editing}`,body,config()):await axios.post(endpoint,body,config());setNotice(r.data.affectedOrders?`Stängningen sparades. OBS: ${r.data.affectedOrders} befintliga orderposter berörs. Kontrollera beställningarna manuellt (inga avbokningar görs).`:'Stängningen sparades.');reset();await load();}catch(e){setError(e.response?.data?.message||'Kunde inte spara stängningen. Kontrollera listan innan du försöker igen.');}finally{setBusy(false);}};
  const remove=async row=>{if(!window.confirm(`Ta bort stängningen ${row.date}? Ordinarie tider blir tillgängliga om ingen annan stängning blockerar dem.`))return;setBusy(true);setError('');setNotice('');try{await axios.delete(`${endpoint}/${row._id}`,config());if(editing===row._id)reset();setNotice('Stängningen togs bort.');await load();}catch(e){setError(e.response?.data?.message||'Kunde inte ta bort stängningen.');}finally{setBusy(false);}};
  const edit=row=>{setEditing(row._id);setForm({date:row.date,allDay:row.start===0&&row.end===1440,start:time(row.start),end:row.end===1440?'23:59':time(row.end),midnight:row.end===1440,message:row.message||''});setNotice('');setError('');};
  return <main className="closures-page"><h1>Öppettider & stängningar</h1><p>Blockera avhämtning och hemleverans tillfälligt. Ordinarie öppettider återgår automatiskt. Befintliga beställningar avbokas inte.</p>
    <form className="closures-panel" onSubmit={save}><h2>{editing?'Ändra stängning':'Ny stängning'}</h2><label>Datum<input required type="date" min={today()} value={form.date} onChange={e=>change('date',e.target.value)}/></label>
    <label className="closures-check"><input type="checkbox" checked={form.allDay} onChange={e=>change('allDay',e.target.checked)}/> Stängt hela dagen</label>
    {!form.allDay&&<><div className="closures-times"><label>Från<input required type="time" value={form.start} onChange={e=>change('start',e.target.value)}/></label><label>Till<input required={!form.midnight} disabled={form.midnight} type="time" value={form.end} onChange={e=>change('end',e.target.value)}/></label></div><label className="closures-check"><input type="checkbox" checked={form.midnight} onChange={e=>change('midnight',e.target.checked)}/> Till midnatt (24:00)</label></>}
    <label>Kundmeddelande (valfritt)<textarea maxLength={240} value={form.message} onChange={e=>change('message',e.target.value)} placeholder="Vi håller tillfälligt stängt. Välkommen att förbeställa!"/></label>
    <div className="closures-actions"><button disabled={busy||loading} type="submit">{busy?'Sparar…':editing?'Spara ändringar':'Spara stängning'}</button>{editing&&<button type="button" className="secondary" onClick={reset}>Avbryt</button>}</div></form>
    {error&&<p role="alert" className="closures-error">{error}</p>}{notice&&<p role="status" className="closures-notice">{notice}</p>}
    <section className="closures-panel"><h2>Planerade stängningar</h2>{loading?<p>Laddar…</p>:!rows.length?<p>Inga planerade stängningar.</p>:rows.map(row=><article className="closures-row" key={row._id}><div><strong>{row.date} · {row.start===0&&row.end===1440?'Hela dagen':`${time(row.start)}–${time(row.end)}`}</strong>{row.message&&<p>{row.message}</p>}</div><div className="closures-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>edit(row)}>Ändra</button><button type="button" className="secondary" disabled={busy} onClick={()=>remove(row)}>Ta bort</button></div></article>)}</section></main>;
}
