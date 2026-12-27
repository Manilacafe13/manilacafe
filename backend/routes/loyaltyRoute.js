import express from 'express';
import mongoose from 'mongoose';
import Stripe from 'stripe';
import auth from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import foodModel from '../models/foodmodel.js';
import userModel from '../models/userModel.js';
import orderModel from '../models/orderModel.js';
import { LoyaltyAccount, LoyaltySettings, LoyaltyReward, LoyaltyLedger } from '../models/loyaltyModel.js';
import { getLoyaltySettings } from '../services/loyaltyService.js';
import { grossUnitOre } from '../services/loyaltyRules.js';
import { rewardsActivationError } from '../services/loyaltyReadiness.js';
import { countHistoryCandidates,historyVersion,importHistoryBatch } from '../services/loyaltyHistoryService.js';
const router = express.Router();
const handle = fn => async(req,res) => {
  try { await fn(req,res); } catch(error) {
    console.error('Manila Rewards:', error.message);
    res.status(503).json({success:false,message:'Manila Rewards är tillfälligt otillgängligt.'});
  }
};
router.get('/public',handle(async(req,res)=>{
  const settings=await getLoyaltySettings();
  res.set('Cache-Control','no-store');
  res.json({success:true,enabled:settings.enabled===true,minimumOre:settings.minimumOre,firstCapOre:settings.firstCapOre??6000,secondCapOre:settings.secondCapOre??10000,firstProducts:settings.firstProducts,secondProducts:settings.secondProducts});
}));
router.get('/me',auth,handle(async(req,res)=>{
  if (!mongoose.isValidObjectId(req.userId) || !await userModel.exists({_id:req.userId})) return res.status(401).json({success:false,message:'Logga in igen.'});
  const [settings,account,rewards] = await Promise.all([getLoyaltySettings(),LoyaltyAccount.findById(req.userId).lean(),LoyaltyReward.find({userId:req.userId,state:{$in:['available','reserved']}}).sort({milestone:1}).lean()]);
  const count = account?.count || 0;
  res.set('Cache-Control','private, no-store');
  res.json({success:true,enabled:settings.enabled,minimumOre:settings.minimumOre,firstCapOre:settings.firstCapOre??6000,secondCapOre:settings.secondCapOre??10000,firstProducts:settings.firstProducts,secondProducts:settings.secondProducts,count,rewards:rewards.map(r=>({id:r._id,milestone:r.milestone,capOre:r.capOre,productIds:r.productIds,state:r.state}))});
}));
router.get('/admin',auth,adminAuth,handle(async(req,res)=>{
  const [settings,products,members,stamps,reversals,rewards,totals,redeemedTotals,holds] = await Promise.all([
    getLoyaltySettings(),foodModel.find({archived:{$ne:true}}).select('name price category').sort({name:1}).lean(),
    LoyaltyAccount.countDocuments({count:{$gt:0}}),LoyaltyLedger.countDocuments({kind:'earn'}),LoyaltyLedger.countDocuments({kind:'reverse'}),
    LoyaltyReward.aggregate([{$group:{_id:'$state',count:{$sum:1}}}]),
    orderModel.aggregate([{$match:{loyaltyStampState:'earned'}},{$group:{_id:null,productSales:{$sum:{$add:['$subtotal','$vatAmount']}}}}]),
    orderModel.aggregate([{$match:{loyaltyReservationStatus:'used',payment:true}},{$group:{_id:null,rewardValue:{$sum:'$loyaltyDiscountAmount'}}}]),
    orderModel.countDocuments({loyaltyReservationStatus:'reserved',payment:false,$or:[{stripeSessionId:{$exists:false}},{stripeSessionId:null}]})
  ]);
  res.set('Cache-Control','private, no-store');
  res.json({success:true,settings:{...settings,settingsVersion:settings.updatedAt?new Date(settings.updatedAt).toISOString():null},products:products.map(p=>({...p,priceIncludingVat:grossUnitOre(p.price)/100})),stats:{members,stamps,reversals,rewards:Object.fromEntries(rewards.map(r=>[r._id,r.count])),productSales:totals[0]?.productSales||0,rewardValue:redeemedTotals[0]?.rewardValue||0,holds}});
}));
router.put('/admin',auth,adminAuth,handle(async(req,res)=>{
  const {enabled,minimumOre,firstCapOre=6000,secondCapOre=10000,firstProducts,secondProducts} = req.body || {};
  if (![firstCapOre,secondCapOre].every(n=>Number.isSafeInteger(n)&&n>=100&&n<=10000)||firstCapOre>secondCapOre) return res.status(400).json({success:false,message:'Ange giltiga belöningsvärden upp till 100 kr. Nivå 1 får inte vara högre än nivå 2.'});
  const validIds = ids => Array.isArray(ids) && ids.length<=100 && ids.every(v=>typeof v==='string' && /^[a-f0-9]{24}$/i.test(v)) && new Set(ids.map(v=>v.toLowerCase())).size===ids.length;
  if (typeof enabled!=='boolean'||!Number.isSafeInteger(minimumOre)||minimumOre<10000||minimumOre>1000000||!validIds(firstProducts)||!validIds(secondProducts)||(enabled&&(!firstProducts.length||!secondProducts.length))) return res.status(400).json({success:false,message:'Välj produkter för båda nivåerna och ett minimibelopp på minst 100 kr.'});
  const products = await foodModel.find({_id:{$in:[...firstProducts,...secondProducts]},archived:{$ne:true}}).select('name price').lean();
  const byId = new Map(products.map(p=>[String(p._id),p]));
  const allowed = (ids,cap) => ids.every(id=>{const p=byId.get(id.toLowerCase());return p && grossUnitOre(p.price)>0 && grossUnitOre(p.price)<=cap;});
  if (enabled && (!allowed(firstProducts,firstCapOre)||!allowed(secondProducts,secondCapOre))) return res.status(400).json({success:false,message:'Båda belöningsnivåerna måste innehålla produkter inom respektive vald belöningsgräns. Kontrollera produktpriserna.'});
  if (enabled) {
    await Promise.all([LoyaltySettings,LoyaltyAccount,LoyaltyReward,LoyaltyLedger].map(model=>model.init()));
    const readinessError=await rewardsActivationError({
      makeStripe:key=>new Stripe(key,{timeout:8000,maxNetworkRetries:0}),
      verifyMongo:async()=>{
        const session=await mongoose.startSession();
        try {await session.withTransaction(async()=>{await LoyaltySettings.findById('main').session(session).lean();});}
        finally{await session.endSession();}
      }
    });
    if(readinessError)return res.status(409).json({success:false,message:readinessError});
  }
  const values={enabled,minimumOre,firstCapOre,secondCapOre,firstProducts,secondProducts};
  const expected=req.body?.expectedSettingsVersion;
  let settings;
  if(expected!==undefined){
    if(expected!==null&&(typeof expected!=="string"||!Number.isFinite(Date.parse(expected))))return res.status(400).json({success:false,message:"Uppdatera lojalitetsinställningarna först."});
    if(expected===null){try{settings=await LoyaltySettings.create({_id:"main",...values});}catch(e){if(e.code===11000)return res.status(409).json({success:false,message:"Inställningarna har ändrats."});throw e;}}
    else settings=await LoyaltySettings.findOneAndUpdate({_id:"main",updatedAt:new Date(expected)},{$set:values},{new:true,runValidators:true});
    if(!settings)return res.status(409).json({success:false,message:"Inställningarna har ändrats. Uppdatera först."});
  }else settings=await LoyaltySettings.findOneAndUpdate({_id:'main'},{$set:values},{upsert:true,new:true,runValidators:true});
  res.json({success:true,settings});
}));
async function validHistorySettings(){
  const settings=await LoyaltySettings.findById('main').lean();
  if(!settings || !historyVersion(settings) || !settings.firstProducts?.length || !settings.secondProducts?.length ||
    !Number.isSafeInteger(settings.minimumOre) || settings.minimumOre<10000) return null;
  const firstCap=settings.firstCapOre??6000,secondCap=settings.secondCapOre??10000;
  if(![firstCap,secondCap].every(n=>Number.isSafeInteger(n)&&n>=100&&n<=10000)||firstCap>secondCap)return null;
  const products=await foodModel.find({_id:{$in:[...settings.firstProducts,...settings.secondProducts]}}).select('price').lean();
  const prices=new Map(products.map(p=>[String(p._id),grossUnitOre(p.price)]));
  const allowed=(ids,cap)=>ids.every(id=>prices.get(String(id))>0&&prices.get(String(id))<=cap);
  return allowed(settings.firstProducts,firstCap)&&allowed(settings.secondProducts,secondCap)?settings:null;
}
router.get('/admin/history',auth,adminAuth,handle(async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  const settings=await validHistorySettings();
  if(!settings)return res.status(400).json({success:false,message:'Spara giltiga belöningsprodukter för båda nivåerna först.'});
  res.json({success:true,candidates:await countHistoryCandidates(),version:historyVersion(settings)});
}));
router.post('/admin/history',auth,adminAuth,handle(async(req,res)=>{
  const {version,after}=req.body||{};
  if(typeof version!=='string'||(after!=null&&(typeof after!=='string'||!/^[a-f0-9]{24}$/i.test(after))))return res.status(400).json({success:false,message:'Förhandsgranska historiken igen.'});
  const settings=await validHistorySettings();
  if(!settings||version!==historyVersion(settings))return res.status(409).json({success:false,message:'Belöningsvillkoren har ändrats. Förhandsgranska igen.'});
  if(!process.env.STRIPE_SECRET_KEY)return res.status(503).json({success:false,message:'Stripe saknas i den här miljön. Historiska betalningar kan inte verifieras.'});
  // No charges, refunds or customer creation: Stripe is read-only here.
  const stripe=new Stripe(process.env.STRIPE_SECRET_KEY,{timeout:8000,maxNetworkRetries:0});
  try {
    const result=await importHistoryBatch({settings,after,stripe});
    res.json({success:true,...result});
  }catch(error){
    if(error.message==='HISTORY_SETTINGS_CHANGED')return res.status(409).json({success:false,message:'Belöningsvillkoren har ändrats. Förhandsgranska igen.'});
    throw error;
  }
}));
export default router;
