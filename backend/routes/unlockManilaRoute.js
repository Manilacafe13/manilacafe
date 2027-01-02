import express from 'express';
import mongoose from 'mongoose';
import {rateLimit} from 'express-rate-limit';
import auth,{optionalAuthMiddleware} from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import userModel from '../models/userModel.js';
import {AreaVote,LocationTip} from '../models/unlockManila.js';
import {formatAreaCounts,normalizeArea,normalizeTip} from '../services/unlockManila.js';

const router=express.Router();
const limited=rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:'draft-8',legacyHeaders:false,
  message:{success:false,message:'För många försök. Vänta en stund.'}});
const fail=(res,error)=>{
  console.error('Unlock Manila:',error?.name||'Error');
  return res.status(503).json({success:false,message:'Funktionen är tillfälligt otillgänglig. Försök igen.'});
};
const invalid=(res,error)=>res.status(400).json({success:false,message:error.message});
const getAreas=async()=>formatAreaCounts(await AreaVote.aggregate([{$group:{_id:'$area',count:{$sum:1}}}]));
async function existingAccount(req,res,next) {
  try {
    if(!mongoose.isValidObjectId(req.userId)||!await userModel.exists({_id:req.userId}))
      return res.status(401).json({success:false,message:'Logga in med ett giltigt kundkonto.'});
    next();
  } catch(error) {return fail(res,error);}
}
async function overview(req,res){
  const voter=mongoose.isValidObjectId(req.userId)?req.userId:null;
  const [areas,own]=await Promise.all([getAreas(),voter?AreaVote.findById(voter).select('area').lean():null]);
  res.set('Cache-Control','private, no-store');
  return res.json({success:true,areas,myArea:own?.area||null});
}
router.get('/areas',optionalAuthMiddleware,async(req,res)=>{
  try {return await overview(req,res);} catch(error){return fail(res,error);}
});
router.post('/vote',limited,auth,existingAccount,async(req,res)=>{
  let area;
  try {area=normalizeArea(req.body?.area);}catch(error){return invalid(res,error);}
  try{
    // One document per account; choosing a new area replaces the old vote.
    try{
      await AreaVote.updateOne({_id:req.userId},{$set:{area}},{upsert:true,runValidators:true});
    }catch(error){
      if(error.code!==11000)throw error;
      await AreaVote.updateOne({_id:req.userId},{$set:{area}},{runValidators:true});
    }
    return await overview(req,res);
  }catch(error){return fail(res,error);}
});
router.delete('/vote',limited,auth,existingAccount,async(req,res)=>{
  try{
    await AreaVote.deleteOne({_id:req.userId});
    return await overview(req,res);
  }catch(error){return fail(res,error);}
});
router.post('/tips',limited,auth,existingAccount,async(req,res)=>{
  let fields;
  try {fields=normalizeTip(req.body);}catch(error){return invalid(res,error);}
  try {
    // No customer identity, email or IP is stored with a location tip.
    await LocationTip.init();
    await LocationTip.create(fields);
    return res.status(201).json({success:true});
  }catch(error){
    if(error.code===11000)return res.json({success:true});
    return fail(res,error);
  }
});
router.get('/admin',auth,adminAuth,async(req,res)=>{
  try{
    const page=Number(req.query.page||1);
    if(!Number.isSafeInteger(page)||page<1||page>10000)return res.status(400).json({success:false,message:'Ogiltig sida.'});
    const [areas,tips,total,newTips]=await Promise.all([
      getAreas(),LocationTip.find().select('-requestId -__v').sort({reviewed:1,createdAt:-1,_id:-1}).skip((page-1)*25).limit(25).lean(),
      LocationTip.countDocuments(),LocationTip.countDocuments({reviewed:false})
    ]);
    res.set('Cache-Control','private, no-store');
    return res.json({success:true,areas,tips,total,newTips});
  }catch(error){return fail(res,error);}
});
router.patch('/admin/tips/:id',auth,adminAuth,async(req,res)=>{
  if(!mongoose.isValidObjectId(req.params.id)||typeof req.body?.reviewed!=='boolean')return res.status(400).json({success:false,message:'Ogiltigt tips.'});
  try {
    const tip=await LocationTip.findByIdAndUpdate(req.params.id,{$set:{reviewed:req.body.reviewed}},{new:true,runValidators:true}).select('-requestId -__v').lean();
    if(!tip)return res.status(404).json({success:false,message:'Tipset finns inte längre.'});
    return res.json({success:true,tip});
  }catch(error){return fail(res,error);}
});
export default router;

