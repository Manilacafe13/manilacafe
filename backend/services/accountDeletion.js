import bcrypt from 'bcrypt';
import User from '../models/userModel.js';
import Request from '../models/accountDeletionModel.js';

const fail=(status,message)=>Object.assign(Error(message),{status});
export function validDeletionPassword(password){
 return typeof password==='string'&&password.length>0&&Buffer.byteLength(password,'utf8')<=1024;
}
export async function requestAccountDeletion(userId,password,{users=User,requests=Request,compare=bcrypt.compare,now=new Date()}={}){
 if(typeof userId!=='string'||!/^[a-f0-9]{24}$/i.test(userId))throw fail(401,'Logga in igen.');
 if(!validDeletionPassword(password))throw fail(400,'Ange ditt lösenord.');
 const user=await users.findOne({_id:userId,role:{$ne:'admin'}}).select('_id email password').lean();
 if(!user||!await compare(password,user.password))throw fail(403,'Lösenordet kunde inte bekräftas.');
 // Always use the authenticated customer's email. Never trust an email or ID in the body.
 const update={$setOnInsert:{email:user.email,requestedAt:now}};
 try{
  return await requests.findOneAndUpdate({_id:user._id},update,{upsert:true,new:true}).lean();
 }catch(e){
  if(e.code!==11000)throw e;
  const existing=await requests.findById(user._id).lean();
  if(!existing)throw e;
  return existing;
 }
}
