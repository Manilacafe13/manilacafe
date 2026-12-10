export const isBigSize = product => String(product?.category || '').trim().toLowerCase() === 'big size';

export const normalizeBigSize = (input = {}) => {
  const raw = input.leadHours ?? 48;
  if ((typeof raw !== 'number' && typeof raw !== 'string') || String(raw).trim() === '') {
    throw new Error('Ange förbeställningstid i hela timmar.');
  }
  const leadHours = Number(raw);
  if (!Number.isInteger(leadHours) || leadHours < 24 || leadHours > 168) {
    throw new Error('Förbeställningstid måste vara 24–168 hela timmar.');
  }
  const clean = value => {
    if (value === undefined || value === null) return '';
    if (typeof value !== 'string' || value.trim().length > 60) throw new Error('Storlek och portionsantal får ha högst 60 tecken.');
    return value.trim();
  };
  return { leadHours, servings: clean(input.servings), size: clean(input.size) };
};
