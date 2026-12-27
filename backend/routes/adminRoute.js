import AccountDeletion from "../models/accountDeletionModel.js";
import {statsEnabled,summarizeInstalls} from "../services/mobileStats.js";

import express from "express";
import {pushEnabled,registerAdminPush,unregisterAdminPush} from "../services/adminPush.js";

import {
  loginAdmin
} from "../controllers/adminController.js";

import {
  loginLimiter
} from "../middleware/rateLimiters.js";

import authMiddleware from "../middleware/auth.js";
import adminAuth from "../middleware/adminAuth.js";


const adminRouter = express.Router();


// ======================================================
// SHARED ADMIN AUTHENTICATION
// Used by admin panel and Manila Café Livechat
// ======================================================

export const requireAdmin = (req, res, next) => {

  authMiddleware(req, res, (error) => {

    if (error) {
      return next(error);
    }

    return adminAuth(req, res, next);

  });

};


// ======================================================
// ADMIN LOGIN
// ======================================================

adminRouter.post(
  "/login",
  loginLimiter,
  loginAdmin
);


// ======================================================
// VERIFY ADMIN SESSION
// ======================================================

adminRouter.get(
  "/verify",
  requireAdmin,
  (req, res) => {

    return res.status(200).json({

      success: true,

      message: "Admin session is valid.",

      user: req.user

    });

  }
);


// Native admin requires version-aware mutations. Older deployments remain read-only.
adminRouter.get("/mobile-capabilities", requireAdmin, (_req, res) => {
  res.set("Cache-Control", "no-store");
  return res.json({success:true, data:{version:1, orderWrites:true, caseWrites:true, stockWrites:true, operationsWrites:true, catalogWrites:true, promotionWrites:true}});
});

// Read-only aggregate analytics. Never return individual installation IDs.
adminRouter.get("/mobile-stats",requireAdmin,async(_req,res)=>{
  res.set("Cache-Control","private, no-store");
  if(!statsEnabled())return res.json({success:true,data:{enabled:false}});
  try{res.json({success:true,data:{enabled:true,...await summarizeInstalls()}});}
  catch{res.status(503).json({success:false,message:"Appstatistiken kunde inte hämtas."});}
});

// Staff action queue. Only the verified admin role can see the contact details.
adminRouter.get("/account-deletions",requireAdmin,async(_req,res)=>{
 res.set("Cache-Control","private, no-store");
 try{
  const [total,rows]=await Promise.all([AccountDeletion.countDocuments(),AccountDeletion.find().select("_id email requestedAt").sort({requestedAt:1,_id:1}).limit(100).lean()]);
  return res.json({success:true,data:{total,items:rows.map(r=>({id:String(r._id),email:r.email,requestedAt:r.requestedAt}))}});
 }catch{return res.status(503).json({success:false,message:"Kontoraderingar kunde inte hämtas."});}
});

// Push registration is authenticated, uses the verified current role and is disabled by default.
adminRouter.get("/mobile-push",requireAdmin,(_req,res)=>{
  res.set("Cache-Control","private, no-store");
  return res.json({success:true,data:{enabled:pushEnabled()}});
});
adminRouter.post("/mobile-push/register",requireAdmin,async(req,res)=>{
  try{const data=await registerAdminPush(req.user.id,req.body?.token);return res.json({success:true,data});}
  catch(error){return res.status(error.status||503).json({success:false,message:error.status?error.message:"Notiser kunde inte aktiveras."});}
});
adminRouter.post("/mobile-push/unregister",requireAdmin,async(req,res)=>{
  try{await unregisterAdminPush(req.user.id,req.body?.token);return res.json({success:true});}
  catch(error){return res.status(error.status||503).json({success:false,message:"Notiser kunde inte avaktiveras."});}
});

// ======================================================
// EXPORT
// ======================================================

export default adminRouter;
