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
// ======================================================
// MANILA CAFE - BUSINESS HOURS
// ======================================================

export const openingHours = date => {
  if (typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  const day = new Date(`${date}T12:00:00Z`);

  if (!Number.isFinite(day.getTime()) ||
      day.toISOString().slice(0,10) !== date) return null;

  const weekday = day.getUTCDay();

  if (weekday === 1) return null;

  const weekend = weekday === 5 || weekday === 6;

  return {
    weekday,
    open: weekend ? 720 : 600,
    close: weekend ? 1440 : 1320,
    firstSlot: weekday === 5 ? 760 : weekend ? 720 : 600
  };
};

const addDays = (date, days) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
};

export const nextOpenDate = (date, closures = []) => {
  let next = addDays(date,1);
  while (!timeSlots(15,next,closures).length) next = addDays(next,1);
  return next;
};

const formatMinute = minute => {
  const m = minute % 1440;
  return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
};

const buildSlots = (start,end,step) => {
  const slots = [];

  for (let m=start; m<end; m+=step) {
    slots.push(
      `${formatMinute(m)}-${formatMinute(Math.min(m+step,end))}`
    );
  }

  return slots;
};

const fridaySlots = step => step === 60
  ? ['12:40-13:40','13:40-14:00',...buildSlots(840,1440,step)]
  : ['12:40-13:00',...buildSlots(780,1440,step)];

// End-exclusive local time ranges; midnight at the end of a slot is 1440.
export const minuteOf = time => {
  const [h,m] = time.split(':').map(Number);
  return h*60+m;
};
export const closureOverlap = (date, start, end, closures = []) =>
  closures.some(c => c.date === date && c.start < end && c.end > start);
export const slotClosed = (date, slot, closures = []) => {
  if (typeof slot !== 'string' || !/^\d{2}:\d{2}-\d{2}:\d{2}$/.test(slot)) return false;
  const [start,end] = slot.split('-').map(minuteOf);
  return closureOverlap(date,start,end === 0 ? 1440 : end,closures);
};
export const workingMinutes = (date,start,end,closures = []) => {
  if (end <= start) return 0;
  const ranges = closures.filter(c => c.date === date && c.start < end && c.end > start)
    .map(c => [Math.max(start,c.start),Math.min(end,c.end)]).sort((a,b) => a[0]-b[0]);
  let cursor = start, total = 0;
  for (const [a,b] of ranges) {
    total += Math.max(0,a-cursor);
    cursor = Math.max(cursor,b);
  }
  return total + Math.max(0,end-cursor);
};
export const timeSlots = (step=15,date,closures=[]) => {
  if (![15,60].includes(step)) return [];

  // Preserve historical intervals for database validation.
  if (date === undefined) {
    return [...new Set([
      ...buildSlots(600,1440,step),
      ...fridaySlots(step)
    ])].sort();
  }

  const hours = openingHours(date);

  if (!hours) return [];

  const slots = hours.weekday === 5 ? fridaySlots(step) : buildSlots(hours.open,hours.close,step);
  return slots.filter(slot => !slotClosed(date,slot,closures));
};

export const legacyTimeSlots = (date,closures=[]) => timeSlots(60,date,closures);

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
// Real elapsed hours, separate from kitchen minutes during opening hours.
export const requiredLeadHours = lines => (lines || []).reduce((max, {product}) => {
  if (String(product?.category || '').trim().toLowerCase() !== 'big size') return max;
  const raw = product.bigSize?.leadHours;
  const hours = Number(raw);
  return Math.max(max, Number.isInteger(hours) && hours >= 24 && hours <= 168 ? hours : 48);
}, 0);

export const leadTimeFits = (date, slot, hours, now = new Date()) => {
  if (!Number.isFinite(hours) || hours < 0) return false;
  if (hours === 0) return true;
  if (!openingHours(date) || typeof slot !== 'string' || !/^\d{2}:\d{2}-\d{2}:\d{2}$/.test(slot)) return false;
  // All selectable slots are outside the DST transition hours. Convert the
  // absolute earliest instant to Stockholm local time before comparing.
  const earliest = stockholmParts(new Date(Math.ceil((now.getTime() + hours * 3600000)/1000)*1000));
  return `${date}T${slot.slice(0,5)}:00` >= `${earliest.date}T${earliest.time}`;
};

