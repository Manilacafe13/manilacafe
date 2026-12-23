import mongoose from 'mongoose';
const {Schema}=mongoose;
const schema=new Schema({
  requestId:{type:String,required:true,unique:true,immutable:true},
  kind:{type:String,required:true,enum:['subscription','business']},
  name:{type:String,required:true,maxlength:100},
  email:{type:String,required:true,maxlength:254},
  phone:{type:String,maxlength:30,default:''},
  company:{type:String,maxlength:150,default:''},
  city:{type:String,maxlength:100,default:''},
  notes:{type:String,maxlength:1200,default:''},
  frequency:{type:String,enum:['weekly','monthly']},
  selection:{type:String,enum:['desserts','meals','drinks','mixed']},
  fulfillment:{type:String,enum:['pickup','delivery']},
  businessType:{type:String,enum:['office','events','recurring','resale','vending','other']},
  people:{type:String,maxlength:80,default:''},
  status:{type:String,enum:['new','contacted','offered','accepted','closed'],default:'new'},
  offer:{type:String,maxlength:1800,default:''},
  closedAt:Date
},{timestamps:true});
schema.index({status:1,createdAt:-1});
schema.index({closedAt:1},{expireAfterSeconds:180*24*60*60});
export default mongoose.models.customerPlanInquiry || mongoose.model('customerPlanInquiry',schema);
