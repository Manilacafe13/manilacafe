import {useState} from 'react';
import {ScrollView,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router,useLocalSearchParams} from 'expo-router';
import {useManila} from '../../ManilaContext';
import {formatPrice} from '../../catalog';
import {MAX_QUANTITY,quantityOf,unitOre} from '../../cart';
import {tone} from '../../theme';
import {Button,CatalogFeedback,ProductPhoto,QuantityControl,TestNotice} from '../../components/UI';

export default function ProductDetail() {
  const {id}=useLocalSearchParams<{id:string}>();
  const {products,quantities,change,loading,error}=useManila();
  const [quantity,setQuantity]=useState(1);
  const product=products.find(p=>p.id===id);
  if(!product)return <SafeAreaView edges={['bottom','left','right']} style={s.page}><CatalogFeedback emptyText="Produkten finns inte längre i menyn."/><View style={s.bottom}><Button label="Till menyn" onPress={()=>router.navigate('/menu')}/></View></SafeAreaView>;
  const inCart=quantityOf(quantities,product.id);
  const remaining=Math.max(0,MAX_QUANTITY-inCart);
  const selected=Math.min(quantity,Math.max(1,remaining));
  const disabled=loading||!!error||product.unavailable||remaining===0;
  return <SafeAreaView edges={['bottom','left','right']} style={s.page}>
    <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      <ProductPhoto product={product} style={s.photo}/>
      <View style={s.details}>
        <Text style={s.category}>{product.category}</Text>
        <Text style={s.title}>{product.name}</Text>
        <Text style={s.price}>{formatPrice(product.priceIncludingVat)}</Text>
        {product.description?<Text style={s.description}>{product.description}</Text>:null}
        <Text style={s.vat}>Pris inklusive moms</Text>
        <TestNotice/>
        {product.unavailable?<Text style={s.unavailable}>Produkten är inte tillgänglig.</Text>:null}
        {inCart>0?<Text accessibilityLiveRegion="polite" style={s.inCart}>{inCart} st i testvarukorgen.</Text>:null}
      </View>
    </ScrollView>
    <View style={s.bottom}>
      <View style={s.totalRow}><QuantityControl label={product.name} quantity={selected} onMinus={()=>setQuantity(q=>Math.max(1,Math.min(q,remaining)-1))} onPlus={()=>setQuantity(q=>Math.min(remaining,q+1))} plusDisabled={selected>=remaining||disabled}/><Text style={s.total}>{formatPrice(unitOre(product)*selected/100)}</Text></View>
      <Button label={remaining===0?'Max antal i varukorgen':'Lägg i testvarukorg'} icon="bag-add-outline" disabled={disabled} onPress={()=>{change(product.id,selected);setQuantity(1);}}/>
      {inCart>0&&<Button secondary label="Visa varukorg" onPress={()=>router.navigate('/cart')}/>}
    </View>
  </SafeAreaView>;
}
const s=StyleSheet.create({
  page:{flex:1,backgroundColor:tone.background},
  content:{paddingBottom:30,width:'100%',maxWidth:680,alignSelf:'center'},
  photo:{width:'100%',aspectRatio:1,backgroundColor:tone.soft},
  details:{padding:22,gap:10},
  category:{color:tone.purple,fontSize:14,fontWeight:'600'},title:{color:tone.plum,fontSize:32,fontWeight:'800',letterSpacing:-.8},price:{color:tone.plum,fontWeight:'800',fontSize:24},
  description:{color:tone.dim,fontSize:16,lineHeight:24},vat:{fontSize:12,color:tone.dim,marginBottom:5},unavailable:{fontSize:14,fontWeight:'700',color:tone.rose},
  inCart:{fontSize:14,fontWeight:'600',color:tone.purple},bottom:{backgroundColor:tone.surface,borderTopWidth:1,borderColor:tone.border,padding:18,gap:10},
  totalRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},total:{fontSize:22,fontWeight:'800',color:tone.plum},
});
