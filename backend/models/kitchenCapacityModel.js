import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  _id:{type:String,default:'default'},
  staff:{type:Number,min:1,max:10,required:true},
  extra:{type:Number,min:0,max:240,required:true},
  driverWait:{type:Number,min:0,max:240,required:true}
},{timestamps:true});
export default mongoose.models.kitchenCapacity || mongoose.model('kitchenCapacity',schema);
