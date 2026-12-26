import {useMemo,useState} from 'react';
import {Pressable,RefreshControl,ScrollView,SectionList,StyleSheet,TextInput,View,useWindowDimensions} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router,useLocalSearchParams} from 'expo-router';
import {useManila} from '../../ManilaContext';
import {groups,productGroup,searchMenu,type Group} from '../../experience';
import {categoryLabel,productSections,pairProducts} from '../../menuPresentation';
import {fonts,tone} from '../../theme';
import {BrandHeader,CatalogFeedback,Page,ProductCard,ProductListRow,CartShortcut} from '../../components/UI';
import {Text,useFontFamily} from '../../components/Typography';
import type {Product} from '../../catalog';

export default function Menu() {
 const {products,base,loading,refresh}=useManila();
 const {width,fontScale}=useWindowDimensions();
 const params=useLocalSearchParams<{category?:string;group?:Group}>();
 const group:Group=groups.some(g=>g.id===params.group)?params.group!:'all';
 const [query,setQuery]=useState('');
 const [listMode,setListMode]=useState(false);
 const forceList=width<340||fontScale>=1.35;
 const columns:1|2=listMode||forceList?1:2;
 const inputFont=useFontFamily(fonts.regular);
 const categories=useMemo(()=>[...new Set(products.filter(p=>productGroup(p)===group).map(p=>p.category))].sort((a,b)=>categoryLabel(a).localeCompare(categoryLabel(b),'sv-SE')),[products,group]);
 const category=group!=='all'&&typeof params.category==='string'&&categories.includes(params.category)?params.category:null;
 const filtered=useMemo(()=>searchMenu(products,group,category,query),[products,group,category,query]);
 const sections=useMemo(()=>productSections(filtered,group).map(g=>({title:g.title,key:g.id,data:pairProducts(g.items,columns),count:g.items.length})),[filtered,group,columns]);
 return <Page><BrandHeader/>
   <View style={s.controls}>
     <View style={s.titleRow}><View style={{flex:1,gap:3}}><Text style={s.title}>Meny</Text><Text style={s.subtitle}>{products.length?products.length+' produkter · inkl. moms':'Upptäck Manila Cafés sortiment'}</Text></View>
       {!forceList&&<Pressable onPress={()=>setListMode(v=>!v)} accessibilityRole="button" accessibilityLabel={columns===2?'Visa som lista':'Visa som rutnät'} style={s.viewToggle}><Ionicons name={columns===2?'list-outline':'grid-outline'} size={23} color={tone.purple}/></Pressable>}
     </View>
     <View style={s.search}><Ionicons name="search-outline" color={tone.dim} size={21}/><TextInput value={query} onChangeText={setQuery} placeholder="Sök efter något gott" placeholderTextColor={tone.dim} style={[s.input,{fontFamily:inputFont}]} accessibilityLabel="Sök i menyn" returnKeyType="search" autoCorrect={false}/>{query!==''&&<Pressable accessibilityRole="button" accessibilityLabel="Rensa sökning" hitSlop={8} onPress={()=>setQuery('')}><Ionicons name="close-circle" size={21} color={tone.dim}/></Pressable>}</View>
     <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters} keyboardShouldPersistTaps="handled">
       {groups.map(g=><Pressable key={g.id} accessibilityRole="button" accessibilityState={{selected:group===g.id}} onPress={()=>router.setParams({group:g.id,category:'all'})} style={[s.chip,group===g.id&&s.active]}><Text style={[s.chipLabel,group===g.id&&s.activeLabel]}>{g.label}</Text></Pressable>)}
       <Pressable accessibilityRole="button" onPress={()=>router.push('/packages')} style={[s.chip,s.packsChip]}><Ionicons name="gift-outline" size={16} color={tone.purple}/><Text style={s.chipLabel}>Paket</Text></Pressable>
     </ScrollView>
     {group!=='all'&&categories.length>1&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.subfilters} keyboardShouldPersistTaps="handled">
       {[null,...categories].map(c=><Pressable key={c??'__all'} accessibilityRole="button" accessibilityState={{selected:category===c}} onPress={()=>router.setParams({category:c??'all'})} style={[s.subchip,category===c&&s.subactive]}><Text style={[s.subLabel,category===c&&s.subActiveLabel]}>{c?categoryLabel(c):'Alla'}</Text></Pressable>)}
     </ScrollView>}
   </View>
   <SectionList<Product[],{title:string;key:string;count:number;data:Product[][]}>
     key={`${group}:${category??'all'}:${columns}:${query}`}
     sections={sections}
     keyExtractor={row=>row.map(p=>p.id).join(':')}
     renderItem={({item})=><View style={s.row}>{item.map(p=><View key={p.id} style={columns===2?s.gridCell:s.listCell}>{columns===2?<ProductCard product={p}/>:<ProductListRow product={p}/>}</View>)}{columns===2&&item.length===1&&<View style={s.gridCell}/>}</View>}
     renderSectionHeader={({section})=><View style={s.sectionHeader}><Text style={s.sectionTitle}>{section.title}</Text><Text style={s.result}>{section.count} {section.count===1?'produkt':'produkter'}</Text></View>}
     stickySectionHeadersEnabled={true}
     contentContainerStyle={s.content}
     keyboardShouldPersistTaps="handled"
     keyboardDismissMode="on-drag"
     refreshControl={base?<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={tone.purple}/>:undefined}
     ListEmptyComponent={<CatalogFeedback emptyText={query?'Inga produkter matchar din sökning.':'Inga produkter i denna kategori.'}/>}
     ListFooterComponent={filtered.length>0?<Text style={s.footer}>Alla priser inklusive moms</Text>:undefined}
   />
   <CartShortcut/>
 </Page>;
}
const s=StyleSheet.create({
 controls:{paddingTop:11,paddingHorizontal:18,paddingBottom:11,gap:12,backgroundColor:tone.background,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:tone.border,width:'100%',maxWidth:680,alignSelf:'center'},
 titleRow:{flexDirection:'row',alignItems:'center',gap:12},title:{fontFamily:fonts.display,fontSize:34,lineHeight:42,color:tone.plum,letterSpacing:-1},subtitle:{color:tone.dim,fontSize:12},viewToggle:{width:44,height:44,borderRadius:13,borderWidth:1,borderColor:tone.border,backgroundColor:tone.surface,alignItems:'center',justifyContent:'center'},
 search:{backgroundColor:tone.surface,borderColor:tone.border,borderWidth:1,borderRadius:15,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:14,minHeight:49},input:{flex:1,minHeight:49,color:tone.plum,fontSize:15},
 filters:{gap:7,paddingVertical:1},chip:{backgroundColor:tone.surface,borderColor:tone.border,borderWidth:1,borderRadius:22,minHeight:40,paddingHorizontal:14,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:5},active:{backgroundColor:tone.plum,borderColor:tone.plum},chipLabel:{fontSize:13,fontWeight:'600',color:tone.plum},activeLabel:{color:tone.white},packsChip:{backgroundColor:tone.soft},
 subfilters:{gap:7},subchip:{minHeight:36,justifyContent:'center',paddingHorizontal:13,borderRadius:12},subactive:{backgroundColor:tone.lavender},subLabel:{color:tone.dim,fontSize:12,fontWeight:'600'},subActiveLabel:{color:tone.plum},
 content:{paddingHorizontal:18,paddingBottom:20,maxWidth:680,width:'100%',alignSelf:'center',flexGrow:1},
 sectionHeader:{backgroundColor:tone.background,flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:10,paddingTop:16,paddingBottom:12},sectionTitle:{fontFamily:fonts.display,fontSize:24,lineHeight:31,color:tone.plum,flexShrink:1},result:{fontSize:11.5,color:tone.dim},
 row:{flexDirection:'row',gap:12,marginBottom:12},gridCell:{flex:1,minWidth:0},listCell:{flex:1,minWidth:0},footer:{fontSize:11.5,color:tone.dim,textAlign:'center',marginTop:8}
});
