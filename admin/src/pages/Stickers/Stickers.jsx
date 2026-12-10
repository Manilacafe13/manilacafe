import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import './Stickers.css';

const blank = () => ({ label: '', icon: '', background: '#EBDDFB', color: '#7137A1', position: 'left', size: 'normal', priority: 10, enabled: true, startsAt: '', endsAt: '', productIds: [] });
const presets = [ ['Bestseller','🔥','#FFE3B4','#875009'], ['Kundfavorit','💜','#EBDDFB','#7137A1'], ['Extra krämig','','#F4E3D6','#784327'], ['Nyhet','✨','#FCE0E8','#92254C'], ['Proteinrik','','#DDF0DF','#286539'], ['Filippinsk klassiker','','#F9E6C5','#75440D'], ['Krispig','','#FFF0BF','#79550B'] ];
const localDate = value => {
  if (!value) return '';
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,16);
};
const isoDate = value => value ? new Date(value).toISOString() : null;
const status = s => !s.enabled ? 'Inaktiv' : s.startsAt && Date.parse(s.startsAt) > Date.now() ? 'Planerad' : s.endsAt && Date.parse(s.endsAt) <= Date.now() ? 'Avslutad' : 'Aktiv';
const message = e => e.response?.data?.message || e.message || 'Något gick fel.';
const Sticker = ({s}) => <span className={`ms-pill ms-pill-${s.size}`} style={{ backgroundColor:s.background, color:s.color }}>{s.icon && <span aria-hidden="true">{s.icon} </span>}{s.label || 'Din sticker'}</span>;

