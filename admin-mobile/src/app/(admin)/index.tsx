import {router,type Href} from 'expo-router';
import {Pressable,StyleSheet,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useAdmin} from '../../AdminContext';
import {useInbox} from '../../InboxContext';
import {Page,PageScroll,Section,Button,Notice,OrderCard,SyncStatus,layout} from '../../components/UI';
import {SignalRow,kindStyle} from '../../components/InboxUI';
import {Text} from '../../components/Typography';
import {tone} from '../../theme';
import {orderGroup,sortedOrders} from '../../models';
import {type Kind} from '../../inbox';
export default function Overview(){
 const {orders,client,synced}=useAdmin();
 const {counts,signals,offerError,chatError,ready,pushMode}=useInbox();
 const active=sortedOrders(orders,'active'),paused=orders.filter(o=>orderGroup(o)==='paused'),pending=orders.filter(o=>orderGroup(o)==='pending'),review=orders.filter(o=>orderGroup(o)==='review');
 const actionable=signals.filter(s=>s.waiting).slice(0,4);
 const cards:{kind:Kind;label:string;sub:string}[]=[{kind:'order',label:'Beställningar',sub:'Betalda · pågående'},{kind:'offer',label:'Offertförfrågningar',sub:'Nya från hemsidan'},{kind:'chat',label:'Kundchatt',sub:'Väntar på hantering'}];
 return <Page><PageScroll>
  <View style={{gap:4}}><Text style={layout.title}>Att göra</Text><Text style={layout.body}>{new Intl.DateTimeFormat('sv-SE',{weekday:'long',day:'numeric',month:'long',timeZone:'Europe/Stockholm'}).format(new Date())}</Text></View>
  <View style={{gap:9}}>{cards.map(({kind,label,sub})=>{const style=kindStyle[kind],known=kind==='order'?synced:ready&&!(kind==='offer'?offerError:chatError);return <Pressable key={kind} accessibilityRole="button" accessibilityLabel={'Öppna '+label} onPress={()=>kind==='order'?router.navigate('/orders'):router.navigate({pathname:'/notices',params:{kind}})} style={({pressed})=>[s.task,pressed&&{opacity:.7}]}><View style={[s.icon,{backgroundColor:style.bg}]}><Ionicons name={style.icon} color={style.color} size={27}/></View><View style={{flex:1,gap:4}}><Text style={{fontSize:17,fontWeight:'700',color:tone.plum}}>{label}</Text><Text style={layout.small}>{sub}</Text></View><View style={[s.count,{backgroundColor:known&&counts[kind]>0?style.bg:'#F0EDF2'}]}><Text style={{fontSize:24,fontWeight:'800',color:known&&counts[kind]>0?style.color:tone.dim}}>{known?counts[kind]:'–'}</Text></View><Ionicons name="chevron-forward" size={18} color={tone.purple}/></Pressable>;})}</View>
  <SyncStatus/>
  {(offerError||chatError)&&<Notice kind="amber" text={[offerError,chatError].filter(Boolean).join(' ')}/>}
  {review.length>0&&<Notice kind="rose" text={review.length+' ordrar behöver manuell kontroll.'}/>}
  {pushMode==='off'&&<Pressable accessibilityRole="button" accessibilityLabel="Öppna notisinställningar" onPress={()=>router.navigate('/operations')} style={s.enable}><Ionicons name="notifications-outline" size={25} color={tone.purple}/><View style={{flex:1,gap:3}}><Text style={layout.strong}>Missa inte nya ärenden</Text><Text style={layout.small}>Aktivera signaler och notiser</Text></View><Ionicons name="chevron-forward" size={19} color={tone.purple}/></Pressable>}
  <View style={s.heading}><Text style={layout.heading}>Senaste att hantera</Text><Pressable accessibilityRole="button" onPress={()=>router.navigate('/notices')}><Text style={s.link}>Visa inkorg</Text></Pressable></View>
  {actionable.length?actionable.map(signal=><SignalRow key={signal.key} signal={signal}/>):<Section><Text style={layout.body}>{ready&&synced?'Inga nya ärenden att hantera.':'Hämtar ärenden…'}</Text></Section>}
  <View style={s.heading}><Text style={layout.heading}>Nästa beställning</Text><Pressable accessibilityRole="button" onPress={()=>router.navigate('/orders')}><Text style={s.link}>Visa alla</Text></Pressable></View>
  {active.length?<OrderCard order={active[0]} onPress={()=>router.push({pathname:'/order/[id]',params:{id:active[0].id}})}/>:<Section><Text style={layout.body}>{synced?'Inga pågående ordrar.':'Hämtar orderlistan…'}</Text></Section>}
  <Section><Text style={layout.heading}>Övriga ordrar</Text><View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Text style={s.number}>{synced?paused.length:'–'}</Text><Text style={layout.small}>Vilande</Text></View><View style={{flex:1}}><Text style={s.number}>{synced?pending.length:'–'}</Text><Text style={layout.small}>Obetalda</Text></View></View><Button label="Visa orderlistan" icon="receipt-outline" secondary onPress={()=>router.navigate('/orders')}/></Section>
  <Pressable accessibilityRole="button" onPress={()=>router.push('/statistics' as Href)} style={s.enable}><Ionicons name="analytics-outline" size={25} color={tone.purple}/><View style={{flex:1,gap:3}}><Text style={layout.strong}>Appstatistik</Text><Text style={layout.small}>Installationer och aktivitet</Text></View><Ionicons name="chevron-forward" size={19} color={tone.purple}/></Pressable>
  {client?.mode==='demo'&&<Text style={layout.small}>Demoläge – testa signalerna under Drift. Inga riktiga kunder påverkas.</Text>}
 </PageScroll></Page>;
}
const s=StyleSheet.create({task:{backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border,borderRadius:17,padding:13,minHeight:83,flexDirection:'row',alignItems:'center',gap:11},icon:{width:47,height:47,borderRadius:14,alignItems:'center',justifyContent:'center'},count:{minWidth:47,height:47,borderRadius:13,alignItems:'center',justifyContent:'center',paddingHorizontal:7},enable:{flexDirection:'row',alignItems:'center',gap:11,backgroundColor:tone.lavender,borderRadius:13,padding:13},heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},link:{color:tone.purple,fontWeight:'700',paddingVertical:8},number:{fontSize:24,fontWeight:'800',color:tone.purple}});
