import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {AppState,Platform} from 'react-native';
import * as Haptics from 'expo-haptics';
import {ApiError,connectAdmin,DEFAULT_API,type AdminClient} from './api';
import {createDemoClient} from './demo';
import type {Order,Product,Capacity,Recipe,Mutation} from './models';

const base=process.env.EXPO_PUBLIC_MANILA_ADMIN_API_URL||DEFAULT_API;
const enableWrites=process.env.EXPO_PUBLIC_MANILA_ADMIN_WRITES==='true';
type Context={
 client:AdminClient|null;login:(email:string,password:string)=>Promise<void>;demo:()=>void;logout:()=>void;
 orders:Order[];products:Product[];capacity:Capacity|null;recipes:Recipe[];recipesReady:boolean;
 loading:boolean;synced:boolean;busy:boolean;readError:string;productError:string;capacityError:string;actionError:string;
 lastSync:Date|null;newPaid:number;dismissNew:()=>void;
 refresh:()=>Promise<void>;mutate:(snapshot:Order,action:Mutation)=>Promise<boolean>;loadRecipes:()=>Promise<void>;
};
const AdminContext=createContext<Context|null>(null);
const denied=(e:unknown)=>e instanceof ApiError&&(e.status===401||e.status===403);
const message=(e:unknown)=>e instanceof Error?e.message:'Ett fel uppstod.';
export function AdminProvider({children}:{children:ReactNode}){
 const [client,setClient]=useState<AdminClient|null>(null);
 const [orders,setOrders]=useState<Order[]>([]);
 const [products,setProducts]=useState<Product[]>([]);
 const [capacity,setCapacity]=useState<Capacity|null>(null);
 const [recipes,setRecipes]=useState<Recipe[]>([]);
 const [recipesReady,setRecipesReady]=useState(false);
 const [loading,setLoading]=useState(false);
 const [synced,setSynced]=useState(false);
 const [busy,setBusy]=useState(false);
 const [readError,setReadError]=useState('');
 const [productError,setProductError]=useState('');
 const [capacityError,setCapacityError]=useState('');
 const [actionError,setActionError]=useState('');
 const [lastSync,setLastSync]=useState<Date|null>(null);
 const [newPaid,setNewPaid]=useState(0);
 const clientRef=useRef<AdminClient|null>(null);
 const currentOrders=useRef<Order[]>([]);
 const read=useRef<AbortController|null>(null);
 const auth=useRef<AbortController|null>(null);
 const write=useRef<AbortController|null>(null);
 const recipeRead=useRef<AbortController|null>(null);
 const paidSeen=useRef<Set<string>|null>(null);
 const online=useRef(false);
 const active=useRef(AppState.currentState!=='background'&&AppState.currentState!=='inactive');
 const reset=useCallback((next:AdminClient|null)=>{
  read.current?.abort();auth.current?.abort();write.current?.abort();recipeRead.current?.abort();
  read.current=null;auth.current=null;write.current=null;recipeRead.current=null;
  clientRef.current=next;currentOrders.current=[];paidSeen.current=null;online.current=false;
  setClient(next);setOrders([]);setProducts([]);setCapacity(null);setRecipes([]);setRecipesReady(false);setLoading(false);setSynced(false);setBusy(false);setReadError('');setProductError('');setCapacityError('');setActionError('');setLastSync(null);setNewPaid(0);
 },[]);
 const logout=useCallback(()=>reset(null),[reset]);
 const login=useCallback(async(email:string,password:string)=>{
  auth.current?.abort();const controller=new AbortController();auth.current=controller;
  try{const c=await connectAdmin(email,password,{base,enableWrites,signal:controller.signal});
   if(!controller.signal.aborted&&auth.current===controller)reset(c);
  }finally{if(auth.current===controller)auth.current=null;}
 },[reset]);
 const demo=useCallback(()=>reset(createDemoClient()),[reset]);
 const refreshInternal=useCallback(async(all:boolean)=>{
  const c=clientRef.current;if(!c||!active.current||write.current||read.current)return;
  const controller=new AbortController();read.current=controller;setLoading(true);
  try{
   const [o,p,k]=await Promise.allSettled([c.orders(controller.signal),all?c.products(controller.signal):Promise.resolve(null),c.capacity(controller.signal)]);
   if(controller.signal.aborted||clientRef.current!==c||read.current!==controller)return;
   if([o,p,k].some(r=>r.status==='rejected'&&denied(r.reason))){logout();return;}
   if(o.status==='fulfilled'){
    const incoming=o.value;currentOrders.current=incoming;setOrders(incoming);online.current=true;setSynced(true);setReadError('');setLastSync(new Date());
    const paid=new Set(incoming.filter(x=>x.paid&&x.status!=='Avbruten').map(x=>x.id));
    if(paidSeen.current){const added=[...paid].filter(id=>!paidSeen.current!.has(id)).length;if(added){setNewPaid(n=>n+added);if(Platform.OS!=='web')void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});}}
    paidSeen.current=paid;
   }else{online.current=false;setSynced(false);setReadError(message(o.reason));}
   if(p.status==='fulfilled'&&p.value!==null){setProducts(p.value);setProductError('');}
   else if(p.status==='rejected')setProductError(message(p.reason));
   if(k.status==='fulfilled'){setCapacity(k.value);setCapacityError('');}else setCapacityError(message(k.reason));
  }finally{if(read.current===controller){read.current=null;setLoading(false);}}
 },[logout]);
 const refresh=useCallback(()=>refreshInternal(true),[refreshInternal]);
 useEffect(()=>{
  if(!client)return;
  void refreshInternal(true);
  const poll=setInterval(()=>void refreshInternal(false),15000);
  const listener=AppState.addEventListener('change',state=>{
   active.current=state==='active';
   if(active.current){void refreshInternal(true);}
   else{read.current?.abort();read.current=null;setLoading(false);online.current=false;setSynced(false);}
  });
  return()=>{clearInterval(poll);listener.remove();read.current?.abort();read.current=null;};
 },[client,refreshInternal]);
 const mutate=useCallback(async(snapshot:Order,action:Mutation)=>{
  const c=clientRef.current;
  if(!c||!c.canWrite||!online.current||!active.current||write.current){setActionError('Uppdatera orderlistan och kontrollera att ändringar är aktiverade.');return false;}
  const latest=currentOrders.current.find(o=>o.id===snapshot.id);
  if(!latest||latest.status!==snapshot.status||latest.workflowVersion!==snapshot.workflowVersion||latest.kitchenVersion!==snapshot.kitchenVersion){setActionError('Ordern ändrades. Läs den senaste statusen innan du fortsätter.');return false;}
  read.current?.abort();read.current=null;setLoading(false);
  const controller=new AbortController();write.current=controller;setBusy(true);setActionError('');
  let success=false;
  try{
   const changed=await c.mutate(latest,action,controller.signal);
   if(clientRef.current!==c||controller.signal.aborted)return false;
   currentOrders.current=currentOrders.current.map(o=>o.id===changed.id?changed:o);setOrders(currentOrders.current);success=true;
  }catch(e){
   if(clientRef.current===c&&!controller.signal.aborted){if(denied(e)){logout();return false;}
    setActionError(e instanceof ApiError&&e.status===0?'Åtgärdens resultat är oklart. Vi hämtar senaste orderstatus – försök inte igen förrän den är uppdaterad.':message(e));
    online.current=false;setSynced(false);
   }
  }finally{if(write.current===controller){write.current=null;setBusy(false);void refreshInternal(false);}}
  return success;
 },[logout,refreshInternal]);
 const loadRecipes=useCallback(async()=>{
  const c=clientRef.current;if(!c||recipeRead.current)return;
  const controller=new AbortController();recipeRead.current=controller;
  try{const r=await c.recipes(controller.signal);if(clientRef.current===c&&!controller.signal.aborted){setRecipes(r);setRecipesReady(true);}}
  catch(e){if(clientRef.current===c&&!controller.signal.aborted){if(denied(e))logout();else setActionError('Recept kunde inte hämtas. Kontrollera adminhemsidan.');}}
  finally{if(recipeRead.current===controller)recipeRead.current=null;}
 },[logout]);
 return <AdminContext.Provider value={{client,login,demo,logout,orders,products,capacity,recipes,recipesReady,loading,synced,busy,readError,productError,capacityError,actionError,lastSync,newPaid,dismissNew:()=>setNewPaid(0),refresh,mutate,loadRecipes}}>{children}</AdminContext.Provider>;
}
export function useAdmin(){const value=useContext(AdminContext);if(!value)throw Error('AdminProvider saknas.');return value;}
