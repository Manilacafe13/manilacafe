import {Image,StyleSheet,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {Text} from './Typography';
import {tone} from '../theme';
export function PaymentMethods({compact=false}:{compact?:boolean}){
 return <View style={[s.card,compact&&{padding:12}]} accessibilityLabel="Trygg betalning på hemsidan. Visa, Mastercard och Klarna via Stripe.">
  <View style={s.heading}><Ionicons name="shield-checkmark-outline" color={tone.purple} size={21}/><Text style={s.title}>Trygg betalning</Text></View>
  <View style={s.methods}>
   {[
     {label:'Visa',source:require('../../assets/payments/visa.png')},
     {label:'Mastercard',source:require('../../assets/payments/mastercard.png')},
     {label:'Klarna',source:require('../../assets/payments/klarna.png')}
   ].map(m=><View key={m.label} style={s.logo}><Image source={m.source} accessibilityLabel={m.label} resizeMode="contain" style={{width:56,height:34}}/></View>)}
   <View style={s.stripe}><Text style={s.stripeText}>Stripe</Text></View>
  </View>
  {!compact&&<Text style={s.copy}>Betala med kort eller Klarna på hemsidan via Stripe. Tillgängliga betalsätt visas i kassan.</Text>}
 </View>;
}
const s=StyleSheet.create({card:{backgroundColor:tone.surface,borderWidth:1,borderColor:tone.border,borderRadius:16,padding:15,gap:9},heading:{flexDirection:'row',alignItems:'center',gap:7},title:{fontSize:14.5,fontWeight:'700',color:tone.plum},methods:{flexDirection:'row',flexWrap:'wrap',gap:7},logo:{height:39,width:65,borderWidth:1,borderColor:tone.border,borderRadius:8,backgroundColor:tone.white,alignItems:'center',justifyContent:'center'},stripe:{minWidth:62,height:39,alignItems:'center',justifyContent:'center',borderRadius:8,backgroundColor:tone.soft,paddingHorizontal:9},stripeText:{fontSize:15,fontWeight:'800',color:tone.purple},copy:{fontSize:11.5,lineHeight:17,color:tone.dim}});
