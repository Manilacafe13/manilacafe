import validator from 'validator';

export const frequencies = ['weekly','monthly'];
export const selections = ['desserts','meals','drinks','mixed'];
export const businessTypes = ['office','events','recurring','resale','vending','other'];
export const statuses = ['new','contacted','offered','accepted','closed'];
const clean = (value, max) => {
  if (typeof value !== 'string') return '';
  const trimmed=value.trim();
  if (trimmed.length > max || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(trimmed)) throw new Error('Kontrollera att texten inte är för lång eller innehåller ogiltiga tecken.');
  return trimmed;
};
const required = (value,max,label) => {
  const result=clean(value,max);
  if (!result) throw new Error(`Fyll i ${label}.`);
  return result;
};
const pick=(value, allowed, label)=>{
  if (!allowed.includes(value)) throw new Error(`Välj ${label}.`);
  return value;
};
export function normalizeInquiry(body={}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Ogiltig förfrågan.');
  // Honeypot must remain empty; never store user-supplied status or pricing.
  if (body.website) throw new Error('Förfrågan kunde inte skickas.');
  const kind=pick(body.kind,['subscription','business'],'typ av förfrågan');
  const requestId=required(body.requestId,36,'referens');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) throw new Error('Ladda om sidan och försök igen.');
  const email=required(body.email,254,'e-post').toLowerCase();
  if (!validator.isEmail(email)) throw new Error('Ange en giltig e-postadress.');
  const name=required(body.name,100,'namn');
  const phone=clean(body.phone,30);
  if (phone && !/^[+0-9() .-]{5,30}$/.test(phone)) throw new Error('Kontrollera telefonnumret.');
  const notes=clean(body.notes,1200);
  const city=clean(body.city,100);
  if (body.acknowledged !== true) throw new Error('Bekräfta att vi får kontakta dig om förfrågan.');
  const input={kind,requestId,email,name,phone,notes,city};
  if (kind==='subscription') {
    input.frequency=pick(body.frequency,frequencies,'veckoplan eller månadsplan');
    input.selection=pick(body.selection,selections,'vad du vill beställa');
    input.fulfillment=pick(body.fulfillment,['pickup','delivery'],'avhämtning eller leverans');
    if (input.fulfillment==='delivery' && !city) throw new Error('Ange önskat leveransområde eller ort.');
    input.people=pick(body.people,['1','2','3-4','5+'],'antal personer');
  } else {
    input.company=required(body.company,150,'företagsnamn');
    input.businessType=pick(body.businessType,businessTypes,'typ av samarbete');
    input.people=clean(body.people,80);
    if (!notes) throw new Error('Beskriv kort vad ni söker.');
  }
  return input;
}
export function normalizeReview(body={}) {
  const status=pick(body.status,statuses,'en status');
  const offer=clean(body.offer,1800);
  if (['offered','accepted'].includes(status) && !offer) throw new Error('Ange planens innehåll, pris och villkor innan den markeras som offert eller accepterad.');
  return {status,offer};
}
