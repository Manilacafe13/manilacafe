/* MANILA CAFÉ — fast Manila Solo, server-side validation */
export const MANILA_SOLO_ID = 'manila-solo';
export const MANILA_SOLO_PRICE_ORE = 24900; // inklusive moms

const normalize = value => String(value ?? '').trim().toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
// The exact configured IDs remain mandatory; both verified catalog titles
// are accepted for Pancit, never another meal or a partial name.
export const SOLO_PRODUCT_NAMES = Object.freeze({
  mealId: Object.freeze(['pancit', 'pancit med rakor']),
  dessertId: Object.freeze(['golden turon & ube ice cream']),
  drinkId: Object.freeze(['ube caramel twirl'])
});
export const matchesSoloProductName = (key, name) =>
  Object.hasOwn(SOLO_PRODUCT_NAMES, key) &&
  SOLO_PRODUCT_NAMES[key].includes(normalize(name));

const normalizeId = value => String(value ?? '').trim().toLowerCase();
const validId = value => /^[a-f0-9]{24}$/.test(normalizeId(value));
const DRINK_CATEGORIES = new Set(['coffee', 'shakes', 'kalla dryck']);

export const validateManilaSolo = ({
  selection, products, eligibleProductIds, pickupOnlyIds = [], deliveryMethod
}) => {
  if (!selection || typeof selection !== 'object' || Array.isArray(selection)) {
    throw new Error('Ogiltig Manila Solo-beställning.');
  }
  if (!['pickup', 'delivery'].includes(deliveryMethod)) {
    throw new Error('Ogiltigt leveransalternativ.');
  }
  if (!Array.isArray(products) || !Array.isArray(eligibleProductIds) ||
      !Array.isArray(pickupOnlyIds)) {
    throw new Error('Manila Solo är inte korrekt konfigurerad.');
  }

  const requiredKeys = ['mealId', 'dessertId', 'drinkId'];
  if (Object.keys(selection).length !== 3 ||
      !requiredKeys.every(key => Object.prototype.hasOwnProperty.call(selection, key))) {
    throw new Error('Manila Solo har ett fast innehåll.');
  }

  // These are server-owned configuration, never prices or IDs from the client.
  const fixedIds = {
    mealId: normalizeId(process.env.MANILA_SOLO_PANCIT_ID),
    dessertId: normalizeId(process.env.MANILA_SOLO_GOLDEN_TURON_ID),
    drinkId: normalizeId(process.env.MANILA_SOLO_UBE_CARAMEL_TWIRL_ID)
  };
  const ids = requiredKeys.map(key => fixedIds[key]);
  if (!ids.every(validId) || new Set(ids).size !== 3) {
    throw new Error('Manila Solo saknar giltig produktkonfiguration.');
  }
  if (requiredKeys.some(key => !validId(selection[key]) ||
      normalizeId(selection[key]) !== fixedIds[key])) {
    throw new Error('Manila Solo innehåller endast Pancit, Golden Turon & Ube Ice Cream och Ube Caramel Twirl.');
  }
  // Keep the controller's eligible IDs restrictive too.
  const eligible = new Set(eligibleProductIds.map(normalizeId));
  if (eligible.size !== 3 || ids.some(id => !eligible.has(id))) {
    throw new Error('Manila Solo är inte korrekt konfigurerad.');
  }
  const productMap = new Map(products.filter(product => product?._id)
    .map(product => [normalizeId(product._id), product]));
  const pickupOnly = new Set(pickupOnlyIds.map(normalizeId));
  const fixed = [
    { key: 'mealId', group: 'meal' },
    { key: 'dessertId', group: 'dessert' },
    { key: 'drinkId', group: 'drink' }
  ];
  const items = fixed.map(({ key, group }) => {
    const productId = fixedIds[key];
    const product = productMap.get(productId);
    if (!product || !matchesSoloProductName(key, product.name)) {
      throw new Error(`Manila Solo saknar rätt produkt: ${SOLO_PRODUCT_NAMES[key][0]}.`);
    }
    if (product.available === false || product.isAvailable === false) {
      throw new Error(`${product.name} är inte tillgänglig.`);
    }
    const category = normalize(product.category);
    const actualGroup = category === 'matratter' ? 'meal' :
      DRINK_CATEGORIES.has(category) ? 'drink' : 'dessert';
    if (actualGroup !== group) {
      throw new Error(`${product.name} tillhör fel produktkategori.`);
    }
    if (deliveryMethod === 'delivery' && pickupOnly.has(productId)) {
      throw new Error(`${product.name} erbjuds endast för avhämtning.`);
    }
    return { productId, name: String(product.name), group, quantity: 1 };
  });
  return {
    bundleType: MANILA_SOLO_ID, quantity: 1, items,
    priceOre: MANILA_SOLO_PRICE_ORE, currency: 'sek', deliveryMethod
  };
};