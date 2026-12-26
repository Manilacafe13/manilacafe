export type ProductSticker = {label:string; background?:string; color?:string};
export type Product = {
  id: string;
  name: string;
  description: string;
  category: string;
  priceIncludingVat: number;
  image?: string;
  unavailable: boolean;
  sameDayStock?: number;
  preparationMinutes?: number;
  images?: string[];
  stickers?: ProductSticker[];
  bigSize?: {leadHours:number; servings?:string; size?:string};
};

const finitePrice = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

// Same legacy 6% VAT fallback as frontend/src/utils/menuPricing.js.
// Prefer the backend's final customer price when present.
export function menuPrice(product: Record<string, unknown>): number | null {
  if (finitePrice(product.priceIncludingVat)) return product.priceIncludingVat;
  if (!finitePrice(product.price)) return null;
  const net = Number(product.price.toFixed(2));
  return Number((net + Number((net * 0.06).toFixed(2))).toFixed(2));
}

export function parseCatalog(payload: unknown): Product[] {
  if (!payload || typeof payload !== 'object') throw new Error('Ogiltigt menysvar.');
  const result = payload as Record<string, unknown>;
  if (result.success !== true || !Array.isArray(result.data)) throw new Error('Menyn kunde inte hämtas.');
  const unique = new Set<string>();
  return result.data.flatMap((item: unknown) => {
    if (!item || typeof item !== 'object') return [];
    const p = item as Record<string, unknown>;
    const price = menuPrice(p);
    if (typeof p._id !== 'string' || !p._id || unique.has(p._id) ||
        typeof p.name !== 'string' || !p.name.trim() ||
        typeof p.category !== 'string' || !p.category.trim() || price === null) return [];
    unique.add(p._id);
    const stickers = Array.isArray(p.productStickers) ? p.productStickers.flatMap((item: unknown) => {
      if (!item || typeof item !== 'object') return [];
      const st = item as Record<string,unknown>;
      if (typeof st.label !== 'string' || !st.label.trim()) return [];
      const hex = (v:unknown) => typeof v==='string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined;
      return [{label:st.label.trim().slice(0,40),background:hex(st.background),color:hex(st.color)}];
    }).slice(0,6) : [];
    const images = Array.isArray(p.images) ? p.images.flatMap((v:unknown)=>typeof v==='string'?[v]:v && typeof v==='object' && typeof (v as Record<string,unknown>).url==='string'?[(v as {url:string}).url]:[]).slice(0,8):[];
    const big = p.bigSize && typeof p.bigSize==='object' ? p.bigSize as Record<string,unknown> : null;
    const bigSize = big && Number.isInteger(big.leadHours) && Number(big.leadHours)>=24 && Number(big.leadHours)<=168 ? {leadHours:Number(big.leadHours),servings:typeof big.servings==='string'?big.servings:undefined,size:typeof big.size==='string'?big.size:undefined}:undefined;
    return [{
      id: p._id, name: p.name.trim(), category: p.category.trim(),
      description: typeof p.description === 'string' ? p.description.trim() : '',
      priceIncludingVat: price,
      image: typeof p.image === 'string' ? p.image : undefined,
      unavailable: p.available === false || p.isAvailable === false,
      sameDayStock: typeof p.sameDayStock==='number' && Number.isInteger(p.sameDayStock) && p.sameDayStock>=0 ? p.sameDayStock:undefined,
      preparationMinutes: typeof p.preparationMinutes==='number' && Number.isFinite(p.preparationMinutes) ? p.preparationMinutes:undefined,
      images,stickers,bigSize,
    }];
  });
}

export function apiBase(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  const url = new URL(raw.trim());
  // HTTPS is required except for an explicit development LAN or loopback host.
  const local = /^(localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.test(url.hostname);
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) ||
    url.username || url.password || url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) {
    throw new Error('Ange backendens basadress (HTTPS eller lokalt utvecklingsnät), utan sökväg.');
  }
  return url.origin;
}

export function productImage(image: string | undefined, base: string | null): string | undefined {
  if (!image?.trim()) return undefined;
  if (/^https:\/\//i.test(image)) return image;
  if (!base || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(image)) return undefined;
  const path = image.replace(/^\/+/, '').replace(/^images\//, '');
  try {
    const url = new URL('/images/' + path.split('/').map(encodeURIComponent).join('/'), base);
    if (!url.pathname.startsWith('/images/')) return undefined;
    return url.href;
  } catch { return undefined; }
}

export function filterCatalog(products: Product[], category: string | null, query: string): Product[] {
  const needle = query.trim().toLocaleLowerCase('sv-SE');
  return products.filter(p => (!category || p.category === category) &&
    (!needle || [p.name, p.category, p.description].some(s => s.toLocaleLowerCase('sv-SE').includes(needle))));
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat('sv-SE', {minimumFractionDigits: 0, maximumFractionDigits: 2}).format(price) + ' kr';
}

export async function fetchCatalog(base: string, signal?: AbortSignal): Promise<Product[]> {
  const response = await fetch(base + '/api/food/list', {
    method: 'GET', headers: {Accept: 'application/json'}, signal,
  });
  if (!response.ok) throw new Error('Menyn kunde inte hämtas.');
  return parseCatalog(await response.json());
}
