import {Image,Pressable,RefreshControl,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router} from 'expo-router';
import {useManila} from '../../ManilaContext';
import {fonts,tone} from '../../theme';
import {BrandHeader,Button,BundleCard,CatalogFeedback,Page,ProductCard,ProductPhoto,TestNotice,CartShortcut,openWebsite} from '../../components/UI';
import {Text} from '../../components/Typography';
import {groups,orderedProducts,type Group} from '../../experience';
import {featuredProducts,newProducts,representativeProduct} from '../../menuPresentation';
import {productImage,type Product} from '../../catalog';

const menu=(group:Group='all')=>router.navigate({pathname:'/menu',params:{group,category:'all'}});
const categoryIcons=['restaurant-outline','ice-cream-outline','cafe-outline','gift-outline'] as const;

function SectionHead({label,action,onPress}:{label:string;action?:string;onPress?:()=>void}){
 return <View style={s.headingRow}><Text style={s.heading}>{label}</Text>{action&&onPress&&<Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={s.linkRow}><Text style={s.link}>{action}</Text><Ionicons name="chevron-forward" size={15} color={tone.purple}/></Pressable>}</View>;
}
function ProductRail({items}:{items:Product[]}){
 const {width,fontScale}=useWindowDimensions();
 const cardWidth=fontScale>=1.35?Math.min(240,width-65):Math.min(210,Math.max(145,(Math.min(width,680)-72)/2));
 return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail} keyboardShouldPersistTaps="handled">
   {items.map(p=><View key={p.id} style={{width:cardWidth}}><ProductCard product={p}/></View>)}
 </ScrollView>;
}
export default function Home(){
 const {products,base,loading,refresh,error,bundles,loyalty,future}=useManila();
 const {width}=useWindowDimensions();
 const heroHeight=Math.max(130,(Math.min(width,680)-36)/2.05);
 const favorites=featuredProducts(products);
 const picks=(favorites.length?favorites:orderedProducts(products.filter(p=>!p.unavailable))).slice(0,6);
 const news=newProducts(products).filter(p=>!picks.some(x=>x.id===p.id)).slice(0,4);
 const signature=bundles.find(b=>b.key==='ube-duo'&&b.canAdd)??bundles.find(b=>b.canAdd)??bundles[0];
 return <Page><BrandHeader/>
   <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false} refreshControl={base?<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={tone.purple}/>:undefined}>
     <View style={s.hero}>
       <Image source={require('../../../assets/header_img.png')} style={[s.heroPhoto,{height:heroHeight}]} resizeMode="cover" accessibilityIgnoresInvertColors/>
       <View style={s.heroCopy}>
         <Text style={s.heroTitle}>En smak av Filippinerna.</Text>
         <Text style={s.heroText}>Från filippinska klassiker till söta favoriter.</Text>
         <Button secondary label="Upptäck menyn" icon="arrow-forward" onPress={()=>menu()} style={s.heroButton}/>
       </View>
     </View>
     <Pressable style={s.fulfillment} onPress={()=>openWebsite('/leverans')} accessibilityRole="button" accessibilityLabel="Information om avhämtning och hemleverans">
       <View style={s.fulfillmentIcon}><Ionicons name="bag-handle-outline" size={21} color={tone.purple}/></View>
       <View style={{flex:1,gap:2}}><Text style={s.strong}>Avhämtning & hemleverans</Text><Text style={s.muted}>Göteborg med omnejd</Text></View><Ionicons name="chevron-forward" size={17} color={tone.purple}/>
     </Pressable>
     <View style={s.section}>
       <SectionHead label="Hitta din favorit" action="Hela menyn" onPress={()=>menu()}/>
       <View style={s.categories}>{groups.slice(1).map((g,i)=>{
         const photo=representativeProduct(products,g.id as Exclude<Group,'all'>);
         return <Pressable key={g.id} style={({pressed})=>[s.category,pressed&&{opacity:.7}]} onPress={()=>menu(g.id)} accessibilityRole="button" accessibilityLabel={g.label}>
           <View style={s.categoryImageWrap}>{photo?<ProductPhoto product={photo} style={s.categoryImage}/>:<Ionicons name={categoryIcons[i]} size={27} color={tone.purple}/>}</View>
           <Text style={s.categoryLabel}>{g.label}</Text>
         </Pressable>;
       })}</View>
     </View>
     <View style={s.section}>
       <SectionHead label={favorites.length?'Kundfavoriter':'Från menyn'} action="Se alla" onPress={()=>menu()}/>
       {picks.length?<ProductRail items={picks}/>:<CatalogFeedback/>}
     </View>
     {signature&&<View style={s.section}>
       <SectionHead label="Manila-paket" action="Alla paket" onPress={()=>router.push('/packages')}/>
       <BundleCard bundle={signature}/>
     </View>}
     {news.length>0&&<View style={s.section}>
       <SectionHead label="Nytt på menyn" action="Se menyn" onPress={()=>menu()}/>
       <ProductRail items={news}/>
     </View>}
     <Pressable style={s.rewards} onPress={()=>router.push('/rewards')} accessibilityRole="button">
       <View style={s.rewardIcon}><Ionicons name="gift-outline" size={30} color={tone.plum}/></View><View style={{flex:1,gap:5}}><Text style={s.rewardTitle}>Manila Rewards</Text><Text style={s.rewardText}>{loyalty?loyalty.enabled?'Samla stämplar och få belöningar':'Lojalitetsprogrammet är pausat':'Upptäck vårt lojalitetsprogram'}</Text></View><Ionicons name="chevron-forward" color={tone.white} size={22}/>
     </Pressable>
     <Pressable style={s.business} onPress={()=>router.push('/business')} accessibilityRole="button"><View style={s.fulfillmentIcon}><Ionicons name="people-outline" size={24} color={tone.purple}/></View><View style={{flex:1,gap:4}}><Text style={s.strong}>Företag & event</Text><Text style={s.muted}>Filippinska smaker till nästa tillfälle</Text></View><Ionicons name="chevron-forward" size={19} color={tone.purple}/></Pressable>
     {future?.length? <View style={s.section}><SectionHead label="Vad vill du se härnäst?"/>{future.map(p=><View key={p.id} style={s.future}>{productImage(p.image,base)&&<Image source={{uri:productImage(p.image,base)}} style={s.futureImage}/>}<View style={{flex:1,gap:6}}><Text style={s.strong}>{p.name}</Text><Text numberOfLines={3} style={s.muted}>{p.description}</Text><Text style={s.muted}>{p.voteCount} röster</Text><Pressable onPress={()=>openWebsite()} accessibilityRole="button" style={s.linkRow}><Text style={s.link}>Rösta på hemsidan</Text><Ionicons name="open-outline" size={15} color={tone.purple}/></Pressable></View></View>)}</View>:null}
     {error&&picks.length>0&&<CatalogFeedback/>}
     <TestNotice/><Text style={s.footer}>Alla menypriser inklusive moms</Text>
   </ScrollView>
   <CartShortcut/>
 </Page>;
}
const s=StyleSheet.create({
 content:{paddingHorizontal:18,paddingTop:12,gap:24,paddingBottom:30,maxWidth:680,width:'100%',alignSelf:'center'},
 hero:{borderRadius:24,overflow:'hidden',backgroundColor:tone.plum},
 heroPhoto:{width:'100%',backgroundColor:tone.soft},
 heroCopy:{paddingHorizontal:20,paddingVertical:18,gap:8},
 heroTitle:{fontFamily:fonts.display,fontSize:30,lineHeight:37,color:tone.white,letterSpacing:-.65,maxWidth:310},
 heroText:{fontSize:13.5,lineHeight:20,color:'#EDE4F2'},
 heroButton:{backgroundColor:tone.white,alignSelf:'flex-start',marginTop:4,minHeight:44},
 fulfillment:{marginTop:-12,backgroundColor:tone.surface,borderColor:tone.border,borderWidth:1,borderRadius:18,flexDirection:'row',alignItems:'center',paddingHorizontal:13,paddingVertical:11,gap:11},
 fulfillmentIcon:{width:42,height:42,borderRadius:15,backgroundColor:tone.soft,alignItems:'center',justifyContent:'center'},
 strong:{color:tone.plum,fontSize:14.5,fontWeight:'700'},muted:{color:tone.dim,fontSize:12.5,lineHeight:18},link:{color:tone.purple,fontSize:12.5,fontWeight:'700'},
 section:{gap:14},headingRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},heading:{fontFamily:fonts.display,fontSize:23,lineHeight:31,color:tone.plum,letterSpacing:-.55,flexShrink:1},linkRow:{flexDirection:'row',alignItems:'center',gap:4,minHeight:32},
 categories:{flexDirection:'row',gap:9},category:{flex:1,alignItems:'center',gap:8},categoryImageWrap:{width:'100%',aspectRatio:1.04,borderRadius:19,backgroundColor:tone.soft,overflow:'hidden',alignItems:'center',justifyContent:'center'},categoryImage:{width:'100%',height:'100%'},categoryLabel:{color:tone.plum,fontWeight:'600',fontSize:12,textAlign:'center'},
 rail:{gap:12,paddingBottom:3},
 rewards:{backgroundColor:tone.plum,borderRadius:21,padding:19,flexDirection:'row',alignItems:'center',gap:13},rewardIcon:{width:49,height:49,borderRadius:17,backgroundColor:tone.gold,alignItems:'center',justifyContent:'center'},rewardTitle:{fontFamily:fonts.display,fontSize:19,color:tone.white},rewardText:{fontSize:12.5,lineHeight:17,color:'#E9D8F4'},
 business:{backgroundColor:tone.surface,borderColor:tone.border,borderWidth:1,borderRadius:18,flexDirection:'row',alignItems:'center',padding:14,gap:12},
 future:{flexDirection:'row',gap:13,backgroundColor:tone.surface,padding:13,borderRadius:18,borderWidth:1,borderColor:tone.border},futureImage:{width:100,aspectRatio:1,borderRadius:13},footer:{fontSize:11.5,color:tone.dim,textAlign:'center',marginTop:-12}
});
