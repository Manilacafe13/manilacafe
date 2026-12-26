import {useMobileOrder} from '../../MobileOrderContext';
import {ScrollView,StyleSheet,View,Pressable} from 'react-native';
import {Text} from '../../components/Typography';
import {router} from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useManila} from '../../ManilaContext';
import {formatPrice} from '../../catalog';
import {MAX_QUANTITY} from '../../cart';
import {fonts,tone} from '../../theme';
import {BrandHeader,Button,CatalogFeedback,Page,ProductPhoto,QuantityControl,TestNotice,openProduct} from '../../components/UI';

export default function Cart() {
  const live=useMobileOrder();
  const {lines,count,totalOre,change,remove,clear,loading,error,quantities}=useManila();
  return <Page>
    <BrandHeader/>
    <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      <View style={s.heading}><Text style={s.title}>Varukorg</Text>{Object.keys(quantities).length>0&&<Pressable onPress={clear} accessibilityRole="button" hitSlop={8}><Text style={s.clear}>Töm</Text></Pressable>}</View>
      <TestNotice/>{live.pending&&<Button label="Fortsätt påbörjad kassa" onPress={()=>router.push("/checkout")}/>}
      {loading||error?<CatalogFeedback/>:lines.length===0?
        <View style={s.empty}>
          <View style={s.bag}><Ionicons name="bag-handle-outline" size={37} color={tone.purple}/></View>
          <Text style={s.emptyTitle}>Din varukorg är tom</Text>
          <Text style={s.muted}>Hitta något gott i menyn.</Text>
          <Button label="Till menyn" icon="arrow-forward" onPress={()=>router.navigate({pathname:'/menu',params:{category:'all'}})}/>
        </View>:
        <>
          <Text style={s.muted}>{count} {count===1?'artikel':'artiklar'}</Text>
          {lines.map(({product,quantity,totalOre:lineTotal})=><View key={product.id} style={s.item}>
            <View style={s.itemTop}><Pressable onPress={()=>openProduct(product.id)} accessibilityRole="button" accessibilityLabel={`Visa ${product.name}`}><ProductPhoto product={product} style={s.photo}/></Pressable><View style={s.itemDescription}><Text style={s.product}>{product.name}</Text><Text style={s.muted}>{formatPrice(product.priceIncludingVat)} / st</Text></View><Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel={`Ta bort ${product.name}`} onPress={()=>remove(product.id)}><Ionicons name="trash-outline" size={23} color={tone.dim}/></Pressable></View>
            <View style={s.itemBottom}><QuantityControl label={product.name} quantity={quantity} onMinus={()=>change(product.id,-1)} onPlus={()=>change(product.id,1)} plusDisabled={quantity>=MAX_QUANTITY}/><Text style={s.linePrice}>{formatPrice(lineTotal/100)}</Text></View>
          </View>)}
          <View style={s.summary}><View style={s.totalRow}><Text style={s.totalLabel}>Delsumma</Text><Text style={s.total}>{formatPrice(totalOre/100)}</Text></View><Text style={s.muted}>Inklusive moms. Leverans och rabatter är inte beräknade.</Text><View style={s.checkoutNotice}><Ionicons name="lock-closed-outline" size={20} color={tone.purple}/><Text style={s.checkoutText}>{live.enabled?"Säker betalning via Manila Cafés kassa.":"Testkassa – inga beställningar eller betalningar skickas."}</Text></View><Button label="Gå till kassan" icon="arrow-forward" onPress={()=>router.push('/checkout')}/><Button label="Fortsätt handla" secondary onPress={()=>router.navigate('/menu')}/></View>
        </>}
    </ScrollView>
  </Page>;
}
const s=StyleSheet.create({
  content:{padding:18,paddingBottom:28,gap:14,maxWidth:680,width:'100%',alignSelf:'center',flexGrow:1},
  heading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  title:{fontFamily:fonts.display,fontSize:31,letterSpacing:-.8,color:tone.plum},clear:{color:tone.purple,fontSize:14,fontWeight:'700'},
  muted:{color:tone.dim,fontSize:13,lineHeight:19},
  empty:{alignItems:'center',gap:16,paddingVertical:50},bag:{width:82,height:82,borderRadius:41,backgroundColor:tone.soft,alignItems:'center',justifyContent:'center'},
  emptyTitle:{fontSize:21,fontWeight:'700',color:tone.plum},
  item:{backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border,borderRadius:18,padding:13,gap:13},
  itemTop:{flexDirection:'row',alignItems:'center',gap:13},photo:{width:72,height:72,borderRadius:10},itemDescription:{flex:1,gap:5},product:{color:tone.plum,fontSize:17,fontWeight:'700'},
  itemBottom:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},linePrice:{fontSize:18,fontWeight:'800',color:tone.plum},
  summary:{backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border,borderRadius:18,padding:16,gap:14},
  totalRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},totalLabel:{color:tone.plum,fontSize:17,fontWeight:'700'},total:{fontSize:22,fontWeight:'800',color:tone.plum},
  checkoutNotice:{flexDirection:'row',gap:10,alignItems:'center',padding:12,borderRadius:12,backgroundColor:tone.soft},checkoutText:{flex:1,color:tone.plum,fontSize:13,lineHeight:19},
});
