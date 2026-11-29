import React, {useContext} from 'react'
import {StoreContext} from '../../context/StoreContext'
import { estimate, eligibleSlots, stockholmParts } from '../../context/availability.js'
import './ProductAvailability.css'

export default function ProductAvailability({ product, detailed = false }) {
  const {capacity} = useContext(StoreContext) || {}
  if (!product) return null
  const minutes = estimate([{product,quantity:1}],capacity || {}).pickup
  const now = new Date()
  const today = stockholmParts(now).date
  const stock = Number(product.sameDayStock ?? 0)
  const earliest = eligibleSlots(today,minutes,now)[0]
  const hasTime = Boolean(earliest)
  const soldOut = stock <= 0
  const available = stock > 0 && hasTime
  const status = soldOut ? 'Slutsåld idag' : !capacity ? 'Tider i kassan' : !hasTime ? 'Inga tider kvar idag' : 'Tillgänglig idag'
  const hint = 'Beräknad avhämtning. Leveranstid visas i kassan.';
  const duration = earliest ? `Från ${earliest.split('-')[0]}` : '';
  const prepLabel = 'Avhämtning';

  return (
    <span className="mc-availability" role="status">
      <span className={`mc-availability-status ${available ? 'mc-availability-status--available' : soldOut ? 'mc-availability-status--sold-out' : 'mc-availability-status--late'}`} title={hint}>
        <span className="mc-availability-dot" aria-hidden="true" />
        {status}
      </span>
      {available && capacity && (
        <span className="mc-availability-time" title={`${prepLabel}: ${duration}`} aria-label={`${prepLabel}: ${duration}`}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
          {detailed ? `${prepLabel} · ${duration}` : duration}
        </span>
      )}
    </span>
  )
}
