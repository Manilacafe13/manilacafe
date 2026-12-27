import mongoose from 'mongoose';

// The customer ID is the primary key: duplicate submissions cannot make another ticket.
const schema=new mongoose.Schema({
 _id:{type:mongoose.Schema.Types.ObjectId,required:true},
 email:{type:String,required:true,maxlength:254},
 requestedAt:{type:Date,required:true},
},{versionKey:false});
schema.index({requestedAt:1});
export default mongoose.models.accountDeletionRequest||mongoose.model('accountDeletionRequest',schema);
