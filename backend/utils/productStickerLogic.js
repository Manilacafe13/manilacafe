// Pure helpers: no database or network dependencies.
export const defaultSettings = { enabled: true, maxVisible: 2 };
const invalid = message => { throw Object.assign(new Error(message), { statusCode: 400 }); };
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const idPattern = /^[a-f0-9]{24}$/i;
const hex = /^#[0-9a-f]{6}$/i;
export const validId = value => typeof value === 'string' && idPattern.test(value);
const text = (value, max, label, required = false) => {
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) invalid(`Ogiltigt ${label}.`);
  return value.trim();
};
const date = value => {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) invalid('Ogiltigt datum.');
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value) invalid('Ogiltigt datum.');
  return parsed;
};
export function normalizeSticker(value) {
  if (!object(value)) invalid('Sticker saknas.');
  const label = text(value.label, 32, 'namn', true);
  const icon = text(value.icon, 16, 'ikon');
  if (!hex.test(value.background) || typeof value.background !== 'string' || !hex.test(value.color) || typeof value.color !== 'string') invalid('Ange giltiga färger.');
  if (!['left','right'].includes(value.position) || !['small','normal','large'].includes(value.size)) invalid('Ogiltig placering eller storlek.');
  if (typeof value.enabled !== 'boolean') invalid('Ogiltig aktivering.');
  if (!Number.isInteger(value.priority) || value.priority < 0 || value.priority > 999) invalid('Prioritet måste vara 0–999.');
  if (!Array.isArray(value.productIds) || value.productIds.length > 2000 || !value.productIds.every(validId)) invalid('Ogiltigt produktval.');
  const startsAt = date(value.startsAt), endsAt = date(value.endsAt);
  if (startsAt && endsAt && startsAt >= endsAt) invalid('Sluttiden måste vara efter starttiden.');
  return { label, icon, background: value.background, color: value.color, position: value.position, size: value.size, enabled: value.enabled, priority: value.priority, productIds: [...new Set(value.productIds.map(id => id.toLowerCase()))], startsAt, endsAt };
}
export function normalizeSettings(value) {
  if (!object(value) || typeof value.enabled !== 'boolean' || !Number.isInteger(value.maxVisible) || value.maxVisible < 1 || value.maxVisible > 4) invalid('Välj 1–4 synliga stickers.');
  return { enabled: value.enabled, maxVisible: value.maxVisible };
}
export function isActive(sticker, now = new Date()) {
  return sticker.enabled === true && (!sticker.startsAt || new Date(sticker.startsAt) <= now) && (!sticker.endsAt || new Date(sticker.endsAt) > now);
}
export function decorateProducts(products, stickers, settings = defaultSettings, now = new Date()) {
  if (!settings.enabled) return products.map(product => ({ ...product, productStickers: [] }));
  const byProduct = new Map(products.map(product => [String(product._id), []]));
  const sorted = [...stickers].sort((a,b) => a.priority-b.priority || String(a._id).localeCompare(String(b._id)));
  for (const sticker of sorted) {
    if (!isActive(sticker, now)) continue;
    const { _id, label, icon, background, color, position, size, startsAt, endsAt } = sticker;
    const publicSticker = { _id, label, icon, background, color, position, size, startsAt, endsAt };
    for (const id of sticker.productIds || []) {
      const target = byProduct.get(String(id));
      if (target && target.length < settings.maxVisible) target.push(publicSticker);
    }
  }
  return products.map(product => ({ ...product, productStickers: byProduct.get(String(product._id)) || [] }));
}
