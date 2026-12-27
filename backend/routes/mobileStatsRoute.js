import express from 'express';
import {rateLimit} from 'express-rate-limit';
import {issueInstallToken,identifyInstall,registerInstall,forgetInstall,statsEnabled} from '../services/mobileStats.js';
const router=express.Router();
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
router.post('/token',rateLimit({windowMs:60*60*1000,limit:30,standardHeaders:true,legacyHeaders:false}),(_req,res)=>{
 if(!statsEnabled())return res.status(503).json({success:false});
 const token=issueInstallToken(_req.body?.platform);if(!token)return res.status(400).json({success:false});
 res.json({success:true,token});
});
router.use(rateLimit({windowMs:60000,limit:120,standardHeaders:true,legacyHeaders:false}));
router.post('/open',async(req,res)=>{
 if(!statsEnabled())return res.status(503).json({success:false});
 const identity=identifyInstall(req.body?.token);if(!identity)return res.status(400).json({success:false});
 try{await registerInstall(identity);res.json({success:true});}catch{res.status(503).json({success:false});}
});
router.post('/forget',async(req,res)=>{
 // Keep withdrawal possible even when ordinary collection is switched off.
 const secret=String(process.env.MANILA_APP_STATS_SECRET||'');
 const identity=secret.length>=32?identifyInstall(req.body?.token,secret):null;
 if(!identity)return res.status(400).json({success:false});
 try{await forgetInstall(identity);res.json({success:true});}catch{res.status(503).json({success:false});}
});
export default router;
