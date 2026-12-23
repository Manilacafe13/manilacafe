import { menuGross } from '../utils/menuPricing.js';
// Currency is represented in integer öre at all loyalty boundaries.
export const moneyOre = value => Math.round(Number(value) * 100);
export const grossUnitOre = net => moneyOre(menuGross(net));
export const milestoneTier = n => n % 10 === 0 ? 2 : 1;
export const qualifies = (order, minimumOre) => Boolean(order.userId && order.payment === true &&
  ['Upphämtad','Levererad'].includes(order.status) && !order.loyaltyRefunded &&
  Number.isSafeInteger(minimumOre) && minimumOre >= 10000 &&
  moneyOre(order.subtotal) + moneyOre(order.vatAmount) >= minimumOre);
export function rewardDiscount({ reward, productId, items, totalOre, minimumOre }) {
  if (!reward || reward.state !== 'available' || !reward.productIds.some(id => String(id) === String(productId))) return 0;
  const line = items.find(item => String(item._id) === String(productId) && !item.bundleKey && !item.customizations);
  if (!line || !Number.isInteger(line.quantity) || line.quantity < 1) return 0;
  // Use the canonical server-priced gross snapshot, not a reconstruction of VAT.
  const value = line.priceIncludingVat == null ? grossUnitOre(line.price) : moneyOre(line.priceIncludingVat);
  if (!Number.isSafeInteger(value) || value <= 0 || value > reward.capOre || totalOre - value < minimumOre) return 0;
  return value;
}
