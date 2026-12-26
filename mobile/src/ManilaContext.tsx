import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {apiBase, fetchCatalog, type Product} from './catalog';
import {demoProducts} from './demo';
import {cartSummary, changeQuantity, reconcileCart, setQuantity, type Quantities} from './cart';

let base: string | null = null;
let configurationError = false;
try { base = apiBase(process.env.EXPO_PUBLIC_MANILA_API_URL); }
catch { configurationError = true; }
const demo = !base && !configurationError;

type ManilaData = ReturnType<typeof cartSummary> & {
  base:string|null; demo:boolean; products:Product[]; loading:boolean; error:string;
  quantities:Quantities; refresh:()=>Promise<void>; change:(id:string,delta:number)=>void;
  remove:(id:string)=>void; clear:()=>void;
};
const ManilaContext = createContext<ManilaData|null>(null);

export function ManilaProvider({children}:{children:ReactNode}) {
  const [products,setProducts] = useState<Product[]>(demo ? demoProducts : []);
  const [quantities,setQuantities] = useState<Quantities>({});
  const [loading,setLoading] = useState(Boolean(base));
  const [error,setError] = useState(configurationError ? 'Utvecklingsmiljöns API-adress är ogiltig.' : '');
  const active = useRef<AbortController|null>(null);

  const refresh = useCallback(async () => {
    if (!base) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setError('');
    const timeout = setTimeout(()=>controller.abort(),12000);
    try {
      const result = await fetchCatalog(base,controller.signal);
      if (active.current !== controller || controller.signal.aborted) return;
      setProducts(result);
      setQuantities(prev=>reconcileCart(prev,result));
    } catch {
      if (active.current !== controller) return;
      setError('Menyn kunde inte hämtas. Försök igen.');
      // Do not pass off previous stock, prices or demo products as fresh catalog data.
      setProducts([]);
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) setLoading(false);
    }
  },[]);
  useEffect(()=>{
    const start=setTimeout(()=>void refresh(),0);
    return ()=>{clearTimeout(start);const controller=active.current;active.current=null;controller?.abort();};
  },[refresh]);

  const change = useCallback((id:string,delta:number)=>{
    if (loading || error) return;
    const product=products.find(p=>p.id===id);
    setQuantities(prev=>changeQuantity(prev,product,delta));
  },[products,loading,error]);
  const remove = useCallback((id:string)=>setQuantities(prev=>setQuantity(prev,id,0)),[]);
  const clear = useCallback(()=>setQuantities({}),[]);
  const summary=useMemo(()=>cartSummary(quantities,products),[quantities,products]);
  const value=useMemo(()=>({base,demo,products,loading,error,refresh,quantities,change,remove,clear,...summary}),[products,loading,error,refresh,quantities,change,remove,clear,summary]);
  return <ManilaContext.Provider value={value}>{children}</ManilaContext.Provider>;
}
export function useManila() {
  const value=useContext(ManilaContext);
  if (!value) throw new Error('ManilaProvider saknas.');
  return value;
}
