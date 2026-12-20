// Read-only decision support. Never import this into checkout or use these
// assumptions as actual accounting profit or customer delivery eligibility.
const moneyCents = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 &&
  n <= 10000000 ? Math.round(n * 100) : null;
const dateMs = value => value == null || value === '' ? NaN : new Date(value).getTime();

export function projectPaidOrders(source) {
  if (!Array.isArray(source)) throw new TypeError('Orderlistan saknas');
  const orders = [];
  let excluded = 0, duplicates = 0;
  const seen = new Set();
  for (const order of source) {
    if (order?.payment !== true || order?.status === 'Avbruten') continue;
    if (typeof order._id !== 'string' || seen.has(order._id)) {
      if (seen.has(order._id)) duplicates++;
      else excluded++;
      continue;
    }
    seen.add(order._id);
    const subtotal = moneyCents(order.subtotal), vat = moneyCents(order.vatAmount);
    const total = moneyCents(order.amount);
    const date = [order.paymentProcessedAt, order.createdAt, order.date].map(dateMs).find(Number.isFinite);
    const method = order.deliveryMethod;
    if (subtotal == null || vat == null || total == null || !Number.isFinite(date) ||
        !['pickup','delivery'].includes(method) || total < subtotal + vat ||
        (method === 'pickup' && total !== subtotal + vat)) {
      excluded++;
      continue;
    }
    // Production checkout persists post-discount net subtotal and product VAT.
    // Difference from order total is actual delivery charge; don't subtract discount twice.
    const zip = String(order.address?.zipcode ?? '').replace(/\s/g,'');
    const area = method === 'pickup' ? 'pickup' :
      !/^\d{5}$/.test(zip) ? 'unknown' : zip.startsWith('421') ? 'localProxy' : 'outsideProxy';
    orders.push({date, method, area, productCents:subtotal + vat, deliveryCents:total - subtotal - vat});
  }
  // No customer names, exact addresses, payment IDs, or order IDs returned.
  return {orders, excluded, duplicates};
}

export function recentOrders(orders, days, now = Date.now()) {
  if (![30,60,90,0].includes(days) || !Number.isFinite(now)) throw new RangeError('Ogiltig period');
  return orders.filter(order => order.date <= now && (days === 0 || order.date >= now - days * 86400000));
}

export function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a,b)=>a-b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
}

export function summarize(orders) {
  const count = orders.length;
  const product = orders.reduce((sum,o)=>sum+o.productCents,0);
  const delivery = orders.reduce((sum,o)=>sum+o.deliveryCents,0);
  return {count, productGross:product/100, deliveryGross:delivery/100,
    avg:count?product/count/100:null, median:count?median(orders.map(o=>o.productCents))/100:null,
    free:orders.filter(o=>o.method==='delivery' && o.deliveryCents===0).length};
}

export function thresholdImpact(orders, minimum) {
  const min = moneyCents(minimum);
  if (min == null) throw new RangeError('Ogiltigt ordervärde');
  const eligible = orders.filter(o=>o.productCents>=min);
  const below = orders.filter(o=>o.productCents<min);
  const gaps = below.map(o=>min-o.productCents);
  return {count:orders.length, eligible:eligible.length, below:below.length,
    eligiblePct:orders.length?eligible.length/orders.length*100:null,
    medianGap:gaps.length?median(gaps)/100:null};
}

// The input km and minutes refer to the full route incl. return and handoffs.
// A combined route can include multiple orders, but use summed product/fee
// revenue and total km/time; never simply divide solo costs by customer count.
export function tripScenario(input) {
  const fields = ['productGross','feeGross','km','minutes','costPerKm','hourly','margin','vat','target'];
  if (fields.some(k=>typeof input[k]!=='number' || !Number.isFinite(input[k]) || input[k]<0) ||
      input.margin>100 || input.vat>100 || input.km>1000 || input.minutes>1440) return null;
  const {productGross,feeGross,km,minutes,costPerKm,hourly,margin,vat,target}=input;
  const factor=1+vat/100, rate=margin/100;
  const tripCost=km*costPerKm+minutes/60*hourly;
  const contribution=productGross/factor*rate+feeGross/factor-tripCost;
  const productNeeded=rate>0?Math.max(0,Math.ceil((tripCost+target-feeGross/factor)*factor/rate)):null;
  const feeNeeded=Math.max(0, Math.ceil((tripCost+target-productGross/factor*rate)*factor));
  return {tripCost, contribution, productNeeded, feeNeeded};
}
