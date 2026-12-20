// Display-only helpers. Checkout continues to calculate prices server-side.
import { packageTotal, cartPackage, strategicComplement } from './manilaPackages.js';

export function grossAmount(net, vatRate = .06) {
  const value = Number(net);
  const rate = Number(vatRate);
  if (net == null || net === '' || !Number.isFinite(value) || value < 0 ||
      !Number.isFinite(rate) || rate < 0) return null;
  const subtotal = Number(value.toFixed(2));
  return Number((subtotal + Number((subtotal * rate).toFixed(2))).toFixed(2));
}
export function displayMoney(amount) {
  return amount == null ? '—' : Number(amount).toLocaleString('sv-SE', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  }) + ' kr';
}
const normalize = s => String(s ?? '').toLowerCase().trim().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function menuSection(product) {
  const cat = normalize(product?.category);
  if (cat === 'big size' || product?.bigSize) return { id:'big-size-display', label:'Big Size' };
  if (cat === 'matratter') return { id:'meal-menu', label:'Maträtter' };
  if (['coffee','shakes','kalla dryck','kalla drycker'].includes(cat)) return { id:'drink-menu', label:'Drycker' };
  return { id:'explore-menu', label:'Desserter' };
}
const tastes = [
  { key:'ube', title:'Ube – vår lila smak', text:'Lila jams med en mjuk, rund och söt smak. Prova den i vår latte.', name:'ube caramel latte', section:'drink-menu' },
  { key:'turon', title:'Krispig filippinsk klassiker', text:'Varm, krispig banan möter kall ube-glass i vår Golden Turon.', name:'golden turon ube ice cream', section:'explore-menu' },
  { key:'passion', title:'Tropiskt & friskt', text:'En frisk passionsfruktsdryck som passar till en smakrik måltid.', name:'passion paradise', section:'drink-menu' },
];
function ready(product) {
  return /^[a-f0-9]{24}$/i.test(String(product?._id ?? '')) &&
    product?.available !== false && product?.isAvailable !== false &&
    Number.isInteger(Number(product?.sameDayStock)) && Number(product.sameDayStock) > 0 &&
    packageTotal([product], .06) !== null && menuSection(product).id !== 'big-size-display';
}
export function discoverTastes(catalog = []) {
  if (!Array.isArray(catalog)) return [];
  return tastes.flatMap(({name,section,...story}) => {
    const matches = catalog.filter(p => normalize(p?.name) === name && menuSection(p).id === section);
    return matches.length === 1 && ready(matches[0]) ? [{...story,product:matches[0]}] : [];
  });
}
export function productPairing(product, catalog = [], entries = []) {
  if (!ready(product) || !Array.isArray(entries) || entries.some(e => e?.invalidCustomization)) return null;
  const id = String(product._id).toLowerCase();
  const alreadyInCart = entries.some(e => String(e.productId).toLowerCase() === id && Number(e.quantity)>0);
  // Before selection, show a matching product as discovery, not a cart action.
  const relevantEntries = alreadyInCart ? entries : [...entries,{productId:id,quantity:1}];
  const bundle = cartPackage(catalog, relevantEntries);
  const extra = bundle?.missing?.[0] || strategicComplement(catalog, relevantEntries);
  return extra && String(extra._id).toLowerCase() !== id ? { product:extra, canAdd:alreadyInCart } : null;
}
