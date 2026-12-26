import mongoose from 'mongoose';
const {Schema}=mongoose;
const deviceSchema=new Schema({
 token:{type:String,required:true,unique:true},userId:{type:Schema.Types.ObjectId,required:true,index:true},activeFrom:{type:Date,required:true},expiresAt:{type:Date,required:true},enabled:{type:Boolean,default:true}
},{timestamps:true});
deviceSchema.index({expiresAt:1},{expireAfterSeconds:0});
const deliverySchema=new Schema({
 _id:{type:String},deviceId:{type:Schema.Types.ObjectId,required:true},state:{type:String,enum:['pending','sending','accepted','delivered','failed'],default:'pending'},attempts:{type:Number,default:0},nextAt:{type:Date,required:true},lease:{type:String},ticket:{type:String},expiresAt:{type:Date,required:true}
},{timestamps:true});
deliverySchema.index({expiresAt:1},{expireAfterSeconds:0});
deliverySchema.index({state:1,nextAt:1});
export const AdminPushDevice=mongoose.models.AdminPushDevice||mongoose.model('AdminPushDevice',deviceSchema);
export const AdminPushDelivery=mongoose.models.AdminPushDelivery||mongoose.model('AdminPushDelivery',deliverySchema);
