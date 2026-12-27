import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {AppState} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {apiBase,fetchCatalog,type Product} from './catalog';
import {demoProducts} from './demo';
import {cartSummary,changeQuantity,reconcileCart,setQuantity,type Quantities} from './cart';
import {CHANNEL,verifyRelease} from './release';
import {WEBSITE,PUBLIC_API,fetchLoyalty,fetchCapacity,fetchFuture,bundlesFor,addBundle,type Bundle,type Capacity,type LoyaltyPublic,type FutureProduct} from './experience';

const demo=process.env.EXPO_PUBLIC_MANILA_DEMO==='true';
let configuredBase:string|null=null, configurationError=false;
try { if(!demo) configuredBase=apiBase(CHANNEL?process.env.EXPO_PUBLIC_MANILA_API_URL:process.env.EXPO_PUBLIC_MANILA_API_URL||PUBLIC_API);if(CHANNEL&&(!configuredBase||!process.env.EXPO_PUBLIC_MANILA_CHECKOUT_WEB_URL))throw Error('Releasekonfiguration saknas.'); }
catch { configurationError=true;configuredBase=null; }
const FAVORITES_KEY='manila.favorites.v1';

type ManilaData=ReturnType<typeof cartSummary>&{
  base:string|null;demo:boolean;products:Product[];loading:boolean;error:string;
  quantities:Quantities;refresh:()=>Promise<void>;change:(id:string,delta:number)=>void;
  remove:(id:string)=>void;clear:()=>void;clearIfSnapshot:(items:{itemId:string;quantity:number}[])=>void;
  favoriteIds:string[];favoriteReady:boolean;toggleFavorite:(id:string)=>void;
  bundles:Bundle[];addPackage:(key:string)=>void;
  loyalty:LoyaltyPublic|null;capacity:Capacity|null;future:FutureProduct[]|null;
};
const ManilaContext=createContext<ManilaData|null>(null);
export function ManilaProvider({children}:{children:ReactNode}) {
  const [base,setBase]=useState<string|null>(CHANNEL?null:configuredBase);
  const [products,setProducts]=useState<Product[]>(demo?demoProducts:[]);
  const [quantities,setQuantities]=useState<Quantities>({});
  const [loading,setLoading]=useState(Boolean(configuredBase));
  const [error,setError]=useState(configurationError?'API-adressen är ogiltig.':'');
  const [loyalty,setLoyalty]=useState<LoyaltyPublic|null>(null);
  const [capacity,setCapacity]=useState<Capacity|null>(null);
  const [future,setFuture]=useState<FutureProduct[]|null>(null);
  const [favoriteIds,setFavoriteIds]=useState<string[]>([]);
  const [favoriteReady,setFavoriteReady]=useState(false);
  const active=useRef<AbortController|null>(null);
  useEffect(()=>{
    let mounted=true;
    void AsyncStorage.getItem(FAVORITES_KEY).then(raw=>{
      if(!mounted||!raw)return;
      const parsed:unknown=JSON.parse(raw);
      if(Array.isArray(parsed))setFavoriteIds([...new Set(parsed.filter((x:unknown):x is string=>typeof x==='string'&&x.length>0&&x.length<=128))].slice(0,500));
    }).catch(()=>{}).finally(()=>{if(mounted)setFavoriteReady(true);});
    return ()=>{mounted=false;};
  },[]);
  useEffect(()=>{if(favoriteReady)void AsyncStorage.setItem(FAVORITES_KEY,JSON.stringify(favoriteIds)).catch(()=>{});},[favoriteIds,favoriteReady]);
  const toggleFavorite=useCallback((id:string)=>{
    if(!favoriteReady)return;
    setFavoriteIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id].slice(-500));
  },[favoriteReady]);
  const refresh=useCallback(async()=>{
    const target=configuredBase;if(!target)return;
    active.current?.abort();
    const c=new AbortController();active.current=c;
    setLoading(true);setError('');setCapacity(null);setLoyalty(null);setFuture(null);
    const timeout=setTimeout(()=>c.abort(),18000);
    try {
      if(CHANNEL){try{await verifyRelease(target,CHANNEL,WEBSITE,c.signal);}catch{if(active.current===c){setBase(null);setProducts([]);setError('Appen kunde inte verifiera rätt servermiljö.');}return;}if(active.current!==c)return;setBase(target);}
      const [menu,rewards,cap,upcoming]=await Promise.allSettled([fetchCatalog(target,c.signal),fetchLoyalty(target,c.signal),fetchCapacity(target,c.signal),fetchFuture(target,c.signal)]);
      if(active.current!==c)return;
      if(menu.status==='fulfilled'){setProducts(menu.value);setQuantities(prev=>reconcileCart(prev,menu.value));}
      else {setError('Menyn kunde inte hämtas. Försök igen.');setProducts([]);}
      setLoyalty(rewards.status==='fulfilled'?rewards.value:null);
      setCapacity(cap.status==='fulfilled'?cap.value:null);
      setFuture(upcoming.status==='fulfilled'?upcoming.value:null);
    } finally {clearTimeout(timeout);if(active.current===c)setLoading(false);}
  },[]);
  useEffect(()=>{
    const start=setTimeout(()=>void refresh(),0);
    const listener=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});
    return ()=>{clearTimeout(start);listener.remove();const c=active.current;active.current=null;c?.abort();};
  },[refresh]);
  const change=useCallback((id:string,delta:number)=>{
    if(loading||error)return;
    setQuantities(prev=>changeQuantity(prev,products.find(p=>p.id===id),delta));
  },[products,loading,error]);
  const addPackage=useCallback((key:string)=>{
    if(loading||error)return;
    setQuantities(prev=>{const b=bundlesFor(products,prev).find(b=>b.key===key);return b?addBundle(b.products,prev):prev;});
  },[products,loading,error]);
  const bundles=useMemo(()=>bundlesFor(products,quantities),[products,quantities]);
  const remove=useCallback((id:string)=>setQuantities(prev=>setQuantity(prev,id,0)),[]);
  const clear=useCallback(()=>setQuantities({}),[]);
  const clearIfSnapshot=useCallback((items:{itemId:string;quantity:number}[])=>setQuantities(prev=>Object.keys(prev).length===items.length&&items.every(i=>prev[i.itemId]===i.quantity)?{}:prev),[]);
  const summary=useMemo(()=>cartSummary(quantities,products),[quantities,products]);
  const value=useMemo(()=>({base,demo,products,loading,error,refresh,quantities,change,remove,clear,clearIfSnapshot,favoriteIds,favoriteReady,toggleFavorite,bundles,addPackage,loyalty,capacity,future,...summary}),[base,products,loading,error,refresh,quantities,change,remove,clear,clearIfSnapshot,favoriteIds,favoriteReady,toggleFavorite,bundles,addPackage,loyalty,capacity,future,summary]);
  return <ManilaContext.Provider value={value}>{children}</ManilaContext.Provider>;
}
export function useManila(){const value=useContext(ManilaContext);if(!value)throw Error('ManilaProvider saknas.');return value;}
