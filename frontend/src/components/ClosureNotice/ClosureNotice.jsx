import React,{useContext} from 'react';
import {StoreContext} from '../../context/StoreContext';
import {stockholmParts} from '../../context/availability.js';
const time = m => `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
export default function ClosureNotice(){
  const {capacity}=useContext(StoreContext);
  const now=stockholmParts();
  const minute=Number(now.time.slice(0,2))*60+Number(now.time.slice(3,5));
  const upcoming=(capacity?.closures || []).filter(c=>c.date>now.date || (c.date===now.date&&c.end>minute));
  if(!upcoming.length) return null;
  return <aside role="status" style={{background:'#fff4db',color:'#553600',border:'1px solid #e6ca88',borderRadius:10,padding:'12px 16px',margin:'10px 0',textAlign:'center',fontSize:14,lineHeight:1.55}}>
    <strong>Tillfälliga stängningar</strong>
    {upcoming.slice(0,3).map(c=><div key={c._id || `${c.date}-${c.start}`}><b>{c.date} · {c.start===0&&c.end===1440?'Stängt hela dagen':`Stängt ${time(c.start)}–${time(c.end)}`}</b>{c.message&&<span> — {c.message}</span>}</div>)}
    <div>Du kan fortfarande förbeställa till tillgängliga tider i kassan.{upcoming.length>3?' Fler stängda tider visas i kassan.':''}</div>
  </aside>;
}
