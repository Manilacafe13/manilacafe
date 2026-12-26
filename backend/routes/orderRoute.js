
import express from "express";
import { rateLimit } from "express-rate-limit";
import { quoteDelivery,smartDeliveryEnabled } from "../utils/smartDelivery.js";

import {
  placeOrder,
  getKitchenCapacity,
  updateKitchenCapacity,
  verifyOrder,
  userOrders,
  listOrders,
  updateStatus,
  updateOrderWorkflow,
  updateKitchenProgress
} from "../controllers/orderController.js";

import authMiddleware, {
  optionalAuthMiddleware
} from "../middleware/auth.js";

import adminAuth from "../middleware/adminAuth.js";
import orderModel from "../models/orderModel.js";
import { verifyTrackingCode, orderTrackingView } from "../services/orderTracking.js";

const orderRouter = express.Router();
const quoteLimiter = rateLimit({windowMs:60_000,limit:12,standardHeaders:"draft-8",legacyHeaders:false,
  skip:()=>!smartDeliveryEnabled(),message:{success:false,message:"För många adresskontroller. Vänta en minut och försök igen."}});
orderRouter.post("/delivery-quote",quoteLimiter,async(req,res)=>{
  res.set("Cache-Control","no-store");
  const result=await quoteDelivery(req.body?.address);
  const status=result.status==="ok"||result.status==="disabled"?200:result.status==="unavailable"?503:400;
  return res.status(status).json({success:result.status==="ok",...result});
});
// Signed, order-specific bearer code; read-only POST prevents codes appearing in request URLs.
const trackingLimiter=rateLimit({windowMs:60_000,limit:30,standardHeaders:"draft-8",legacyHeaders:false,
  message:{success:false,message:"För många försök. Vänta en minut och försök igen."}});
orderRouter.post("/track",trackingLimiter,async(req,res)=>{
  res.set("Cache-Control","no-store");
  const id=verifyTrackingCode(req.body?.code);
  if(!id)return res.status(404).json({success:false,message:"Spårningslänken är ogiltig eller har gått ut."});
  try {
    const order=await orderModel.findOne({_id:id,payment:true}).select("_id payment status deliveryMethod requestedDate requestedTime updatedAt").lean();
    const data=orderTrackingView(order);
    if(!data)return res.status(404).json({success:false,message:"Beställningen kunde inte hittas."});
    return res.json({success:true,data});
  }catch{return res.status(503).json({success:false,message:"Orderstatus är tillfälligt otillgänglig."});}
});
orderRouter.get("/capacity", getKitchenCapacity);
orderRouter.patch("/capacity", authMiddleware, adminAuth, updateKitchenCapacity);


// ======================================================
// CUSTOMER ROUTES
// ======================================================

// ------------------------------------------------------
// CREATE NEW ORDER
// ------------------------------------------------------
// Supports both:
// - logged-in customer
// - guest checkout
// ------------------------------------------------------

orderRouter.post(
  "/place",
  optionalAuthMiddleware,
  placeOrder
);


// ------------------------------------------------------
// VERIFY STRIPE PAYMENT
// ------------------------------------------------------

/*
  Ingen authMiddleware här.

  Kunden skickas tillbaka från Stripe och
  orderController verifierar betalningen
  direkt mot Stripe med:

  - orderId
  - sessionId
  - payment_status
  - amount_total
  - metadata
*/

orderRouter.post(
  "/verify",
  (req,res,next)=>{res.set("Cache-Control","no-store");next();},
  verifyOrder
);


// ------------------------------------------------------
// GET LOGGED-IN USER'S ORDERS
// ------------------------------------------------------

orderRouter.post(
  "/userorders",
  authMiddleware,
  userOrders
);


// ======================================================
// ADMIN ROUTES
// ======================================================

// ------------------------------------------------------
// GET ALL ORDERS
// ------------------------------------------------------

/*
  Först:
  authMiddleware verifierar JWT-token.

  Sedan:
  adminAuth kontrollerar att användaren
  har role: "admin" i MongoDB.
*/

orderRouter.get(
  "/list",
  authMiddleware,
  adminAuth,
  listOrders
);


// ------------------------------------------------------
// UPDATE ORDER STATUS
// ------------------------------------------------------

orderRouter.post(
  "/status",
  authMiddleware,
  adminAuth,
  updateStatus
);


orderRouter.patch(
  "/workflow",
  authMiddleware,
  adminAuth,
  updateOrderWorkflow
);

// ======================================================
// KITCHEN CONTROL — ADMIN
// ======================================================

// ------------------------------------------------------
// UPDATE KITCHEN CHECKLIST
// ------------------------------------------------------

/*
  Sparar kökets framsteg i MongoDB.

  Funktioner:
  - Bocka av enskilda produktenheter
  - Ångra avprickningar
  - Bekräfta packning
  - Synkronisera mellan enheter
  - Förhindra samtidiga ändringskonflikter

  Endast administratörer har åtkomst.
*/

orderRouter.patch(
  "/kitchen/:orderId",
  authMiddleware,
  adminAuth,
  updateKitchenProgress
);


// ======================================================
// EXPORT
// ======================================================

export default orderRouter;
