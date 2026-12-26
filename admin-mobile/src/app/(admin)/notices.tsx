import {useState,useMemo} from 'react';
import {FlatList,View,Pressable,StyleSheet} from 'react-native';
import {useLocalSearchParams,router} from 'expo-router';
import {useInbox} from '../../InboxContext';
import {Text} from '../../components/Typography';
import {Page,Section,Notice,layout,Button} from '../../components/UI';
import {SignalRow} from '../../components/InboxUI';
import {tone} from '../../theme';
import {type Kind,labels} from '../../inbox';
type Filter='all'|Kind;
const filters:Filter[]=['all','order','offer','chat'];
export default function Notices(){
 const params=useLocalSearchParams<{kind?:Filter}>();
 const {signals,unread,readAll,ready,loading,refresh,offerError,chatError}=useInbox();
 const filter:Filter=filters.includes(params.kind as Filter)?params.kind as Filter:'all';const [waiting,setWaiting]=useState(true);
 const rows=useMemo(()=>signals.filter(s=>(filter==='all'||s.kind===filter)&&(!waiting||s.waiting)),[signals,filter,waiting]);
 return <Page><View style={s.top}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={layout.title}>Inkorg</Text><Pressable onPress={readAll} accessibilityRole="button" accessibilityLabel="Markera alla som lästa" style={{padding:8}}><Text style={{color:tone.purple,fontWeight:'700',fontSize:13}}>Läs alla</Text></Pressable></View>
 <Text style={layout.body}>{unread.size} olästa · lästa ärenden finns kvar tills de är hanterade</Text>
 <View style={{flexDirection:'row',gap:6}}>{filters.map(f=><Pressable key={f} onPress={()=>router.setParams({kind:f})} accessibilityRole="button" accessibilityState={{selected:filter===f}} style={[s.chip,filter===f&&s.selected]}><Text style={{color:filter===f?tone.white:tone.purple,fontWeight:'700',fontSize:12}}>{f==='all'?'Alla':labels[f]}</Text></Pressable>)}</View>
 <View style={{flexDirection:'row',gap:7}}>{[true,false].map(v=><Pressable key={String(v)} onPress={()=>setWaiting(v)} accessibilityRole="button" accessibilityState={{selected:waiting===v}} style={[s.switch,waiting===v&&{backgroundColor:tone.lavender}]}><Text style={{color:tone.purple,fontSize:13,fontWeight:waiting===v?'800':'500'}}>{v?'Att hantera':'Alla händelser'}</Text></Pressable>)}</View>
 {(offerError||chatError)&&<Notice kind="amber" text={[offerError,chatError].filter(Boolean).join(' ')}/>}
 </View><FlatList data={rows} keyExtractor={s=>s.key} contentContainerStyle={layout.content} refreshing={loading} onRefresh={()=>void refresh()} ItemSeparatorComponent={()=> <View style={{height:8}}/>} renderItem={({item})=><SignalRow signal={item}/>} ListEmptyComponent={<Section><Text style={layout.heading}>{ready?'Inga ärenden i vyn':'Hämtar inkorgen…'}</Text><Button label="Uppdatera inkorgen" secondary icon="refresh-outline" onPress={()=>void refresh()}/></Section>}/>
 </Page>;
}
const s=StyleSheet.create({top:{gap:10,padding:16,paddingBottom:0,maxWidth:760,width:'100%',alignSelf:'center'},chip:{flex:1,backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border,borderRadius:18,alignItems:'center',paddingVertical:10},selected:{backgroundColor:tone.purple,borderColor:tone.purple},switch:{flex:1,padding:10,borderRadius:9,alignItems:'center',backgroundColor:tone.surface}});
