import {useState,useMemo} from 'react';
import {Image,Pressable,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {LinearGradient} from 'expo-linear-gradient';
import {router} from 'expo-router';
import {Text} from './Typography';
import {BundleCard,ProductCard,ProductListRow,ProductPhoto,openProduct,openWebsite} from './UI';
import {CategoryRail,StorefrontHeading} from './StorefrontCategories';
import {tone,fonts} from '../theme';
import {storefrontCategories,storefrontFilter,storefrontHeroTimes,storefrontTastes,storefrontGroups,type StoreGroup} from '../storefrontPresentation';
import {pairProducts} from '../menuPresentation';
import {formatPrice,productImage,type Product} from '../catalog';
import {useManila} from '../ManilaContext';

export function WebsiteHero({onMenu,onPackages,hasPackages}:{onMenu:()=>void;onPackages:()=>void;hasPackages:boolean}){
 const {products,capacity}=useManila();
 const {width,fontScale}=useWindowDimensions();
 const stacked=width<355||fontScale>=1.35;
 const times=storefrontHeroTimes(products,capacity);
 return <View style={s.hero}>
  <Image source={require('../../assets/header_img.png')} style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]} resizeMode="cover" accessibilityIgnoresInvertColors/>
  <LinearGradient colors={['rgba(43,15,62,0.40)','rgba(43,15,62,0.73)','rgba(43,15,62,0.97)']} locations={[0,.58,1]} style={StyleSheet.absoluteFill}/>
  <View style={s.heroContent}>
   <Text style={s.heroEyebrow}>🇵🇭 MANILA CAFÉ · GÖTEBORG</Text>
   <Text style={s.heroTitle}>En smak av Filippinerna.</Text>
   <Text style={s.heroIntro}>Filippinska maträtter, tropiska desserter och vår lila ube – direkt till dig i Göteborg.</Text>
   <View style={[s.deliveryOptions,stacked&&{flexDirection:'column'}]}>
    <Pressable onPress={()=>openWebsite('/leverans')} accessibilityRole="button" style={s.deliveryCard}>
     <Ionicons name="bicycle-outline" size={23} color={tone.gold}/><Text style={s.deliveryTitle}>Hemleverans</Text><Text style={s.deliveryBody}>Göteborg, Partille & Kungsbacka</Text>{times.delivery&&<Text style={s.deliveryTime}>Från ca {times.delivery} · efter adress</Text>}
    </Pressable>
    <Pressable onPress={()=>openWebsite('/leverans')} accessibilityRole="button" style={s.deliveryCard}>
     <Ionicons name="location-outline" size={23} color={tone.gold}/><Text style={s.deliveryTitle}>Avhämtning</Text><Text style={s.deliveryBody}>Mandolingatan 13, Västra Frölunda</Text>{times.pickup&&<Text style={s.deliveryTime}>Från ca {times.pickup}</Text>}
    </Pressable>
   </View>
   <View style={[s.heroActions,stacked&&{flexDirection:'column'}]}>
    <Pressable onPress={onMenu} accessibilityRole="button" style={({pressed})=>[s.heroPrimary,pressed&&{opacity:.78}]}><Text style={s.heroButtonText}>Upptäck menyn</Text><Ionicons color={tone.plum} name="arrow-down" size={17}/></Pressable>
    {hasPackages&&<Pressable onPress={onPackages} accessibilityRole="button" style={({pressed})=>[s.heroSecondary,pressed&&{opacity:.78}]}><Text style={[s.heroButtonText,{color:tone.white}]}>Våra paket</Text><Ionicons color={tone.white} name="arrow-forward" size={16}/></Pressable>}
   </View>
  </View>
 </View>;
}
export function JumpLink({label,onPress,highlight=false}:{label:string;onPress:()=>void;highlight?:boolean}){
 return <Pressable onPress={onPress} accessibilityRole="button" style={({pressed})=>[s.jump,highlight&&s.jumpHighlight,pressed&&{opacity:.72}]}><Text style={s.jumpLabel}>{label}</Text><Ionicons name="arrow-down" size={14} color={tone.purple}/></Pressable>;
}
export function DiscoverCards(){
 const {loyalty}=useManila();
 return <View style={s.discover}>
  <Pressable style={({pressed})=>[s.discoverCard,s.business,pressed&&{opacity:.72}]} onPress={()=>router.push('/business')} accessibilityRole="button">
   <View style={s.discoverTop}><Text style={s.discoverTitle}>Företag & event</Text><Ionicons name="people-outline" size={23} color={tone.purple}/></View>
   <Text style={s.discoverCopy}>Filippinskt fika, desserter och mat till kontoret, mötet eller eventet.</Text>
   <View style={s.discoverLink}><Text style={s.discoverCTA}>Se upplägg & be om offert</Text><Ionicons name="arrow-forward" color={tone.purple} size={16}/></View>
  </Pressable>
  <Pressable style={({pressed})=>[s.discoverCard,s.loyalty,pressed&&{opacity:.72}]} onPress={()=>router.push('/rewards')} accessibilityRole="button">
   <View style={s.discoverTop}><Text style={s.discoverTitle}>Lojalitetsprogram</Text><Ionicons name="gift-outline" size={23} color={tone.purple}/></View>
   <Text style={s.discoverCopy}>Digitalt stämpelkort med belöningar vid 5 och 10 stämplar.</Text>
   {loyalty?.enabled!==true&&<Text style={s.discoverStatus}>{loyalty?.enabled===false?'Inte aktivt ännu':'Se aktuell status'}</Text>}
   <View style={s.discoverLink}><Text style={s.discoverCTA}>{loyalty?.enabled?'Se ditt stämpelkort':'Läs hur det fungerar'}</Text><Ionicons name="arrow-forward" color={tone.purple} size={16}/></View>
  </Pressable>
 </View>;
}
export function WebsitePackages(){
 const {bundles}=useManila();
 const {width,fontScale}=useWindowDimensions();
 const railWidth=Math.min(width,680)-36;
 const cardWidth=fontScale>=1.35?railWidth:Math.min(385,railWidth*.87);
 const available=bundles.filter(b=>b.canAdd);
 if(!available.length)return null;
 return <View style={s.section}>
  <View style={s.sectionHeadRow}><StorefrontHeading title="Manila-paket"/><Pressable onPress={()=>router.push('/packages')} accessibilityRole="button" style={s.discoverLink}><Text style={s.seeAll}>Se alla</Text><Ionicons name="chevron-forward" size={15} color={tone.purple}/></Pressable></View>
  <Text style={s.description}>Mat, dessert eller något att dricka – välj en färdig kombination till ordinarie pris.</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardWidth+12} decelerationRate="fast" contentContainerStyle={{gap:12,paddingBottom:3}}>
   {available.map(b=><View key={b.key} style={{width:cardWidth}}><BundleCard bundle={b}/></View>)}
  </ScrollView>
 </View>;
}
export function ProductRows({products}:{products:Product[]}){
 const {width,fontScale}=useWindowDimensions();
 const columns:1|2=width<340||fontScale>=1.35?1:2;
 return <View style={{gap:12}}>{pairProducts(products,columns).map(row=><View key={row.map(p=>p.id).join(':')} style={{flexDirection:'row',gap:12}}>{row.map(p=><View key={p.id} style={{flex:1,minWidth:0}}>{columns===2?<ProductCard product={p}/>:<ProductListRow product={p}/>}</View>)}{columns===2&&row.length===1&&<View style={{flex:1}}/>}</View>)}</View>;
}
export function WebsiteProductGroup({group}:{group:StoreGroup}){
 const {products}=useManila();
 const [selected,setSelected]=useState<string|null>(null);
 const config=storefrontGroups.find(g=>g.id===group)!;
 const categories=useMemo(()=>storefrontCategories(products,group),[products,group]);
 const category=categories.some(c=>c.key===selected)?selected:null;
 const all=useMemo(()=>storefrontFilter(products,group,null),[products,group]);
 const displayed=useMemo(()=>storefrontFilter(products,group,category),[products,group,category]);
 if(!all.length)return null;
 return <View style={s.section}>
  <StorefrontHeading title={config.title} description={config.description}/>
  <CategoryRail categories={categories} value={category} onChange={setSelected}/>
  <View style={s.rule}/>
  <ProductRows products={displayed}/>
 </View>;
}
export function WebsiteTasteJourney(){
 const {products}=useManila();
 const stories=storefrontTastes(products);
 if(!stories.length)return null;
 return <View style={s.journey}>
  <LinearGradient colors={['#F3E8FA','#FFF5DF']} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFill}/>
  <StorefrontHeading title="Hitta din filippinska favorit" description="Från den lila uben till krispig turon och friska tropiska smaker."/>
  {stories.map(({key,title,text,product})=><Pressable key={key} style={({pressed})=>[s.tasteCard,pressed&&{opacity:.74}]} accessibilityRole="button" accessibilityLabel={`${title}, ${product.name}`} onPress={()=>openProduct(product.id)}>
    <ProductPhoto product={product} style={s.tastePhoto}/>
    <View style={s.tasteCopy}><Text style={s.tasteTitle}>{title}</Text><Text style={s.tasteText}>{text}</Text><Text style={s.tasteProduct}>{product.name}</Text><View style={s.tastePriceRow}><Text style={s.tastePrice}>{formatPrice(product.priceIncludingVat)}</Text><Ionicons name="arrow-forward" size={17} color={tone.purple}/></View></View>
  </Pressable>)}
 </View>;
}
export function WebsiteStory(){
 const [expanded,setExpanded]=useState(false);
 return <View style={s.story}>
  <LinearGradient colors={['#FFFDF7','#FBF8FD']} style={StyleSheet.absoluteFill}/>
  <View style={s.storyBrand}><Image source={require('../../assets/manila-logo.png')} resizeMode="contain" style={{width:99,height:66}}/><Text style={s.storyEyebrow}>VÅR HISTORIA</Text></View>
  <Text style={s.storyTitle}>Manila Café – filippinska smaker i Göteborg</Text>
  <Text style={s.storyBody}>För oss handlar dessert om mer än bara något sött efter maten.</Text>
  <Text style={s.storyBody}>Manila Café skapades för att göra det enklare att upptäcka filippinska desserter och smaker här i Göteborg. Vi vill dela med oss av både klassiska favoriter och tropiska kombinationer som betyder mycket inom den filippinska matkulturen.</Text>
  {expanded&&<><Text style={s.storyBody}>Hos oss möter du smaker som mango, ube och kokos i desserter som Mango Float, Ube Cake, Fruit Cup och andra Filipino-favoriter. Desserterna kan beställas online för avhämtning eller leverans.</Text><Text style={s.storyBody}>Mat är en viktig del av gemenskapen i Filippinerna. Den delas med familj, vänner och gäster och blir en del av både vardag, firanden och minnen. Den känslan vill vi ta med oss till Manila Café.</Text><Text style={s.storyBody}>Oavsett om du redan älskar filippinska smaker eller letar efter en ny och annorlunda dessert att testa, vill vi ge dig möjlighet att upptäcka något nytt.</Text></>}
  <Pressable accessibilityRole="button" accessibilityState={{expanded}} style={s.discoverLink} onPress={()=>setExpanded(v=>!v)}><Text style={s.discoverCTA}>{expanded?'Visa mindre':'Läs vår historia'}</Text><Ionicons name={expanded?'chevron-up':'chevron-down'} size={18} color={tone.purple}/></Pressable>
  <View style={s.quote}><Text style={s.quoteText}>En liten smak av Filippinerna, mitt i Göteborg.</Text></View>
 </View>;
}
export function WebsiteFuture(){
 const {future,base}=useManila();
 if(!future?.length)return null;
 return <View style={s.section}><StorefrontHeading title="Vad vill du se härnäst?"/>
 {future.map(p=><View key={p.id} style={s.future}>{productImage(p.image,base)&&<Image source={{uri:productImage(p.image,base)}} style={s.futurePhoto}/>}<View style={{flex:1,gap:6}}><Text style={s.tasteTitle}>{p.name}</Text><Text numberOfLines={3} style={s.tasteText}>{p.description}</Text><Text style={s.tasteText}>{p.voteCount} röster</Text><Pressable accessibilityRole="button" style={s.discoverLink} onPress={()=>openWebsite()}><Text style={s.discoverCTA}>Rösta på hemsidan</Text><Ionicons name="open-outline" size={16} color={tone.purple}/></Pressable></View></View>)}
 </View>;
}
const s=StyleSheet.create({
 hero:{borderRadius:18,overflow:'hidden',backgroundColor:'#2B0F3E',minHeight:410},
 heroContent:{paddingHorizontal:17,paddingTop:66,paddingBottom:19,gap:13},
 heroEyebrow:{fontSize:10.5,fontWeight:'800',color:'#F2D49C',letterSpacing:1.05},
 heroTitle:{fontFamily:fonts.display,fontSize:32,lineHeight:39,letterSpacing:-.65,color:tone.white,maxWidth:440},
 heroIntro:{fontSize:13.5,lineHeight:20,color:'#F7EAF7'},
 deliveryOptions:{flexDirection:'row',gap:9},deliveryCard:{flex:1,minWidth:0,backgroundColor:'rgba(48,21,67,.86)',borderRadius:13,borderWidth:1,borderColor:'rgba(242,212,156,.45)',padding:11,gap:5},
 deliveryTitle:{fontSize:13.5,fontWeight:'700',color:tone.white},deliveryBody:{fontSize:11.5,lineHeight:16,color:'#F3EAF5'},deliveryTime:{fontSize:10.5,lineHeight:15,fontWeight:'600',color:'#F2D49C'},
 heroActions:{flexDirection:'row',gap:9},heroPrimary:{backgroundColor:tone.white,flex:1.05,minHeight:48,paddingHorizontal:12,paddingVertical:10,borderRadius:25,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:6},
 heroSecondary:{backgroundColor:'#4D286F80',borderWidth:1,borderColor:'#FFFFFF88',flex:1,minHeight:48,borderRadius:25,paddingHorizontal:10,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:6},
 heroButtonText:{fontSize:12.5,fontWeight:'700',color:'#55356C',flexShrink:1},
 jump:{backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border,borderRadius:30,minHeight:41,paddingHorizontal:12,paddingVertical:9,flexDirection:'row',alignItems:'center',gap:5},jumpHighlight:{backgroundColor:tone.soft,borderColor:tone.purple},jumpLabel:{fontSize:12.5,fontWeight:'600',color:'#53267D'},
 discover:{gap:10},discoverCard:{borderWidth:1,borderRadius:16,padding:15,gap:7,borderColor:'#E8DFEB'},business:{backgroundColor:'#FAF3E6'},loyalty:{backgroundColor:'#F4EBFC',borderColor:'#E4D4F1'},discoverTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},discoverTitle:{fontFamily:fonts.display,fontSize:21,color:'#39264C',flexShrink:1},discoverCopy:{fontSize:13,lineHeight:19,color:'#5B4B66'},discoverStatus:{fontSize:11.5,fontWeight:'600',color:'#694187'},discoverLink:{flexDirection:'row',alignItems:'center',gap:5,minHeight:30},discoverCTA:{fontSize:12.5,fontWeight:'700',color:'#65338B',flexShrink:1},seeAll:{fontSize:12.5,fontWeight:'700',color:tone.purple},
 section:{gap:13},sectionHeadRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:9},description:{fontSize:13.5,lineHeight:20,color:'#5F4B70'},rule:{height:StyleSheet.hairlineWidth,backgroundColor:tone.border},
 journey:{borderRadius:20,overflow:'hidden',borderWidth:1,borderColor:tone.border,padding:15,gap:13,backgroundColor:tone.soft},tasteCard:{backgroundColor:tone.surface,borderRadius:14,overflow:'hidden',borderWidth:1,borderColor:tone.border,flexDirection:'row'},tastePhoto:{width:108,height:138,alignSelf:'center'},tasteCopy:{flex:1,minWidth:0,padding:11,gap:5},tasteTitle:{fontWeight:'700',fontSize:14.5,lineHeight:19,color:tone.plum},tasteText:{fontSize:12,lineHeight:17,color:'#5F4B70'},tasteProduct:{fontSize:12,fontWeight:'600',color:tone.plum},tastePriceRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:5},tastePrice:{fontSize:15,fontWeight:'700',color:'#53267D'},
 story:{borderRadius:20,overflow:'hidden',borderWidth:1,borderColor:tone.border,padding:19,gap:13,backgroundColor:tone.cream},storyBrand:{alignItems:'center',gap:6},storyEyebrow:{fontSize:11,fontWeight:'800',letterSpacing:1.4,color:tone.purple},storyTitle:{fontFamily:fonts.display,fontSize:26,lineHeight:34,color:tone.plum,letterSpacing:-.4},storyBody:{fontSize:14,lineHeight:22,color:tone.dim},quote:{borderLeftWidth:3,borderColor:tone.purple,paddingLeft:14,marginVertical:6},quoteText:{fontFamily:fonts.display,fontSize:17,lineHeight:24,color:tone.purple},
 future:{flexDirection:'row',gap:12,padding:12,borderRadius:15,borderWidth:1,borderColor:tone.border,backgroundColor:tone.surface},futurePhoto:{width:98,height:114,borderRadius:9}
});
