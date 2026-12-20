// Curated regular-product combinations, not a separate SKU or discounted checkout flow.
// All prices and availability come from the current product catalog.
import { MAX_CART_QUANTITY } from '../context/customizedCart.js';

const normalize = value => String(value ?? '').trim().toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const productId = product => String(product?._id ?? '').toLowerCase();
const validId = id => /^[a-f0-9]{24}$/.test(id);
const isBig = product => normalize(product?.category) === 'big size' || Boolean(product?.bigSize);
const isMeal = product => normalize(product?.category) === 'matratter';
const isDrink = product => ['coffee', 'shakes', 'kalla dryck', 'kalla drycker'].includes(normalize(product?.category));
const isDessert = product => Boolean(normalize(product?.category)) && !isBig(product) && !isMeal(product) && !isDrink(product);
const groupOf = p => isMeal(p) ? 'meal' : isDrink(p) ? 'drink' : isDessert(p) ? 'dessert' : 'other';
const definitions = [
  {
    key: 'manila-maltid', title: 'Manila Måltid',
    description: 'En hel Manila-upplevelse: mat, dessert och kaffe.',
    items: [['chicken adobo', isMeal], ['mango sago', isDessert], ['ube caramel latte', isDrink]]
  },
  {
    key: 'ube-duo', title: 'Ube Duo',
    description: 'För dig som älskar den lila smaken.',
    items: [['ube cheesecake', isDessert], ['ube caramel latte', isDrink]]
  },
  {
    key: 'tropisk-duo', title: 'Tropisk Duo',
    description: 'Krämig mango möter frisk passionsfrukt.',
    items: [['mango sago', isDessert], ['passion paradise', isDrink]]
  }
];

function eligible(product) {
  return validId(productId(product)) && !isBig(product) &&
    product?.available !== false && product?.isAvailable !== false &&
    product?.price != null && Number.isFinite(Number(product.price)) && Number(product.price) > 0 &&
    Number.isInteger(Number(product.sameDayStock)) && Number(product.sameDayStock) > 0;
}

function quantities(entries) {
  const count = new Map();
  for (const entry of entries) {
    const id = String(entry?.productId ?? '').toLowerCase();
    const quantity = Number(entry?.quantity);
    if (!validId(id) || !Number.isInteger(quantity) || quantity <= 0) continue;
    count.set(id, (count.get(id) || 0) + quantity);
  }
  return count;
}

function hasRoom(product, counts) {
  const used = counts.get(productId(product)) || 0;
  return eligible(product) && used < Number(product.sameDayStock) && used < MAX_CART_QUANTITY;
}

function resolvePackages(catalog) {
  if (!Array.isArray(catalog)) return [];
  return definitions.flatMap(({key,title,description,items}) => {
    const products = items.map(([name,group]) => {
      const matches = catalog.filter(p => normalize(p?.name) === name && group(p));
      // Do not guess if the catalog has multiple versions of the same name.
      return matches.length === 1 && eligible(matches[0]) ? matches[0] : null;
    });
    if (products.some(p => !p) || new Set(products.map(productId)).size !== products.length) return [];
    return [{key,title,description,products}];
  });
}

// Identical rounding convention to StoreContext: net subtotal, then VAT separately.
export function packageTotal(products, vatRate) {
  const rate = Number(vatRate);
  if (!Number.isFinite(rate) || rate < 0 || !Array.isArray(products) ||
      products.some(p => p?.price == null || !Number.isFinite(Number(p.price)) || Number(p.price) <= 0)) return null;
  const subtotal = Number(products.reduce((sum,p) => sum + Number(p.price), 0).toFixed(2));
  const vat = Number((subtotal * rate).toFixed(2));
  return Number((subtotal + vat).toFixed(2));
}

export function availablePackages(catalog = [], entries = []) {
  const counts = quantities(entries);
  return resolvePackages(catalog).filter(bundle => bundle.products.every(p => hasRoom(p, counts)));
}

// Find one package to finish. Count regular and customized quantities, but never
// add duplicates of a product already present. No recommendations after completion.
export function cartPackage(catalog = [], entries = []) {
  if (!entries.length || entries.some(e => e?.invalidCustomization)) return null;
  const counts = quantities(entries);
  const known = new Map(catalog.map(p => [productId(p),p]));
  if ([...counts.keys()].some(id => !known.has(id) || isBig(known.get(id)))) return null;
  if (!counts.size) return null;
  const existingGroups = new Set([...counts.keys()].map(id => groupOf(known.get(id))));
  const candidates = resolvePackages(catalog).map(bundle => ({
    ...bundle,
    missing: bundle.products.filter(p => !counts.has(productId(p)))
  }));
  if (candidates.some(b => b.missing.length === 0)) return null;
  return candidates
    .filter(b => b.missing.length < b.products.length && b.missing.every(p => hasRoom(p,counts) && !existingGroups.has(groupOf(p)))
      && (b.key !== 'manila-maltid' || b.products.some(p => isMeal(p) && counts.has(productId(p)))))
    .sort((a,b) => a.missing.length - b.missing.length || b.products.length - a.products.length)[0] || null;
}

// Use the existing cart action for every distinct normal product. Invoke every
// add together so their existing functional local cart updates are not delayed by
// network round trips; the backend's normal cart updates already handle concurrency.
export async function addPackageItems(products, addToCart) {
  if (typeof addToCart !== 'function' || !Array.isArray(products) || !products.length ||
      products.some(p => !eligible(p)) || new Set(products.map(productId)).size !== products.length) {
    return {success:false, added:0};
  }
  const results = await Promise.allSettled(products.map(p => Promise.resolve().then(() => addToCart(p._id))));
  const added = results.filter(r => r.status === 'fulfilled' && r.value !== false && r.value?.success !== false).length;
  return {success:added === products.length, added};
}
