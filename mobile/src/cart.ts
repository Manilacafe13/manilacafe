import type { Product } from './catalog.ts';

export const MAX_QUANTITY = 20;
export type Quantities = Record<string, number>;
export type CartLine = {product: Product; quantity: number; totalOre: number};

export const unitOre = (p: Product) => Math.round(p.priceIncludingVat * 100);
export function quantityOf(cart: Quantities, id: string): number {
  return Object.prototype.hasOwnProperty.call(cart, id) ? cart[id] : 0;
}
export function changeQuantity(cart: Quantities, product: Product | undefined, delta: number): Quantities {
  if (!product || !Number.isInteger(delta) || delta === 0 || (product.unavailable && delta > 0)) return cart;
  return setQuantity(cart, product.id, quantityOf(cart, product.id) + delta);
}
export function setQuantity(cart: Quantities, id: string, value: number): Quantities {
  if (!Number.isInteger(value) || !id) return cart;
  const next = {...cart};
  const qty = Math.max(0, Math.min(MAX_QUANTITY, value));
  if (qty === 0) delete next[id];
  else Object.defineProperty(next,id,{value:qty,enumerable:true,writable:true,configurable:true});
  return next;
}
export function reconcileCart(cart: Quantities, products: Product[]): Quantities {
  const valid = new Set(products.filter(p=>!p.unavailable).map(p=>p.id));
  return Object.fromEntries(Object.entries(cart).filter(([id,qty])=>valid.has(id)&&Number.isInteger(qty)&&qty>0&&qty<=MAX_QUANTITY));
}
export function cartSummary(cart: Quantities, products: Product[]) {
  const lines: CartLine[] = products.flatMap(product => {
    const quantity = quantityOf(cart, product.id);
    return quantity > 0 && !product.unavailable ? [{product, quantity, totalOre: unitOre(product)*quantity}] : [];
  });
  return {lines, count: lines.reduce((s,l)=>s+l.quantity,0), totalOre: lines.reduce((s,l)=>s+l.totalOre,0)};
}
