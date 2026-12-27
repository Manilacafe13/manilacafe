import settingsModel from '../models/kitchenCapacityModel.js';
import orderModel from '../models/orderModel.js';
import { remainingWork, stockholmParts } from './availability.js';
const envInt = (key, fallback, min, max) => { const value=Number(process.env[key]); return Number.isInteger(value) && value>=min && value<=max ? value : fallback; };
export async function kitchenCapacity(now = new Date()) {
  const horizon = stockholmParts(new Date(now.getTime()+180*60000));
  const query = { requestedDate: { $lte: new Date(`${horizon.date}T23:59:59Z`) }, $or: [
    {payment:true, status:{$in:['Betalning mottagen','Betalning mottagen - lagerkontroll krävs','Beställning mottagen','Förbereds']}},
    {payment:false, status:'Inväntar betalning', stockReservationStatus:'reserved', stockReservedAt:{$gte:new Date(now.getTime()-30*60000)}}
  ]};
  const [orders,settings,driving] = await Promise.all([orderModel.find(query).select('requestedDate requestedTime items.name items.quantity kitchenProgress deliveryMethod').lean(), settingsModel.findById('default').lean(), orderModel.countDocuments({payment:true,status:'På väg',deliveryMethod:'delivery'})]);
  const due = orders.filter(o => {const d=stockholmParts(new Date(o.requestedDate)).date; return `${d}T${String(o.requestedTime || '00:00').slice(0,5)}` <= `${horizon.date}T${horizon.time.slice(0,5)}`;});
  return {work:remainingWork(due), activeOrders:due.length, driverQueue:Math.min(60,driving*15), staff:settings?.staff ?? envInt('KITCHEN_STAFF',2,1,10), extra:settings?.extra ?? envInt('KITCHEN_EXTRA_MINUTES',0,0,240), driverWait:settings?.driverWait ?? envInt('DELIVERY_EXTRA_MINUTES',0,0,240), settingsVersion:settings?.updatedAt?new Date(settings.updatedAt).toISOString():null, asOf:now.toISOString()};
}
