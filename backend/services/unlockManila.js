export const areaOptions = [
  {id:'frolunda-tynnered',name:'Frölunda & Tynnered'},
  {id:'hisingen',name:'Centrala Hisingen'},
  {id:'biskopsgarden',name:'Biskopsgården'},
  {id:'angered',name:'Angered'},
  {id:'bergsjon-kortedala',name:'Bergsjön & Kortedala'},
  {id:'centrum',name:'Göteborg centrum'},
  {id:'molndal',name:'Mölndal'},
  {id:'partille',name:'Partille'},
  {id:'other',name:'Annat område'}
];
export const interestGoal = 100;
export const areaIds = areaOptions.map(a=>a.id);

export function normalizeArea(value) {
  if (!areaIds.includes(value)) throw new Error('Välj ett område.');
  return value;
}
function clean(value,max,label) {
  if (typeof value !== 'string') throw new Error('Fyll i '+label+'.');
  const result=value.trim();
  if (result.length>max || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(result)) throw new Error('Kontrollera '+label+'.');
  return result;
}
export function normalizeTip(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || body.website) throw new Error('Ogiltigt tips.');
  const area=normalizeArea(body.area);
  const place=clean(body.place,140,'platsens namn');
  const notes=clean(body.notes??'',350,'beskrivningen');
  const requestId=body.requestId;
  if (!place) throw new Error('Ange platsens namn eller en offentlig adress.');
  if (typeof requestId!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) throw new Error('Ladda om sidan och försök igen.');
  return {area,place,notes,requestId};
}
export function formatAreaCounts(rows) {
  const counts=new Map(rows.map(row=>[row._id, row.count]));
  return areaOptions.map(area=>({...area,count:counts.get(area.id)||0,goal:interestGoal}));
}

