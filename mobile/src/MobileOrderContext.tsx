import {useAccount} from './AccountContext';
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {AppState,Platform,Linking} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {useManila} from './ManilaContext';
import {fetchTrackedOrder,extractTrackingCode,type TrackedOrder} from './orderTracking';
import {mobileRequest,parsePending,parseStatus,type Pending,type SavedOrder,type Basket} from './mobileCheckout';
const STORE='manila.checkout.v1', ENABLED=process.env.EXPO_PUBLIC_MANILA_CHECKOUT_ENABLED==='true';
const ORIGIN=process.env.EXPO_PUBLIC_MANILA_CHECKOUT_WEB_URL||'https://www.manilacafe.se';
type State={pending:Pending|null;codes:string[]};
type Data={enabled:boolean;loaded:boolean;pending:Pending|null;status:string;busy:boolean;error:string;orders:SavedOrder[];start:(method?:'pickup'|'delivery')=>Promise<void>;resume:()=>Promise<void>;cancel:()=>Promise<void>;refresh:()=>Promise<void>;remember:(code:string,order:TrackedOrder)=>Promise<void>};
const Context=createContext<Data|null>(null);
const initial:State={pending:null,codes:[]};
export function MobileOrderProvider({children}:{children:ReactNode}){
 const {base,demo,lines,clearIfSnapshot}=useManila();
 const {token,account,refresh:refreshAccount}=useAccount();
 const [loaded,setLoaded]=useState(Platform.OS==="web"),[storageFailed,setStorageFailed]=useState(false),[enabled,setEnabled]=useState(false),[state,setState]=useState<State>(initial),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[orders,setOrders]=useState<SavedOrder[]>([]);
 const current=useRef<State>(initial),lock=useRef(false),fail=useRef(false),queue=useRef<Promise<void>>(Promise.resolve());
 const persist=useCallback((update:(old:State)=>State)=>{
  const task=queue.current.catch(()=>{}).then(async()=>{
   const next=update(current.current);
   if(Platform.OS==='web')throw Error('Riktig mobilkassa kräver iOS eller Android.');
   await SecureStore.setItemAsync(STORE,JSON.stringify(next));current.current=next;setState(next);
  });queue.current=task;return task;
 },[]);
 useEffect(()=>{let alive=true;if(Platform.OS==='web')return;
  void SecureStore.getItemAsync(STORE).then(raw=>{
   if(!alive||!raw)return;const parsed=JSON.parse(raw);
   const p=parsed.pending?parsePending(parsed.pending,ORIGIN,parsed.pending.items):null;
   const codes=Array.isArray(parsed.codes)?parsed.codes.filter((v:unknown)=>typeof v==='string'&&extractTrackingCode(v)===v).slice(0,8):[];
   current.current={pending:p,codes};setState(current.current);
  }).catch(()=>{fail.current=true;setStorageFailed(true);setError('Sparade order kunde inte läsas säkert. Kontakta oss innan ny betalning.');}).finally(()=>{if(alive)setLoaded(true);});
  return()=>{alive=false;};
 },[]);
 useEffect(()=>{if(!base||demo||!ENABLED||Platform.OS==='web'||fail.current){setEnabled(false);return;}
  let alive=true;const check=()=>void mobileRequest(base,'capabilities').then(x=>{if(alive)setEnabled(x.enabled===true);}).catch(()=>{if(alive)setEnabled(false);});
  check();const sub=AppState.addEventListener('change',s=>{if(s==='active')check();});return()=>{alive=false;sub.remove();};
 },[base,demo]);
 const remember=useCallback(async(code:string,order:TrackedOrder)=>{
  if(!extractTrackingCode(code)||code.split('.')[1].slice(-8).toUpperCase()!==order.reference)return;
  if(Platform.OS!=='web'&&!current.current.codes.includes(code))await persist(old=>({...old,codes:[code,...old.codes.filter(x=>x!==code)].slice(0,8)}));
  setOrders(old=>[...old.filter(x=>x.code!==code),{code,order}].sort((a,b)=>a.order.terminal===b.order.terminal?0:a.order.terminal?1:-1));
 },[persist]);
 const refresh=useCallback(async()=>{
  if(!base||demo||!loaded||lock.current||fail.current)return;lock.current=true;
  try{
   const pending=current.current.pending;
   if(pending){
    const r=parseStatus(await mobileRequest(base,'status',{readKey:pending.readKey}));setStatus(r.state);
    if(r.saved){const saved=r.saved;await persist(old=>({pending:null,codes:pending.accountBound?old.codes:[saved.code,...old.codes.filter(x=>x!==saved.code)].slice(0,8)}));clearIfSnapshot(pending.items);if(pending.accountBound)void refreshAccount();else setOrders(old=>[saved,...old.filter(x=>x.code!==saved.code)]);}
    else if(r.state==='cancelled')await persist(old=>({...old,pending:null}));
   }
   const codes=current.current.codes,c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);
   try{const fresh=await Promise.allSettled(codes.map(async code=>({code,order:await fetchTrackedOrder(base,code,c.signal)})));
    setOrders(old=>codes.flatMap((code,i)=>fresh[i].status==='fulfilled'?[fresh[i].value]:old.filter(x=>x.code===code)));
   }finally{clearTimeout(timer);}
   setError('');
  }catch(e){setError(e instanceof Error?e.message:'Orderstatus kunde inte hämtas.');}finally{lock.current=false;}
 },[base,demo,loaded,persist,clearIfSnapshot,refreshAccount]);
 useEffect(()=>{if(!loaded)return;void refresh();const interval=setInterval(()=>{if(AppState.currentState==='active')void refresh();},15000);
  const listener=AppState.addEventListener('change',s=>{if(s==='active')void refresh();});return()=>{clearInterval(interval);listener.remove();};},[loaded,refresh]);
 const start=useCallback(async(method?:'pickup'|'delivery')=>{
  if(!base||!enabled||!loaded||!lines.length||current.current.pending||lock.current||fail.current)return;lock.current=true;setBusy(true);setError('');
  try{const items:Basket=lines.map(l=>({itemId:l.product.id,quantity:l.quantity}));const p=parsePending(await mobileRequest(base,'create',{items,...(method?{preferredMethod:method}:{})},token||undefined),ORIGIN,items);
   await persist(old=>({...old,pending:{...p,accountBound:!!token}}));setStatus('ready');await Linking.openURL(p.handoffUrl);
  }catch(e){setError(e instanceof Error?e.message:'Kassan kunde inte öppnas.');}finally{lock.current=false;setBusy(false);}
 },[base,enabled,loaded,lines,persist,token]);
 const resume=useCallback(async()=>{if(base&&current.current.pending)try{await Linking.openURL(current.current.pending.handoffUrl);}catch{setError('Kunde inte öppna kassan.');}},[base]);
 const cancel=useCallback(async()=>{
  if(!base||!current.current.pending||lock.current)return;lock.current=true;setBusy(true);
  try{const r=parseStatus(await mobileRequest(base,'cancel',{readKey:current.current.pending.readKey}));setStatus(r.state);if(r.state==='cancelled')await persist(old=>({...old,pending:null}));else setError('Betalningen kan redan vara påbörjad. Vänta på bekräftelse eller kontakta Manila Café.');}
  catch{setError('Kassan kunde inte avbrytas säkert.');}finally{lock.current=false;setBusy(false);}
 },[base,persist]);
 const combined=[...orders,...(account?.orders||[]).flatMap(r=>r.code&&r.tracking&&!orders.some(o=>o.code===r.code||o.order.reference===r.tracking?.reference)?[{code:r.code,order:r.tracking}]:[])];
 const fullRefresh=useCallback(async()=>{await Promise.all([refresh(),refreshAccount()]);},[refresh,refreshAccount]);
 return <Context.Provider value={{enabled:!!base&&enabled&&!storageFailed,loaded,pending:state.pending,status,busy,error,orders:combined,start,resume,cancel,refresh:fullRefresh,remember}}>{children}</Context.Provider>;
}
export function useMobileOrder(){const x=useContext(Context);if(!x)throw Error('MobileOrderProvider saknas.');return x;}
