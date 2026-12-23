import { useEffect,useState } from 'react';
import axios from 'axios';
import './Rewards.css';

const emptyResults=()=>({imported:0,below:0,refunded:0,review:0,skip:0,reviewOrderIds:[]});
export default function Rewards({url}) {
  const [data,setData]=useState(null), [form,setForm]=useState(null),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const [preview,setPreview]=useState(null),[results,setResults]=useState(null),[historyBusy,setHistoryBusy]=useState(false),[historyNotice,setHistoryNotice]=useState(''),[search,setSearch]=useState('');
  const headers=()=>({Authorization:`Bearer ${localStorage.getItem('token')}`});
  const load=async()=>{try{const r=await axios.get(`${url}/api/loyalty/admin`,{headers:headers()});setData(r.data);const s=r.data.settings;setForm({enabled:s.enabled,minimumOre:s.minimumOre,firstCapOre:s.firstCapOre??6000,secondCapOre:s.secondCapOre??10000,firstProducts:s.firstProducts.map(String),secondProducts:s.secondProducts.map(String)});}catch(e){setNotice(e.response?.data?.message||'Kunde inte ladda programmet.');}};
  useEffect(()=>{void load();},[url]);
  const change=fn=>{setForm(fn);setPreview(null);setHistoryNotice('Spara inställningarna och förhandsgranska på nytt.');};
  const save=async e=>{e.preventDefault();setBusy(true);setNotice('');setPreview(null);try{await axios.put(`${url}/api/loyalty/admin`,form,{headers:headers()});await load();setNotice('Inställningar sparade.');setHistoryNotice('');}catch(e){setNotice(e.response?.data?.message||'Kunde inte spara.');}finally{setBusy(false);}};
  const toggle=(key,id)=>change(f=>({...f,[key]:f[key].includes(id)?f[key].filter(x=>x!==id):[...f[key],id]}));
  const gross=p=>Number(p.priceIncludingVat);
  const sek=value=>value.toLocaleString('sv-SE',{maximumFractionDigits:2});
  const dirty=data&&form&&JSON.stringify(form)!==JSON.stringify({enabled:data.settings.enabled,minimumOre:data.settings.minimumOre,firstCapOre:data.settings.firstCapOre??6000,secondCapOre:data.settings.secondCapOre??10000,firstProducts:data.settings.firstProducts.map(String),secondProducts:data.settings.secondProducts.map(String)});
  async function checkHistory(){
    setHistoryBusy(true);setPreview(null);setResults(null);setHistoryNotice('');
    try{
      const r=await axios.get(`${url}/api/loyalty/admin/history`,{headers:headers()});
      setPreview(r.data);
    }catch(e){setHistoryNotice(e.response?.data?.message||'Historiken kunde inte förhandsgranskas.');}
    finally{setHistoryBusy(false);}
  }
  async function importHistory(){
    if(!preview||dirty)return;
    const version=preview.version;
    setPreview(null);setHistoryBusy(true);setHistoryNotice('Kontrollerar gamla beställningar och betalningar…');
    let after=null,total=emptyResults();
    setResults(total);
    try{
      do{
        const r=await axios.post(`${url}/api/loyalty/admin/history`,{version,after},{headers:headers(),timeout:90000});
        const batch=r.data;
        if(!batch.success)throw new Error('Import failed');
        total={...total};
        for(const key of ['imported','below','refunded','review','skip'])total[key]+=batch[key];
        total.reviewOrderIds=[...total.reviewOrderIds,...batch.reviewOrderIds];
        setResults(total);
        after=batch.next;
      }while(after);
      setHistoryNotice('Genomgång klar. Osäkra betalningar har inte tilldelats stämplar.');
    }catch(e){setHistoryNotice(e.response?.data?.message||'Genomgången avbröts. Du kan köra om den; redan intjänade stämplar räknas inte igen.');}
    finally{await load();setHistoryBusy(false);}
  }
  return <main className="mra"><h1>Manila Rewards</h1><p>Styr medlemsprogrammet och följ upp intjäning och inlösen.</p>{notice&&<p role="status">{notice}</p>}{!data||!form?<button onClick={load}>Ladda om</button>:<>
    <div className="mra-stats">{Object.entries({'Medlemmar med stämplar':data.stats.members,'Intjänade stämplar':data.stats.stamps,'Korrigerade stämplar':data.stats.reversals,'Tillgängliga belöningar':data.stats.rewards.available||0,'Reserverade':data.stats.rewards.reserved||0,'Inlösta':data.stats.rewards.used||0,'Kvalificerad produktförsäljning (kr)':data.stats.productSales.toFixed(2),'Inlöst produktvärde (kr)':data.stats.rewardValue.toFixed(2)}).map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
    {data.stats.holds>0&&<p role="alert">{data.stats.holds} reserverade belöningar saknar Stripe-session. Kontrollera dem manuellt i Stripe före frigörande.</p>}
    <form onSubmit={save} className="mra-form">
      <fieldset disabled={busy||historyBusy} className="mra-controls">
        <legend>Inställningar</legend>
        <label><input type="checkbox" checked={form.enabled} onChange={e=>change(f=>({...f,enabled:e.target.checked}))}/> Aktivera Manila Rewards</label>
        <label>Minsta betalda produktvärde (kr)<input type="number" min="100" max="10000" step="0.01" required value={form.minimumOre/100} onChange={e=>change(f=>({...f,minimumOre:Math.round(Number(e.target.value)*100)}))}/></label>
        <div className="mra-caps">{[['firstCapOre','Maxvärde efter 5 stämplar'],['secondCapOre','Maxvärde efter 10 stämplar']].map(([key,title])=><label key={key}>{title} (kr)<input type="number" min="1" max="100" step="1" required value={form[key]/100} onChange={e=>change(f=>({...f,[key]:Math.round(Number(e.target.value)*100)}))}/></label>)}</div>
        <p>Välj fritt vilka menyprodukter som ska vara belöningar på respektive nivå. Maximal kundrabatt per tio kvalificerade köp: {sek((form.firstCapOre+form.secondCapOre)/100)} kr (inte samma sak som er råvarukostnad).</p>
        <label>Sök produkter<input className="mra-search" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Produktnamn"/></label>
        {[['firstProducts',`5 stämplar – belöning 1 (max ${sek(form.firstCapOre/100)} kr)`,form.firstCapOre/100],['secondProducts',`10 stämplar – belöning 2 (max ${sek(form.secondCapOre/100)} kr)`,form.secondCapOre/100]].map(([key,title,cap])=><fieldset key={key}><legend>{title} · {form[key].length} valda</legend><div className="mra-products">{data.products.filter(p=>((gross(p)>0&&gross(p)<=cap&&p.name.toLowerCase().includes(search.toLowerCase()))||form[key].includes(String(p._id)))).map(p=><label key={p._id}><input type="checkbox" checked={form[key].includes(String(p._id))} onChange={()=>toggle(key,String(p._id))}/>{p.name} · {sek(gross(p))} kr {gross(p)>cap&&' (över gränsen)'}</label>)}</div>{form[key].filter(id=>!data.products.some(p=>String(p._id)===id)).map(id=><label key={id}><input type="checkbox" checked onChange={()=>toggle(key,id)}/>Borttagen produkt – avmarkera</label>)}</fieldset>)}
        <p>Ändringar gäller nya beställningar och nya importer. Tidigare upplåsta belöningar behåller sina produktval. Avstängning stoppar ny intjäning och inlösen vid nya köp; påbörjade order fullföljs enligt tidigare villkor.</p>
        <button disabled={busy||historyBusy} type="submit">{busy?'Sparar…':'Spara inställningar'}</button>
      </fieldset>
    </form>
    <section className="mra-form mra-history">
      <h2>Tidigare beställningar</h2>
      <p>Räkna tidigare betalda och slutförda beställningar kopplade till kundkonton med sparade regler. Stripe kontrolleras för faktiska betalningar och återbetalningar. Gästköp, återbetalda köp och redan räknade stämplar importeras inte. Du kan göra detta innan Rewards aktiveras.</p>
      <button type="button" disabled={dirty||busy||historyBusy} onClick={checkHistory}>Förhandsgranska historik</button>
      {dirty&&<p>Spara belöningsinställningarna först.</p>}
      {preview&&<div><p><strong>{preview.candidates}</strong> tidigare betalda och slutförda order att kontrollera. Order under minimibeloppet eller med osäkra betalningar kommer inte att räknas.</p><button type="button" disabled={historyBusy||!preview.candidates||dirty} onClick={importHistory}>Räkna tidigare beställningar</button></div>}
      {historyNotice&&<p role="status">{historyNotice}</p>}
      {results&&<div className="mra-history-results"><strong>Resultat</strong><dl><div><dt>Nya stämplar</dt><dd>{results.imported}</dd></div><div><dt>Under minimibelopp</dt><dd>{results.below}</dd></div><div><dt>Återbetalda</dt><dd>{results.refunded}</dd></div><div><dt>Behöver kontrolleras</dt><dd>{results.review}</dd></div><div><dt>Redan hanterade/ändrade</dt><dd>{results.skip}</dd></div></dl>{results.reviewOrderIds.length>0&&<details><summary>Order-ID för manuell kontroll</summary><ul>{results.reviewOrderIds.map(id=><li key={id}>{id}</li>)}</ul></details>}</div>}
    </section>
  </>}</main>;
}
