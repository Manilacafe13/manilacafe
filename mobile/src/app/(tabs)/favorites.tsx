import {FlatList,Text,View,StyleSheet} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router} from 'expo-router';
import {useManila} from '../../ManilaContext';
import {BrandHeader,Button,CatalogFeedback,Page,ProductCard} from '../../components/UI';
import {layout} from '../../components/Sections';
import {tone} from '../../theme';
export default function Favorites(){
 const {products,favoriteIds,favoriteReady,loading,error,refresh}=useManila();
 const items=products.filter(p=>favoriteIds.includes(p.id));
 return <Page><BrandHeader/><FlatList data={items} keyExtractor={p=>p.id} numColumns={2} refreshing={loading} onRefresh={refresh} contentContainerStyle={layout.content} columnWrapperStyle={{gap:12}} renderItem={({item})=><View style={{flex:1,maxWidth:'49%'}}><ProductCard product={item}/></View>} ListHeaderComponent={<View style={{gap:8}}><Text style={layout.title}>Favoriter</Text><Text style={layout.body}>Dina sparade favoriter, redo när du vill beställa.</Text></View>} ListEmptyComponent={loading||error||!favoriteReady?<CatalogFeedback/>:<View style={s.empty}><Ionicons name="heart-outline" size={48} color={tone.purple}/><Text style={layout.heading}>{favoriteIds.length?'Inga favoriter i dagens meny':'Spara något du gillar'}</Text><Text style={[layout.body,{textAlign:'center'}]}>Tryck på hjärtat vid en produkt så hittar du den här.</Text><Button label="Upptäck menyn" onPress={()=>router.navigate('/menu')} icon="arrow-forward"/></View>}/></Page>;
}
const s=StyleSheet.create({empty:{alignItems:'center',gap:16,paddingVertical:55}});
