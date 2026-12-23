import express from 'express';
import {rateLimit} from 'express-rate-limit';
import mongoose from 'mongoose';
import auth from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import Inquiry from '../models/customerPlanInquiry.js';
import {normalizeInquiry,normalizeReview,statuses} from '../services/customerPlans.js';

const router=express.Router();
const limiter=rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:'draft-8',legacyHeaders:false,
  message:{success:false,message:'För många förfrågningar. Försök igen om en stund.'}});
const fail=(res,error)=>{
  // Do not log request content, names or email addresses.
  console.error('Manila Business:',error?.name||'Error');
  return res.status(503).json({success:false,message:'Förfrågan kunde inte hanteras just nu. Försök igen senare.'});
};
router.post('/inquiries',limiter,async(req,res)=>{
  // Subscriptions are postponed. Preserve the model/normalizer for future use, but never accept a new private plan.
  if (req.body?.kind==='subscription') return res.status(403).json({success:false,message:'Privata kundplaner är inte öppna för intresseanmälningar.'});
  let fields;
  try {fields=normalizeInquiry(req.body);} catch(error) {return res.status(400).json({success:false,message:error.message});}
  try {
    // Retries with the same id are idempotent and reveal no previously stored information.
    await Inquiry.init();
    await Inquiry.create(fields);
    return res.status(201).json({success:true});
  } catch(error) {
    if (error.code===11000) return res.json({success:true});
    return fail(res,error);
  }
});
router.get('/admin/count',auth,adminAuth,async(req,res)=>{
  try{
    const count=await Inquiry.countDocuments({kind:'business',status:'new'});
    res.set('Cache-Control','private, no-store');
    return res.json({success:true,count});
  }catch(error){return fail(res,error);}
});
router.get('/admin',auth,adminAuth,async(req,res)=>{
  try {
    const {status,kind}=req.query;
    if ((status&&!statuses.includes(status))||(kind&&kind!=='business')) return res.status(400).json({success:false,message:'Ogiltigt filter.'});
    const filter={kind:'business',...(status?{status}:{})};
    const page=Number(req.query.page||1);
    if (!Number.isSafeInteger(page)||page<1||page>10000) return res.status(400).json({success:false,message:'Ogiltig sida.'});
    const [items,total,counts]=await Promise.all([
      Inquiry.find(filter).select('-requestId -__v').sort({createdAt:-1,_id:-1}).skip((page-1)*25).limit(25).lean(),
      Inquiry.countDocuments(filter),
      Inquiry.aggregate([{$match:{kind:'business'}},{$group:{_id:'$status',count:{$sum:1}}}])
    ]);
    res.set('Cache-Control','private, no-store');
    return res.json({success:true,items,total,counts:Object.fromEntries(counts.map(c=>[c._id,c.count]))});
  } catch(error){return fail(res,error);}
});
router.patch('/admin/:id',auth,adminAuth,async(req,res)=>{
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({success:false,message:'Ogiltig förfrågan.'});
  let review;
  try {review=normalizeReview(req.body);} catch(error){return res.status(400).json({success:false,message:error.message});}
  const timestamp=new Date(req.body?.expectedUpdatedAt);
  if (typeof req.body?.expectedUpdatedAt!=='string'||!Number.isFinite(timestamp.getTime())) return res.status(400).json({success:false,message:'Uppdatera förfrågan först.'});
  try {
    const item=await Inquiry.findOneAndUpdate({_id:req.params.id,kind:'business',updatedAt:timestamp},
      review.status==='closed'?{$set:{...review,closedAt:new Date()}}:{$set:review,$unset:{closedAt:1}},
      {new:true,runValidators:true}).select('-requestId -__v').lean();
    if (!item) return res.status(409).json({success:false,message:'Förfrågan har ändrats. Ladda om och försök igen.'});
    return res.json({success:true,item});
  } catch(error){return fail(res,error);}
});
export default router;
