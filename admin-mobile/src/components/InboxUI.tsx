import {Pressable,StyleSheet,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useInbox} from '../InboxContext';
import {useAdmin} from '../AdminContext';
import {Text} from './Typography';
import {Button,Section,Notice,layout,type IconName} from './UI';
import {tone} from '../theme';
import {type Signal,type Kind} from '../inbox';
export const kindStyle:Record<Kind,{icon:IconName;color:string;bg:string;label:string}>={order:{icon:'receipt-outline',color:tone.purple,bg:tone.lavender,label:'Ordrar'},offer:{icon:'document-text-outline',color:'#875100',bg:'#FFF2D8',label:'Offerter'},chat:{icon:'chatbubble-ellipses-outline',color:'#225B72',bg:'#E4F2F9',label:'Chatt'}};
export function SignalRow({signal}:{signal:Signal}){
 const {open,unread}=useInbox(),isNew=unread.has(signal.key),look=kindStyle[signal.kind];
 const time=signal.at?new Intl.DateTimeFormat('sv-SE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Stockholm'}).format(new Date(signal.at)):'';
 return <Pressable onPress={()=>open(signal)} accessibilityRole="button" accessibilityLabel={signal.title+' '+signal.subtitle} style={({pressed})=>[s.row,{backgroundColor:isNew?'#F9F4FE':tone.surface,borderColor:isNew?'#CBB3E4':tone.border},pressed&&{opacity:.7}]}>
  <View style={[s.icon,{backgroundColor:look.bg}]}><Ionicons name={look.icon} size={23} color={look.color}/></View><View style={{flex:1,gap:4}}><View style={{flexDirection:'row',alignItems:'center',gap:7}}>{isNew&&<View style={s.dot}/>}<Text style={[layout.strong,{flex:1}]}>{signal.title}</Text></View><Text style={layout.body} numberOfLines={1}>{signal.subtitle}</Text><Text style={layout.small}>{time}{signal.waiting?' · Att hantera':' · Registrerad'}</Text></View><Ionicons name="chevron-forward" size={19} color={tone.purple}/>
 </Pressable>;
}
export function LatestSignal(){
 const {latest,dismiss,open}=useInbox();
 if(!latest)return null;
 return <View style={s.toast} accessibilityLiveRegion="polite"><Pressable accessibilityRole="button" accessibilityLabel={'Öppna '+latest.title} onPress={()=>open(latest)} style={{flex:1,flexDirection:'row',alignItems:'center',gap:9}}><Ionicons name="notifications" color={tone.white} size={23}/><View style={{flex:1,gap:2}}><Text style={{color:tone.white,fontSize:14,fontWeight:'800'}}>{latest.title}</Text><Text style={{color:'#F4E9FF',fontSize:12}}>Tryck för att öppna ärendet</Text></View></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Stäng notis" onPress={dismiss} style={{padding:8}}><Ionicons name="close" size={21} color={tone.white}/></Pressable></View>;
}
export function PushSettings(){
 const {client}=useAdmin(),{pushMode,pushMessage,pushBusy,enable,disable,simulate}=useInbox();
 return <Section><Text style={layout.heading}>Notiser</Text><Text style={layout.body}>{pushMode==='push'?'Push registrerat på telefonen.':pushMode==='local'?'Förgrundsnotiser aktiverade.':'Få en signal när det kommer en order, offert eller kundchatt.'}</Text>
 {pushMessage&&<Notice text={pushMessage} kind={pushMode==='off'?'amber':'purple'}/>}
 <Button label={pushBusy?'Aktiverar…':pushMode==='off'?'Aktivera notiser':pushMode==='local'?'Stäng av förgrundsnotiser':'Stäng av pushnotiser'} icon="notifications-outline" disabled={pushBusy} secondary={pushMode!=='off'} onPress={()=>void (pushMode==='off'?enable():disable())}/>
 {client?.mode==='demo'&&<View style={{gap:8}}><Text style={layout.strong}>Testa en signal</Text><Text style={layout.small}>Fiktiva ärenden, inga riktiga meddelanden.</Text><Button label="Testa ny order" secondary icon="receipt-outline" onPress={()=>void simulate('order')}/><Button label="Testa ny offert" secondary icon="document-text-outline" onPress={()=>void simulate('offer')}/><Button label="Testa ny chatt" secondary icon="chatbubble-ellipses-outline" onPress={()=>void simulate('chat')}/></View>}
 </Section>;
}
const s=StyleSheet.create({row:{flexDirection:'row',gap:11,alignItems:'center',borderRadius:13,borderWidth:1,padding:12,minHeight:82},icon:{width:43,height:43,borderRadius:12,alignItems:'center',justifyContent:'center'},dot:{width:8,height:8,backgroundColor:tone.purple,borderRadius:4},toast:{flexDirection:'row',alignItems:'center',backgroundColor:tone.purple,padding:13,gap:8,borderRadius:13}});
