import React from 'react'

// Shared, dependency-free line icons. The adjacent text supplies the label.
export default function CheckoutIcon({ type }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {type === 'bag' ? <><path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></> :
      type === 'truck' ? <><path d="M2 5h12v12H2zM14 9h4l4 4v4h-8"/><circle cx="6" cy="18" r="2" fill="white"/><circle cx="18" cy="18" r="2" fill="white"/></> :
      type === 'calendar' ? <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></> :
      <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>}
  </svg>
}
