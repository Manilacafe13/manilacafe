import {optionalAuthMiddleware} from "../middleware/auth.js";
import User from "../models/userModel.js";
import mongoose from "mongoose";
import {customerPushEnabled,registerCustomerPush,unregisterCustomerPush} from '../services/customerPush.js';
import express from "express";
import {rateLimit} from "express-rate-limit";
import Checkout from "../models/mobileCheckoutModel.js";
import {checkoutOrigin,createKey,hashKey,snapshot,findCheckout,readCheckout,validPreferredMethod} from "../services/mobileCheckout.js";
const router=express.Router();
router.use((req,res,next)=>{res.set("Cache-Control","no-store");next();});
router.use(rateLimit({windowMs:60_000,limit:120,standardHeaders:true,legacyHeaders:false}));
router.get("/capabilities",(req,res)=>res.json({enabled:!!checkoutOrigin()}));
router.post("/create",optionalAuthMiddleware,async(req,res)=>{
  const origin=checkoutOrigin();if(!origin)return res.status(503).json({message:"Mobilkassan är inte aktiverad."});
  let userId=null;
  if(req.headers.authorization||req.headers.token){
    if(!mongoose.isValidObjectId(req.userId)||!await User.exists({_id:req.userId,role:{$ne:"admin"}}))return res.status(401).json({message:"Logga in på ditt kundkonto igen."});
    userId=req.userId;
  }
  const items=snapshot(req.body?.items);if(!items)return res.status(400).json({message:"Ogiltig varukorg."});
  const preferredMethod=req.body?.preferredMethod;
  if(preferredMethod!==undefined&&!validPreferredMethod(preferredMethod))return res.status(400).json({message:"Ogiltigt leveranssätt."});
  const webKey=createKey(),readKey=createKey(),expiresAt=new Date(Date.now()+7*86400_000);
  await Checkout.create({webHash:hashKey(webKey),readHash:hashKey(readKey),items,expiresAt,userId,preferredMethod});
  return res.status(201).json({handoffUrl:origin+"/mobilkassa#"+webKey,readKey,expiresAt});
});
router.post("/cart",async(req,res)=>res.json(await readCheckout(await findCheckout(req.body?.webKey,"web"),true)));
router.post("/status",async(req,res)=>res.json(await readCheckout(await findCheckout(req.body?.readKey,"read"))));
router.post("/cancel",async(req,res)=>{
  const readHash=hashKey(req.body?.readKey);
  if(!readHash)return res.status(400).json({state:"invalid"});
  await Checkout.updateOne({readHash,orderId:null,cancelled:false,expiresAt:{$gt:new Date()}},{$set:{cancelled:true}});
  return res.json(await readCheckout(await findCheckout(req.body?.readKey,"read")));
});
router.get("/push",(req,res)=>res.json({enabled:customerPushEnabled()}));
router.post("/push/register",async(req,res)=>{
 try{res.json({success:true,data:await registerCustomerPush(req.body?.code,req.body?.token)});}
 catch(e){res.status(e.status||503).json({success:false,message:e.status?e.message:"Notiser kunde inte aktiveras."});}
});
router.post("/push/unregister",async(req,res)=>{
 try{await unregisterCustomerPush(req.body?.code,req.body?.token);res.json({success:true});}
 catch(e){res.status(e.status||503).json({success:false,message:e.status?e.message:"Notiser kunde inte stängas av."});}
});
export default router;
