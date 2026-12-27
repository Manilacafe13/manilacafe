import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {AppState,Platform} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {useManila} from './ManilaContext';
import {accountRequest,AccountError,parseAccount,parseRewards,type Account,type Rewards} from './account';
const KEY='manila.account.v2',ENABLED=process.env.EXPO_PUBLIC_MANILA_ACCOUNT_ENABLED==='true';
type Context={available:boolean;account:Account|null;rewards:Rewards|null;token:string|null;loading:boolean;error:string;login:(email:string,password:string)=>Promise<void>;register:(name:string,email:string,password:string)=>Promise<void>;requestDeletion:(password:string)=>Promise<void>;logout:()=>Promise<void>;refresh:()=>Promise<void>};
const AccountContext=createContext<Context|null>(null);
export function AccountProvider({children}:{children:ReactNode}){
 const {base,demo}=useManila();const available=Boolean(base&&!demo&&ENABLED&&Platform.OS!=='web');
 const [account,setAccount]=useState<Account|null>(null),[rewards,setRewards]=useState<Rewards|null>(null),[token,setToken]=useState<string|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const current=useRef<string|null>(null),controller=useRef<AbortController|null>(null),generation=useRef(0);
 const logout=useCallback(async()=>{generation.current++;controller.current?.abort();controller.current=null;current.current=null;setToken(null);setAccount(null);setRewards(null);setError('');setLoading(false);await SecureStore.deleteItemAsync(KEY);},[]);
 const refresh=useCallback(async()=>{
  const aut=current.current;if(!available||!base||!aut||controller.current)return;
  const c=new AbortController();controller.current=c;
  try{
   const a=await accountRequest(base,'/api/user/mobile-account',aut,undefined,c.signal),parsed=parseAccount(a.data);
   if(current.current!==aut||c.signal.aborted)return;setAccount(parsed);setError('');
   try{const r=parseRewards(await accountRequest(base,'/api/loyalty/me',aut,undefined,c.signal));if(current.current===aut&&!c.signal.aborted)setRewards(r);}
   catch{if(current.current===aut&&!c.signal.aborted)setRewards(null);}
  }catch(e){if(current.current===aut&&!c.signal.aborted){if(e instanceof AccountError&&e.status===401){await logout().catch(()=>{});setError('Sessionen har gått ut. Logga in igen.');}else{setError('Kontot kan inte uppdateras just nu.');}}}
  finally{if(controller.current===c)controller.current=null;}
 },[base,available,logout]);
 useEffect(()=>{if(!available||!base)return;let alive=true;const g=generation.current;
  void SecureStore.getItemAsync(KEY).then(raw=>{if(!alive||generation.current!==g||!raw)return;const parsed=JSON.parse(raw);if(parsed.base!==base||typeof parsed.token!=='string'||parsed.token.length>8192)return;current.current=parsed.token;setToken(parsed.token);void refresh();}).catch(()=>{});
  return()=>{alive=false;controller.current?.abort();controller.current=null;};
 },[available,base,refresh]);
 useEffect(()=>{if(!available)return;const timer=setInterval(()=>{if(AppState.currentState==='active')void refresh();},15000),sub=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});return()=>{clearInterval(timer);sub.remove();};},[available,refresh]);
 const authenticate=useCallback(async(email:string,password:string,name?:string)=>{
  if(!available||!base)throw Error('Kontofunktionen är inte aktiverad i denna miljö.');
  if(!email.trim()||!password)throw Error('Ange e-post och lösenord.');
  const g=++generation.current;setLoading(true);setError('');
  try{
   const r=await accountRequest(base,name===undefined?'/api/user/login':'/api/user/register',undefined,{email:email.trim().toLowerCase(),password,...(name!==undefined?{name:name.trim()}:{})});const auth=r.token;if(typeof auth!=='string'||!auth||auth.length>8192)throw Error('Inget giltigt inloggningssvar.');
   const a=parseAccount((await accountRequest(base,'/api/user/mobile-account',auth)).data);
   if(generation.current!==g)return;
   await SecureStore.setItemAsync(KEY,JSON.stringify({base,token:auth}));if(generation.current!==g){await SecureStore.deleteItemAsync(KEY);return;}current.current=auth;setToken(auth);setAccount(a);void refresh();
  }finally{if(generation.current===g)setLoading(false);}
 },[base,available,refresh]);
 const login=useCallback((email:string,password:string)=>authenticate(email,password),[authenticate]);
 const register=useCallback((name:string,email:string,password:string)=>authenticate(email,password,name),[authenticate]);
 const requestDeletion=useCallback(async(password:string)=>{
  const auth=current.current;if(!available||!base||!auth||!password)throw Error('Logga in och bekräfta lösenordet.');
  const r=await accountRequest(base,'/api/user/account-deletion',auth,{password});
  const data=r.data as {requestedAt?:unknown}|undefined;
  if(typeof data?.requestedAt!=='string'||!Number.isFinite(Date.parse(data.requestedAt)))throw Error('Begäran kunde inte bekräftas. Försök igen.');
  const requestedAt=data.requestedAt;
  if(current.current===auth)setAccount(a=>a?{...a,deletionRequestedAt:requestedAt}:a);
 },[available,base]);
 return <AccountContext.Provider value={{available,account,rewards,token,loading,error,login,register,requestDeletion,logout,refresh}}>{children}</AccountContext.Provider>;
}
export function useAccount(){const x=useContext(AccountContext);if(!x)throw Error('AccountProvider saknas.');return x;}
