import {useMemo,useState} from 'react';
import {Pressable,RefreshControl,ScrollView,SectionList,StyleSheet,TextInput,View,useWindowDimensions} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router,useLocalSearchParams} from 'expo-router';
import {useManila} from '../../ManilaContext';
import {type Group} from '../../experience';
import {pairProducts} from '../../menuPresentation';
import {storefrontGroups,storefrontGroup,storefrontCategories,storefrontSections} from '../../storefrontPresentation';
import {fonts,tone} from '../../theme';
import {BrandHeader,CatalogFeedback,Page,ProductCard,ProductListRow,CartShortcut} from '../../components/UI';
import {CategoryRail,StorefrontHeading} from '../../components/StorefrontCategories';
import {Text,useFontFamily} from '../../components/Typography';
import type {Product} from '../../catalog';

export default function Menu(){
 const {products,base,loading,refresh,bundles}=useManila();
 const {width,fontScale}=useWindowDimensions();
 const params=useLocalSearchParams<{category?:string;group?:Group}>();
 const visibleGroups=storefrontGroups.filter(g=>products.some(p=>storefrontGroup(p)===g.id));
 const group:Group=visibleGroups.some(g=>g.id===params.group)?params.group!:'all';
 const [query,setQuery]=useState('');
 const [listMode,setListMode]=useState(false);
 const forceList=width<340||fontScale>=1.35;
 const columns:1|2=listMode||forceList?1:2;
 const inputFont=useFontFamily(fonts.regular);
 const categories=useMemo(()=>group==='all'?[]:storefrontCategories(products,group),[products,group]);
 const category=typeof params.category==='string'&&categories.some(c=>c.key===params.category)?params.category:null;
 const sections=useMemo(()=>storefrontSections(products,group,category,query).map(g=>({title:g.title,description:g.description,key:g.id,data:pairProducts(g.items,columns),count:g.items.length})),[products,group,category,query,columns]);
 const setGroup=(value:Group)=>router.setParams({group:value,category:'all'});
 return <Page><BrandHeader/>
   <View style={s.controls}>
    <View style={s.titleRow}><View style={{flex:1,gap:3}}><Text style={s.title}>Meny</Text><Text style={s.subtitle}>{products.length?products.length+' produkter · inkl. moms':'Upptäck Manila Cafés sortiment'}</Text></View>{!forceList&&<Pressable onPress={()=>setListMode(v=>!v)} accessibilityRole="button" accessibilityLabel={columns===2?'Visa som lista':'Visa som rutnät'} style={s.viewToggle}><Ionicons name={columns===2?'list-outline':'grid-outline'} size={23} color={tone.purple}/></Pressable>}</View>
    <View style={s.search}><Ionicons name="search-outline" color={tone.dim} size={21}/><TextInput value={query} onChangeText={setQuery} placeholder="Sök efter något gott" placeholderTextColor={tone.dim} style={[s.input,{fontFamily:inputFont}]} accessibilityLabel="Sök i menyn" returnKeyType="search" autoCorrect={false}/>{query!==''&&<Pressable accessibilityRole="button" accessibilityLabel="Rensa sökning" hitSlop={8} onPress={()=>setQuery('')}><Ionicons name="close-circle" size={21} color={tone.dim}/></Pressable>}</View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters} keyboardShouldPersistTaps="handled">
      <Pressable onPress={()=>setGroup('all')} accessibilityRole="button" accessibilityState={{selected:group==='all'}} style={[s.chip,group==='all'&&s.active]}><Text style={[s.chipLabel,group==='all'&&s.activeLabel]}>Alla</Text></Pressable>
      {bundles.some(b=>b.canAdd)&&<Pressable accessibilityRole="button" onPress={()=>router.push('/packages')} style={[s.chip,s.packsChip]}><Ionicons name="gift-outline" size={16} color={tone.purple}/><Text style={s.chipLabel}>Paket</Text></Pressable>}
      {visibleGroups.map(g=><Pressable key={g.id} accessibilityRole="button" accessibilityState={{selected:group===g.id}} onPress={()=>setGroup(g.id)} style={[s.chip,group===g.id&&s.active]}><Text style={[s.chipLabel,group===g.id&&s.activeLabel]}>{g.label}</Text></Pressable>)}
    </ScrollView>
   </View>
   <SectionList<Product[],{title:string;description:string;key:string;count:number;data:Product[][]}>
     key={`${group}:${category??'all'}:${columns}:${query}`}
     sections={sections}
     keyExtractor={row=>row.map(p=>p.id).join(':')}
     renderItem={({item})=><View style={s.row}>{item.map(p=><View key={p.id} style={s.cell}>{columns===2?<ProductCard product={p}/>:<ProductListRow product={p}/>}</View>)}{columns===2&&item.length===1&&<View style={s.cell}/>}</View>}
     ListHeaderComponent={categories.length>0?<View style={{paddingTop:13}}><CategoryRail categories={categories} value={category} onChange={value=>router.setParams({category:value??'all'})}/></View>:undefined}
     renderSectionHeader={({section})=><View style={s.sectionHeader}><StorefrontHeading title={section.title} description={section.description}/></View>}
     stickySectionHeadersEnabled={false}
     contentContainerStyle={s.content}
     keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
     refreshControl={base?<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={tone.purple}/>:undefined}
     ListEmptyComponent={<CatalogFeedback emptyText={query?'Inga produkter matchar din sökning.':'Inga produkter i denna kategori.'}/>}
     ListFooterComponent={sections.length>0?<Text style={s.footer}>Alla menypriser inklusive moms</Text>:undefined}
   />
   <CartShortcut/>
 </Page>;
}
const s=StyleSheet.create({
 controls:{paddingTop:10,paddingHorizontal:16,paddingBottom:11,gap:12,backgroundColor:tone.background,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:tone.border,width:'100%',maxWidth:680,alignSelf:'center'},
 titleRow:{flexDirection:'row',alignItems:'center',gap:12},title:{fontFamily:fonts.display,fontSize:31,lineHeight:39,color:tone.plum,letterSpacing:-.8},subtitle:{color:tone.dim,fontSize:12},viewToggle:{width:44,height:44,borderRadius:13,borderWidth:1,borderColor:tone.border,backgroundColor:tone.surface,alignItems:'center',justifyContent:'center'},
 search:{backgroundColor:tone.surface,borderColor:tone.border,borderWidth:1,borderRadius:15,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:14,minHeight:49},input:{flex:1,minHeight:49,color:tone.plum,fontSize:15},
 filters:{gap:7,paddingVertical:1},chip:{backgroundColor:tone.surface,borderColor:tone.border,borderWidth:1,borderRadius:22,minHeight:40,paddingHorizontal:13,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:5},active:{backgroundColor:tone.purple,borderColor:tone.purple},chipLabel:{fontSize:12.5,fontWeight:'600',color:'#53267D'},activeLabel:{color:tone.white},packsChip:{backgroundColor:tone.soft,borderColor:tone.purple},
 content:{paddingHorizontal:16,paddingBottom:20,maxWidth:680,width:'100%',alignSelf:'center',flexGrow:1},
 sectionHeader:{paddingTop:17,paddingBottom:13},row:{flexDirection:'row',gap:12,marginBottom:12},cell:{flex:1,minWidth:0},footer:{fontSize:11.5,color:tone.dim,textAlign:'center',marginTop:8}
});