export default function Stickers({url}) {
  const [data,setData] = useState({stickers:[], products:[], settings:{enabled:true,maxVisible:2}});
  const [settings,setSettings] = useState({enabled:true,maxVisible:2});
  const [form,setForm] = useState(blank);
  const [editing,setEditing] = useState(null);
  const [dirty,setDirty] = useState(false);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [query,setQuery] = useState('');
  const [productFilter,setProductFilter] = useState('');
  const [previewId,setPreviewId] = useState('');
  const api = async (endpoint, body) => {
    const token = localStorage.getItem('token');
    if (!token) throw new Error('Logga in igen.');
    const config = { headers:{ Authorization:`Bearer ${token}` } };
    const response = body === undefined ? await axios.get(`${url}/api/food/stickers/${endpoint}`,config) : await axios.post(`${url}/api/food/stickers/${endpoint}`,body,config);
    if (!response.data?.success) throw new Error(response.data?.message || 'Begäran misslyckades.');
    return response.data;
  };
  const load = async () => {
    setLoading(true); setError('');
    try { const result = await api('admin'); setData(result); setSettings({enabled:result.settings.enabled,maxVisible:result.settings.maxVisible}); }
    catch(e) { setError(message(e)); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [url]);
  const update = (key,value) => { setForm(f=>({...f,[key]:value})); setDirty(true); };
  const mayDiscard = () => !dirty || window.confirm('Vill du lämna dina osparade ändringar?');
  const reset = () => { setEditing(null); setForm(blank()); setDirty(false); setQuery(''); setPreviewId(''); };
  const open = s => {
    if (!mayDiscard()) return;
    const validProducts = new Set(data.products.map(p=>String(p._id)));
    setEditing(s); setForm({...s, startsAt:localDate(s.startsAt), endsAt:localDate(s.endsAt), productIds:s.productIds.map(String).filter(id=>validProducts.has(id))});
    setDirty(false); setQuery(''); setPreviewId('');
  };
  const save = async e => {
    e.preventDefault(); if (busy) return;
    setBusy(true);
    try {
      const {label,icon,background,color,position,size,enabled,priority,productIds,startsAt,endsAt} = form;
      const result = await api('save',{id:editing?._id ?? null, expectedUpdatedAt:editing?.updatedAt, sticker:{label,icon,background,color,position,size,enabled,priority:Number(priority),productIds,startsAt:isoDate(startsAt),endsAt:isoDate(endsAt)}});
      setData(d=>({...d,stickers:[...d.stickers.filter(s=>s._id!==result.sticker._id),result.sticker]}));
      setEditing(result.sticker); setForm({...result.sticker,startsAt:localDate(result.sticker.startsAt),endsAt:localDate(result.sticker.endsAt),productIds:result.sticker.productIds.map(String)}); setDirty(false);
      toast.success('Stickern har sparats.');
    } catch(e) { toast.error(message(e)); } finally {setBusy(false);}
  };
  const remove = async s => {
    if (busy || !window.confirm(`Radera ${s.label} från alla produkter?`)) return;
    setBusy(true);
    try {await api('remove',{id:s._id,expectedUpdatedAt:s.updatedAt}); setData(d=>({...d,stickers:d.stickers.filter(x=>x._id!==s._id)})); if(editing?._id===s._id) reset(); toast.success('Stickern har raderats.');}
    catch(e){toast.error(message(e));}finally{setBusy(false);}
  };
  const saveSettings = async () => {
    if (busy) return; setBusy(true);
    try { const result=await api('settings',{settings}); setData(d=>({...d,settings:result.settings})); toast.success('Visningsinställningar sparade.'); }
    catch(e){toast.error(message(e));}finally{setBusy(false);}
  };
  const products = data.products.filter(p=>`${p.name} ${p.category}`.toLocaleLowerCase('sv').includes(query.toLocaleLowerCase('sv')));
  const visibleStickers = data.stickers.filter(s=>!productFilter || s.productIds.map(String).includes(productFilter)).sort((a,b)=>a.priority-b.priority || a.label.localeCompare(b.label,'sv'));
  const preview = data.products.find(p=>String(p._id)===(previewId || form.productIds[0]));
  const image = preview?.image ? (/^https?:\/\//i.test(preview.image) ? preview.image : `${url}/images/${preview.image}`) : '';
  return <section className="ms-page">
    <header className="ms-header"><div><p className="ms-eyebrow">MANILA CAFÉ / PRODUKTER</p><h1>Produktstickers</h1><p>Skapa säljande märkningar och välj själv var de ska synas.</p></div><button type="button" disabled={busy || loading} onClick={()=>{if(mayDiscard()) {reset(); void load();}}}>Läs in på nytt</button></header>
    {loading ? <p role="status">Laddar produktstickers…</p> : error ? <div role="alert" className="ms-panel">{error}<button onClick={()=>void load()}>Försök igen</button></div> : <>
      <fieldset disabled={busy} className="ms-panel ms-settings"><legend>Globala inställningar</legend><label className="ms-check"><input type="checkbox" checked={settings.enabled} onChange={e=>setSettings(s=>({...s,enabled:e.target.checked}))}/> Visa stickers i kundbutiken</label><label>Max antal per produkt<select value={settings.maxVisible} onChange={e=>setSettings(s=>({...s,maxVisible:Number(e.target.value)}))}>{[1,2,3,4].map(n=><option key={n}>{n}</option>)}</select></label><button type="button" className="ms-primary" onClick={saveSettings}>Spara inställningar</button></fieldset>
      <div className="ms-layout">
        <section className="ms-panel ms-library"><div className="ms-heading"><h2>Alla stickers ({data.stickers.length})</h2><button type="button" disabled={busy} className="ms-primary" onClick={()=>{if(mayDiscard())reset();}}>+ Ny sticker</button></div>
          <label>Filtrera på produkt<select value={productFilter} onChange={e=>setProductFilter(e.target.value)}><option value="">Alla produkter</option>{data.products.map(p=><option key={p._id} value={p._id}>{p.name}</option>)}</select></label>
          {!visibleStickers.length && <p>Inga stickers här ännu. Skapa din första i formuläret.</p>}
          {visibleStickers.map(s=><div key={s._id} className={`ms-list-row ${editing?._id===s._id?'ms-selected':''}`}><div><Sticker s={s}/><small>{status(s)} · {s.productIds.filter(id=>data.products.some(p=>String(p._id)===String(id))).length} produkter · Prioritet {s.priority}</small></div><div className="ms-row-actions"><button type="button" disabled={busy} onClick={()=>open(s)}>Redigera</button><button type="button" disabled={busy} className="ms-danger" onClick={()=>remove(s)}>Radera</button></div></div>)}
        </section>
        <form className="ms-panel ms-editor" onSubmit={save}><h2>{editing?'Redigera sticker':'Skapa sticker'}</h2><fieldset disabled={busy}>
          {!editing && <label>Utgå från en mall<select value="" onChange={e=>{const p=presets[Number(e.target.value)];if(p && e.target.value!==''){setForm(f=>({...f,label:p[0],icon:p[1],background:p[2],color:p[3]}));setDirty(true);}}}><option value="">Välj mall (valfritt)</option>{presets.map((p,i)=><option key={p[0]} value={i}>{p[0]}</option>)}</select></label>}
          <div className="ms-fields"><label>Text<input required maxLength={32} value={form.label} onChange={e=>update('label',e.target.value)} placeholder="Exempel: Bestseller"/></label><label>Ikon / emoji<input maxLength={16} value={form.icon} onChange={e=>update('icon',e.target.value)} placeholder="🔥"/></label><label>Bakgrundsfärg<input type="color" value={form.background} onChange={e=>update('background',e.target.value)}/></label><label>Textfärg<input type="color" value={form.color} onChange={e=>update('color',e.target.value)}/></label><label>Placering<select value={form.position} onChange={e=>update('position',e.target.value)}><option value="left">Övre vänster</option><option value="right">Övre höger</option></select></label><label>Storlek<select value={form.size} onChange={e=>update('size',e.target.value)}><option value="small">Liten</option><option value="normal">Normal</option><option value="large">Stor</option></select></label><label>Prioritet (lägst visas först)<input required type="number" min="0" max="999" step="1" value={form.priority} onChange={e=>update('priority',e.target.value)}/></label><label className="ms-check"><input type="checkbox" checked={form.enabled} onChange={e=>update('enabled',e.target.checked)}/> Aktiv sticker</label><label>Start (valfritt)<input type="datetime-local" value={form.startsAt} onChange={e=>update('startsAt',e.target.value)}/></label><label>Slut (valfritt)<input type="datetime-local" value={form.endsAt} onChange={e=>update('endsAt',e.target.value)}/></label></div>
          <p className="ms-hint">Tider anges i enhetens lokala tidszon. Använd endast märkningar som stämmer för produkten.</p>
          <h3>Välj produkter ({form.productIds.length})</h3><input aria-label="Sök produkter" placeholder="Sök namn eller kategori" value={query} onChange={e=>setQuery(e.target.value)}/><div className="ms-row-actions"><button type="button" onClick={()=>update('productIds',[...new Set([...form.productIds,...products.map(p=>String(p._id))])])}>Välj alla i sökningen</button><button type="button" onClick={()=>update('productIds',[])}>Avmarkera alla</button></div>
          <div className="ms-products">{products.map(p=><label key={p._id} className="ms-check"><input type="checkbox" checked={form.productIds.includes(String(p._id))} onChange={e=>update('productIds',e.target.checked?[...form.productIds,String(p._id)]:form.productIds.filter(id=>id!==String(p._id)))}/><span>{p.name}<small>{p.category}</small></span></label>)}{!products.length && <p>Inga produkter hittades.</p>}</div>
          <h3>Förhandsvisning</h3><label>Produktbild<select value={previewId || form.productIds[0] || ''} onChange={e=>setPreviewId(e.target.value)}><option value="">Ingen produkt vald</option>{data.products.map(p=><option key={p._id} value={p._id}>{p.name}</option>)}</select></label><div className="ms-preview" style={{justifyContent:form.position==='right'?'flex-end':'flex-start'}}>{image&&<img src={image} alt={preview.name}/>}<Sticker s={form}/></div><p className="ms-hint">Förhandsvisningen visar denna sticker. Prioritet, global gräns och datum avgör vad kunden ser.</p>
          <button type="submit" className="ms-primary">{busy?'Sparar…':'Spara sticker'}</button>{dirty&&<small> Osparade ändringar</small>}
        </fieldset></form>
      </div>
    </>}
  </section>;
}
