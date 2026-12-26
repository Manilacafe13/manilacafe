import {useMobileOrder} from '../MobileOrderContext';
import {useState,useEffect} from 'react';
import {Alert,Pressable,ScrollView,StyleSheet,View} from 'react-native';
import {Text} from '../components/Typography';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router} from 'expo-router';
import {useManila} from '../ManilaContext';
import {Screen,Section,layout} from '../components/Sections';
import {Button,TestNotice,openWebsite,CatalogFeedback} from '../components/UI';
import {eligibleSlots,estimate,requiredLeadHours,stockholmParts} from '../availability';
import {formatPrice} from '../catalog';
import {tone} from '../theme';
import {PaymentMethods} from '../components/PaymentMethods';
import {PICKUP_ADDRESS} from '../orderTracking';
function daysFrom(today:string,n:number){return Array.from({length:n},(_,i)=>{const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+i);return d.toISOString().slice(0,10);});}
export default function Checkout(){
 const {lines,totalOre,count,capacity,loading,error,demo}=useManila();
 const live=useMobileOrder();
 const [method,setMethod]=useState<'pickup'|'delivery'>('pickup');
 const [date,setDate]=useState('');
 const [slot,setSlot]=useState('');
 const [now,setNow]=useState(()=>new Date());
 const [done,setDone]=useState(false);
 useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),30000);return ()=>clearInterval(timer);},[]);
 const today=stockholmParts(now).date,lead=requiredLeadHours(lines);
 const stockLimited=lines.some(l=>l.product.sameDayStock!==undefined&&l.quantity>l.product.sameDayStock);
 const dates=daysFrom(today,8);
 const options=capacity?dates.map(day=>({day,slots:(day===today&&stockLimited)?[]:eligibleSlots(day,estimate(lines,capacity).pickup,now,lead,capacity.closures)})):[];
 const slots=options.find(o=>o.day===date)?.slots??[];
 const valid=method==='pickup'&&!!capacity&&slots.includes(slot)&&!!count&&!loading&&!error;
 if(live.pending||live.enabled)return <Screen><Text style={layout.title}>Kassa</Text>
 {live.pending?<Section><Text style={layout.heading}>{live.status==='paid'?'Betalningen är mottagen':live.status==='expired'?'Kontrollera betalningen med oss':'Din kassa är påbörjad'}</Text><Text style={layout.body}>Vi kontrollerar betalningen automatiskt. Lägg inte en ny order innan den här är bekräftad.</Text><Button label="Öppna kassan igen" disabled={live.status==='expired'} onPress={()=>void live.resume()}/><Button secondary label="Kontrollera status" onPress={()=>void live.refresh()}/>{live.status==='ready'&&<Button secondary label="Avbryt kassan" disabled={live.busy} onPress={()=>void live.cancel()}/>}</Section>:<Section><Text style={layout.heading}>Din beställning</Text>{lines.map(l=><View key={l.product.id} style={layout.row}><Text style={[layout.body,{flex:1}]}>{l.quantity} × {l.product.name}</Text><Text style={layout.strong}>{formatPrice(l.totalOre/100)}</Text></View>)}<Text style={layout.heading}>{formatPrice(totalOre/100)} inkl. moms</Text><Text style={layout.body}>Välj hämtning eller leverans, adress, tid och betalningsmetod i vår säkra kassa. Ordern visas automatiskt här efter bekräftad betalning.</Text><Button label="Fortsätt till säker betalning" disabled={!live.loaded||live.busy||!count||loading||!!error} onPress={()=>void live.start()}/></Section>}
 {!!live.error&&<Text style={{color:tone.rose}}>{live.error}</Text>}<PaymentMethods/><Button secondary label="Följ mina beställningar" onPress={()=>router.push('/track')}/></Screen>;
 if(loading||error)return <Screen><CatalogFeedback/></Screen>;
 if(!count)return <Screen><Text style={layout.title}>Varukorgen är tom</Text><Button label="Till menyn" onPress={()=>router.navigate('/menu')}/></Screen>;
 if(done)return <Screen><Section style={{alignItems:'center',paddingVertical:30}}><Ionicons name="checkmark-circle-outline" color={tone.purple} size={54}/><Text style={layout.title}>Testet är klart!</Text><Text style={[layout.body,{textAlign:'center'}]}>Ingen order har skapats, inga pengar har dragits. Din varukorg finns kvar.</Text></Section>{method==='pickup'&&<Section><Text style={layout.heading}>Bokad avhämtning (test)</Text><Text style={{color:tone.purple,fontSize:25,fontWeight:'800'}}>{slot}</Text><Text style={layout.strong}>{date}</Text><Text style={layout.strong}>{PICKUP_ADDRESS}</Text><Text style={layout.body}>I den riktiga orderbekräftelsen visas adress, tid och ett meddelande när beställningen är redo.</Text></Section>}<Button label="Följ testbeställningen" icon="arrow-forward" onPress={()=>router.push({pathname:'/track',params:{preview:method,date,slot}})}/><Button label="Till startsidan" onPress={()=>router.navigate('/')}/><Button secondary label="Tillbaka till kassan" onPress={()=>setDone(false)}/></Screen>;
 return <Screen><TestNotice/><Text style={layout.title}>Kassa</Text><Section><Text style={layout.heading}>Hur vill du få din beställning?</Text><View style={{flexDirection:'row',gap:10}}>{(['pickup','delivery'] as const).map(m=><Pressable key={m} onPress={()=>{setMethod(m);setDate('');setSlot('');}} accessibilityRole="button" accessibilityState={{selected:method===m}} style={[s.method,method===m&&s.selected]}><Ionicons size={26} color={tone.purple} name={m==='pickup'?'bag-handle-outline':'bicycle-outline'}/><Text style={layout.strong}>{m==='pickup'?'Avhämtning':'Hemleverans'}</Text></Pressable>)}</View></Section>
 {method==='pickup'?<Section><Text style={layout.heading}>Välj dag & tid</Text><Text style={layout.body}>{demo?'Tider kräver riktig meny.':!capacity?'Aktuella tider kunde inte hämtas.':stockLimited?'En eller flera produkter behöver beställas till en senare dag.':'Preliminära tider från hemsidans öppettider och köksbelastning.'}</Text>{lead>0&&<Text style={layout.label}>Minst {lead} timmars framförhållning för Big Size.</Text>}
 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>{options.map(o=><Pressable key={o.day} disabled={!o.slots.length} accessibilityRole="button" accessibilityState={{selected:date===o.day,disabled:!o.slots.length}} onPress={()=>{setDate(o.day);setSlot('');}} style={[s.chip,date===o.day&&s.selected,!o.slots.length&&{opacity:.35}]}><Text style={layout.strong}>{o.day===today?'Idag':new Intl.DateTimeFormat('sv-SE',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(o.day+'T12:00:00Z'))}</Text></Pressable>)}</ScrollView>
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{slots.map(t=><Pressable key={t} accessibilityRole="button" accessibilityState={{selected:slot===t}} onPress={()=>setSlot(t)} style={[s.chip,slot===t&&s.selected]}><Text style={layout.label}>{t}</Text></Pressable>)}</View>
 {!date&&options.length>0&&<Text style={layout.label}>Välj datum för att se lediga tider.</Text>}{date&&!slots.length&&<Text style={layout.body}>Inga tider är tillgängliga för valt datum.</Text>}<Text style={layout.label}>Ingen tid reserveras i testversionen.</Text></Section>:<Section><Text style={layout.heading}>Hemleverans</Text><Text style={layout.body}>Leveranspris och lediga tider beror på din adress. Den riktiga leveranskontrollen görs på hemsidan.</Text><Button label="Leveransinformation" secondary icon="open-outline" onPress={()=>openWebsite('/leverans')}/></Section>}
 <Section><Text style={layout.heading}>Din beställning</Text>{lines.map(l=><View key={l.product.id} style={layout.row}><Text style={[layout.body,{flex:1}]}>{l.quantity} × {l.product.name}</Text><Text style={layout.strong}>{formatPrice(l.totalOre/100)}</Text></View>)}<View style={[layout.row,{borderTopWidth:1,borderColor:tone.border,paddingTop:12}]}><Text style={[layout.heading,{flex:1}]}>Delsumma</Text><Text style={layout.heading}>{formatPrice(totalOre/100)}</Text></View><Text style={layout.label}>Inklusive moms. Leveransavgift och eventuella rabatter ingår inte.</Text></Section>
 {method==='pickup'?<Button label="Slutför testbeställning" icon="checkmark" disabled={!valid} onPress={()=>{if(valid)setDone(true);}}/>:<Button label="Förhandsvisa leveransstatus" icon="checkmark" onPress={()=>router.push({pathname:'/track',params:{preview:'delivery'}})}/>}
 <PaymentMethods/>
 <Button label="Beställ på hemsidan" secondary icon="open-outline" onPress={()=>Alert.alert('Öppna hemsidan?','Varukorgen förs inte över. Du väljer produkter på nytt där.',[{text:'Avbryt',style:'cancel'},{text:'Öppna',onPress:()=>openWebsite()}])}/>
 </Screen>;
}
const s=StyleSheet.create({method:{flex:1,padding:15,borderRadius:14,borderWidth:1,borderColor:tone.border,alignItems:'center',gap:8},selected:{backgroundColor:tone.soft,borderColor:tone.purple,borderWidth:1},chip:{paddingHorizontal:13,paddingVertical:11,borderRadius:12,borderWidth:1,borderColor:tone.border}});
