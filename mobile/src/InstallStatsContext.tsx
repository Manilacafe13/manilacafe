import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Alert,AppState,Platform} from 'react-native';
import Constants,{ExecutionEnvironment} from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useManila} from './ManilaContext';
import {canCollectStats,parsePreference,statisticsRequest,validInstallToken,type InstallPreference} from './installStats';
const KEY='manila.install.stats.v1';
const flag=process.env.EXPO_PUBLIC_MANILA_APP_STATS_ENABLED==='true';
type Context={available:boolean;ready:boolean;enabled:boolean;busy:boolean;pendingRemoval:boolean;change:()=>void};
const StatsContext=createContext<Context|null>(null);
export function InstallStatsProvider({children}:{children:ReactNode}){
 const {base,demo}=useManila(),origin=base||'';
 const native=canCollectStats({flag:true,demo,dev:__DEV__,standalone:Constants.executionEnvironment===ExecutionEnvironment.Standalone,platform:Platform.OS});
 const available=!!base&&native&&flag;
 const [preference,setPreference]=useState<InstallPreference>({consent:null,token:null,origin}),[ready,setReady]=useState(false),[busy,setBusy]=useState(false);
 const current=useRef<InstallPreference>({consent:null,token:null,origin}),locked=useRef(false),prompted=useRef(false),lastSent=useRef<number>(0);
 const save=useCallback(async(next:InstallPreference)=>{
  await AsyncStorage.setItem(KEY,JSON.stringify(next));current.current=next;setPreference(next);
 },[]);
 const sync=useCallback(async()=>{
  if(!native||!base||locked.current)return;locked.current=true;setBusy(true);
  try{
   let state=current.current;if(state.origin!==base)return;
   if(state.consent==='no'&&state.token){await statisticsRequest(base,'forget',{token:state.token});await save({...state,token:null});return;}
   if(!available||state.consent!=='yes'||Date.now()-lastSent.current<60_000)return;
   if(!state.token){
    const r=await statisticsRequest(base,'token',{platform:Platform.OS});if(!validInstallToken(r.token)||!r.token.startsWith(Platform.OS+'.'))throw Error('Ogiltig installation.');
    state={...state,token:r.token};await save(state); // Persist before the first count so retries are idempotent.
   }
   await statisticsRequest(base,'open',{token:state.token});lastSent.current=Date.now();
  }catch{/* Stats cannot block shopping. Retry at the next foreground. */}
  finally{locked.current=false;setBusy(false);}
 },[base,native,available,save]);
 const choose=useCallback(async(consent:'yes'|'no')=>{
  if(locked.current||!native||!base)return;
  locked.current=true;setBusy(true);
  try{await save({...current.current,origin:base,consent});lastSent.current=0;}
  catch{Alert.alert('Inställningen kunde inte sparas','Försök igen under Mer.');return;}
  finally{locked.current=false;setBusy(false);}
  void sync();
 },[base,native,save,sync]);
 useEffect(()=>{
  if(!native||!base)return;let alive=true;
  void AsyncStorage.getItem(KEY).then(raw=>{if(!alive)return;const parsed=parsePreference(raw,base);current.current=parsed;setPreference(parsed);setReady(true);void sync();
   if(available&&!parsed.consent&&!prompted.current){prompted.current=true;Alert.alert('Dela appstatistik?','Hjälp Manila Café förstå hur appen används. Vi registrerar ett slumpmässigt installations-ID, plattform och dagar då appen öppnas. Inga köp, namn eller kontaktuppgifter. Du kan välja bort när som helst under Mer.',[{text:'Nej tack',style:'cancel',onPress:()=>void choose('no')},{text:'Tillåt',onPress:()=>void choose('yes')}],{cancelable:false});}
  }).catch(()=>{});
  return()=>{alive=false;};
 },[native,base,available,sync,choose]);
 useEffect(()=>{if(!native)return;const listener=AppState.addEventListener('change',state=>{if(state==='active')void sync();});return()=>listener.remove();},[native,sync]);
 const change=()=>{if(preference.consent==='yes')void choose('no');else if(available)Alert.alert('Dela appstatistik?','Vi registrerar installation och dagar då appen öppnas. Inga köp eller kontaktuppgifter. Du kan stänga av och radera registreringen när som helst.',[{text:'Avbryt',style:'cancel'},{text:'Tillåt',onPress:()=>void choose('yes')}]);};
 return <StatsContext.Provider value={{available:available||!!preference.token,ready,enabled:preference.consent==='yes',busy,pendingRemoval:preference.consent==='no'&&!!preference.token,change}}>{children}</StatsContext.Provider>;
}
export function useInstallStats(){const x=useContext(StatsContext);if(!x)throw Error('InstallStatsProvider saknas.');return x;}
