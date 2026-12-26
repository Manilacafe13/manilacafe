import {Image,ImageBackground,Platform,Pressable,RefreshControl,ScrollView,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router} from 'expo-router';
import {useManila} from '../../ManilaContext';
import {tone} from '../../theme';
import {BrandHeader,Button,BundleCard,CatalogFeedback,Page,ProductCard,TestNotice,openWebsite} from '../../components/UI';
import {groups,orderedProducts,type Group} from '../../experience';
import {productImage} from '../../catalog';

const menu=(group:Group='all')=>router.navigate({pathname:'/menu',params:{group,category:'all'}});
const categoryIcons=['restaurant-outline','ice-cream-outline','cafe-outline','gift-outline'] as const;
export default function Home(){
  const {products,base,loading,refresh,error,bundles,loyalty,future}=useManila();
  const featured=orderedProducts(products.filter(p=>p.stickers?.some(s=>['Populärast','Kundfavorit'].includes(s.label)))).slice(0,4);
  const picks=featured.length?featured:orderedProducts(products).slice(0,4);
  return <Page><BrandHeader/><ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false} refreshControl={base?<RefreshControl refreshing={loading} onRefresh={refresh}/>:undefined}>
    <ImageBackground source={require('../../../assets/header_img.png')} style={s.hero} imageStyle={{borderRadius:22}} resizeMode="cover">
      <View style={s.heroShade}><Text style={s.heroEyebrow}>MANILA CAFÉ</Text><Text style={s.heroTitle}>En smak av{ '\n' }Filippinerna.</Text><Text style={s.heroText}>Filippinska maträtter, desserter och drycker.</Text><Button label="Upptäck menyn" secondary icon="arrow-forward" onPress={()=>menu()} style={s.heroButton}/></View>
    </ImageBackground>
    <View style={s.fulfillment}><Ionicons name="bag-handle-outline" size={25} color={tone.purple}/><View style={{flex:1,gap:3}}><Text style={s.strong}>Avhämtning & hemleverans</Text><Text style={s.muted}>Göteborg med omnejd</Text></View><Pressable onPress={()=>openWebsite('/leverans')} accessibilityRole="button"><Text style={s.link}>Info ›</Text></Pressable></View>
    <View style={s.categories}>{groups.slice(1).map((g,i)=><Pressable key={g.id} style={s.category} onPress={()=>menu(g.id)} accessibilityRole="button"><View style={s.categoryIcon}><Ionicons name={categoryIcons[i]} size={25} color={tone.purple}/></View><Text style={s.categoryLabel}>{g.label}</Text></Pressable>)}</View>
    <TestNotice/>
    <View style={s.headingRow}><Text style={s.heading}>Kundfavoriter</Text><Pressable onPress={()=>menu()} accessibilityRole="button"><Text style={s.link}>Se menyn ›</Text></Pressable></View>
    {picks.length?<View style={s.grid}>{picks.map(p=><View key={p.id} style={s.cell}><ProductCard product={p}/></View>)}</View>:<CatalogFeedback/>}
    {bundles.length>0&&<><View style={s.headingRow}><Text style={s.heading}>Manila-paket</Text><Pressable onPress={()=>router.push('/packages')} accessibilityRole="button"><Text style={s.link}>Se alla ›</Text></Pressable></View><BundleCard bundle={bundles[0]}/></>}
    <Pressable style={s.rewards} onPress={()=>router.push('/rewards')} accessibilityRole="button"><Ionicons name="gift-outline" size={30} color={tone.gold}/><View style={{flex:1,gap:5}}><Text style={s.rewardTitle}>Manila Rewards</Text><Text style={s.rewardText}>{loyalty?loyalty.enabled?'Samla stämplar och få belöningar':'Lojalitetsprogrammet är pausat':'Upptäck vårt lojalitetsprogram'}</Text></View><Ionicons name="chevron-forward" color={tone.white} size={23}/></Pressable>
    <Pressable style={s.fulfillment} onPress={()=>router.push('/business')} accessibilityRole="button"><Ionicons name="people-outline" size={27} color={tone.purple}/><View style={{flex:1,gap:4}}><Text style={s.strong}>Företag & event</Text><Text style={s.muted}>Filippinska smaker till nästa tillfälle</Text></View><Ionicons name="chevron-forward" size={20} color={tone.purple}/></Pressable>
    {future?.length? <><Text style={s.heading}>Vad vill du se härnäst?</Text>{future.map(p=><View key={p.id} style={s.future}>{productImage(p.image,base)&&<Image source={{uri:productImage(p.image,base)}} style={s.futureImage}/>}<View style={{flex:1,gap:5}}><Text style={s.strong}>{p.name}</Text><Text numberOfLines={3} style={s.muted}>{p.description}</Text><Text style={s.muted}>{p.voteCount} röster</Text><Button label="Rösta på hemsidan" secondary onPress={()=>openWebsite()} icon="open-outline"/></View></View>)}</>:null}
    {error&&picks.length>0&&<CatalogFeedback/>}<Text style={s.footer}>Alla menypriser inklusive moms</Text>
  </ScrollView></Page>;
}
const s=StyleSheet.create({
 content:{padding:16,gap:17,paddingBottom:30,maxWidth:680,width:'100%',alignSelf:'center'},
 hero:{borderRadius:22,overflow:'hidden',backgroundColor:tone.plum,minHeight:295},heroShade:{flex:1,backgroundColor:'rgba(30,14,39,0.65)',padding:22,justifyContent:'center',gap:10,minHeight:295},
 heroEyebrow:{fontSize:11,letterSpacing:2,color:'#F4D9AA',fontWeight:'700'},heroTitle:{fontFamily:Platform.OS==='ios'?'Georgia':'serif',color:tone.white,fontSize:35,lineHeight:42,fontWeight:'700',letterSpacing:-.8},heroText:{fontSize:15,lineHeight:21,color:'#f7edf8',maxWidth:270},heroButton:{alignSelf:'flex-start',marginTop:9},
 fulfillment:{backgroundColor:tone.surface,borderColor:tone.border,borderWidth:1,borderRadius:16,flexDirection:'row',alignItems:'center',padding:14,gap:12},strong:{color:tone.plum,fontSize:15,fontWeight:'700'},muted:{color:tone.dim,fontSize:13,lineHeight:18},link:{color:tone.purple,fontSize:13,fontWeight:'700'},
 categories:{flexDirection:'row',gap:5},category:{flex:1,alignItems:'center',gap:7,paddingVertical:3},categoryIcon:{width:62,height:62,borderRadius:21,backgroundColor:tone.soft,alignItems:'center',justifyContent:'center'},categoryLabel:{color:tone.plum,fontWeight:'700',fontSize:12,textAlign:'center'},
 headingRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:4,gap:10},heading:{fontSize:23,fontWeight:'800',letterSpacing:-.6,color:tone.plum},grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:12},cell:{width:'48.4%'},
 rewards:{backgroundColor:tone.plum,borderRadius:18,padding:19,flexDirection:'row',alignItems:'center',gap:13},rewardTitle:{fontSize:19,fontWeight:'800',color:tone.white},rewardText:{fontSize:13,color:'#e9d8f4'},future:{flexDirection:'row',gap:12,backgroundColor:tone.surface,padding:12,borderRadius:16,borderWidth:1,borderColor:tone.border},futureImage:{width:96,height:132,borderRadius:10},footer:{fontSize:12,color:tone.dim,textAlign:'center'}
});
