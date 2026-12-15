import express from 'express';
import mongoose from 'mongoose';
import TemporaryClosure from '../models/temporaryClosureModel.js';
import orderModel from '../models/orderModel.js';
import { listClosures,validateClosure,lockClosureSchedule } from '../utils/temporaryClosures.js';
import { slotClosed,stockholmParts } from '../utils/availability.js';
import {requireAdmin} from './adminRoute.js';
const router=express.Router();
router.use(requireAdmin);
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
const changeSchedule = async fn => {
  const session=await mongoose.startSession();
  try {return await session.withTransaction(async()=>{await lockClosureSchedule(session);return fn(session);});}
  finally {await session.endSession();}
};
const affected = async (closure,session) => {
  const day = new Date(`${closure.date}T00:00:00Z`);
  const orders = await orderModel.find({requestedDate:{$gte:new Date(day.getTime()-86400000),$lt:new Date(day.getTime()+2*86400000)}}).select('requestedDate requestedTime').session(session).lean();
  return orders.filter(o=>stockholmParts(new Date(o.requestedDate)).date===closure.date && slotClosed(closure.date,o.requestedTime,[closure])).length;
};
router.get('/',async (_req,res)=>res.json({success:true,data:await listClosures()}));
router.post('/',async (req,res)=>{
  const value=validateClosure(req.body);
  if (!value) return res.status(400).json({success:false,message:'Ogiltigt datum, tidsintervall eller meddelande.'});
  const result=await changeSchedule(async session=>{
    const affectedOrders=await affected(value,session);
    const [data]=await TemporaryClosure.create([value],{session});
    return {data,affectedOrders};
  });
  res.status(201).json({success:true,...result});
});
router.put('/:id',async (req,res)=>{
  const value=validateClosure(req.body);
  if (!value || !mongoose.isValidObjectId(req.params.id)) return res.status(400).json({success:false,message:'Ogiltig stängning.'});
  const result=await changeSchedule(async session=>{
    const affectedOrders=await affected(value,session);
    const data=await TemporaryClosure.findByIdAndUpdate(req.params.id,{$set:value},{new:true,runValidators:true,session});
    return {data,affectedOrders};
  });
  if (!result.data) return res.status(404).json({success:false,message:'Stängningen finns inte.'});
  res.json({success:true,...result});
});
router.delete('/:id',async (req,res)=>{
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({success:false,message:'Ogiltigt ID.'});
  const data=await changeSchedule(session=>TemporaryClosure.findByIdAndDelete(req.params.id,{session}));
  if (!data) return res.status(404).json({success:false,message:'Stängningen finns inte.'});
  res.json({success:true});
});
export default router;
