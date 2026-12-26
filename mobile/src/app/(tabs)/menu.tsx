import {useMemo,useState} from 'react';
import {FlatList,Pressable,RefreshControl,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router,useLocalSearchParams} from 'expo-router';
import {useManila} from '../../ManilaContext';
import {filterCatalog} from '../../catalog';
import {tone} from '../../theme';
import {BrandHeader,CatalogFeedback,Page,ProductCard,TestNotice} from '../../components/UI';

export default function Menu() {
  const {products,base,loading,refresh}=useManila();
  const params=useLocalSearchParams<{category?:string}>();
  const [query,setQuery]=useState('');
  const categories=useMemo(()=>[...new Set(products.map(p=>p.category))],[products]);
  const category=typeof params.category==='string' && params.category!=='all' && categories.includes(params.category)?params.category:null;
  const filtered=useMemo(()=>filterCatalog(products,category,query),[products,category,query]);
  return <Page>
    <BrandHeader/>
    <FlatList
      data={filtered}
      keyExtractor={p=>p.id}
      numColumns={2}
      renderItem={({item})=><View style={s.cell}><ProductCard product={item}/></View>}
      columnWrapperStyle={s.columns}
      contentContainerStyle={s.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={base?<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={tone.purple}/>:undefined}
      ListHeaderComponent={<View style={s.top}>
        <Text style={s.title}>Meny</Text>
        <TestNotice/>
        <View style={s.search}><Ionicons name="search" color={tone.dim} size={20}/><TextInput value={query} onChangeText={setQuery} placeholder="Sök efter något gott" placeholderTextColor={tone.dim} style={s.input} accessibilityLabel="Sök i menyn" returnKeyType="search" autoCorrect={false}/>{query!==''&&<Pressable accessibilityRole="button" accessibilityLabel="Rensa sökning" hitSlop={8} onPress={()=>setQuery('')}><Ionicons name="close-circle" size={21} color={tone.dim}/></Pressable>}</View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters} keyboardShouldPersistTaps="handled">
          {[null,...categories].map(c=><Pressable key={c??'__all'} accessibilityRole="button" accessibilityState={{selected:category===c}} onPress={()=>router.setParams({category:c??'all'})} style={[s.chip,category===c&&s.active]}><Text style={[s.chipLabel,category===c&&s.activeLabel]}>{c??'Alla'}</Text></Pressable>)}
        </ScrollView>
        <Text style={s.results}>{filtered.length} {filtered.length===1?'produkt':'produkter'}</Text>
      </View>}
      ListEmptyComponent={<CatalogFeedback/>}
      ListFooterComponent={filtered.length>0?<Text style={s.footer}>Alla priser inklusive moms</Text>:undefined}
    />
  </Page>;
}
const s=StyleSheet.create({
  content:{padding:18,paddingBottom:30,maxWidth:680,width:'100%',alignSelf:'center',flexGrow:1},
  top:{gap:14,marginBottom:15},
  title:{fontSize:31,fontWeight:'800',color:tone.plum,letterSpacing:-.8},
  search:{backgroundColor:tone.surface,borderColor:tone.border,borderWidth:1,borderRadius:14,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:14,minHeight:50},
  input:{flex:1,minHeight:50,color:tone.plum,fontSize:16},
  filters:{gap:8,paddingVertical:2},
  chip:{backgroundColor:tone.surface,borderColor:tone.border,borderWidth:1,borderRadius:22,minHeight:43,paddingHorizontal:16,justifyContent:'center'},
  active:{backgroundColor:tone.purple,borderColor:tone.purple},chipLabel:{fontSize:14,fontWeight:'600',color:tone.plum},activeLabel:{color:tone.white},
  results:{fontSize:13,color:tone.dim},columns:{gap:12,marginBottom:12},cell:{flex:1,maxWidth:'49%'},footer:{fontSize:12,color:tone.dim,textAlign:'center',marginTop:4},
});
