// Canonical customer prices. The catalogue still stores net reference prices;
// rounding is done once per purchasable unit, before quantity and discounts.
export const VAT_RATE = 0.06;
export const money = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export function menuGross(net) {
  const price = Number(net);
  if (net == null || net === '' || !Number.isFinite(price) || price < 0) return null;
  if (price === 0) return 0;
  // Do not turn a positive price into a free item.
  return Math.max(1, Math.round(money(money(price) * (1 + VAT_RATE))));
}
export function splitGross(gross) {
  const total = money(gross);
  const vat = money(total * VAT_RATE / (1 + VAT_RATE));
  return { total, vat, net: money(total - vat) };
}
export function withMenuPrice(product) {
  return {
    ...product,
    priceIncludingVat: menuGross(product.price),
    ...(product.customizations ? {
      customizations: {
        ...product.customizations,
        extras: (product.customizations.extras || []).map(extra => ({
          ...extra, priceIncludingVat: menuGross(extra.price)
        }))
      }
    } : {})
  };
}
