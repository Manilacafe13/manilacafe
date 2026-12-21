// Checkout-only orchestration. The backend still determines and verifies all prices.
export const DELIVERY_DEBOUNCE_MS = 850
const DRAFT_TTL_MS = 15 * 60 * 1000
let draft = null

export function completeDeliveryAddress({street = '', city = '', zipcode = ''} = {}) {
  return Boolean(street.trim().length <= 150 && /\d/.test(street) && /\p{L}/u.test(street) &&
    city.trim().length >= 2 && city.trim().length <= 100 && /\p{L}/u.test(city) &&
    zipcode.length <= 20 && /^\d{5}$/.test(zipcode.replace(/\s/g, '')))
}

// One request after the customer pauses. Abort in-flight requests and ignore
// a late result even if the HTTP client/provider cannot cancel it.
export function queueDeliveryQuote({address, request, onResult, onError,
  delay = DELIVERY_DEBOUNCE_MS, schedule = setTimeout, unschedule = clearTimeout}) {
  const controller = new AbortController()
  let cancelled = false
  const timer = schedule(async () => {
    if (cancelled) return
    try {
      const result = await request(address, controller.signal)
      if (!cancelled) onResult(result)
    } catch (error) {
      if (!cancelled) onError(error)
    }
  }, delay)
  return () => {
    cancelled = true
    unschedule(timer)
    controller.abort()
  }
}

// Memory only, not localStorage/history: resume a delivery quote when the
// customer deliberately returns to the menu/cart to reach the order minimum.
export function rememberDeliveryDraft(address, record, now = Date.now()) {
  draft = {address:{street:address.street, city:address.city, zipcode:address.zipcode},
    record, until:now + DRAFT_TTL_MS}
}
export function readDeliveryDraft(now = Date.now()) {
  return draft && draft.until > now ? draft : null
}
export function clearDeliveryDraft() {
  draft = null
}
