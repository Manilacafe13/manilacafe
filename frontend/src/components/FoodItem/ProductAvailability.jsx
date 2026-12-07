import React from 'react'
import './ProductAvailability.css'

export default function ProductAvailability({ product }) {
  if (!product) return null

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
