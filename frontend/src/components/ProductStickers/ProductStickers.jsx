import React, { useEffect, useState } from 'react';
import './ProductStickers.css';

export default function ProductStickers({ stickers }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!Array.isArray(stickers) || !stickers.some(s => s?.startsAt || s?.endsAt)) return;
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [stickers]);
  if (!Array.isArray(stickers)) return null;
  const visible = stickers.filter(s => s?.label && (!s.startsAt || Date.parse(s.startsAt) <= now) && (!s.endsAt || Date.parse(s.endsAt) > now)).slice(0,4);
  if (!visible.length) return null;
  return <div className="mc-sticker-overlay" aria-label="Produktmärkningar">
    {visible.map(s => <span key={s._id} className={`mc-sticker mc-sticker--${s.position === 'right' ? 'right' : 'left'} mc-sticker--${['small','large'].includes(s.size) ? s.size : 'normal'}`} style={{ backgroundColor: s.background, color: s.color }}>
      {s.icon && <span aria-hidden="true">{s.icon}</span>}<span>{s.label}</span>
    </span>)}
  </div>;
}
