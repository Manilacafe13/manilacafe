import {router} from 'expo-router';
import {Pressable,StyleSheet,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useAdmin} from '../../AdminContext';
import {Page,PageScroll,Section,Button,Notice,OrderCard,SyncStatus,NewOrders,layout} from '../../components/UI';
import {Text} from '../../components/Typography';
import {fonts,tone} from '../../theme';
import {formatMoney,orderGroup,requestedDay,sortedOrders,stockholmDay} from '../../models';
export default function Overview(){
 const {orders,client,capacity,products,synced}=useAdmin();
 const active=sortedOrders(orders,'active'),paused=orders.filter(o=>orderGroup(o)==='paused'),pending=orders.filter(o=>orderGroup(o)==='pending'),review=orders.filter(o=>orderGroup(o)==='review');
 const today=stockholmDay(),todayPaid=orders.filter(o=>o.paid&&o.status!=='Avbruten'&&requestedDay(o)===today);
 const value=todayPaid.some(o=>o.amount===null)?null:todayPaid.reduce((n,o)=>n+(o.amount??0),0);
 const ready=active.filter(o=>o.status==='Redo för upphämtning'||o.status==='På väg').length;
 return <Page><PageScroll>
  <View style={s.hero}><View style={{flexDirection:'row',alignItems:'center',gap:7}}><Ionicons name="time-outline" size={18} color={tone.gold}/><Text style={{color:tone.gold,fontWeight:'700'}}>{new Intl.DateTimeFormat('sv-SE',{weekday:'long',day:'numeric',month:'long',timeZone:'Europe/Stockholm'}).format(new Date())}</Text></View><Text style={s.title}>Dagens drift</Text><Text style={{color:'#F4E9FF',fontSize:14}}>{client?.mode==='demo'?'Demoläge – inga riktiga kunder påverkas.':client?.canWrite?'Orderhantering ansluten till servern.':'Ansluten till servern i läsläge.'}</Text><View style={s.stats}><View style={s.stat}><Text style={s.number}>{synced||orders.length?active.length:'–'}</Text><Text style={s.statLabel}>Pågående</Text></View><View style={s.stat}><Text style={s.number}>{synced||orders.length?ready:'–'}</Text><Text style={s.statLabel}>Klara / på väg</Text></View></View><Pressable accessibilityRole="button" accessibilityLabel="Öppna orderlistan" onPress={()=>router.navigate('/orders')} style={s.cta}><Text style={{fontWeight:'700',color:tone.plum}}>Öppna orderlistan</Text><Ionicons name="arrow-forward" color={tone.plum} size={19}/></Pressable></View>
  <SyncStatus/><NewOrders/>
  {review.length>0&&<Notice text={review.length+' ordrar behöver manuell kontroll.'} kind="amber"/>}
  <View style={{flexDirection:'row',gap:10}}><Section style={{flex:1}}><Text style={layout.small}>Vilande</Text><Text style={s.kpi}>{synced||orders.length?paused.length:'–'}</Text><Text style={layout.small}>Sparade inför senare</Text></Section><Section style={{flex:1}}><Text style={layout.small}>Obetalda</Text><Text style={s.kpi}>{synced||orders.length?pending.length:'–'}</Text><Text style={layout.small}>Starta inte köket</Text></Section></View>
  <Section><Text style={layout.heading}>Dagens bokade ordervärde</Text><Text style={s.kpi}>{synced||orders.length?formatMoney(value):'–'}</Text><Text style={layout.small}>{todayPaid.length} betalda, ej avbrutna ordrar med dagens bokade datum. Inkl. moms/leverans; inte nettovinst.</Text></Section>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={layout.heading}>Nästa ordrar</Text><Pressable accessibilityRole="button" onPress={()=>router.navigate('/orders')}><Text style={{color:tone.purple,fontWeight:'700',padding:7}}>Visa alla</Text></Pressable></View>
  {active.length?active.slice(0,3).map(o=><OrderCard key={o.id} order={o} onPress={()=>router.push({pathname:'/order/[id]',params:{id:o.id}})}/>):<Section><Text style={layout.body}>{synced?'Inga pågående ordrar.':'Hämtar orderlistan…'}</Text></Section>}
  <Section><Text style={layout.heading}>Köket just nu</Text><View style={{flexDirection:'row',gap:15}}><View style={{flex:1}}><Text style={s.kpi}>{capacity?capacity.staff:'–'}</Text><Text style={layout.small}>Personal</Text></View><View style={{flex:1}}><Text style={s.kpi}>{capacity?capacity.work+' min':'–'}</Text><Text style={layout.small}>Beräknat arbete</Text></View></View><Button label="Visa drift" secondary icon="settings-outline" onPress={()=>router.navigate('/operations')}/></Section>
  <Section><Text style={layout.heading}>Dagslager</Text><Text style={layout.body}>{products.length?products.filter(p=>p.stock===0).length+' produkter med dagslager 0':'Lageruppgifter hämtas.'}</Text><Button secondary label="Öppna produktlista" icon="cube-outline" onPress={()=>router.navigate('/products')}/></Section>
 </PageScroll></Page>;
}
const s=StyleSheet.create({hero:{backgroundColor:tone.purple,borderRadius:19,padding:19,gap:12},title:{fontFamily:fonts.display,fontSize:29,lineHeight:37,color:tone.white},stats:{flexDirection:'row',gap:8},stat:{flex:1,minWidth:0,padding:11,borderRadius:12,backgroundColor:'#FFFFFF20',gap:4},number:{fontSize:31,fontWeight:'800',color:tone.white},statLabel:{fontSize:12,color:'#F4E9FF',fontWeight:'600'},cta:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:tone.gold,borderRadius:12,padding:14,minHeight:48},kpi:{fontSize:24,fontWeight:'800',color:tone.purple}});
