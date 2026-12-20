import test from 'node:test';
import assert from 'node:assert/strict';
import { validateManilaSolo, MANILA_SOLO_PRICE_ORE } from '../utils/manilaSolo.js';

test('fixed Solo accepts live Pancit name and legacy alias, but rejects substituted meals, invalid IDs, unavailable products and delivery restrictions', () => {
  const mealId = 'a'.repeat(24), dessertId = 'b'.repeat(24), drinkId = 'c'.repeat(24);
  const vars = { MANILA_SOLO_PANCIT_ID: mealId, MANILA_SOLO_GOLDEN_TURON_ID: dessertId,
    MANILA_SOLO_UBE_CARAMEL_TWIRL_ID: drinkId };
  const old = Object.fromEntries(Object.keys(vars).map(key => [key, process.env[key]]));
  Object.assign(process.env, vars);
  try {
    const selection = { mealId, dessertId, drinkId };
    const products = [
      { _id: mealId, name: 'Pancit med räkor', category: 'Maträtter' },
      { _id: dessertId, name: 'Golden Turon & Ube Ice Cream', category: 'Dessert' },
      { _id: drinkId, name: 'Ube Caramel Twirl', category: 'Kalla dryck' }
    ];
    const base = { selection, products, eligibleProductIds: Object.values(selection),
      deliveryMethod: 'pickup', pickupOnlyIds: [] };
    const result = validateManilaSolo(base);
    assert.equal(result.priceOre, MANILA_SOLO_PRICE_ORE);
    assert.equal(result.priceOre, 24900);
    assert.deepEqual(result.items.map(item => item.productId), Object.values(selection));
    const withMeal = changes => [{ ...products[0], ...changes }, ...products.slice(1)];
    assert.equal(validateManilaSolo({ ...base, products: withMeal({ name: 'Pancit' }) }).priceOre, 24900);
    for (const name of ['Chicken Adobo','Pancit Special','Pancit med kyckling']) {
      assert.throws(() => validateManilaSolo({ ...base, products: withMeal({ name }) }), /saknar rätt produkt/);
    }
    assert.throws(() => validateManilaSolo({ ...base, products: withMeal({ available: false }) }), /inte tillgänglig/);
    assert.throws(() => validateManilaSolo({ ...base, products: withMeal({ category: 'Dessert' }) }), /fel produktkategori/);
    assert.throws(() => validateManilaSolo({ ...base, selection: { ...selection, mealId: 'd'.repeat(24) } }), /endast Pancit/);
    assert.throws(() => validateManilaSolo({ ...base, deliveryMethod: 'delivery', pickupOnlyIds: [mealId] }), /endast för avhämtning/);
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
