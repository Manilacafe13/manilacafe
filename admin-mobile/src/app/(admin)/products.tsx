import {useMemo,useState} from 'react';
import {FlatList,Pressable,TextInput,View,StyleSheet} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useAdmin} from '../../AdminContext';
import {Text} from '../../components/Typography';
import {Page,Section,Notice,Pill,layout} from '../../components/UI';
import {formatMoney} from '../../models';
import {tone} from '../../theme';
export default function Products(){
 const {products,productError,loading,refresh}=useAdmin();
 const [query,setQuery]=useState(''),[low,setLow]=useState(false);
 const list=useMemo(()=>products.filter(p=>(!low||p.stock===null||p.stock<=3||p.unavailable)&&[p.name,p.category].join(' ').toLocaleLowerCase('sv-SE').includes(query.trim().toLocaleLowerCase('sv-SE'))).sort((a,b)=>(a.stock??-1)-(b.stock??-1)||a.name.localeCompare(b.name,'sv-SE')),[products,query,low]);
 return <Page><View style={s.top}><Text style={layout.title}>Dagslager</Text><Notice text="Läsläge. Lagersaldo och produktändringar görs på adminhemsidan."/>
 {productError&&<Notice kind="rose" text={productError+' Visade uppgifter kan vara inaktuella.'}/>}
 <View style={s.search}><Ionicons name="search-outline" size={20} color={tone.dim}/><TextInput style={s.input} value={query} onChangeText={setQuery} placeholder="Sök produkt eller kategori" placeholderTextColor={tone.dim} accessibilityLabel="Sök produkter"/></View>
 <Pressable accessibilityRole="button" accessibilityState={{selected:low}} onPress={()=>setLow(!low)} style={[s.filter,low&&{backgroundColor:tone.purple}]}><Text style={{fontWeight:'700',color:low?tone.white:tone.purple}}>{low?'Visar lågt eller okänt lager':'Visa lågt eller okänt lager'}</Text></Pressable>
 </View><FlatList data={list} keyExtractor={p=>p.id} contentContainerStyle={layout.content} refreshing={loading} onRefresh={()=>void refresh()} ItemSeparatorComponent={()=> <View style={{height:9}}/>} ListEmptyComponent={<Section><Text style={layout.body}>{loading?'Hämtar produkter…':'Inga produkter att visa.'}</Text></Section>} renderItem={({item:p})=><Section><View style={{flexDirection:'row',gap:10,alignItems:'flex-start'}}><View style={{flex:1,gap:4}}><Text style={layout.strong}>{p.name}</Text><Text style={layout.small}>{p.category||'Kategori saknas'}</Text></View><Pill label={p.unavailable?'Ej tillgänglig':p.stock===null?'Saldo saknas':p.stock+' i lager'} kind={p.unavailable||p.stock===0?'rose':p.stock===null||p.stock<=3?'amber':'green'}/></View><View style={{flexDirection:'row',justifyContent:'space-between',gap:8}}><Text style={layout.body}>{formatMoney(p.price)} inkl. moms</Text><Text style={layout.small}>{p.prep===null?'Tillagningstid saknas':p.prep+' min'}</Text></View></Section>}/>
 </Page>;
}
const s=StyleSheet.create({top:{gap:10,padding:16,paddingBottom:0,maxWidth:760,width:'100%',alignSelf:'center'},search:{minHeight:46,backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border,borderRadius:12,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:8},input:{flex:1,fontSize:14,color:tone.plum,paddingVertical:10},filter:{alignSelf:'flex-start',paddingHorizontal:14,paddingVertical:10,borderRadius:12,backgroundColor:tone.lavender}});
