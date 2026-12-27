import {useMobileOrder} from '../MobileOrderContext';
import {useState,useEffect} from 'react';
import {Alert,Pressable,ScrollView,StyleSheet,View} from 'react-native';
import {Text} from '../components/Typography';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router} from 'expo-router';
import {useManila} from '../ManilaContext';
import {Screen,Section,layout} from '../components/Sections';
import {Button,TestNotice,openWebsite,CatalogFeedback} from '../components/UI';
import {stockholmParts} from '../availability';
import {bookingOptions,defaultBooking,type Method} from '../checkoutChoices';
import {formatPrice} from '../catalog';
import {tone} from '../theme';
import {PaymentMethods} from '../components/PaymentMethods';
import {PICKUP_ADDRESS} from '../orderTracking';

const exampleCapacity={staff:2,work:0,extra:0,driverQueue:0,driverWait:0,closures:[]};
const pretty=(t:string)=>t.replace('-', '–');
const dayLabel=(day:string,today:string)=>day===today?'Idag':new Intl.DateTimeFormat('sv-SE',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
export default function Checkout(){
 const {lines,totalOre,count,capacity,loading,error,demo}=useManila(),live=useMobileOrder();
 const [method,setMethod]=useState<Method>('pickup'),[requestedDate,setDate]=useState<string|null>(null),[requestedSlot,setSlot]=useState<string|null>(null);
 const [now,setNow]=useState(()=>new Date()),[showAll,setShowAll]=useState(false),[done,setDone]=useState(false);
 const [confirmed,setConfirmed]=useState<{method:Method;date:string;slot:string}|null>(null);
 useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),30000);return ()=>clearInterval(timer);},[]);
 const cap=capacity||(demo?exampleCapacity:null),today=stockholmParts(now).date;
 const options=cap?bookingOptions(lines,cap,method,now):[],{date,slot}=defaultBooking(options,requestedDate,requestedSlot);
 const slots=options.find(o=>o.day===date)?.slots||[];
 const shown=showAll?slots:slots.slice(0,4);
 const selectMethod=(m:Method)=>{setMethod(m);setDate(null);setSlot(null);setShowAll(false);};
 const valid=!!cap&&!!slot&&slots.includes(slot)&&!!count&&!loading&&!error;
 if(live.pending)return <Screen>
  <Section><Text style={layout.heading}>{live.status==='paid'?'Betalningen är mottagen':live.status==='expired'?'Kontrollera betalningen med oss':'Din beställning behandlas'}</Text><Text style={layout.body}>Vänta på bekräftelse innan du lägger en ny order.</Text><Button label="Till kassan" disabled={live.status==='expired'} onPress={()=>void live.resume()}/><Button secondary label="Uppdatera status" onPress={()=>void live.refresh()}/>{live.status==='ready'&&<Button secondary label="Avbryt kassan" disabled={live.busy} onPress={()=>void live.cancel()}/>}</Section>
  {!!live.error&&<Text style={{color:tone.rose}}>{live.error}</Text>}<Button secondary label="Följ mina beställningar" onPress={()=>router.push('/track')}/></Screen>;
 if(loading||error)return <Screen><CatalogFeedback/></Screen>;
 if(!count)return <Screen><Text style={layout.title}>Varukorgen är tom</Text><Button label="Till menyn" onPress={()=>router.navigate('/menu')}/></Screen>;
 if(done&&confirmed)return <Screen>
  <Section style={{alignItems:'center',paddingVertical:28}}><Ionicons name="checkmark-circle-outline" color={tone.purple} size={54}/><Text style={layout.title}>Testet är klart!</Text><Text style={layout.body}>Ingen order eller betalning har skickats.</Text></Section>
  <Section><Text style={layout.heading}>{confirmed.method==='pickup'?'Avhämtning':'Leverans'} (test)</Text><Text style={s.big}>{pretty(confirmed.slot)}</Text><Text style={layout.strong}>{dayLabel(confirmed.date,today)}</Text>{confirmed.method==='pickup'&&<Text style={layout.body}>{PICKUP_ADDRESS}</Text>}</Section>
  <Button label="Följ testbeställningen" icon="arrow-forward" onPress={()=>router.push({pathname:'/track',params:{preview:confirmed.method,date:confirmed.date,slot:confirmed.slot}})}/><Button secondary label="Tillbaka till kassan" onPress={()=>setDone(false)}/></Screen>;
 return <Screen>
  {!live.enabled&&<TestNotice/>}
  <Text style={layout.title}>Hur vill du få maten?</Text>
  <View style={s.methods}>{(['pickup','delivery'] as const).map(m=><Pressable key={m} onPress={()=>selectMethod(m)} accessibilityRole="button" accessibilityState={{selected:method===m}} style={[s.method,method===m&&s.selected]}>
   <View style={s.methodTop}><Ionicons size={27} color={tone.purple} name={m==='pickup'?'bag-handle-outline':'bicycle-outline'}/>{method===m&&<Ionicons name="checkmark-circle" size={21} color={tone.purple}/>}</View>
   <Text style={layout.strong}>{m==='pickup'?'Avhämtning':'Hemleverans'}</Text><Text style={layout.label}>{m==='pickup'?'Gratis · Frölunda':'Pris efter adress'}</Text>
  </Pressable>)}</View>
  {method==='pickup'?<View style={s.address}><Ionicons name="location-outline" color={tone.purple} size={21}/><Text style={[layout.body,{flex:1}]}>{PICKUP_ADDRESS}</Text></View>:<View style={s.address}><Ionicons name="location-outline" color={tone.purple} size={21}/><Text style={[layout.body,{flex:1}]}>{live.enabled?'Ange din adress i nästa steg.':'Leveransintervallen nedan är exempel – adressen avgör faktisk tid och avgift.'}</Text></View>}
  {!live.enabled&&<Section>
   <Text style={layout.heading}>Välj dag & tid</Text>
   {!cap?<Text style={layout.body}>Tider är inte tillgängliga just nu.</Text>:<>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>{options.map(o=><Pressable key={o.day} disabled={!o.slots.length} accessibilityRole="button" accessibilityState={{selected:date===o.day,disabled:!o.slots.length}} onPress={()=>{setDate(o.day);setSlot(null);setShowAll(false);}} style={[s.date,date===o.day&&s.selected,!o.slots.length&&{opacity:.35}]}><Text style={layout.strong}>{dayLabel(o.day,today)}</Text></Pressable>)}</ScrollView>
    {!!slots.length?<><View style={s.timeGrid}>{shown.map((t,i)=><Pressable key={t} accessibilityRole="button" accessibilityState={{selected:slot===t}} onPress={()=>{setDate(date);setSlot(t);}} style={[s.time,slot===t&&s.selected]}><Text style={layout.strong}>{pretty(t)}</Text>{i===0&&<Text style={layout.label}>Tidigast</Text>}{slot===t&&<Ionicons name="checkmark-circle" size={16} color={tone.purple}/>}</Pressable>)}</View>{slots.length>4&&<Button secondary label={showAll?'Visa färre tider':'Visa alla tider'} onPress={()=>setShowAll(x=>!x)}/>}</>:<Text style={layout.body}>Inga lediga tider för vald dag.</Text>}
    {slot===''&&slots.length>0&&<Text style={{color:tone.rose}}>Välj en ny tid.</Text>}
   </>}
  </Section>}
  <Section>
   <View style={layout.row}><Text style={[layout.heading,{flex:1}]}>{count} {count===1?'produkt':'produkter'}</Text><Text style={s.big}>{formatPrice(totalOre/100)}</Text></View>
   <Text style={layout.label}>Inkl. moms{method==='delivery'?' · leveransavgift tillkommer vid adress':''}</Text>
  </Section>
  {live.enabled?<Button label={live.busy?'Öppnar kassan…':method==='pickup'?'Välj tid':'Ange leveransadress'} icon="arrow-forward" disabled={!live.loaded||live.busy||!count} onPress={()=>void live.start(method)}/>:<Button label="Slutför testbeställning" icon="arrow-forward" disabled={!valid} onPress={()=>{if(valid){setConfirmed({method,date,slot});setDone(true);}}}/>}
  {!!live.error&&<Text style={{color:tone.rose}}>{live.error}</Text>}
  <PaymentMethods compact/>
  {!live.enabled&&<Button label="Beställ på hemsidan" secondary icon="open-outline" onPress={()=>Alert.alert('Öppna hemsidan?','Varukorgen förs inte över.',[{text:'Avbryt',style:'cancel'},{text:'Öppna',onPress:()=>openWebsite()}])}/>}
 </Screen>;
}
const s=StyleSheet.create({methods:{flexDirection:'row',gap:10},method:{flex:1,padding:14,borderRadius:16,borderWidth:1,borderColor:tone.border,backgroundColor:tone.surface,gap:6,minHeight:112},methodTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},selected:{backgroundColor:tone.soft,borderColor:tone.purple,borderWidth:1.5},address:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:4},date:{paddingHorizontal:12,paddingVertical:11,borderRadius:12,borderWidth:1,borderColor:tone.border},timeGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},time:{width:'48%',padding:12,borderRadius:12,borderWidth:1,borderColor:tone.border,minHeight:62,alignItems:'center',justifyContent:'center',gap:3},big:{fontSize:24,fontWeight:'800',color:tone.purple}});
