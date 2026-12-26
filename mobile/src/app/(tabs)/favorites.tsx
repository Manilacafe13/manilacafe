import {FlatList,View,StyleSheet,useWindowDimensions} from 'react-native';
import {Text} from '../../components/Typography';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router} from 'expo-router';
import {useManila} from '../../ManilaContext';
import {BrandHeader,Button,CatalogFeedback,Page,ProductCard,ProductListRow,CartShortcut} from '../../components/UI';
import {layout} from '../../components/Sections';
import {tone} from '../../theme';
export default function Favorites(){
 const {products,favoriteIds,favoriteReady,loading,error,refresh}=useManila();
 const items=products.filter(p=>favoriteIds.includes(p.id));
 const {width,fontScale}=useWindowDimensions();
 const single=width<340||fontScale>=1.35;
 return <Page><BrandHeader/><FlatList key={single?'list':'grid'} data={items} keyExtractor={p=>p.id} numColumns={single?1:2} refreshing={loading} onRefresh={refresh} contentContainerStyle={layout.content} columnWrapperStyle={single?undefined:{gap:12}} renderItem={({item})=><View style={{flex:1,maxWidth:single?'100%':'49%'}}>{single?<ProductListRow product={item}/>:<ProductCard product={item}/>}</View>} ListHeaderComponent={<View style={{gap:8}}><Text style={layout.title}>Favoriter</Text><Text style={layout.body}>Dina sparade favoriter, redo när du vill beställa.</Text></View>} ListEmptyComponent={loading||error||!favoriteReady?<CatalogFeedback/>:<View style={s.empty}><Ionicons name="heart-outline" size={48} color={tone.purple}/><Text style={layout.heading}>{favoriteIds.length?'Inga favoriter i dagens meny':'Spara något du gillar'}</Text><Text style={[layout.body,{textAlign:'center'}]}>Tryck på hjärtat vid en produkt så hittar du den här.</Text><Button label="Upptäck menyn" onPress={()=>router.navigate('/menu')} icon="arrow-forward"/></View>}/><CartShortcut/></Page>;
}
const s=StyleSheet.create({empty:{alignItems:'center',gap:16,paddingVertical:55}});
