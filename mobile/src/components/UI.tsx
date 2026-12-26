import {useState,type ReactNode} from 'react';
import {ActivityIndicator,Alert,Image,Linking,Pressable,StyleSheet,View,type ImageStyle,type StyleProp,type ViewStyle} from 'react-native';
import {Text} from './Typography';
import {SafeAreaView} from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router} from 'expo-router';
import {fonts,tone} from '../theme';
import {formatPrice,productImage,type Product} from '../catalog';
import {useManila} from '../ManilaContext';
import {MAX_QUANTITY,quantityOf} from '../cart';
import {isBusinessOpen} from '../availability';
import {WEBSITE,type Bundle} from '../experience';
import {categoryLabel} from '../menuPresentation';

const assets:Record<string,number> = {
  'demo-sago':require('../../assets/menu_17.png'),
  'demo-ube':require('../../assets/menu_8.png'),
  'demo-pancit':require('../../assets/menu_14.png'),
  'demo-float':require('../../assets/menu_2.png'),
};
export function Page({children}:{children:ReactNode}) {
  return <SafeAreaView edges={['top','left','right']} style={s.page}>{children}</SafeAreaView>;
}
export function BrandHeader() {
  const {capacity,demo}=useManila();
  const open=capacity?isBusinessOpen(new Date(),capacity.closures):null;
  return <View style={s.header}>
    <Pressable style={s.brand} onPress={()=>router.navigate('/')} accessibilityRole="button" accessibilityLabel="Manila Café, startsidan">
      <Image source={require('../../assets/manila-logo.png')} resizeMode="contain" style={s.logo} accessibilityLabel="Manila Café"/>
      <View style={{gap:2,flexShrink:1}}><Text style={s.wordmark} numberOfLines={1}>Manila Café</Text><Text style={s.previewLabel}>{demo?'Testmeny':'Förhandsvisning'}</Text></View>
    </Pressable>
    <Pressable style={s.location} onPress={()=>openWebsite('/leverans')} accessibilityRole="button" accessibilityLabel="Göteborg, leveransinformation">
      <Ionicons name="location-outline" color={tone.purple} size={19}/>
      <View style={{gap:2}}><Text style={s.locationText}>Göteborg</Text>{open!==null&&<View style={{flexDirection:'row',alignItems:'center',gap:4}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:open?tone.green:tone.dim}}/><Text style={{fontSize:10,color:open?tone.green:tone.dim}}>{open?'Öppet nu':'Stängt nu'}</Text></View>}</View>
    </Pressable>
  </View>;
}
export function TestNotice() {
  const {demo}=useManila();
  return <View style={s.notice}><Ionicons name="information-circle-outline" color={tone.purple} size={18}/><Text style={s.noticeText}>{demo?'Testmeny · exempelpriser och kategoribilder':'Förhandsversion · riktig meny, testköp'}</Text></View>;
}
export function Button({label,onPress,disabled=false,secondary=false,icon,style}:{label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean;icon?:React.ComponentProps<typeof Ionicons>['name'];style?:StyleProp<ViewStyle>}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[s.button,secondary&&s.buttonSecondary,disabled&&s.disabled,pressed&&s.pressed,style]}>
    <Text style={[s.buttonLabel,secondary&&{color:tone.purple}]}>{label}</Text>{icon&&<Ionicons name={icon} size={19} color={secondary?tone.purple:tone.white}/>}
  </Pressable>;
}
export function ProductPhoto({product,style,image}:{product:Product;style:StyleProp<ImageStyle>;image?:string}) {
  const {base,demo}=useManila();
  const uri=productImage(image??product.image,base);
  const source=demo?assets[product.id]:uri?{uri}:undefined;
  const photoKey=demo?product.id:uri??product.id;
  const [failedFor,setFailedFor]=useState<string|null>(null);
  if(!source||failedFor===photoKey)return <View style={[style as StyleProp<ViewStyle>,s.photoFallback]}><Ionicons name="image-outline" size={28} color={tone.purple}/></View>;
  return <Image source={source} style={style} resizeMode="cover" onError={()=>setFailedFor(photoKey)} accessibilityLabel={product.name}/>;
}
export function openWebsite(path='/'){void Linking.openURL(WEBSITE+path).catch(()=>Alert.alert('Kunde inte öppna hemsidan','Besök manilacafe.se i webbläsaren.'));}
export function FavoriteButton({product}:{product:Product}) {
  const {favoriteIds,favoriteReady,toggleFavorite}=useManila();
  const saved=favoriteIds.includes(product.id);
  return <Pressable disabled={!favoriteReady} accessibilityRole="button" accessibilityLabel={saved?'Ta bort från favoriter':'Spara som favorit'} accessibilityState={{selected:saved,disabled:!favoriteReady}} onPress={()=>toggleFavorite(product.id)} style={s.heart}><Ionicons name={saved?'heart':'heart-outline'} color={tone.purple} size={22}/></Pressable>;
}
export function BundleCard({bundle}:{bundle:Bundle}){
  const {addPackage,loading,error}=useManila();
  return <View style={s.bundle}>
    <View style={s.bundlePhotos}>{bundle.products.map(p=><Pressable key={p.id} style={{flex:1,minWidth:0}} onPress={()=>openProduct(p.id)} accessibilityRole="button" accessibilityLabel={p.name}><ProductPhoto product={p} style={s.bundlePhoto}/></Pressable>)}</View>
    <View style={s.bundleCopy}><View style={s.bundleTitleRow}><Text style={s.bundleTitle}>{bundle.title}</Text><Text style={s.bundlePrice}>{formatPrice(bundle.totalOre/100)}</Text></View>
      <Text style={s.muted}>{bundle.description}</Text>
      <Text style={s.bundleItems}>{bundle.products.map(p=>p.name).join(' · ')}</Text>
      <Button label="Lägg till paket" icon="add" disabled={!bundle.canAdd||loading||!!error} onPress={()=>addPackage(bundle.key)}/>
    </View>
  </View>;
}
export function openProduct(id:string) {router.push({pathname:'/product/[id]',params:{id}});}
function StockLabel({product}:{product:Product}){
 return product.unavailable?<Text style={s.unavailable}>Inte tillgänglig</Text>:product.sameDayStock===0?<Text style={s.unavailable}>Slutsåld idag</Text>:null;
}
function Sticker({product}:{product:Product}){
 const st=product.stickers?.[0];
 return st?<View style={[s.sticker,{backgroundColor:st.background??tone.soft}]}><Text numberOfLines={1} style={{fontSize:10,fontWeight:'700',color:st.color??tone.plum}}>{st.label}</Text></View>:null;
}
function AddButton({product}:{product:Product}){
 const {quantities,change,loading,error}=useManila();
 const qty=quantityOf(quantities,product.id);
 const disabled=product.unavailable||loading||!!error||qty>=MAX_QUANTITY;
 return <Pressable onPress={()=>change(product.id,1)} disabled={disabled} accessibilityRole="button" accessibilityLabel={`Lägg ${product.name} i testvarukorgen`} accessibilityState={{disabled}} style={({pressed})=>[s.add,disabled&&s.disabled,pressed&&s.pressed]}>
   <Ionicons name="add" size={23} color={tone.white}/>
   {qty>0&&<View style={s.countBadge}><Text style={s.countText}>{qty}</Text></View>}
 </Pressable>;
}
export function ProductCard({product}:{product:Product}) {
 return <View style={s.card}>
   <Pressable onPress={()=>openProduct(product.id)} accessibilityRole="button" accessibilityLabel={`${product.name}, ${formatPrice(product.priceIncludingVat)}. Visa produkt.`} style={({pressed})=>pressed&&s.pressed}>
     <View style={s.photoWrap}><ProductPhoto product={product} style={s.cardPhoto}/><View style={s.stickerOverlay}><Sticker product={product}/></View></View>
     <View style={s.cardInfo}>
       <Text style={s.category} numberOfLines={1}>{categoryLabel(product.category)}</Text>
       <Text style={s.productName} numberOfLines={2}>{product.name}</Text>
       <StockLabel product={product}/>
     </View>
   </Pressable>
   <View style={s.favoriteOverlay}><FavoriteButton product={product}/></View>
   <View style={s.cardBottom}><Text style={s.price}>{formatPrice(product.priceIncludingVat)}</Text><AddButton product={product}/></View>
 </View>;
}
export function ProductListRow({product}:{product:Product}){
 return <View style={s.listRow}>
   <Pressable style={s.listPhotoWrap} onPress={()=>openProduct(product.id)} accessibilityRole="button" accessibilityLabel={`Visa ${product.name}`}><ProductPhoto product={product} style={s.listPhoto}/></Pressable>
   <View style={s.listInfo}>
     <Pressable style={{gap:5}} onPress={()=>openProduct(product.id)} accessibilityRole="button" accessibilityLabel={`Visa ${product.name}`}>
       <Text style={s.category}>{categoryLabel(product.category)}</Text>
       <Text style={s.productName}>{product.name}</Text>
       {!!product.description&&<Text numberOfLines={2} style={s.muted}>{product.description}</Text>}
       {!!product.stickers?.length&&<View style={{alignSelf:'flex-start'}}><Sticker product={product}/></View>}
       <StockLabel product={product}/>
     </Pressable>
     <View style={s.listActions}><Text style={[s.price,{flex:1}]}>{formatPrice(product.priceIncludingVat)}</Text><FavoriteButton product={product}/><AddButton product={product}/></View>
   </View>
 </View>;
}
export function CartShortcut(){
 const {count,totalOre,loading,error}=useManila();
 if(!count||loading||error)return null;
 return <View style={s.cartShortcutWrap}><Pressable style={({pressed})=>[s.cartShortcut,pressed&&s.pressed]} accessibilityRole="button" accessibilityLabel={`Visa testvarukorg, ${count} artiklar, ${formatPrice(totalOre/100)}`} onPress={()=>router.navigate('/cart')}>
   <View style={s.cartShortcutCount}><Ionicons name="bag-handle-outline" size={21} color={tone.white}/><Text style={s.cartShortcutText}>{count}</Text></View><Text style={[s.cartShortcutText,{flex:1}]}>Visa varukorg</Text><Text style={s.cartShortcutText}>{formatPrice(totalOre/100)}</Text><Ionicons name="chevron-forward" size={18} color={tone.white}/>
 </Pressable></View>;
}
export function CatalogFeedback({emptyText='Inga produkter hittades.'}:{emptyText?:string}) {
  const {loading,error,base,refresh}=useManila();
  return <View style={s.feedback}>
    {loading?<ActivityIndicator size="large" color={tone.purple} accessibilityLabel="Hämtar menyn"/>:
    <><Text style={s.feedbackText}>{error||emptyText}</Text>{error&&base&&<Button label="Försök igen" onPress={()=>void refresh()}/>}</>}
  </View>;
}
export function QuantityControl({quantity,onMinus,onPlus,plusDisabled=false,label}:{quantity:number;onMinus:()=>void;onPlus:()=>void;plusDisabled?:boolean;label:string}) {
  return <View style={s.stepper}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Minska antal ${label}`} style={s.step} onPress={onMinus}><Ionicons name="remove" size={22} color={tone.purple}/></Pressable>
    <Text style={s.stepValue} accessibilityLabel={`Antal ${quantity}`}>{quantity}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`Öka antal ${label}`} accessibilityState={{disabled:plusDisabled}} disabled={plusDisabled} style={[s.step,plusDisabled&&s.disabled]} onPress={onPlus}><Ionicons name="add" size={22} color={tone.purple}/></Pressable>
  </View>;
}

const s=StyleSheet.create({
  page:{flex:1,backgroundColor:tone.background},
  header:{minHeight:66,paddingHorizontal:17,paddingVertical:7,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,backgroundColor:tone.surface,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:tone.border},
  brand:{flex:1,flexDirection:'row',alignItems:'center',gap:5},
  logo:{width:58,height:43},wordmark:{fontFamily:fonts.display,fontSize:19,letterSpacing:-.65,color:tone.plum},previewLabel:{fontSize:10,color:tone.dim},
  location:{flexDirection:'row',alignItems:'center',gap:4},locationText:{fontSize:12,fontWeight:'600',color:tone.plum},
  notice:{backgroundColor:tone.soft,borderRadius:13,flexDirection:'row',alignItems:'center',gap:8,padding:12},
  noticeText:{color:tone.plum,fontSize:12,flex:1,lineHeight:17},
  button:{backgroundColor:tone.purple,borderRadius:15,minHeight:49,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,paddingHorizontal:16,paddingVertical:12},
  buttonSecondary:{backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border},
  buttonLabel:{fontSize:14,fontWeight:'700',color:tone.white,textAlign:'center',flexShrink:1},
  disabled:{opacity:.4},pressed:{opacity:.72},
  photoFallback:{backgroundColor:tone.soft,alignItems:'center',justifyContent:'center'},
  heart:{width:40,height:40,backgroundColor:tone.surface,borderRadius:20,alignItems:'center',justifyContent:'center',borderWidth:StyleSheet.hairlineWidth,borderColor:tone.border},
  favoriteOverlay:{position:'absolute',top:7,right:7},
  sticker:{alignSelf:'flex-start',paddingHorizontal:8,paddingVertical:5,borderRadius:7},
  stickerOverlay:{position:'absolute',bottom:8,left:8,maxWidth:'82%'},
  bundle:{borderRadius:21,overflow:'hidden',backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border},
  bundlePhotos:{flexDirection:'row',gap:2},bundlePhoto:{width:'100%',height:143},
  bundleCopy:{padding:16,gap:9},bundleTitleRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},bundleTitle:{fontFamily:fonts.display,fontSize:23,color:tone.plum,flexShrink:1},bundlePrice:{fontSize:19,fontWeight:'800',color:tone.plum},
  bundleItems:{fontSize:12,fontWeight:'500',lineHeight:18,color:tone.purple,paddingBottom:3},
  muted:{fontSize:12.5,lineHeight:18,color:tone.dim},
  card:{flex:1,backgroundColor:tone.surface,borderRadius:19,overflow:'hidden',borderWidth:1,borderColor:tone.border},
  photoWrap:{backgroundColor:tone.soft,overflow:'hidden'},
  cardPhoto:{width:'100%',aspectRatio:1.04,backgroundColor:tone.soft},
  cardInfo:{paddingHorizontal:12,paddingTop:11,minHeight:64,gap:4},
  category:{color:tone.dim,fontSize:10.5,fontWeight:'500'},productName:{color:tone.plum,fontSize:14.5,fontWeight:'700',lineHeight:20},
  price:{color:tone.plum,fontWeight:'800',fontSize:17,flexShrink:1},
  unavailable:{color:tone.rose,fontWeight:'600',fontSize:11,lineHeight:15},
  cardBottom:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:12,paddingTop:5,paddingBottom:12,gap:5,marginTop:'auto'},
  add:{width:40,height:40,backgroundColor:tone.purple,borderRadius:14,alignItems:'center',justifyContent:'center'},
  countBadge:{position:'absolute',top:-5,right:-4,minWidth:19,height:19,borderRadius:10,backgroundColor:tone.plum,alignItems:'center',justifyContent:'center',paddingHorizontal:3,borderWidth:1,borderColor:tone.surface},
  countText:{fontSize:10,fontWeight:'700',color:tone.white},
  listRow:{backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border,borderRadius:18,padding:10,flexDirection:'row',gap:12},
  listPhotoWrap:{width:'34%',maxWidth:160},listPhoto:{width:'100%',aspectRatio:.9,borderRadius:12},
  listInfo:{flex:1,minWidth:0,gap:8,justifyContent:'space-between'},listActions:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},
  cartShortcutWrap:{paddingHorizontal:16,paddingVertical:9,width:'100%',maxWidth:680,alignSelf:'center',backgroundColor:tone.background,borderTopWidth:StyleSheet.hairlineWidth,borderColor:tone.border},
  cartShortcut:{backgroundColor:tone.plum,borderRadius:17,paddingHorizontal:14,paddingVertical:12,flexDirection:'row',gap:10,alignItems:'center',minHeight:50},cartShortcutCount:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:tone.purple,paddingHorizontal:8,paddingVertical:5,borderRadius:10},cartShortcutText:{color:tone.white,fontSize:13,fontWeight:'700'},
  feedback:{gap:14,alignItems:'center',padding:24},feedbackText:{color:tone.dim,fontSize:15,textAlign:'center',lineHeight:22},
  stepper:{flexDirection:'row',alignItems:'center',borderRadius:15,borderWidth:1,borderColor:tone.border,backgroundColor:tone.surface},
  step:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  stepValue:{fontSize:16,fontWeight:'700',color:tone.plum,minWidth:28,textAlign:'center'},
});
