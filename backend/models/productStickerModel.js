import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  label: { type: String, required: true, trim: true, maxlength: 32 },
  icon: { type: String, default: '', maxlength: 16 },
  background: { type: String, required: true, match: /^#[0-9a-f]{6}$/i },
  color: { type: String, required: true, match: /^#[0-9a-f]{6}$/i },
  position: { type: String, enum: ['left','right'], default: 'left' },
  size: { type: String, enum: ['small','normal','large'], default: 'normal' },
  enabled: { type: Boolean, default: true },
  priority: { type: Number, min: 0, max: 999, default: 10, validate: Number.isInteger },
  productIds: { type: [mongoose.Schema.Types.ObjectId], default: [], validate: v => v.length <= 2000 },
  startsAt: { type: Date, default: null },
  endsAt: { type: Date, default: null }
}, { timestamps: true });
schema.index({ enabled: 1, productIds: 1 });
const settingsSchema = new mongoose.Schema({
  _id: { type: String, default: 'global' },
  enabled: { type: Boolean, default: true },
  maxVisible: { type: Number, min: 1, max: 4, default: 2, validate: Number.isInteger }
});
export const ProductSticker = mongoose.models.ProductSticker || mongoose.model('ProductSticker', schema);
export const ProductStickerSettings = mongoose.models.ProductStickerSettings || mongoose.model('ProductStickerSettings', settingsSchema);
