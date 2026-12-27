import {CustomerNotifications} from '../components/CustomerNotifications';
import {useMobileOrder} from '../MobileOrderContext';
import {useEffect,useState} from 'react';
import {AppState,Linking,Pressable,StyleSheet,TextInput,View,Alert} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useLocalSearchParams,router} from 'expo-router';
import {useManila} from '../ManilaContext';
import {Text} from '../components/Typography';
import {Screen,Section,layout} from '../components/Sections';
import {Button} from '../components/UI';
import {fonts,tone} from '../theme';
import {stockholmParts} from '../availability';
import {extractTrackingCode,fetchTrackedOrder,trackingProgress,trackingHeadline,previewTrackedOrder,type OrderMethod,type TrackedOrder} from '../orderTracking';

const call=(url:string)=>{void Linking.openURL(url).catch(()=>Alert.alert('Kunde inte öppna länken','Kontakta Manila Café på 076-222 63 93.'));};
function OrderCard({order,preview,stale}:{order:TrackedOrder;preview:boolean;stale:boolean}){
 const {steps,active}=trackingProgress(order);
 const pickup=order.method==='pickup',cancelled=order.status==='Avbruten';
 return <>
  <View style={s.statusHero}>
   <View style={s.heroIcon}><Ionicons name={cancelled?'alert-circle-outline':order.terminal?'checkmark-circle-outline':order.status==='På väg'?'bicycle-outline':order.status==='Redo för upphämtning'?'bag-check-outline':'restaurant-outline'} size={34} color={tone.white}/></View>
   <Text style={s.reference}>{preview?'TESTBESTÄLLNING':`Order #${order.reference}`} · {pickup?'Avhämtning':'Hemleverans'}</Text>
   <Text style={s.heroTitle} accessibilityLiveRegion="polite">{trackingHeadline(order)}</Text>
   <Text style={s.heroBody}>{stale?'Statusen kan vara inaktuell. Försök uppdatera.':preview?'Demonstration – ingen riktig order eller avisering.':order.terminal?'Beställningen är avslutad.':'Status direkt från Manila Cafés kök.'}</Text>
  </View>
  {order.status==='Betalning mottagen - lagerkontroll krävs'&&<Section><Text style={layout.body}>Vi behöver kontrollera lagret innan vi kan bekräfta att allt är redo. Vi kontaktar dig vid behov.</Text></Section>}
  {!cancelled&&<Section style={{borderColor:tone.purple,backgroundColor:tone.soft}}>
   <View style={layout.row}><Ionicons name={pickup?'location-outline':'time-outline'} color={tone.purple} size={24}/><Text style={layout.heading}>{pickup?'Bokad avhämtning':'Bokad leverans'}</Text></View>
   <Text style={s.time}>{order.time||'Se orderbekräftelsen'}</Text><Text style={layout.strong}>{order.date}</Text>
   {order.pickupAddress&&<><Text style={layout.strong}>{order.pickupAddress}</Text><Button label="Öppna vägbeskrivning" icon="navigate-outline" secondary onPress={()=>call('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(order.pickupAddress!))}/></>}
   {!order.terminal&&<Text style={layout.body}>{pickup?(order.status==='Redo för upphämtning'?'Din beställning är färdigpackad. Välkommen att hämta på avtalad tid.':'Hämta vid den bokade tiden. Vi meddelar när beställningen är klar.'):(order.status==='På väg'?'Vi är på väg till din leveransadress.':'Vi meddelar när beställningen är på väg.')}</Text>}
  </Section>}
  {!cancelled&&<Section><Text style={layout.heading}>Din beställning</Text>{steps.map((step,i)=><View key={step} style={s.step}>
   <View style={[s.circle,i<=active&&s.circleActive]}><Ionicons name={i<active?'checkmark':i===active?'ellipse':'ellipse-outline'} size={i===active?13:19} color={i<=active?tone.white:tone.purple}/></View>
   <View style={{flex:1,gap:2}}><Text style={[layout.body,i===active&&s.activeLabel]}>{step}</Text>{i===active&&<Text style={layout.label}>Aktuell status</Text>}</View>
  </View>)}</Section>}
  <Section><Text style={layout.heading}>Behöver du hjälp?</Text><Button secondary icon="call-outline" label="Ring Manila Café" onPress={()=>call('tel:'+order.contactPhone.replace(/[^\d+]/g,''))}/></Section>
 </>;
}
export default function TrackOrder(){
 const {base}=useManila();
 const live=useMobileOrder();const {remember}=live;
 const params=useLocalSearchParams<{preview?:string;date?:string;slot?:string;reference?:string}>();
 const initialMethod=params.preview==='pickup'||params.preview==='delivery'?params.preview:null;
 const [preview,setPreview]=useState<OrderMethod|null>(initialMethod);
 const [step,setStep]=useState(0);
 const [input,setInput]=useState('');
 const [code,setCode]=useState('');
 const [selectedRef,setSelectedRef]=useState(params.reference||'');
 const [order,setOrder]=useState<TrackedOrder|null>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [refresh,setRefresh]=useState(0);
 useEffect(()=>{
  if(!code||!base||preview)return;
  let alive=true,active=AppState.currentState==='active',controller:AbortController|null=null,timer:ReturnType<typeof setTimeout>|null=null;
  const load=async()=>{
   if(!alive||!active)return;
   if(timer)clearTimeout(timer);
   controller?.abort();const current=new AbortController();controller=current;
   const timeout=setTimeout(()=>current.abort(),12000);
   try{
    const result=await fetchTrackedOrder(base,code,current.signal);
    if(!alive||current.signal.aborted)return;
    setOrder(result);setError('');setBusy(false);
    void remember(code,result).catch(()=>{});
    if(!result.terminal)timer=setTimeout(()=>void load(),15000);
   }catch(e){if(alive&&controller===current&&active){setError(e instanceof Error&&e.name!=='AbortError'?e.message:'Orderstatus kan inte hämtas just nu.');setBusy(false);}}
   finally{clearTimeout(timeout);}
  };
  const sub=AppState.addEventListener('change',state=>{active=state==='active';if(active)void load();else{controller?.abort();if(timer)clearTimeout(timer);}});
  void load();return()=>{alive=false;sub.remove();controller?.abort();if(timer)clearTimeout(timer);};
 },[base,code,preview,refresh,remember]);
 const start=()=>{const parsed=extractTrackingCode(input);if(!parsed){setError('Klistra in den privata spårningslänken från din orderbekräftelse.');return;}if(!base){setError('Ingen server är ansluten.');return;}setPreview(null);setOrder(null);setBusy(true);setError('');setCode(parsed);setInput('');setRefresh(v=>v+1);};
 const today=stockholmParts(new Date()).date;
 const saved=live.orders.find(x=>x.order.reference===selectedRef)||live.orders.find(x=>!x.order.terminal)||live.orders[0];
 const displayed=preview?previewTrackedOrder(preview,step,typeof params.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(params.date)?params.date:today,typeof params.slot==='string'&&params.slot.length<=40?params.slot:'Exempel 16:00–16:20'):code?order:saved?.order||null;
 return <Screen>
  {!preview&&live.pending&&<Section><Text style={layout.heading}>Betalning kontrolleras</Text><Button label="Till kassan" onPress={()=>router.push("/checkout")}/></Section>}
  {!preview&&!code&&live.orders.length>1&&<Section><Text style={layout.heading}>Mina beställningar</Text>{live.orders.map(x=><Button key={x.order.reference} secondary label={"#"+x.order.reference+" · "+x.order.status} onPress={()=>{setSelectedRef(x.order.reference);setError("");}}/>)}</Section>}
  {!displayed&&<><Text style={layout.title}>Följ din beställning</Text><Text style={layout.body}>Se när maten förbereds, är redo att hämtas eller är på väg till dig.</Text></>}
  {!preview&&!code&&!displayed&&<Section><Text style={layout.heading}>Spåra din order</Text><Text style={layout.body}>Använd den privata länken i din orderbekräftelse. Du behöver inte skapa ett konto.</Text><TextInput value={input} onChangeText={setInput} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder="Klistra in spårningslänk" placeholderTextColor={tone.dim} style={s.input} accessibilityLabel="Privat spårningslänk"/><Button label="Visa beställning" icon="arrow-forward" disabled={!input.trim()} onPress={start}/><Button secondary label="Mitt konto & beställningar" onPress={()=>router.push("/account")}/></Section>}
  {busy&&!displayed&&<Text style={layout.body} accessibilityLiveRegion="polite">Hämtar beställningen…</Text>}
  {error&&<Section><Text style={{color:tone.rose,fontWeight:'600'}}>{error}</Text>{code&&<Button secondary label="Försök igen" onPress={()=>{setBusy(true);setRefresh(v=>v+1);}}/>}</Section>}
  {displayed&&<OrderCard order={displayed} preview={!!preview} stale={!!error||!!live.error}/>}
  {displayed&&!preview&&!displayed.terminal&&<Button secondary label="Uppdatera status" icon="refresh-outline" onPress={()=>code?setRefresh(v=>v+1):void live.refresh()}/>}
  {preview?<Section><Text style={layout.heading}>Testa orderflödet</Text><Text style={layout.body}>Byt steg för att se hur kunden informeras. Inga beställningar eller meddelanden skickas.</Text><View style={{flexDirection:'row',gap:8}}>{(['pickup','delivery'] as const).map(method=><Pressable key={method} accessibilityRole="button" accessibilityState={{selected:preview===method}} style={[s.chip,preview===method&&s.selected]} onPress={()=>{setPreview(method);setStep(0);}}><Text style={layout.strong}>{method==='pickup'?'Avhämtning':'Leverans'}</Text></Pressable>)}</View><Button label={step===3?'Börja om':'Nästa teststatus'} icon="arrow-forward" onPress={()=>setStep(v=>(v+1)%4)}/><Button secondary label="Spåra riktig order" onPress={()=>{setPreview(null);setCode('');setOrder(null);setError('');}}/></Section>:!code&&!displayed&&<Section><Text style={layout.heading}>Förhandsvisa orderflödet</Text><Text style={layout.body}>Testa avhämtning och leverans utan att lägga en riktig beställning.</Text><Button secondary label="Visa testorder" icon="play-outline" onPress={()=>{setPreview('pickup');setStep(0);setError('');}}/></Section>}
  {code&&!preview&&<Button secondary label="Stäng beställning" onPress={()=>{setCode('');setOrder(null);setError('');setBusy(false);}}/>}
  {!preview&&<CustomerNotifications/>}
  <Button secondary label="Till startsidan" onPress={()=>router.navigate('/')}/>
 </Screen>;
}
const s=StyleSheet.create({statusHero:{backgroundColor:tone.purple,padding:20,borderRadius:19,gap:10},heroIcon:{width:52,height:52,borderRadius:26,alignItems:'center',justifyContent:'center',backgroundColor:'#FFFFFF24'},reference:{color:'#F2D49C',fontWeight:'700',fontSize:12},heroTitle:{fontFamily:fonts.display,fontSize:27,lineHeight:35,color:tone.white},heroBody:{color:'#F5EEFB',fontSize:14,lineHeight:20},step:{flexDirection:'row',alignItems:'center',gap:12,minHeight:44},circle:{width:32,height:32,borderRadius:16,borderWidth:1,borderColor:tone.purple,justifyContent:'center',alignItems:'center',backgroundColor:tone.soft},circleActive:{backgroundColor:tone.purple},activeLabel:{color:tone.purple,fontWeight:'700'},time:{fontSize:26,fontWeight:'800',color:tone.purple},input:{borderWidth:1,borderColor:tone.border,borderRadius:12,padding:13,fontSize:15,color:tone.plum,backgroundColor:tone.background},chip:{flex:1,padding:12,borderRadius:12,borderWidth:1,borderColor:tone.border,alignItems:'center'},selected:{backgroundColor:tone.soft,borderColor:tone.purple}});
