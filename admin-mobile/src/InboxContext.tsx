import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {AppState,Platform} from 'react-native';
import Constants,{ExecutionEnvironment} from 'expo-constants';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {router} from 'expo-router';
import {useAdmin} from './AdminContext';
import {ApiError} from './api';
import {signalsFor,newSignals,taskCounts,notificationTarget,type Offer,type Chat,type Signal,type Kind} from './inbox';
type Mode='off'|'local'|'push';
type Context={offers:Offer[];chats:Chat[];signals:Signal[];counts:Record<Kind,number>;unread:Set<string>;latest:Signal|null;dismiss:()=>void;read:(s:Signal)=>void;readAll:()=>void;open:(s:Pick<Signal,'kind'|'targetId'|'key'>)=>void;refresh:()=>Promise<void>;loading:boolean;offerError:string;chatError:string;pushMode:Mode;pushMessage:string;pushBusy:boolean;enable:()=>Promise<void>;disable:()=>Promise<boolean>;simulate:(kind:Kind)=>Promise<void>;ready:boolean};
const InboxContext=createContext<Context|null>(null);
const GO=Constants.executionEnvironment===ExecutionEnvironment.StoreClient;
const projectId=Constants.expoConfig?.extra?.eas?.projectId??Constants.easConfig?.projectId;
const PREF='manila-admin-notifications-enabled-v1';
const native=Platform.OS!=='web';
const notifs=()=>import('expo-notifications');
function openTarget(target:{kind:Kind;targetId:string}){
 if(target.kind==='order')router.push({pathname:'/order/[id]',params:{id:target.targetId}});
 else router.push({pathname:'/case/[kind]/[id]',params:{kind:target.kind,id:target.targetId}});
}
export function InboxProvider({children}:{children:ReactNode}){
 const {client,orders,refresh:refreshOrders,synced}=useAdmin();
 const [offers,setOffers]=useState<Offer[]>([]),[chats,setChats]=useState<Chat[]>([]),[offerError,setOfferError]=useState(''),[chatError,setChatError]=useState('');
 const [loading,setLoading]=useState(false),[ready,setReady]=useState(false),[unread,setUnread]=useState<Set<string>>(new Set()),[latest,setLatest]=useState<Signal|null>(null);
 const [pushMode,setPushMode]=useState<Mode>('off'),[pushMessage,setPushMessage]=useState(''),[pushBusy,setPushBusy]=useState(false);
 const token=useRef<string|null>(null),mode=useRef<Mode>('off'),lastClient=useRef(client),pendingTarget=useRef<ReturnType<typeof notificationTarget>>(null);
 const seen=useRef<Set<string>|null>(null),readController=useRef<AbortController|null>(null),active=useRef(AppState.currentState!=='background'&&AppState.currentState!=='inactive');
 const rows=useMemo(()=>signalsFor(orders,offers,chats),[orders,offers,chats]);
 const counts=useMemo(()=>taskCounts(orders,offers,chats),[orders,offers,chats]);
 const setMode=useCallback((m:Mode)=>{mode.current=m;setPushMode(m);},[]);
 const fetchInbox=useCallback(async()=>{
  if(!client||!active.current||readController.current)return;
  const controller=new AbortController();readController.current=controller;setLoading(true);
  try{
   const [q,c]=await Promise.allSettled([client.offers(controller.signal),client.chats(controller.signal)]);
   if(controller.signal.aborted||lastClient.current!==client)return;
   if(q.status==='fulfilled'){setOffers(q.value);setOfferError('');}else setOfferError(q.reason instanceof ApiError&&q.reason.status===403?'Behörighet saknas för offerter.':'Offertlistan kunde inte hämtas.');
   if(c.status==='fulfilled'){setChats(c.value);setChatError('');}else setChatError(c.reason instanceof ApiError&&c.reason.status===403?'Behörighet saknas för chatt.':'Chatten kunde inte hämtas.');
   setReady(true);
  }finally{if(readController.current===controller){readController.current=null;setLoading(false);}}
 },[client]);
 useEffect(()=>{
  readController.current?.abort();readController.current=null;
  lastClient.current=client;seen.current=null;token.current=null;mode.current='off';
  // The authenticated external session changed; clearing every prior session record is intentional.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  setOffers([]);setChats([]);setOfferError('');setChatError('');setReady(false);setUnread(new Set());setLatest(null);setPushMode('off');setPushMessage('');setPushBusy(false);setLoading(false);
  if(!client)return;
  void fetchInbox();
  const interval=setInterval(()=>void fetchInbox(),10000);
  const listener=AppState.addEventListener('change',s=>{active.current=s==='active';if(active.current)void fetchInbox();else{readController.current?.abort();readController.current=null;setLoading(false);}});
  return()=>{clearInterval(interval);listener.remove();readController.current?.abort();readController.current=null;};
 },[client,fetchInbox]);
 // The initial snapshot shows pending work without flooding the phone with old alerts.
 useEffect(()=>{
  if(!client||!ready||!synced)return;
  if(seen.current===null){seen.current=new Set(rows.map(r=>r.key));setUnread(new Set(rows.filter(r=>r.waiting).map(r=>r.key)));return;}
  const added=newSignals(rows,seen.current);
  const visibleKeys=new Set(rows.map(r=>r.key));
  if(!added.length){setUnread(old=>{const next=new Set([...old].filter(key=>visibleKeys.has(key)));return next.size===old.size?old:next;});return;}
  for(const s of added)seen.current.add(s.key);
  setUnread(old=>new Set([...old,...added.map(s=>s.key)].filter(key=>visibleKeys.has(key))));setLatest(added[0]);
  if(native&&active.current){
   void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});
   // Expo Go can present local notifications while foreground polling is running.
   // Native push already makes its own system notification, so do not duplicate it.
   if(mode.current==='local')void notifs().then(n=>n.scheduleNotificationAsync({content:{title:added.length>1?`${added.length} nya händelser`:added[0].title,body:'Öppna Manila Admin och hantera ärendet.',sound:'default',data:{kind:added[0].kind,targetId:added[0].targetId}},trigger:null})).catch(()=>{});
  }
 },[client,rows,ready,synced]);
 const read=useCallback((s:Signal)=>setUnread(old=>{if(!old.has(s.key))return old;const next=new Set(old);next.delete(s.key);return next;}),[]);
 const open=useCallback((s:Pick<Signal,'kind'|'targetId'|'key'>)=>{setUnread(old=>{if(!old.has(s.key))return old;const next=new Set(old);next.delete(s.key);return next;});setLatest(null);openTarget(s);},[]);
 const refresh=useCallback(async()=>{await Promise.all([fetchInbox(),refreshOrders()]);},[fetchInbox,refreshOrders]);
 const configure=useCallback(async(prompt:boolean)=>{
  if(!client||!native){setPushMessage('Systemnotiser testas på en telefon.');return;}
  if(prompt)setPushBusy(true);
  try{
   const n=await notifs();
   n.setNotificationHandler({handleNotification:async()=>({shouldPlaySound:true,shouldSetBadge:false,shouldShowBanner:true,shouldShowList:true})});
   if(Platform.OS==='android')await n.setNotificationChannelAsync('manila-admin-events',{name:'Manila – nya ärenden',importance:n.AndroidImportance.MAX,sound:'default',vibrationPattern:[0,220,150,220]});
   let permissions=await n.getPermissionsAsync();
   if(!permissions.granted&&prompt)permissions=await n.requestPermissionsAsync();
   if(lastClient.current!==client)return;
   if(!permissions.granted){setPushMessage('Tillåt notiser i telefonens inställningar.');return;}
   if(prompt&&client.mode==='connected')await AsyncStorage.setItem(PREF,'yes');
   if(client.mode==='demo'||GO||!projectId){setMode('local');setPushMessage(client.mode==='demo'?'Testnotiser när demoläget är öppet.':'Systemnotiser under förgrundstest. Push i bakgrunden kräver en egen appbuild.');return;}
   if(!await client.pushAvailable()){
    setMode('local');setPushMessage('Serverns pushfunktion är inte aktiverad. Förgrundsnotiser fungerar.');return;
   }
   const pushToken=(await n.getExpoPushTokenAsync({projectId})).data;
   if(lastClient.current!==client)return;
   await client.registerPush(pushToken);
   if(lastClient.current!==client){await client.unregisterPush(pushToken).catch(()=>{});return;}
   token.current=pushToken;setMode('push');setPushMessage('Push är registrerat. Testa också med appen stängd på denna telefon.');
  }catch{if(lastClient.current===client)setPushMessage('Notiser kunde inte aktiveras. Försök igen eller kontrollera appens build och server.');}
  finally{if(prompt&&lastClient.current===client)setPushBusy(false);}
 },[client,setMode]);
 const enable=useCallback(()=>configure(true),[configure]);
 const disable=useCallback(async()=>{
  if(!client)return true;
  try{
   if(token.current)await client.unregisterPush(token.current);
   await AsyncStorage.removeItem(PREF);token.current=null;setMode('off');setPushMessage('Notiser avstängda.');return true;
  }catch{setPushMessage('Servern kunde inte bekräfta avstängningen. Försök igen, eller stäng av notiser i telefonens inställningar.');return false;}
 },[client,setMode]);
 // On a fresh session restore the explicit opt-in, never prompt without a user action.
 useEffect(()=>{if(!client||client.mode!=='connected'||!native)return;let cancelled=false;void AsyncStorage.getItem(PREF).then(v=>{if(v==='yes'&&!cancelled)void configure(false);}).catch(()=>{});return()=>{cancelled=true;};},[client,configure]);
 useEffect(()=>{
  if(!native)return;
  let cancelled=false;let remove:()=>void=()=>{};
  // On Expo Go import only after a user activates local notifications, avoiding remote APIs.
  if(GO&&pushMode==='off')return;
  void notifs().then(n=>{
   if(cancelled)return;
   n.setNotificationHandler({handleNotification:async()=>({shouldPlaySound:true,shouldSetBadge:false,shouldShowBanner:true,shouldShowList:true})});
   const handle=(raw:unknown)=>{const target=notificationTarget(raw);if(!target)return;pendingTarget.current=target;if(lastClient.current&&lastClient.current.mode==='connected'){pendingTarget.current=null;openTarget(target);}else if(lastClient.current?.mode==='demo'&&GO){pendingTarget.current=null;openTarget(target);}};
   const response=n.addNotificationResponseReceivedListener(r=>handle(r.notification.request.content.data));
   const received=n.addNotificationReceivedListener(()=>{if(active.current)void refresh();});
   remove=()=>{response.remove();received.remove();};
   void n.getLastNotificationResponseAsync().then(r=>{if(!cancelled&&r){handle(r.notification.request.content.data);void n.clearLastNotificationResponseAsync().catch(()=>{});}}).catch(()=>{});
  }).catch(()=>{});
  return()=>{cancelled=true;remove();};
 },[pushMode,refresh]);
 useEffect(()=>{if(client?.mode==='connected'&&pendingTarget.current){const target=pendingTarget.current;pendingTarget.current=null;openTarget(target);}},[client]);
 const simulate=useCallback(async(kind:Kind)=>{if(client?.mode!=='demo'||!client.simulate)return;client.simulate(kind);await refresh();},[client,refresh]);
 return <InboxContext.Provider value={{offers,chats,signals:rows,counts,unread,latest,dismiss:()=>setLatest(null),read,readAll:()=>setUnread(new Set()),open,refresh,loading,offerError,chatError,pushMode,pushMessage,pushBusy,enable,disable,simulate,ready}}>{children}</InboxContext.Provider>;
}
export function useInbox(){const value=useContext(InboxContext);if(!value)throw Error('InboxProvider saknas.');return value;}
