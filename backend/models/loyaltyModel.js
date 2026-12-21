import mongoose from 'mongoose';
const { Schema } = mongoose;
const id = Schema.Types.ObjectId;
const options = { timestamps: true };
const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);
export const LoyaltySettings = model('loyaltySettings', new Schema({
  _id: { type: String }, enabled: { type: Boolean, default: false },
  minimumOre: { type: Number, default: 10000, min: 10000 },
  firstCapOre: { type: Number, default: 6000, min: 100, max: 10000 },
  secondCapOre: { type: Number, default: 10000, min: 100, max: 10000 },
  firstProducts: [{ type: id }], secondProducts: [{ type: id }]
}, options));
export const LoyaltyAccount = model('loyaltyAccount', new Schema({
  _id: { type: id }, count: { type: Number, default: 0, min: 0 }
}, options));
const rewardSchema = new Schema({
  userId: { type: id, required: true }, milestone: { type: Number, required: true },
  productIds: [{ type: id }], capOre: { type: Number, required: true },
  state: { type: String, enum: ['available','reserved','used','revoked'], default: 'available' },
  orderId: { type: id, default: null }, reservedAt: Date, usedAt: Date
}, options);
rewardSchema.index({ userId: 1, milestone: 1 }, { unique: true });
export const LoyaltyReward = model('loyaltyReward', rewardSchema);
const ledgerSchema = new Schema({
  userId: { type: id, required: true }, orderId: { type: id, required: true },
  sequence: { type: Number, required: true }, kind: { type: String, enum: ['earn','reverse'], required: true }, delta: { type: Number, required: true }
}, options);
ledgerSchema.index({ orderId: 1, sequence: 1 }, { unique: true });
export const LoyaltyLedger = model('loyaltyLedger', ledgerSchema);
