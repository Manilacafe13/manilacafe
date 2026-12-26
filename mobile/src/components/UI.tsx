import {useState,type ReactNode} from 'react';
import {ActivityIndicator,Image,Pressable,StyleSheet,Text,View,type ImageStyle,type StyleProp,type ViewStyle} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {router} from 'expo-router';
import {tone} from '../theme';
import {formatPrice,productImage,type Product} from '../catalog';
import {useManila} from '../ManilaContext';
import {MAX_QUANTITY,quantityOf} from '../cart';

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
  return <View style={s.header}>
    <Image source={require('../../assets/manila-logo.png')} resizeMode="contain" style={s.logo} accessibilityLabel="Manila Café"/>
    <View style={s.location}><Ionicons name="location-outline" color={tone.purple} size={19}/><Text style={s.locationText}>Göteborg</Text></View>
  </View>;
}
export function TestNotice() {
  const {demo}=useManila();
  return <View style={s.notice}><Ionicons name="information-circle-outline" color={tone.purple} size={18}/><Text style={s.noticeText}>{demo?'Testmeny · exempelpriser och kategoribilder':'Testversion · ingen beställning skickas'}</Text></View>;
}
export function Button({label,onPress,disabled=false,secondary=false,icon,style}:{label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean;icon?:React.ComponentProps<typeof Ionicons>['name'];style?:StyleProp<ViewStyle>}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[s.button,secondary&&s.buttonSecondary,disabled&&s.disabled,pressed&&s.pressed,style]}>
    <Text style={[s.buttonLabel,secondary&&{color:tone.purple}]}>{label}</Text>{icon&&<Ionicons name={icon} size={19} color={secondary?tone.purple:tone.white}/>}
  </Pressable>;
}
export function ProductPhoto({product,style}:{product:Product;style:StyleProp<ImageStyle>}) {
  const {base,demo}=useManila();
  const uri=productImage(product.image,base);
  const source=demo?assets[product.id]:uri?{uri}:undefined;
  const photoKey=demo?product.id:uri??product.id;
  const [failedFor,setFailedFor]=useState<string|null>(null);
  if(!source||failedFor===photoKey)return <View style={[style as StyleProp<ViewStyle>,s.photoFallback]}><Ionicons name="image-outline" size={28} color={tone.purple}/></View>;
  return <Image source={source} style={style} resizeMode="cover" onError={()=>setFailedFor(photoKey)} accessibilityLabel={product.name}/>;
}
export function openProduct(id:string) {router.push({pathname:'/product/[id]',params:{id}});}
export function ProductCard({product}:{product:Product}) {
  const {quantities,change,loading,error}=useManila();
  const qty=quantityOf(quantities,product.id);
  const disabled=product.unavailable||loading||!!error||qty>=MAX_QUANTITY;
  return <View style={s.card}>
    <Pressable onPress={()=>openProduct(product.id)} accessibilityRole="button" accessibilityLabel={`${product.name}, ${formatPrice(product.priceIncludingVat)}. Visa produkt.`} style={({pressed})=>pressed&&s.pressed}>
      <ProductPhoto product={product} style={s.cardPhoto}/>
      <View style={s.cardInfo}>
        <Text style={s.category} numberOfLines={1}>{product.category}</Text>
        <Text style={s.productName} numberOfLines={2}>{product.name}</Text>
        {product.unavailable&&<Text style={s.unavailable}>Inte tillgänglig</Text>}
      </View>
    </Pressable>
    <View style={s.cardBottom}>
      <Text style={s.price}>{formatPrice(product.priceIncludingVat)}</Text>
      <Pressable onPress={()=>change(product.id,1)} disabled={disabled} accessibilityRole="button" accessibilityLabel={`Lägg ${product.name} i testvarukorgen`} accessibilityState={{disabled}} style={({pressed})=>[s.add,disabled&&s.disabled,pressed&&s.pressed]}>
        <Ionicons name="add" size={23} color={tone.white}/>
        {qty>0&&<View style={s.countBadge}><Text style={s.countText}>{qty}</Text></View>}
      </Pressable>
    </View>
  </View>;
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
  header:{height:68,paddingHorizontal:20,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:tone.surface,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:tone.border},
  logo:{width:91,height:60},
  location:{flexDirection:'row',alignItems:'center',gap:4},locationText:{fontSize:14,fontWeight:'600',color:tone.plum},
  notice:{backgroundColor:tone.soft,borderRadius:12,flexDirection:'row',alignItems:'center',gap:8,padding:12},
  noticeText:{color:tone.plum,fontSize:12,flex:1,lineHeight:17},
  button:{backgroundColor:tone.purple,borderRadius:14,minHeight:50,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,paddingHorizontal:17,paddingVertical:13},
  buttonSecondary:{backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border},
  buttonLabel:{fontSize:15,fontWeight:'700',color:tone.white,textAlign:'center'},
  disabled:{opacity:.4},pressed:{opacity:.7},
  photoFallback:{backgroundColor:tone.soft,alignItems:'center',justifyContent:'center'},
  card:{flex:1,backgroundColor:tone.surface,borderRadius:18,overflow:'hidden',borderWidth:1,borderColor:tone.border},
  cardPhoto:{height:143,width:'100%',backgroundColor:tone.soft},
  cardInfo:{paddingHorizontal:12,paddingTop:10,minHeight:72,gap:3},
  category:{color:tone.dim,fontSize:12,fontWeight:'500'},productName:{color:tone.plum,fontSize:16,fontWeight:'700',lineHeight:21},
  price:{color:tone.plum,fontWeight:'800',fontSize:16,flexShrink:1},
  unavailable:{color:tone.rose,fontWeight:'600',fontSize:12},
  cardBottom:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:12,gap:5,marginTop:'auto'},
  add:{width:40,height:40,backgroundColor:tone.purple,borderRadius:20,alignItems:'center',justifyContent:'center'},
  countBadge:{position:'absolute',top:-5,right:-4,minWidth:16,height:16,borderRadius:8,backgroundColor:tone.plum,alignItems:'center',justifyContent:'center',paddingHorizontal:3},
  countText:{fontSize:10,fontWeight:'700',color:tone.white},
  feedback:{gap:14,alignItems:'center',padding:24},feedbackText:{color:tone.dim,fontSize:15,textAlign:'center',lineHeight:22},
  stepper:{flexDirection:'row',alignItems:'center',borderRadius:14,borderWidth:1,borderColor:tone.border,backgroundColor:tone.surface},
  step:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  stepValue:{fontSize:16,fontWeight:'700',color:tone.plum,minWidth:28,textAlign:'center'},
});
