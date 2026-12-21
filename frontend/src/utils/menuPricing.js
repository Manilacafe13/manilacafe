// New backend provides the actual final customer price per unit.
// Legacy API fallback preserves current prices while deployments roll out.
export const money = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export function grossAmount(net, vatRate = .06) {
  const value = Number(net), rate = Number(vatRate);
  if (net == null || net === '' || !Number.isFinite(value) || value < 0 ||
      !Number.isFinite(rate) || rate < 0) return null;
  const subtotal = Number(value.toFixed(2));
  return Number((subtotal + Number((subtotal * rate).toFixed(2))).toFixed(2));
}
export function hasGross(product) {
  return typeof product?.priceIncludingVat === 'number' &&
    Number.isFinite(product.priceIncludingVat) && product.priceIncludingVat >= 0;
}
export function menuPrice(product, rate = .06) {
  return hasGross(product) ? product.priceIncludingVat : grossAmount(product?.price, rate);
}
export function configuredPrice(product, extras = [], rate = .06) {
  if (hasGross(product) && extras.every(hasGross)) {
    return money(product.priceIncludingVat + extras.reduce((s,e) => s + e.priceIncludingVat * e.quantity, 0));
  }
  return grossAmount(Number(product?.price || 0) + extras.reduce((s,e) => s + Number(e.price ?? e.unitPrice) * e.quantity, 0), rate);
}
export function splitGross(gross, rate = .06) {
  const total = money(gross);
  const vat = money(total * rate / (1 + rate));
  return {total, vat, net: money(total - vat)};
}
export function cartPrice(entries, rate = .06) {
  const lines = entries.filter(e => !e.invalidCustomization && e.price != null &&
    Number.isFinite(Number(e.price)) && Number(e.price) >= 0 &&
    Number.isInteger(Number(e.quantity)) && Number(e.quantity) > 0);
  // Until the new API is live, retain the legacy aggregate VAT convention.
  if (!lines.every(hasGross)) {
    const net = money(lines.reduce((s,e) => s + Number(e.price)*Number(e.quantity),0));
    const vat = money(net * rate);
    return {net, vat, total: money(net + vat)};
  }
  return splitGross(lines.reduce((s,e) => s + e.priceIncludingVat*Number(e.quantity),0),rate);
}
