import {useMemo,useState} from 'react';
import {FlatList,Pressable,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router} from 'expo-router';
import {useAdmin} from '../../AdminContext';
import {Page,Section,OrderCard,SyncStatus,NewOrders,layout} from '../../components/UI';
import {Text} from '../../components/Typography';
import {groups,orderGroup,reference,sortedOrders,type Group} from '../../models';
import {tone} from '../../theme';
export default function Orders(){
 const {orders,loading,refresh,synced}=useAdmin();
 const [group,setGroup]=useState<Group>('active'),[query,setQuery]=useState('');
 const visible=useMemo(()=>sortedOrders(orders,group).filter(o=>[reference(o),o.customer.name,o.time,o.status,...o.items.map(i=>i.name)].join(' ').toLocaleLowerCase('sv-SE').includes(query.trim().toLocaleLowerCase('sv-SE'))),[orders,group,query]);
 return <Page><View style={s.top}><Text style={layout.title}>Ordrar</Text><View style={s.search}><Ionicons name="search-outline" size={21} color={tone.dim}/><TextInput accessibilityLabel="Sök ordrar" value={query} onChangeText={setQuery} placeholder="Sök order, kund eller produkt" placeholderTextColor={tone.dim} style={s.input}/></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7,paddingBottom:4}}>{groups.map(g=><Pressable key={g.id} accessibilityRole="button" accessibilityState={{selected:group===g.id}} onPress={()=>setGroup(g.id)} style={[s.chip,group===g.id&&s.active]}><Text style={{color:group===g.id?tone.white:tone.purple,fontWeight:'700',fontSize:12.5}}>{g.label} {orders.filter(o=>orderGroup(o)===g.id).length}</Text></Pressable>)}</ScrollView><SyncStatus/><NewOrders/></View>
 <FlatList data={visible} keyExtractor={o=>o.id} renderItem={({item})=><OrderCard order={item} onPress={()=>router.push({pathname:'/order/[id]',params:{id:item.id}})}/>} contentContainerStyle={layout.content} ItemSeparatorComponent={()=> <View style={{height:11}}/>} refreshing={loading} onRefresh={()=>void refresh()} ListEmptyComponent={<Section><Text style={layout.body}>{synced?(query?'Inga matchande ordrar.':'Inga ordrar i denna grupp.'):'Orderlistan kunde inte visas ännu.'}</Text></Section>}/>
 </Page>;
}
const s=StyleSheet.create({top:{gap:10,paddingHorizontal:16,paddingTop:15,paddingBottom:6,width:'100%',maxWidth:760,alignSelf:'center'},search:{backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border,borderRadius:12,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,minHeight:46},input:{flex:1,fontSize:14,color:tone.plum,paddingVertical:10},chip:{minHeight:39,borderRadius:22,paddingHorizontal:13,paddingVertical:10,backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border},active:{backgroundColor:tone.purple,borderColor:tone.purple}});
