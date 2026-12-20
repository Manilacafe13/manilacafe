// Presentational recommendations only. Prices, stock and order validation remain with the store.
const normalize = value => String(value ?? '').trim().toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const featured = [
  'chicken adobo', 'pancit', 'ube caramel latte', 'ube caramel twirl',
  'biscoff cinnamon banana float', 'golden turon ube ice cream', 'champorado', 'ube champorado',
  'ube cheesecake', 'passion paradise'
];
const priority = product => {
  const index = featured.indexOf(normalize(product?.name));
  return index < 0 ? featured.length : index;
};
const kind = product => {
  const category = normalize(product?.category);
  if (!category || category === 'big size' || product?.bigSize) return 'other';
  if (category === 'matratter') return 'meal';
  if (['coffee', 'shakes', 'kalla dryck', 'kalla drycker'].includes(category)) return 'drink';
  return 'dessert';
};
const id = product => String(product?._id ?? '').toLowerCase();
const available = product => Boolean(id(product) && product?.name && kind(product) !== 'other'
  && product?.available !== false && product?.isAvailable !== false
  && Number.isFinite(Number(product?.sameDayStock)) && Number(product.sameDayStock) > 0
  && product?.price != null && Number.isFinite(Number(product.price)) && Number(product.price) > 0);

export function orderMenuProducts(products = [], type) {
  if (type === 'big-size') return [...products];
  // Stable sort within the customer's current category. Future-order products stay visible.
  return products.map((product, index) => ({ product, index })).sort((a, b) =>
    Number(available(b.product)) - Number(available(a.product))
    || priority(a.product) - priority(b.product) || a.index - b.index
  ).map(({ product }) => product);
}

export function productLink(product) {
  const slug = normalize(product?.name).replace(/ /g, '-');
  return `/${product?.category === 'Maträtter' ? 'matratt' : 'dessert'}/${slug}`;
}

export function productImage(product, url) {
  const image = String(product?.image ?? '').trim();
  if (/^https?:\/\//i.test(image)) return image;
  if (image.startsWith('//')) return `https:${image}`;
  if (!image) return '';
  return `${String(url ?? '').replace(/\/+$/, '')}/images/${image.replace(/^\/+/, '')}`;
}

function candidates(products, excludedIds, groups) {
  const seen = new Set(excludedIds);
  return orderMenuProducts(products).filter(product => {
    if (!available(product) || priority(product) === featured.length || seen.has(id(product)) || !groups.includes(kind(product))) return false;
    seen.add(id(product));
    return true;
  });
}

export function relatedProducts(product, products = []) {
  if (!product || kind(product) === 'other') return [];
  const groups = kind(product) === 'meal' ? ['dessert', 'drink'] :
    kind(product) === 'drink' ? ['dessert', 'meal'] : ['drink', 'meal'];
  const options = candidates(products, [id(product)], groups);
  return groups.flatMap(group => options.find(item => kind(item) === group) || []);
}

export function selectCartComplement(products = [], entries = []) {
  if (!entries.length) return null;
  const byId = new Map(products.map(product => [id(product), product]));
  const selectedIds = entries.map(entry => String(entry?.productId ?? '').toLowerCase());
  const selected = selectedIds.map(key => byId.get(key));
  if (selected.some(product => !product || kind(product) === 'other')) return null;
  const groups = new Set(selected.map(kind));
  // Complete a meal/dessert/drink pairing; don't endlessly add recommendations.
  const preferred = groups.has('meal') && !groups.has('dessert') ? ['dessert'] :
    !groups.has('drink') ? ['drink'] : !groups.has('dessert') ? ['dessert'] : [];
  return candidates(products, selectedIds, preferred)[0] || null;
}
