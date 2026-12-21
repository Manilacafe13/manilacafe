import express from 'express';
import mongoose from 'mongoose';
import auth from '../middleware/auth.js';
import adminAuth from '../middleware/adminAuth.js';
import foodModel from '../models/foodmodel.js';
import userModel from '../models/userModel.js';
import orderModel from '../models/orderModel.js';
import { LoyaltyAccount, LoyaltySettings, LoyaltyReward, LoyaltyLedger } from '../models/loyaltyModel.js';
import { getLoyaltySettings } from '../services/loyaltyService.js';
import { grossUnitOre } from '../services/loyaltyRules.js';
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
  res.json({success:true,enabled:settings.enabled===true,minimumOre:settings.minimumOre,firstCapOre:settings.firstCapOre??5500,secondCapOre:settings.secondCapOre??10000});
}));
router.get('/me',auth,handle(async(req,res)=>{
  if (!mongoose.isValidObjectId(req.userId) || !await userModel.exists({_id:req.userId})) return res.status(401).json({success:false,message:'Logga in igen.'});
  const [settings,account,rewards] = await Promise.all([getLoyaltySettings(),LoyaltyAccount.findById(req.userId).lean(),LoyaltyReward.find({userId:req.userId,state:{$in:['available','reserved']}}).sort({milestone:1}).lean()]);
  const count = account?.count || 0;
  res.set('Cache-Control','private, no-store');
  res.json({success:true,enabled:settings.enabled,minimumOre:settings.minimumOre,firstCapOre:settings.firstCapOre??5500,secondCapOre:settings.secondCapOre??10000,count,rewards:rewards.map(r=>({id:r._id,milestone:r.milestone,capOre:r.capOre,productIds:r.productIds,state:r.state}))});
}));
router.get('/admin',auth,adminAuth,handle(async(req,res)=>{
  const [settings,products,members,stamps,reversals,rewards,totals,redeemedTotals,holds] = await Promise.all([
    getLoyaltySettings(),foodModel.find({}).select('name price category').sort({name:1}).lean(),
    LoyaltyAccount.countDocuments({count:{$gt:0}}),LoyaltyLedger.countDocuments({kind:'earn'}),LoyaltyLedger.countDocuments({kind:'reverse'}),
    LoyaltyReward.aggregate([{$group:{_id:'$state',count:{$sum:1}}}]),
    orderModel.aggregate([{$match:{loyaltyStampState:'earned'}},{$group:{_id:null,productSales:{$sum:{$add:['$subtotal','$vatAmount']}}}}]),
    orderModel.aggregate([{$match:{loyaltyReservationStatus:'used',payment:true}},{$group:{_id:null,rewardValue:{$sum:'$loyaltyDiscountAmount'}}}]),
    orderModel.countDocuments({loyaltyReservationStatus:'reserved',payment:false,$or:[{stripeSessionId:{$exists:false}},{stripeSessionId:null}]})
  ]);
  res.set('Cache-Control','private, no-store');
  res.json({success:true,settings,products:products.map(p=>({...p,priceIncludingVat:grossUnitOre(p.price)/100})),stats:{members,stamps,reversals,rewards:Object.fromEntries(rewards.map(r=>[r._id,r.count])),productSales:totals[0]?.productSales||0,rewardValue:redeemedTotals[0]?.rewardValue||0,holds}});
}));
router.put('/admin',auth,adminAuth,handle(async(req,res)=>{
  const {enabled,minimumOre,firstCapOre=6000,secondCapOre=10000,firstProducts,secondProducts} = req.body || {};
  if (![firstCapOre,secondCapOre].every(n=>Number.isSafeInteger(n)&&n>=100&&n<=10000)||firstCapOre>secondCapOre) return res.status(400).json({success:false,message:'Ange giltiga belöningsvärden upp till 100 kr. Nivå 1 får inte vara högre än nivå 2.'});
  const validIds = ids => Array.isArray(ids) && ids.length<=100 && ids.every(v=>typeof v==='string' && /^[a-f0-9]{24}$/i.test(v)) && new Set(ids.map(v=>v.toLowerCase())).size===ids.length;
  if (typeof enabled!=='boolean'||!Number.isSafeInteger(minimumOre)||minimumOre<10000||minimumOre>1000000||!validIds(firstProducts)||!validIds(secondProducts)||(enabled&&(!firstProducts.length||!secondProducts.length))) return res.status(400).json({success:false,message:'Välj produkter för båda nivåerna och ett minimibelopp på minst 100 kr.'});
  const products = await foodModel.find({_id:{$in:[...firstProducts,...secondProducts]}}).select('name price').lean();
  const byId = new Map(products.map(p=>[String(p._id),p]));
  const allowed = (ids,cap,sago) => ids.every(id=>{const p=byId.get(id.toLowerCase());return p && grossUnitOre(p.price)>0 && grossUnitOre(p.price)<=cap && (!sago || /sago/i.test(p.name));});
  if (enabled && (!allowed(firstProducts,firstCapOre,true)||!allowed(secondProducts,secondCapOre,false))) return res.status(400).json({success:false,message:'Nivå 1 måste vara Sago inom vald belöningsgräns. Nivå 2 måste ligga inom sin valda gräns. Kontrollera produktpriserna.'});
  if (enabled) await Promise.all([LoyaltySettings,LoyaltyAccount,LoyaltyReward,LoyaltyLedger].map(model=>model.init()));
  const settings = await LoyaltySettings.findOneAndUpdate({_id:'main'},{$set:{enabled,minimumOre,firstCapOre,secondCapOre,firstProducts,secondProducts}},{upsert:true,new:true,runValidators:true});
  res.json({success:true,settings});
}));
export default router;
