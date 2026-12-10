import foodModel from '../models/foodmodel.js';
import { ProductSticker, ProductStickerSettings } from '../models/productStickerModel.js';
import { defaultSettings, normalizeSticker, normalizeSettings, validId, decorateProducts } from '../utils/productStickerLogic.js';

const getSettings = async () => (await ProductStickerSettings.findById('global').lean().maxTimeMS(2000)) || defaultSettings;
const handle = fn => async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try { return await fn(req, res); }
  catch (error) {
    const status = error.statusCode === 400 || error.name === 'ValidationError' ? 400 : 500;
    if (status === 500) console.error('Product stickers:', error.message);
    return res.status(status).json({ success: false, message: status === 400 ? error.message : 'Stickerhanteringen kunde inte slutföras.' });
  }
};
const fail = (res, status, message) => res.status(status).json({ success: false, message });
export const listStickers = handle(async (_req, res) => {
  const [stickers, products, settings] = await Promise.all([
    ProductSticker.find({}).sort({ priority: 1, _id: 1 }).lean(),
    foodModel.find({}).select('name category image').sort({ name: 1 }).lean(),
    getSettings()
  ]);
  return res.json({ success: true, stickers, products, settings });
});
export const saveSticker = handle(async (req, res) => {
  const id = req.body?.id;
  if (id != null && !validId(id)) return fail(res, 400, 'Ogiltigt sticker-ID.');
  const value = normalizeSticker(req.body?.sticker);
  if (value.productIds.length) {
    const count = await foodModel.countDocuments({ _id: { $in: value.productIds } });
    if (count !== value.productIds.length) return fail(res, 400, 'En produkt finns inte längre. Läs in listan igen.');
  }
  let sticker;
  if (id == null) sticker = await ProductSticker.create(value);
  else {
    const expected = req.body?.expectedUpdatedAt;
    if (typeof expected !== 'string' || !Number.isFinite(Date.parse(expected))) return fail(res, 400, 'Läs in stickern igen.');
    sticker = await ProductSticker.findOneAndUpdate({ _id: id, updatedAt: new Date(expected) }, { $set: value }, { new: true, runValidators: true });
    if (!sticker) return fail(res, 409, 'Stickern har ändrats eller tagits bort. Läs in listan igen.');
  }
  return res.status(id == null ? 201 : 200).json({ success: true, sticker });
});
export const removeSticker = handle(async (req, res) => {
  const { id, expectedUpdatedAt } = req.body || {};
  if (!validId(id) || typeof expectedUpdatedAt !== 'string' || !Number.isFinite(Date.parse(expectedUpdatedAt))) return fail(res, 400, 'Ogiltiga stickeruppgifter.');
  const removed = await ProductSticker.findOneAndDelete({ _id: id, updatedAt: new Date(expectedUpdatedAt) });
  if (!removed) return fail(res, 409, 'Stickern har ändrats eller tagits bort. Läs in listan igen.');
  return res.json({ success: true });
});
export const saveStickerSettings = handle(async (req, res) => {
  const value = normalizeSettings(req.body?.settings);
  const settings = await ProductStickerSettings.findByIdAndUpdate('global', { $set: value }, { upsert: true, new: true, runValidators: true });
  return res.json({ success: true, settings });
});
// One bulk lookup for the whole public product list, never a request per card.
// A temporary failure must not make products or checkout unavailable.
export async function attachProductStickers(foods) {
  const products = foods.map(food => food.toJSON());
  if (!products.length) return products;
  try {
    const settings = await getSettings();
    if (!settings.enabled) return decorateProducts(products, [], settings);
    const stickers = await ProductSticker.find({ enabled: true, productIds: { $in: foods.map(food => food._id) } }).lean().maxTimeMS(2000);
    return decorateProducts(products, stickers, settings);
  } catch (error) {
    console.error('Public product stickers unavailable:', error.message);
    return products.map(product => ({ ...product, productStickers: [] }));
  }
}
