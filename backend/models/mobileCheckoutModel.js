import mongoose from "mongoose";
const schema = new mongoose.Schema({
  webHash: {type:String,required:true,unique:true},
  readHash: {type:String,required:true,unique:true},
  items: [{_id:false,itemId:String,quantity:Number}],
  preferredMethod: {type:String,enum:["pickup","delivery"],default:undefined},
  userId: {type:mongoose.Schema.Types.ObjectId,default:null},
  orderId: {type:mongoose.Schema.Types.ObjectId,default:null},
  cancelled: {type:Boolean,default:false},
  sessionUrl: String,
  expiresAt: {type:Date,required:true,index:{expires:0}}
},{timestamps:true});
export default mongoose.models.mobileCheckout || mongoose.model("mobileCheckout",schema);
