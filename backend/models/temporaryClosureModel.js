import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  date: {type:String, required:true, index:true},
  start: {type:Number, required:true, min:0, max:1439},
  end: {type:Number, required:true, min:1, max:1440},
  message: {type:String, maxlength:240, default:''}
}, {timestamps:true});
export default mongoose.models.TemporaryClosure || mongoose.model('TemporaryClosure',schema);
