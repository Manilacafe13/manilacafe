import React from 'react'
import './ProductAvailability.css'

export default function ProductAvailability({ product }) {
  if (!product) return null

  if (String(product.category || '').trim().toLowerCase() === 'big size') {
    const raw = Number(product.bigSize?.leadHours)
    const hours = Number.isInteger(raw) && raw >= 24 && raw <= 168 ? raw : 48
    const details = [product.bigSize?.servings, product.bigSize?.size].filter(Boolean).join(' · ')
    return <span className="mc-big-size-info" style={{display:'flex', flexDirection:'column', gap:3, fontSize:12, lineHeight:1.4, color:'#654386'}}>
      <strong>Förbeställ minst {hours} timmar</strong>
      {details && <span>{details}</span>}
    </span>
  }

  const stock = Number(product.sameDayStock ?? 0)

  if (!Number.isFinite(stock) || stock > 0) return null

  return (
    <span className="mc-availability" role="status">
      <span className="mc-availability-status mc-availability-status--sold-out">
        <span className="mc-availability-dot" aria-hidden="true" />
        Slutsåld idag
      </span>
    </span>
  )
}
