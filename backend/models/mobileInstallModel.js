import mongoose from 'mongoose';
const schema=new mongoose.Schema({
 _id:{type:String,required:true},platform:{type:String,enum:['ios','android'],required:true},
 firstDay:{type:String,required:true,index:true},lastDay:{type:String,required:true,index:true},
 expiresAt:{type:Date,required:true,index:{expires:0}}
},{versionKey:false});
export default mongoose.models.mobileInstall||mongoose.model('mobileInstall',schema);
