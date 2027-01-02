import mongoose from 'mongoose';
import {areaIds} from '../services/unlockManila.js';
const {Schema}=mongoose;
const voteSchema=new Schema({
  _id:{type:Schema.Types.ObjectId,required:true},
  area:{type:String,enum:areaIds,required:true}
},{timestamps:true});
voteSchema.index({area:1});
const tipSchema=new Schema({
  requestId:{type:String,required:true,unique:true,immutable:true},
  area:{type:String,enum:areaIds,required:true},
  place:{type:String,required:true,maxlength:140},
  notes:{type:String,maxlength:350,default:''},
  reviewed:{type:Boolean,default:false}
},{timestamps:true});
tipSchema.index({reviewed:1,createdAt:-1});
tipSchema.index({createdAt:1},{expireAfterSeconds:365*24*60*60});
export const AreaVote=mongoose.models.unlockAreaVote||mongoose.model('unlockAreaVote',voteSchema);
export const LocationTip=mongoose.models.unlockLocationTip||mongoose.model('unlockLocationTip',tipSchema);

