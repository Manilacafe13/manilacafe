// Fixed legacy Manila Solo composition. Keep synchronized with the
// server-owned name allowlist; the server additionally verifies exact IDs.
export const SOLO_PRODUCT_NAMES = Object.freeze({
  mealId: Object.freeze(['pancit', 'pancit med rakor']),
  dessertId: Object.freeze(['golden turon & ube ice cream']),
  drinkId: Object.freeze(['ube caramel twirl'])
});

export const normalizeSoloName = value => String(value ?? '').trim().toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');

export const matchesSoloProductName = (key, name) =>
  Object.hasOwn(SOLO_PRODUCT_NAMES, key) &&
  SOLO_PRODUCT_NAMES[key].includes(normalizeSoloName(name));
