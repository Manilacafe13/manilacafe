import mongoose from "mongoose";
import {lockClosureSchedule} from "../utils/temporaryClosures.js";
import Food from "../models/foodmodel.js";
import {withMenuPrice} from "../utils/menuPricing.js";
import {catalogPatch} from "../services/mobileCatalog.js";
import express from "express";

import {
  addFood,
  listFood,
  removeFood,
  updateStock,
  updateFoodCustomizations
} from "../controllers/foodControllers.js";

import multer from "multer";
import fs from "fs";

import authMiddleware from "../middleware/auth.js";
import adminAuth from "../middleware/adminAuth.js";
import { updateBigSize } from "../controllers/bigSizeController.js";
import updateFoodImage from "../controllers/updateFoodImage.js";
import updateFoodGallery from "../controllers/updateFoodGallery.js";


import { listStickers, saveSticker, removeSticker, saveStickerSettings } from "../controllers/productStickerController.js";

const foodRouter = express.Router();
foodRouter.get("/mobile-admin",authMiddleware,adminAuth,async(req,res)=>{
  res.set("Cache-Control","private, no-store");
  const rows=await Food.find({}).sort({createdAt:-1}).lean();
  res.json({success:true,data:rows.map(withMenuPrice)});
});
foodRouter.patch("/mobile-admin/:id",authMiddleware,adminAuth,async(req,res)=>{
  if(!/^[a-f0-9]{24}$/i.test(req.params.id))return res.status(400).json({success:false,message:"Ogiltig produkt."});
  const patch=catalogPatch(req.body);if(!patch)return res.status(400).json({success:false,message:"Kontrollera namn, kategori, beskrivning, pris och tillagningstid."});
  const session=await mongoose.startSession();
  let data;
  try {
    await session.withTransaction(async()=>{
      await lockClosureSchedule(session);
      const current=await Food.findOne({_id:req.params.id,updatedAt:patch.expectedUpdatedAt}).session(session).lean();
      if(!current)throw Object.assign(Error("Produkten har ändrats. Uppdatera först."),{httpStatus:409});
      const big=c=>String(c).trim().toLowerCase().replace(/[-_]/g," ")==="big size";
      if(big(current.category)!==big(patch.data.category))throw Object.assign(Error("Ändra Big Size-regler i dess särskilda inställningar."),{httpStatus:400});
      data=await Food.findOneAndUpdate({_id:current._id,updatedAt:patch.expectedUpdatedAt},{$set:patch.data},{new:true,runValidators:true,session}).lean();
      if(!data)throw Object.assign(Error("Produkten har ändrats. Uppdatera först."),{httpStatus:409});
    });
    res.json({success:true,data:withMenuPrice(data)});
  }catch(e){res.status(e.httpStatus||503).json({success:false,message:e.httpStatus?e.message:"Produkten kunde inte sparas säkert."});}
  finally{await session.endSession();}
});

// Product sticker management — existing authenticated admin middleware.
foodRouter.get("/stickers/admin", authMiddleware, adminAuth, listStickers);
foodRouter.post("/stickers/save", authMiddleware, adminAuth, saveSticker);
foodRouter.post("/stickers/remove", authMiddleware, adminAuth, removeSticker);
foodRouter.post("/stickers/settings", authMiddleware, adminAuth, saveStickerSettings);


// ======================================================
// TEMP UPLOAD DIRECTORY
// ======================================================

const uploadDirectory = "uploads";


if (!fs.existsSync(uploadDirectory)) {

  fs.mkdirSync(
    uploadDirectory,
    {
      recursive: true
    }
  );

}


// ======================================================
// IMAGE STORAGE ENGINE
// ======================================================

const storage = multer.diskStorage({

  destination: (
    req,
    file,
    cb
  ) => {

    cb(
      null,
      uploadDirectory
    );

  },

  filename: (
    req,
    file,
    cb
  ) => {

    const safeName =
      file.originalname
        .replace(
          /\s+/g,
          "-"
        )
        .replace(
          /[^a-zA-Z0-9._-]/g,
          ""
        );


    cb(
      null,
      `${Date.now()}-${safeName}`
    );

  }

});


// ======================================================
// MULTER CONFIG
// ======================================================

const upload = multer({

  storage,

  limits: {
    fileSize:
      5 * 1024 * 1024
  },

  fileFilter: (
    req,
    file,
    cb
  ) => {

    if (
      file.mimetype.startsWith(
        "image/"
      )
    ) {

      return cb(
        null,
        true
      );

    }


    return cb(
      new Error(
        "Endast bildfiler är tillåtna."
      ),
      false
    );

  }

});


// ======================================================
// ADD PRODUCT - ADMIN
// ======================================================

foodRouter.post(

  "/add",

  authMiddleware,

  adminAuth,

  upload.single(
    "image"
  ),

  addFood

);


// ======================================================
// GET ALL PRODUCTS
// ======================================================

foodRouter.get(

  "/list",

  listFood

);


// ======================================================
// UPDATE SAME-DAY STOCK - ADMIN
// ======================================================

foodRouter.post(

  "/stock",

  authMiddleware,

  adminAuth,

  updateStock

);


// ======================================================
// UPDATE PRODUCT CUSTOMIZATIONS - ADMIN
// ======================================================
// POST /api/food/customizations
// JSON: { id: "productId", customizations: { enabled, removableIngredients, extras } }
// Customer-facing product lists remain on GET /list.

foodRouter.post(

  "/customizations",

  authMiddleware,

  adminAuth,

  updateFoodCustomizations

);


// ======================================================
// REMOVE PRODUCT - ADMIN
// ======================================================


// ======================================================
// UPDATE PRODUCT IMAGE - ADMIN ONLY
// ======================================================


// Uppdatera bildgalleri – endast administratörer.
foodRouter.post(
  "/gallery",
  authMiddleware,
  adminAuth,
  upload.array("images", 5),
  updateFoodGallery
);

foodRouter.post(
  "/update-image",
  authMiddleware,
  adminAuth,
  updateFoodImage
);

foodRouter.post(

  "/remove",

  authMiddleware,

  adminAuth,

  removeFood

);


// ======================================================
// EXPORT
// ======================================================

foodRouter.post("/big-size", authMiddleware, adminAuth, updateBigSize);

export default foodRouter;