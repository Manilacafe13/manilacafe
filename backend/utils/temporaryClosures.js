import mongoose from 'mongoose';
import TemporaryClosure from '../models/temporaryClosureModel.js';
import { stockholmParts } from './availability.js';
// Serialize changes to the closure schedule with new order reservations.
// This uses the same MongoDB transaction support as the existing checkout.
const lockSchema = new mongoose.Schema({_id:String,revision:{type:Number,default:0}});
const ScheduleLock = mongoose.models.TemporaryClosureLock || mongoose.model('TemporaryClosureLock',lockSchema);
export const lockClosureSchedule = session => ScheduleLock.updateOne({_id:'schedule'},{$inc:{revision:1}},{upsert:true,session});
export const listClosures = async (now = new Date(), session = null) => {
  const query = TemporaryClosure.find({date:{$gte:stockholmParts(now).date}}).select('date start end message updatedAt').sort({date:1,start:1});
  if (session) query.session(session);
  return query.lean();
};
export function validateClosure(body, now = new Date()) {
  const {date,start,end,message=''} = body || {};
  const d = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00Z`) : new Date(NaN);
  const max = new Date(now.getTime()+366*86400000);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10)!==date || date<stockholmParts(now).date || date>stockholmParts(max).date) return null;
  if (!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>1440||start>=end||typeof message!=='string'||message.trim().length>240) return null;
  return {date,start,end,message:message.trim()};
}
