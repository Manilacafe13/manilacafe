import mongoose from 'mongoose';
import foodModel from '../models/foodmodel.js';
import { normalizeBigSize } from '../utils/bigSize.js';

export const updateBigSize = async (req, res) => {
  const { id, bigSize } = req.body ?? {};
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id) || !bigSize || typeof bigSize !== 'object' || Array.isArray(bigSize)) {
    return res.status(400).json({ success: false, message: 'Ogiltiga Big Size-inställningar.' });
  }
  let value;
  try { value = normalizeBigSize(bigSize); }
  catch (error) { return res.status(400).json({ success: false, message: error.message }); }
  try {
    const product = await foodModel.findOneAndUpdate(
      { _id: id, category: /^big size$/i },
      { $set: { bigSize: value } },
      { returnDocument: 'after', runValidators: true }
    );
    if (!product) return res.status(404).json({ success: false, message: 'Big Size-produkten hittades inte.' });
    return res.json({ success: true, data: product });
  } catch (error) {
    console.error('Big Size settings:', error.message);
    return res.status(500).json({ success: false, message: 'Inställningarna kunde inte sparas.' });
  }
};
