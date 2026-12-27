import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {AppState,Platform} from 'react-native';
import Constants,{ExecutionEnvironment} from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import {router} from 'expo-router';
import {useMobileOrder} from '../MobileOrderContext';
import {useManila} from '../ManilaContext';
import {mobileRequest} from '../mobileCheckout';
import {Button} from './UI';
import {Section,layout} from './Sections';
import {Text} from './Typography';
const GO=Constants.executionEnvironment===ExecutionEnvironment.StoreClient;
const projectId=Constants.expoConfig?.extra?.eas?.projectId??Constants.easConfig?.projectId;
const PREF='manila.customer.push.v1', CODES='manila.customer.push.codes.v1';
const NotificationContext=createContext<{enabled:boolean;busy:boolean;message:string;toggle:()=>void}|null>(null);
export function CustomerNotificationProvider({children}:{children:ReactNode}){
 const {base,demo}=useManila(),{orders,refresh}=useMobileOrder();
 const [message,setMessage]=useState(''),[enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false);
 const saved=useRef<string|null>(null),registered=useRef(new Set<string>()),lock=useRef(false);
 const codeKey=orders.filter(x=>!x.order.terminal).slice(0,8).map(x=>x.code).sort().join('|');
 const saveCodes=()=>SecureStore.setItemAsync(CODES,JSON.stringify([...registered.current]));
 const sync=async(prompt:boolean)=>{
  if(!base||demo||Platform.OS==='web'||lock.current)return;
  if(GO||!projectId){setMessage('Bakgrundsnotiser kräver en egen installerad Manila Café-app.');return;}
  lock.current=true;setBusy(true);
  try{
   if(!(await mobileRequest(base,'push')).enabled)throw Error('Serverns kundnotiser är inte aktiverade ännu.');
   const n=await import('expo-notifications');
   n.setNotificationHandler({handleNotification:async()=>({shouldPlaySound:true,shouldSetBadge:false,shouldShowBanner:true,shouldShowList:true})});
   if(Platform.OS==='android')await n.setNotificationChannelAsync('manila-customer-orders',{name:'Manila Café – orderstatus',importance:n.AndroidImportance.HIGH,sound:'default'});
   let permission=await n.getPermissionsAsync();if(!permission.granted&&prompt)permission=await n.requestPermissionsAsync();
   if(!permission.granted)throw Error('Tillåt notiser i telefonens inställningar.');
   const token=(await n.getExpoPushTokenAsync({projectId})).data;
   if(saved.current&&saved.current!==token){
    for(const code of [...registered.current]){await mobileRequest(base,'push/unregister',{code,token:saved.current});registered.current.delete(code);await saveCodes();}
   }
   await SecureStore.setItemAsync(PREF,token);saved.current=token;setEnabled(true);
   const wanted=codeKey.split('|').filter(Boolean).filter(code=>Number(code.split('.')[2])*1000>Date.now());
   for(const code of [...registered.current])if(!wanted.includes(code)){await mobileRequest(base,'push/unregister',{code,token});registered.current.delete(code);await saveCodes();}
   for(const code of wanted)if(!registered.current.has(code)){registered.current.add(code);await saveCodes();await mobileRequest(base,'push/register',{code,token}).catch(async e=>{registered.current.delete(code);await saveCodes();throw e;});}
   setMessage(codeKey?'Ordernotiser aktiverade för dina pågående beställningar.':'Notiser aktiverade. Nästa betalda order registreras när den visas i appen.');
  }catch(e){setMessage(e instanceof Error?e.message:'Notiser kunde inte aktiveras.');}finally{lock.current=false;setBusy(false);}
 };
 const latestSync=useRef(sync);useEffect(()=>{latestSync.current=sync;});
 useEffect(()=>{if(Platform.OS==='web'||GO||!projectId)return;let alive=true;
  void Promise.all([SecureStore.getItemAsync(PREF),SecureStore.getItemAsync(CODES)]).then(([token,raw])=>{if(alive&&token){const codes=raw?JSON.parse(raw):[];registered.current=new Set(Array.isArray(codes)?codes.filter((v:unknown)=>typeof v==='string'&&v.length<=256).slice(0,8):[]);saved.current=token;setEnabled(true);void latestSync.current(false);}}).catch(()=>{});
  return()=>{alive=false;};
 },[]);
 useEffect(()=>{if(saved.current)void latestSync.current(false);},[codeKey,base]);
 useEffect(()=>{if(Platform.OS==='web'||GO||!projectId)return;let alive=true,cleanup=()=>{};
  void import('expo-notifications').then(n=>{
   if(!alive)return;
   n.setNotificationHandler({handleNotification:async()=>({shouldPlaySound:true,shouldSetBadge:false,shouldShowBanner:true,shouldShowList:true})});
   const received=n.addNotificationReceivedListener(()=>void refresh());
   const handle=(raw:unknown)=>{if(raw&&typeof raw==='object'&&'kind' in raw&&raw.kind==='customer-order'){void refresh();router.push('/track');}};
   const response=n.addNotificationResponseReceivedListener(r=>handle(r.notification.request.content.data));
   void n.getLastNotificationResponseAsync().then(r=>{if(alive&&r){handle(r.notification.request.content.data);void n.clearLastNotificationResponseAsync().catch(()=>{});}}).catch(()=>{});
   const sub=AppState.addEventListener('change',s=>{if(s==='active'&&saved.current)void latestSync.current(false);});
   const timer=setInterval(()=>{if(AppState.currentState==='active'&&saved.current)void latestSync.current(false);},30_000);
   cleanup=()=>{received.remove();response.remove();sub.remove();clearInterval(timer);};
  }).catch(()=>{});
  return()=>{alive=false;cleanup();};
 },[refresh]);
 const disable=async()=>{
  if(!base||!saved.current||lock.current)return;lock.current=true;setBusy(true);
  try{for(const code of new Set([...registered.current,...orders.map(x=>x.code)]))await mobileRequest(base,'push/unregister',{code,token:saved.current});
   await SecureStore.deleteItemAsync(CODES);await SecureStore.deleteItemAsync(PREF);saved.current=null;registered.current.clear();setEnabled(false);setMessage('Ordernotiser avstängda.');
  }catch{setMessage('Avstängningen kunde inte bekräftas. Stäng också av notiser i telefonens inställningar.');}finally{lock.current=false;setBusy(false);}
 };
 return <NotificationContext.Provider value={{enabled,busy,message,toggle:()=>void(enabled?disable():sync(true))}}>{children}</NotificationContext.Provider>;
}
export function CustomerNotifications(){const value=useContext(NotificationContext);if(!value)return null;const {enabled,busy,message,toggle}=value;return <Section><Text style={layout.heading}>Ordernotiser</Text><Text style={layout.body}>{message||'Få en notis när beställningen är klar eller på väg.'}</Text><Button label={enabled?'Stäng av ordernotiser':'Aktivera ordernotiser'} secondary disabled={busy} onPress={toggle}/></Section>;
}