// Only Big Size adds a real elapsed notice requirement. Preserve ordinary orders.
export const bookingLeadHours = lines => requiredLeadHours(lines);

export const minimumBookingDate = (leadHours, now = new Date()) =>
  leadHours > 0
    ? stockholmParts(new Date(now.getTime() + leadHours * 3600000)).date
    : addDays(stockholmParts(now).date, 2);

export const bookingSelectionError = (date, slot, fulfillmentType, leadHours, now = new Date()) => {
  if (leadHours > 0 && fulfillmentType !== 'large-order') {
    return 'Big Size måste förbeställas. Välj ett datum och en tillgänglig tid.';
  }
  if (fulfillmentType === 'large-order' && date < minimumBookingDate(leadHours, now)) {
    return leadHours > 0
      ? `Big Size måste beställas minst ${leadHours} timmar i förväg.`
      : 'Större beställningar måste göras minst 48 timmar i förskott.';
  }
  if (leadHours > 0 && !leadTimeFits(date, slot, leadHours, now)) {
    return `Big Size måste beställas minst ${leadHours} timmar i förväg. Välj en senare tid.`;
  }
  return null;
};

export const slotFits = (date,slot,minutes,method,now=new Date(),leadHours=0,closures=[]) => {
  if (!date || !slot ||
      !Number.isFinite(minutes) || minutes < 0) return false;

  if (!timeSlots(15,date,closures).includes(slot) &&
      !legacyTimeSlots(date,closures).includes(slot)) return false;

  if (!leadTimeFits(date,slot,leadHours,now)) return false;

  const local = stockholmParts(now);
  if (date < local.date) return false;

  const [h,m,s] = local.time.split(':').map(Number);
  const currentMinute = h*60 + m + s/60;
  const [sh,sm] = slot.split('-')[0].split(':').map(Number);
  const slotStart = sh*60 + sm;

  let day = local.date;
  let remaining = minutes;

  while (day <= date) {
    const hours = openingHours(day);

    if (hours) {
      const start = day === local.date
        ? Math.max(hours.open,currentMinute)
        : hours.open;

      const end = day === date ? slotStart : hours.close;

      if (start <= end) {
        const available = workingMinutes(day,start,end,closures);
        if (remaining <= available) return true;
        remaining -= available;
      }
    }

    if (day === date) break;
    day = addDays(day,1);
  }

  return false;
};

export const eligibleSlots = (date,minutes,now=new Date(),leadHours=0,closures=[]) =>
  timeSlots(15,date,closures).filter(
    slot => slotFits(date,slot,minutes,'pickup',now,leadHours,closures)
  );

// Shared opening status for all customer-facing services.
export const isBusinessOpen = (now = new Date(), closures = []) => {
  const local = stockholmParts(now);
  const hours = openingHours(local.date);
  if (!hours) return false;

  const [h,m,s] = local.time.split(':').map(Number);
  const minute = h*60 + m + s/60;

  return minute >= hours.open && minute < hours.close && !closureOverlap(local.date,minute,minute+0.00001,closures);
};

// Generate display hours directly from the weekly schedule.
export const businessHoursRows = () => {
  const names = [
    'Måndag', 'Tisdag', 'Onsdag', 'Torsdag',
    'Fredag', 'Lördag', 'Söndag'
  ];

  // A fixed Monday-to-Sunday reference week.
  const monday = '2026-12-07';
  const groups = [];

  names.forEach((name, index) => {
    const hours = openingHours(addDays(monday, index));

    const label = hours
      ? `${formatMinute(hours.open)}–${formatMinute(hours.close)}`
      : 'Stängt';

    const last = groups[groups.length - 1];

    if (last && last.hours === label) {
      last.end = name;
    } else {
      groups.push({ start: name, end: name, hours: label });
    }
  });

  return groups.map(group => ({
    days: group.start === group.end
      ? group.start
      : `${group.start}–${group.end.toLowerCase()}`,
    hours: group.hours
  }));
};

export const businessHoursText = () =>
  businessHoursRows()
    .map(row => `${row.days}: ${row.hours}`)
    .join('; ');

