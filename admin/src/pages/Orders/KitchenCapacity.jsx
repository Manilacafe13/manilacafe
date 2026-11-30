import React, { useEffect, useState } from 'react';
import axios from 'axios';
import './KitchenCapacity.css';

const fields = [
  ['staff', 'Personer i köket', 1, 10, 'personer'],
  ['extra', 'Extra kökstid', 0, 240, 'min'],
  ['driverWait', 'Extra leveranstid', 0, 240, 'min'],
];

function CapacityIcon({ name }) {
  const paths = {
    orders: <><rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M9 11h6M9 15h6"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    delivery: <><path d="M3 6h12v12H3zM15 10h4l3 4v4h-7"/><circle cx="7" cy="18" r="2" fill="white"/><circle cx="18" cy="18" r="2" fill="white"/></>,
    settings: <><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="white"/><circle cx="15" cy="17" r="3" fill="white"/></>,
    chevron: <path d="m7 10 5 5 5-5"/>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function KitchenCapacity({ url }) {
  const [snapshot, setSnapshot] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const r = await axios.get(`${url}/api/order/capacity`, { timeout: 5000 });
        if (active) setSnapshot(r.data?.success ? r.data.data : null);
      } catch { if (active) setSnapshot(null); }
      finally { if (active) setLoading(false); }
    }
    refresh();
    const t = setInterval(refresh, 15000);
    return () => { active = false; clearInterval(t); };
  }, [url]);
  const value = draft || snapshot;
  const valid = value && fields.every(([key, , min, max]) => value[key] !== '' && Number.isInteger(Number(value[key])) && Number(value[key]) >= min && Number(value[key]) <= max);
  const save = async () => {
    if (!draft || !valid || saving) return;
    setSaving(true); setMessage('');
    try {
      const token = localStorage.getItem('token');
      const r = await axios.patch(`${url}/api/order/capacity`, { staff: Number(value.staff), extra: Number(value.extra), driverWait: Number(value.driverWait) }, { headers: { token, Authorization: `Bearer ${token}` }, timeout: 8000 });
      if (!r.data?.success) throw Error('Save failed');
      setSnapshot(r.data.data); setDraft(null); setMessage('Sparat');
    } catch { setMessage('Kunde inte spara. Försök igen.'); }
    finally { setSaving(false); }
  };
  const metrics = [
    ['orders', 'Ordrar i närtid', snapshot?.activeOrders, '', 'Inom 3 timmar'],
    ['clock', 'Aktiv kökstid', snapshot ? Math.ceil(snapshot.work / snapshot.staff) : null, 'min', 'Beräknat återstående arbete'],
    ['delivery', 'Budkö', snapshot?.driverQueue ?? (snapshot ? 0 : null), 'min', 'Extra tid för pågående leveranser'],
  ];
  return (
    <section className="mc-capacity" aria-label="Kökskapacitet">
      <header className="mc-capacity__header">
        <div><h2>Kökskapacitet</h2><p>Översikt över köket och leveranser</p></div>
        <span className={`mc-capacity__status${snapshot ? ' is-live' : ''}`}><span aria-hidden="true"/>{snapshot ? 'Live · 15 sek' : loading ? 'Hämtar…' : 'Ej tillgänglig'}</span>
      </header>
      <div className="mc-capacity__metrics">
        {metrics.map(([icon, label, amount, unit, hint]) => (
          <div className="mc-capacity__metric" key={icon}>
            <div className="mc-capacity__metric-top"><span className="mc-capacity__icon"><CapacityIcon name={icon}/></span><span>{label}</span></div>
            <div className="mc-capacity__number">{amount ?? '—'}{amount != null && unit && <small>{unit}</small>}</div>
            <p>{hint}</p>
          </div>
        ))}
      </div>
      {!snapshot && !loading && <p className="mc-capacity__notice" role="status">Kapaciteten kan inte hämtas just nu. Ett nytt försök görs automatiskt.</p>}
      {value && <details className="mc-capacity__settings">
        <summary><span className="mc-capacity__settings-title"><CapacityIcon name="settings"/>Justera kapacitet</span><span className="mc-capacity__summary-meta">{snapshot ? `${snapshot.staff} i köket` : ''}<CapacityIcon name="chevron"/></span></summary>
        <div className="mc-capacity__body">
          <div className="mc-capacity__fields">
            {fields.map(([key, label, min, max, unit]) => <label key={key} className="mc-capacity__field"><span>{label}</span><div className="mc-capacity__input"><input type="number" min={min} max={max} step="1" value={value[key]} disabled={saving} onChange={e => { setDraft({ ...value, [key]: e.target.value }); setMessage(''); }}/><span aria-hidden="true">{unit}</span></div></label>)}
          </div>
          {draft && !valid && <p className="mc-capacity__notice">Ange hela tal: 1–10 personer och 0–240 minuter.</p>}
          <div className="mc-capacity__actions"><small role="status" className={message === 'Sparat' ? 'is-saved' : ''}>{message}</small><button type="button" className="mc-capacity__cancel" disabled={saving || !draft} onClick={() => { setDraft(null); setMessage(''); }}>Avbryt</button><button type="button" className="mc-capacity__save" disabled={saving || !draft || !valid || !snapshot} onClick={save}>{saving ? 'Sparar…' : 'Spara ändringar'}</button></div>
        </div>
      </details>}
    </section>
  );
}
