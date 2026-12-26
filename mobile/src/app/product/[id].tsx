import {useState} from 'react';
import {Pressable,ScrollView,StyleSheet,View} from 'react-native';
import {Text} from '../../components/Typography';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router,useLocalSearchParams} from 'expo-router';
import {useManila} from '../../ManilaContext';
import {formatPrice} from '../../catalog';
import {MAX_QUANTITY,quantityOf,unitOre} from '../../cart';
import {fonts,tone} from '../../theme';
import {Button,CatalogFeedback,FavoriteButton,ProductCard,ProductPhoto,QuantityControl,TestNotice} from '../../components/UI';

import {getProductDetails} from '../../productDetails';
import {relatedProducts} from '../../experience';
import {categoryLabel} from '../../menuPresentation';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import {Section,layout} from '../../components/Sections';

export default function ProductDetail() {
  const {id}=useLocalSearchParams<{id:string}>();
  const {products,quantities,change,loading,error}=useManila();
  const [quantity,setQuantity]=useState(1);
  const [image,setImage]=useState<string|undefined>();
  const [expanded,setExpanded]=useState<string|null>(null);
  const product=products.find(p=>p.id===id);
  if(!product)return <SafeAreaView edges={['bottom','left','right']} style={s.page}><CatalogFeedback emptyText="Produkten finns inte längre i menyn."/><View style={s.bottom}><Button label="Till menyn" onPress={()=>router.navigate('/menu')}/></View></SafeAreaView>;
  const info=getProductDetails(product.name);
  const related=relatedProducts(product,products);
  const details=[{label:'Ingredienser & allergener',text:info.ingredients+'\n\n'+info.allergens},{label:'Portion & servering',text:[info.portion.quantity,info.portion.contents,info.portion.serving,info.portion.preparation,info.extra].filter(Boolean).join('\n')}];
  const gallery=[...new Set([product.image,...(product.images??[])].filter((v):v is string=>!!v))];
  const inCart=quantityOf(quantities,product.id);
  const remaining=Math.max(0,MAX_QUANTITY-inCart);
  const selected=Math.min(quantity,Math.max(1,remaining));
  const disabled=loading||!!error||product.unavailable||remaining===0;
  return <SafeAreaView edges={['bottom','left','right']} style={s.page}>
    <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      <View><ProductPhoto product={product} image={image} style={s.photo}/><View style={{position:'absolute',top:14,right:14}}><FavoriteButton product={product}/></View></View>{gallery.length>1&&<ScrollView horizontal contentContainerStyle={{gap:8,padding:12}}>{gallery.map(uri=><Pressable key={uri} onPress={()=>setImage(uri)} accessibilityRole="button" accessibilityLabel="Visa produktbild"><ProductPhoto product={product} image={uri} style={{width:68,height:68,borderRadius:10}}/></Pressable>)}</ScrollView>}
      <View style={s.details}>
        <Text style={s.category}>{categoryLabel(product.category)}</Text>
        <Text style={s.title}>{product.name}</Text>
        <View style={s.priceRow}><Text style={s.price}>{formatPrice(product.priceIncludingVat)}</Text><Text style={s.vat}>inkl. moms</Text></View><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{product.stickers?.map((st,i)=><Text key={i} style={{padding:7,borderRadius:7,overflow:'hidden',fontSize:12,fontWeight:'700',backgroundColor:st.background??tone.soft,color:st.color??tone.plum}}>{st.label}</Text>)}</View>
        {product.description?<Text style={s.description}>{product.description}</Text>:null}
        {product.sameDayStock===0&&!product.unavailable&&<Text style={s.unavailable}>Slutsåld idag – välj en senare dag i kassan.</Text>}
        {details.map(d=><Section key={d.label}><Pressable accessibilityRole="button" accessibilityState={{expanded:expanded===d.label}} onPress={()=>setExpanded(expanded===d.label?null:d.label)}><View style={{flexDirection:'row',alignItems:'center',gap:10}}><Text style={[layout.strong,{flex:1}]}>{d.label}</Text><Ionicons name={expanded===d.label?'chevron-up':'chevron-down'} color={tone.purple} size={20}/></View></Pressable>{expanded===d.label&&<Text style={layout.body}>{d.text}</Text>}</Section>)}
        <Text style={layout.label}>Information från hemsidan. Kontakta oss vid allergi.</Text>
        <TestNotice/>
        {product.unavailable?<Text style={s.unavailable}>Produkten är inte tillgänglig.</Text>:null}
        {inCart>0?<Text accessibilityLiveRegion="polite" style={s.inCart}>{inCart} st i testvarukorgen.</Text>:null}
        {related.length>0&&<><Text style={layout.heading}>Passar bra till</Text><View style={{flexDirection:'row',gap:12}}>{related.map(p=><View style={{flex:1}} key={p.id}><ProductCard product={p}/></View>)}</View></>}
      </View>
    </ScrollView>
    <View style={s.bottom}>
      <View style={s.totalRow}><QuantityControl label={product.name} quantity={selected} onMinus={()=>setQuantity(q=>Math.max(1,Math.min(q,remaining)-1))} onPlus={()=>setQuantity(q=>Math.min(remaining,q+1))} plusDisabled={selected>=remaining||disabled}/><Text style={s.total}>{formatPrice(unitOre(product)*selected/100)}</Text></View>
      <Button label={remaining===0?'Max antal i varukorgen':'Lägg i varukorg'} icon="bag-add-outline" disabled={disabled} onPress={()=>{change(product.id,selected);void Haptics.selectionAsync().catch(()=>{});setQuantity(1);}}/>
      {inCart>0&&<Button secondary label="Visa varukorg" onPress={()=>router.navigate('/cart')}/>}
    </View>
  </SafeAreaView>;
}
const s=StyleSheet.create({
  page:{flex:1,backgroundColor:tone.background},
  content:{paddingBottom:30,width:'100%',maxWidth:680,alignSelf:'center'},
  photo:{width:'100%',aspectRatio:1.1,backgroundColor:tone.soft},
  details:{padding:22,gap:10},
  category:{color:tone.purple,fontSize:12,fontWeight:'700',textTransform:'uppercase',letterSpacing:.5},title:{fontFamily:fonts.display,color:tone.plum,fontSize:31,letterSpacing:-.8,lineHeight:39},price:{color:tone.purple,fontWeight:'800',fontSize:24},
  priceRow:{flexDirection:'row',alignItems:'baseline',gap:8},
  description:{color:tone.dim,fontSize:16,lineHeight:24},vat:{fontSize:12,color:tone.dim,marginBottom:5},unavailable:{fontSize:14,fontWeight:'700',color:tone.rose},
  inCart:{fontSize:14,fontWeight:'600',color:tone.purple},bottom:{backgroundColor:tone.surface,borderTopWidth:1,borderColor:tone.border,paddingHorizontal:18,paddingVertical:12,gap:8},
  totalRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},total:{fontSize:22,fontWeight:'800',color:tone.plum},
});
