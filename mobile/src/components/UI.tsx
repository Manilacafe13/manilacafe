import {useMobileOrder} from '../MobileOrderContext';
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
import {CHANNEL} from '../release';
import {WEBSITE,type Bundle} from '../experience';
import {categoryLabel} from '../menuPresentation';
import * as Haptics from 'expo-haptics';

const assets:Record<string,number> = {
  'demo-sago':require('../../assets/menu_17.png'),
  'demo-ube':require('../../assets/menu_8.png'),
  'demo-pancit':require('../../assets/menu_14.png'),
  'demo-float':require('../../assets/menu_2.png'),
};
export function Page({children}:{children:ReactNode}) {
  return <SafeAreaView edges={['top','left','right']} style={s.safeChrome}><View style={s.page}>{children}</View></SafeAreaView>;
}
export function BrandHeader() {
  const {capacity,demo}=useManila();
  const open=capacity?isBusinessOpen(new Date(),capacity.closures):null;
  return <View style={s.header}>
    <Pressable style={s.brand} onPress={()=>router.navigate('/')} accessibilityRole="button" accessibilityLabel="Manila Café, startsidan">
      <View style={s.logoWrap}><Image source={require('../../assets/manila-logo.png')} resizeMode="contain" style={s.logo} accessibilityLabel="Manila Café"/></View>
      <View style={{gap:2,flexShrink:1}}><Text style={s.wordmark} numberOfLines={1}>Manila Café</Text>{CHANNEL!=='production'&&<Text style={s.previewLabel}>{demo?'Testmeny':CHANNEL==='preview'?'Testmiljö':'Förhandsvisning'}</Text>}</View>
    </Pressable>
    <Pressable style={s.location} onPress={()=>openWebsite('/leverans')} accessibilityRole="button" accessibilityLabel="Göteborg, leveransinformation">
      <Ionicons name="location-outline" color={tone.chromeActive} size={19}/>
      <View style={{gap:2}}><Text style={s.locationText}>Göteborg</Text>{open!==null&&<View style={{flexDirection:'row',alignItems:'center',gap:4}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:open?'#A6F0B7':tone.chromeMuted}}/><Text style={{fontSize:10,color:open?'#D1FADB':tone.chromeMuted}}>{open?'Öppet nu':'Stängt nu'}</Text></View>}</View>
    </Pressable>
  </View>;
}
export function TestNotice() {
  const {demo}=useManila();
  const {enabled}=useMobileOrder();if(enabled&&CHANNEL!=='preview')return null;
  return <View style={s.notice}><Ionicons name="information-circle-outline" color={tone.purple} size={18}/><Text style={s.noticeText}>{demo?'Testmeny · exempelpriser och kategoribilder':CHANNEL==='preview'?'Testmiljö · inga riktiga betalningar':CHANNEL==='production'?'Beställning tillfälligt otillgänglig':'Förhandsversion · riktig meny, testköp'}</Text></View>;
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
const tactile=()=>{void Haptics.selectionAsync().catch(()=>{});};
export function FavoriteButton({product}:{product:Product}) {
  const {favoriteIds,favoriteReady,toggleFavorite}=useManila();
  const saved=favoriteIds.includes(product.id);
  return <Pressable disabled={!favoriteReady} accessibilityRole="button" accessibilityLabel={saved?'Ta bort från favoriter':'Spara som favorit'} accessibilityState={{selected:saved,disabled:!favoriteReady}} onPress={()=>{toggleFavorite(product.id);tactile();}} style={s.heart}><Ionicons name={saved?'heart':'heart-outline'} color={tone.purple} size={22}/></Pressable>;
}
export function BundleCard({bundle}:{bundle:Bundle}){
 const {addPackage,loading,error}=useManila();
 return <View style={s.bundle}>
   <Text style={s.bundleTitle}>{bundle.title}</Text>
   <Text style={s.muted}>{bundle.description}</Text>
   <View style={s.bundleItemsList}>{bundle.products.map(p=><Pressable key={p.id} style={s.bundleItem} onPress={()=>openProduct(p.id)} accessibilityRole="button" accessibilityLabel={`Visa ${p.name}`}><ProductPhoto product={p} style={s.bundleThumb}/><Text style={s.bundleItemText}>{p.name}</Text></Pressable>)}</View>
   <View style={s.bundleBottom}><View style={{gap:3}}><Text style={s.bundlePrice}>{formatPrice(bundle.totalOre/100)}</Text><Text style={s.vatLabel}>inkl. moms</Text></View><Button label="Lägg till paket" icon="add" style={{minHeight:44,paddingHorizontal:12}} disabled={!bundle.canAdd||loading||!!error} onPress={()=>{addPackage(bundle.key);tactile();}}/></View>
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
 return <Pressable onPress={()=>{change(product.id,1);tactile();}} disabled={disabled} accessibilityRole="button" accessibilityLabel={`Lägg ${product.name} i testvarukorgen`} accessibilityState={{disabled}} style={({pressed})=>[s.add,disabled&&s.disabled,pressed&&s.pressed]}>
   <Ionicons name="add" size={23} color={tone.white}/>
   {qty>0&&<View style={s.countBadge}><Text style={s.countText}>{qty}</Text></View>}
 </Pressable>;
}
function PhotoQuantity({product}:{product:Product}){
 const {quantities,change,loading,error}=useManila();
 const qty=quantityOf(quantities,product.id);
 const disabled=loading||!!error||product.unavailable;
 if(!qty)return <Pressable onPress={()=>{change(product.id,1);tactile();}} disabled={disabled} accessibilityRole="button" accessibilityLabel={`Lägg ${product.name} i testvarukorgen`} accessibilityState={{disabled}} style={({pressed})=>[s.photoAdd,disabled&&s.disabled,pressed&&s.pressed]}><Ionicons name="add" color={tone.purple} size={26}/></Pressable>;
 return <View style={s.photoStepper}>
   <Pressable onPress={()=>{change(product.id,-1);tactile();}} disabled={loading||!!error} accessibilityRole="button" accessibilityLabel={`Minska antal ${product.name}`} style={s.photoStep}><Ionicons name="remove" color={tone.purple} size={20}/></Pressable>
   <Text style={s.photoQty}>{qty}</Text>
   <Pressable onPress={()=>{change(product.id,1);tactile();}} disabled={disabled||qty>=MAX_QUANTITY} accessibilityRole="button" accessibilityLabel={`Öka antal ${product.name}`} accessibilityState={{disabled:disabled||qty>=MAX_QUANTITY}} style={[s.photoStep,(disabled||qty>=MAX_QUANTITY)&&s.disabled]}><Ionicons name="add" color={tone.purple} size={20}/></Pressable>
 </View>;
}
export function ProductCard({product}:{product:Product}) {
 const {quantities}=useManila();
 const qty=quantityOf(quantities,product.id);
 return <View style={s.card}>
   <View style={s.photoWrap}>
     <Pressable onPress={()=>openProduct(product.id)} accessibilityRole="button" accessibilityLabel={`Visa ${product.name}`} style={({pressed})=>pressed&&s.pressed}><ProductPhoto product={product} style={s.cardPhoto}/></Pressable>
     <View style={s.stickerOverlay}><Sticker product={product}/></View>
     <View style={s.favoriteOverlay}><FavoriteButton product={product}/></View>
     <View style={s.photoAction}><PhotoQuantity product={product}/></View>
   </View>
   <Pressable onPress={()=>openProduct(product.id)} accessibilityRole="button" accessibilityLabel={`${product.name}, ${formatPrice(product.priceIncludingVat)}. Mer om produkten.`} style={({pressed})=>[s.cardInfo,pressed&&s.pressed]}>
     <Text style={s.cardCategory} numberOfLines={1}>{product.category}</Text>
     <Text style={s.productName} numberOfLines={2}>{product.name}</Text>
     {!!product.description&&<Text style={s.cardDescription} numberOfLines={2}>{product.description}</Text>}
     <StockLabel product={product}/>
     <View style={s.cardBottom}><View style={{gap:2,flex:1,minWidth:0}}><Text style={s.price}>{formatPrice(product.priceIncludingVat)}</Text><Text style={s.vatLabel}>inkl. moms</Text></View><Ionicons name="chevron-forward" size={17} color={tone.purple}/></View>
     {qty>0&&<Text style={s.inCart}>{qty} i varukorgen</Text>}
   </Pressable>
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
  page:{flex:1,backgroundColor:tone.background},safeChrome:{flex:1,backgroundColor:tone.chrome},
  header:{minHeight:66,paddingHorizontal:17,paddingVertical:7,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,backgroundColor:tone.chrome,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#8A5DB5'},
  brand:{flex:1,flexDirection:'row',alignItems:'center',gap:5},
  logoWrap:{backgroundColor:tone.chromeMuted,borderRadius:12,padding:3},logo:{width:46,height:36},wordmark:{fontFamily:fonts.display,fontSize:19,letterSpacing:-.65,color:tone.chromeText},previewLabel:{fontSize:10,color:tone.chromeMuted},
  location:{flexDirection:'row',alignItems:'center',gap:4},locationText:{fontSize:12,fontWeight:'600',color:tone.chromeText},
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
  stickerOverlay:{position:'absolute',top:9,left:8,maxWidth:'68%'},
  bundle:{flex:1,borderRadius:15,backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border,padding:14,gap:10},
  bundleTitle:{fontSize:19,fontWeight:'700',color:tone.plum},bundlePrice:{fontSize:20,fontWeight:'700',color:'#53267D'},
  bundleItemsList:{gap:8},bundleItem:{flexDirection:'row',alignItems:'center',gap:9},bundleThumb:{width:46,height:46,borderRadius:8},bundleItemText:{flex:1,minWidth:0,fontSize:13,fontWeight:'500',color:tone.plum},bundleBottom:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,marginTop:'auto',paddingTop:4,flexWrap:'wrap'},
  muted:{fontSize:12.5,lineHeight:18,color:tone.dim},
  card:{flex:1,backgroundColor:tone.surface,borderRadius:15,overflow:'hidden',borderWidth:1,borderColor:'#E8DFEB'},
  photoWrap:{backgroundColor:tone.soft,overflow:'hidden'},
  cardPhoto:{width:'100%',aspectRatio:1,backgroundColor:tone.soft},
  cardInfo:{flex:1,paddingHorizontal:11,paddingVertical:11,gap:5},
  cardCategory:{color:tone.purple,fontSize:9.5,lineHeight:13,fontWeight:'700',letterSpacing:.45,textTransform:'uppercase'},cardDescription:{color:'#676767',fontSize:11.5,lineHeight:16},vatLabel:{fontSize:10,lineHeight:13,color:tone.dim},inCart:{fontSize:10.5,fontWeight:'600',color:tone.purple},
  category:{color:tone.dim,fontSize:10.5,fontWeight:'500'},productName:{color:'#262626',fontSize:14.5,fontWeight:'600',lineHeight:20},
  price:{color:tone.purple,fontWeight:'700',fontSize:18,flexShrink:1},
  unavailable:{color:tone.rose,fontWeight:'600',fontSize:11,lineHeight:15},
  cardBottom:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:8,gap:5,marginTop:'auto'},
  photoAction:{position:'absolute',bottom:8,right:8},photoAdd:{backgroundColor:tone.surface,width:43,height:43,borderRadius:22,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:tone.border},photoStepper:{backgroundColor:tone.surface,borderRadius:24,flexDirection:'row',alignItems:'center',gap:3,padding:3,borderWidth:1,borderColor:tone.border},photoStep:{width:32,height:37,borderRadius:18,alignItems:'center',justifyContent:'center',backgroundColor:tone.soft},photoQty:{minWidth:19,textAlign:'center',fontSize:13,fontWeight:'700',color:tone.plum},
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
