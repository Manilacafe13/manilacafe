import {useState,useEffect,useCallback} from 'react';
import {View,ScrollView,StyleSheet,Linking,Alert} from 'react-native';
import {useAdmin} from '../AdminContext';
import {Section,Button,Notice,layout} from '../components/UI';
import {Text} from '../components/Typography';
import {tone} from '../theme';
import {ApiError} from '../api';
import type {AppStats,PlatformStats} from '../appStats';
const n=(x:number)=>new Intl.NumberFormat('sv-SE').format(x);
const open=(url:string)=>void Linking.openURL(url).catch(()=>Alert.alert('Kunde inte öppna länken.'));
export default function Statistics(){
 const {client,logout}=useAdmin(),[data,setData]=useState<AppStats|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[attempt,setAttempt]=useState(0);
 const reload=useCallback(()=>setAttempt(x=>x+1),[]);
 useEffect(()=>{if(!client)return;let alive=true;const c=new AbortController();
  void client.appStats(c.signal).then(result=>{if(alive){setData(result);setError('');}}).catch(e=>{if(!alive)return;if(e instanceof ApiError&&[401,403].includes(e.status)){logout();return;}setData(null);setError('Statistik saknas eller kan inte hämtas från servern.');}).finally(()=>{if(alive)setLoading(false);});
  return()=>{alive=false;c.abort();};
 },[client,attempt,logout]);
 const sum=(k:keyof PlatformStats)=>data?.enabled?data.byPlatform.ios[k]+data.byPlatform.android[k]:0;
 return <ScrollView contentContainerStyle={layout.content}>
  <Text style={layout.title}>Appens utveckling</Text>
  {client?.mode==='demo'&&<Notice kind="amber" text="Demostatistik – siffrorna är exempel, inte verkliga nedladdningar."/>}
  <Section><Text style={layout.heading}>Butiksnedladdningar</Text>
    <View style={s.row}><Text style={layout.strong}>App Store</Text><Text style={s.muted}>Ej ansluten</Text></View>
    <View style={s.row}><Text style={layout.strong}>Google Play</Text><Text style={s.muted}>Ej ansluten</Text></View>
    <Text style={layout.small}>Officiella nedladdningar blir tillgängliga från butikernas rapporter efter publicering.</Text>
    {client?.mode!=='demo'&&<><Button secondary label="App Store Connect" icon="open-outline" onPress={()=>open('https://appstoreconnect.apple.com/')}/><Button secondary label="Google Play Console" icon="open-outline" onPress={()=>open('https://play.google.com/console/')}/></>}
  </Section>
  {loading?<Text style={layout.body}>Hämtar statistik…</Text>:error?<Notice kind="amber" text={error}/>:!data?.enabled?<Notice kind="amber" text="Mätning av appaktiveringar är inte aktiverad i servermiljön."/>:<>
   <Section><Text style={layout.heading}>Registrerade installationer</Text><Text style={s.big}>{n(sum('registered'))}</Text><Text style={layout.small}>Installerade och öppnade appar med frivillig mätning.</Text>
    <View style={s.row}><View style={s.metric}><Text style={s.value}>{n(sum('newToday'))}</Text><Text style={layout.small}>Nya idag</Text></View><View style={s.metric}><Text style={s.value}>{n(sum('new7'))}</Text><Text style={layout.small}>Nya 7 dagar</Text></View></View>
    <View style={s.row}><View style={s.metric}><Text style={s.value}>{n(sum('new30'))}</Text><Text style={layout.small}>Nya 30 dagar</Text></View><View style={s.metric}><Text style={s.value}>{n(sum('active30'))}</Text><Text style={layout.small}>Aktiva 30 dagar</Text></View></View>
   </Section>
   <Section><Text style={layout.heading}>Nya installationer · 14 dagar</Text>
    <View style={s.chart}>{data.daily.map(d=><View key={d.date} style={s.column} accessible accessibilityLabel={d.date+': '+d.count}><Text style={s.barLabel}>{n(d.count)}</Text><View style={{width:'100%',height:Math.max(3,78*d.count/Math.max(1,...data.daily.map(x=>x.count))),backgroundColor:tone.purple,borderRadius:4}}/></View>)}</View><View style={s.row}><Text style={layout.small}>{data.daily[0].date.slice(5)}</Text><Text style={layout.small}>{data.daily.at(-1)?.date.slice(5)}</Text></View>
   </Section>
   <Section><Text style={layout.heading}>Plattform</Text>{(['ios','android'] as const).map(p=><View style={s.row} key={p}><View><Text style={layout.strong}>{p==='ios'?'iPhone / iPad':'Android'}</Text><Text style={layout.small}>{n(data.byPlatform[p].new30)} nya · 30 dagar</Text></View><Text style={s.value}>{n(data.byPlatform[p].registered)}</Text></View>)}</Section>
   <Text style={layout.small}>Mätningen räknar inte Expo Go, webben eller installationer som inte har godkänt statistik. En ominstallation kan räknas på nytt. Inaktiva registreringar tas bort efter 400 dagar.</Text>
   <Text style={layout.small}>Uppdaterad {new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Stockholm'}).format(new Date(data.asOf))}</Text>
  </>}
  <Button secondary label="Uppdatera statistik" icon="refresh-outline" disabled={loading} onPress={()=>{setLoading(true);reload();}}/>
 </ScrollView>;
}
const s=StyleSheet.create({row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},muted:{fontSize:13,color:tone.dim},big:{fontSize:42,fontWeight:'800',color:tone.purple},value:{fontSize:24,fontWeight:'800',color:tone.purple},metric:{flex:1,backgroundColor:tone.lavender,padding:12,borderRadius:12,gap:4},chart:{height:113,flexDirection:'row',alignItems:'flex-end',gap:4},column:{flex:1,alignItems:'center',justifyContent:'flex-end',gap:4},barLabel:{fontSize:9,color:tone.dim}});
