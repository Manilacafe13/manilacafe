import {Image,Pressable,RefreshControl,ScrollView,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router} from 'expo-router';
import {useManila} from '../../ManilaContext';
import {tone} from '../../theme';
import {BrandHeader,Button,CatalogFeedback,Page,ProductCard,TestNotice} from '../../components/UI';

export default function Home() {
  const {products,base,loading,refresh,error}=useManila();
  const featured=products.slice(0,4);
  return <Page>
    <BrandHeader/>
    <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false} refreshControl={base?<RefreshControl refreshing={loading} onRefresh={refresh}/>:undefined}>
      <View style={s.hero}>
        <Image source={require('../../../assets/menu_17.png')} style={s.heroPhoto} resizeMode="cover" accessibilityIgnoresInvertColors/>
        <View style={s.heroCopy}>
          <Text style={s.heroTitle}>En smak av Manila.</Text>
          <Text style={s.heroText}>Filippinska desserter, drycker och maträtter.</Text>
          <Button label="Upptäck menyn" secondary icon="arrow-forward" onPress={()=>router.navigate({pathname:'/menu',params:{category:'all'}})} style={s.heroButton}/>
        </View>
      </View>
      <View style={s.fulfillment}>
        <View style={s.fulfillmentIcon}><Ionicons name="bag-handle-outline" size={21} color={tone.purple}/></View>
        <View style={s.fulfillmentText}><Text style={s.fulfillmentTitle}>Avhämtning & hemleverans</Text><Text style={s.muted}>Göteborg med omnejd</Text></View>
      </View>
      <TestNotice/>
      <View style={s.sectionHeading}><Text style={s.heading}>Utvalda från menyn</Text><Pressable accessibilityRole="button" onPress={()=>router.navigate({pathname:'/menu',params:{category:'all'}})} hitSlop={8}><Text style={s.link}>Se alla  ›</Text></Pressable></View>
      {featured.length===0?<CatalogFeedback/>:
        <View style={s.grid}>{featured.map(p=><View key={p.id} style={s.cell}><ProductCard product={p}/></View>)}</View>}
      {error&&featured.length>0?<CatalogFeedback/>:null}
      <Text style={s.footer}>Priser inklusive moms</Text>
    </ScrollView>
  </Page>;
}
const s=StyleSheet.create({
  content:{padding:18,gap:17,paddingBottom:30,maxWidth:680,width:'100%',alignSelf:'center'},
  hero:{backgroundColor:tone.plum,borderRadius:23,overflow:'hidden'},
  heroPhoto:{width:'100%',height:195,backgroundColor:tone.soft},
  heroCopy:{padding:20,gap:10},
  heroTitle:{color:tone.white,fontSize:33,fontWeight:'800',lineHeight:37,letterSpacing:-1.3},
  heroText:{fontSize:15,lineHeight:21,color:'#eee4f4'},
  heroButton:{alignSelf:'flex-start',backgroundColor:tone.white,marginTop:4},
  fulfillment:{backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border,borderRadius:14,flexDirection:'row',alignItems:'center',padding:12,gap:12},
  fulfillmentIcon:{borderRadius:23,backgroundColor:tone.soft,width:45,height:45,justifyContent:'center',alignItems:'center'},
  fulfillmentText:{flex:1,gap:3},fulfillmentTitle:{color:tone.plum,fontSize:14,fontWeight:'700'},
  muted:{color:tone.dim,fontSize:12},sectionHeading:{marginTop:7,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:7},
  heading:{fontSize:22,fontWeight:'800',color:tone.plum,flex:1,letterSpacing:-.6},link:{color:tone.purple,fontSize:14,fontWeight:'700'},
  grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:12},
  cell:{width:'48.4%'},
  footer:{fontSize:12,color:tone.dim,textAlign:'center'},
});
