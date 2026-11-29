// Shared, deterministic ETA rules. Keep the frontend copy identical.
const number = (value, fallback, min, max) => {
  const n = Number(value);
  return value !== undefined && value !== null && Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : fallback;
};
const nameOf = p => String(p?.name || '').toLowerCase();
export const preparationMinutes = p => {
  const name = nameOf(p);
  const fallback = name.includes('pandesal') ? 120 : name.includes('chicken adobo') ? 60 : 15;
  const saved = number(p?.preparationMinutes, 0, 0, 720);
  // Use the catalogue override if set; otherwise use the product baseline.
  return saved >= 15 ? saved : fallback;
};
export const unitWork = p => {
  const name = nameOf(p);
  if (name.includes('pandesal')) return 8;
  if (name.includes('adobo') || name.includes('pancit') || name.includes('sinigang')) return 12;
  if (name.includes('turon') || name.includes('halo-halo')) return 5;
  return 3;
};
export const travelMinutes = zone => ({__proto__:null, frolunda: 10, west: 15, central: 25, hisingen: 30, south: 25, east: 30, northeast: 35, 'partille-lerum': 40, lindome: 35, kungsbacka: 45, grabo: 50}[zone] ?? 50);
export const timeSlots = (step = 15) => Array.from({length: 780/step}, (_, i) => {
  const fmt = m => `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
  return `${fmt(600+i*step)}-${fmt(600+(i+1)*step)}`;
});
export const legacyTimeSlots = () => timeSlots(60);
export const stockholmParts = (date = new Date()) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).formatToParts(date).map(p => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}:${parts.second}` };
};

export const remainingWork = orders => orders.reduce((sum, order) => {
  if (order.kitchenProgress?.packed) return sum;
  const done = new Set(order.kitchenProgress?.checkedUnits || []);
  const remaining = (order.items || []).reduce((work, p, row) => {
    const count = number(p.quantity, 0, 0, 99);
    for (let i=0; i<count; i++) if (!done.has(`${row}:${i}`)) work += unitWork(p);
    return work;
  }, 0);
  return sum + remaining + 3; // packing still requires work
}, 0);
export const estimate = (lines, capacity = {}, zone) => {
  const staff = number(capacity.staff, 2, 1, 10);
  const work = lines.reduce((sum, {product, quantity}) => sum + unitWork(product)*number(quantity, 0, 0, 999), 0);
  const prep = Math.max(15, ...lines.map(({product}) => preparationMinutes(product)));
  const queue = Math.ceil(number(capacity.work, 0, 0, 100000)/staff);
  // Passive baking/resting time overlaps with the active work on this order.
  const pickup = Math.max(prep, Math.ceil(work/staff)+5) + queue + number(capacity.extra, 0, 0, 240);
  return {pickup, delivery: pickup + travelMinutes(zone) + 5 + number(capacity.driverWait, 0, 0, 240) + number(capacity.driverQueue,0,0,240)};
};
export const slotFits = (date, slot, minutes, method, now = new Date()) => {
  if (!date || !slot || !Number.isFinite(minutes) || minutes < 0) return false;
  const local = stockholmParts(now);
  // Orders cannot start being prepared before opening on the current day.
  const openOffset = local.time < '10:00:00' ? 600 - (Number(local.time.slice(0,2))*60 + Number(local.time.slice(3,5)) + Number(local.time.slice(6,8))/60) : 0;
  const ready = stockholmParts(new Date(now.getTime() + (minutes + openOffset)*60000));
  return `${date}T${slot.split('-')[0]}:00` >= `${ready.date}T${ready.time}`;
};
export const eligibleSlots = (date, minutes, now = new Date()) => timeSlots().filter(slot => slotFits(date,slot,minutes,'pickup',now));
