import auth from "../middleware/auth.js";
import User from "../models/userModel.js";
import Order from "../models/orderModel.js";
import {accountOrder} from "../services/mobileAccount.js";
import mongoose from "mongoose";
import express from "express";

import {
  loginUser,
  registerUser
} from "../controllers/userControllers.js";

import {
  loginLimiter,
  registerLimiter
} from "../middleware/rateLimiters.js";


const userRouter = express.Router();


// ======================================================
// REGISTER USER
// ======================================================

userRouter.post(
  "/register",
  registerLimiter,
  registerUser
);


// ======================================================
// LOGIN USER
// ======================================================

userRouter.post(
  "/login",
  loginLimiter,
  loginUser
);


// Scoped mobile account: never accept a customer ID from the caller.
userRouter.get("/mobile-account",auth,async(req,res)=>{
  res.set("Cache-Control","private, no-store");
  if(!mongoose.isValidObjectId(req.userId))return res.status(401).json({success:false,message:"Logga in igen."});
  try{
    const user=await User.findOne({_id:req.userId,role:{$ne:"admin"}}).select("_id name").lean();
    if(!user)return res.status(401).json({success:false,message:"Logga in med ditt kundkonto."});
    const rows=await Order.find({userId:user._id,payment:true}).select("_id userId payment status deliveryMethod requestedDate requestedTime updatedAt paymentProcessedAt date createdAt amount items.name items.quantity").sort({createdAt:-1,_id:-1}).limit(100).lean();
    return res.json({success:true,data:{name:user.name,orders:rows.map(o=>accountOrder(o,user._id)).filter(Boolean)}});
  }catch{return res.status(503).json({success:false,message:"Kontot är tillfälligt otillgängligt."});}
});

// ======================================================
// EXPORT
// ======================================================

export default userRouter;