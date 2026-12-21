// Curated regular-product combinations, not a separate SKU or discounted checkout flow.
// All prices and availability come from the current product catalog.
import { hasGross, cartPrice } from './menuPricing.js';
import { MAX_CART_QUANTITY } from '../context/customizedCart.js';

const normalize = value => String(value ?? '').trim().toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const productId = product => String(product?._id ?? '').toLowerCase();
const validId = id => /^[a-f0-9]{24}$/.test(id);
const isBig = product => normalize(product?.category) === 'big size' ||
  normalize(product?.name).startsWith('big size ') || Boolean(product?.bigSize);
const isMeal = product => normalize(product?.category) === 'matratter';
const isDrink = product => ['coffee', 'shakes', 'kalla dryck', 'kalla drycker'].includes(normalize(product?.category));
const isDessert = product => Boolean(normalize(product?.category)) && !isBig(product) && !isMeal(product) && !isDrink(product);
const groupOf = p => isMeal(p) ? 'meal' : isDrink(p) ? 'drink' : isDessert(p) ? 'dessert' : 'other';
// Starting assortment chosen from the December estimated fully loaded product
// contributions; it is a curated hypothesis, not verified or live cost data.
// Keep inexpensive add-ons and a clear full-meal option; never invent discounts.
// The live product is Pancit med räkor; preserve the former exact title as an
// alias, without silently selecting one if both exist.
const pancitNames = ['pancit med rakor', 'pancit'];
const definitions = [
  {
    key: 'pancit-passion', title: 'Pancit & Passion',
    description: 'En varm maträtt med en frisk passionsdryck.',
    items: [[pancitNames, isMeal], ['passion paradise', isDrink]]
  },
  {
    key: 'manila-maltid', title: 'Manila Signatur',
    description: 'Pancit med räkor, krispig turon, ube-glass och latte.',
    items: [[pancitNames, isMeal], ['golden turon ube ice cream', isDessert], ['ube caramel latte', isDrink]]
  },
  {
    key: 'ube-duo', title: 'Ube Duo',
    description: 'Krämig Ube Cheesecake tillsammans med vår ube-latte.',
    items: [['ube cheesecake', isDessert], ['ube caramel latte', isDrink]]
  },
  {
    key: 'banana-sunshine', title: 'Tropisk Duo',
    description: 'Krämig Biscoff Banana Float med en frisk mango- och ananasdryck.',
    items: [['biscoff cinnamon banana float', isDessert], ['mango pineapple sunshine', isDrink]]
  }
];

// Only actively recommend shortlisted add-ons. In particular do not default
// to low/uncertain-margin sago, or an arbitrary catalog product when sold out.
const drinkPriority = ['ube caramel latte', 'ube caramel twirl', 'passion paradise'];
const dessertPriority = ['golden turon ube ice cream', 'biscoff cinnamon banana float',
  'ube champorado', 'champorado', 'ube cheesecake'];

function exactProduct(catalog, name, group) {
  const names = Array.isArray(name) ? name : [name];
  const matches = catalog.filter(p => names.includes(normalize(p?.name)) && group(p));
  return matches.length === 1 && eligible(matches[0]) ? matches[0] : null;
}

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
      // Do not guess if the catalog has multiple versions of the same name.
      return exactProduct(catalog, name, group);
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
  if (products.every(hasGross)) return cartPrice(products.map(p=>({...p,quantity:1})),rate).total;
  const subtotal = Number(products.reduce((sum,p) => sum + Number(p.price), 0).toFixed(2));
  const vat = Number((subtotal * rate).toFixed(2));
  return Number((subtotal + vat).toFixed(2));
}

export function availablePackages(catalog = [], entries = []) {
  const counts = quantities(entries);
  return resolvePackages(catalog).filter(bundle => bundle.products.every(p => hasRoom(p, counts)));
}

// One optional extra per cart view; full combos belong on the homepage.
// Never prompt a completed package, duplicate, or unrelated main course.
function cartState(catalog, entries) {
  if (!Array.isArray(catalog) || !Array.isArray(entries) || !entries.length ||
      entries.some(e => e?.invalidCustomization)) return null;
  const counts = quantities(entries);
  const known = new Map(catalog.map(p => [productId(p),p]));
  if (!counts.size || [...counts.keys()].some(id => !known.has(id) || isBig(known.get(id)))) return null;
  const existingGroups = new Set([...counts.keys()].map(id => groupOf(known.get(id))));
  if (existingGroups.has('other') || (existingGroups.has('drink') && existingGroups.has('dessert'))) return null;
  const candidates = resolvePackages(catalog).map(bundle => ({
    ...bundle,
    missing: bundle.products.filter(p => !counts.has(productId(p)))
  }));
  if (candidates.some(b => b.missing.length === 0)) return null;
  return {counts, existingGroups, candidates};
}

export function cartPackage(catalog = [], entries = []) {
  const state = cartState(catalog, entries);
  if (!state) return null;
  const {counts, existingGroups, candidates} = state;
  return candidates.find(b => b.missing.length === 1 &&
    hasRoom(b.missing[0], counts) && !existingGroups.has(groupOf(b.missing[0])) &&
    !isMeal(b.missing[0])) || null;
}

export function strategicComplement(catalog = [], entries = []) {
  const state = cartState(catalog, entries);
  if (!state) return null;
  const {counts, existingGroups} = state;
  // A meal or dessert alone gets one beverage suggestion first; a drink
  // alone or a meal with a drink may get a dessert. No further prompting
  // once the dessert/drink pair or a curated bundle is complete.
  const wantDrink = !existingGroups.has('drink');
  const group = wantDrink ? isDrink : isDessert;
  const priority = wantDrink ? drinkPriority : dessertPriority;
  return priority.map(name => exactProduct(catalog, name, group))
    .find(p => p && !counts.has(productId(p)) && hasRoom(p, counts)) || null;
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
