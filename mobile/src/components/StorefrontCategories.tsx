import {Image,Pressable,ScrollView,StyleSheet,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {Text} from './Typography';
import {ProductPhoto} from './UI';
import {fonts,tone} from '../theme';
import type {StoreCategory} from '../storefrontPresentation';
const assets:Record<string,number>={
 menu_2:require('../../assets/categories/menu_2.jpg'),menu_5:require('../../assets/categories/menu_5.jpg'),
 menu_7:require('../../assets/categories/menu_7.jpg'),menu_8:require('../../assets/categories/menu_8.jpg'),
 menu_10:require('../../assets/categories/menu_10.jpg'),menu_11:require('../../assets/categories/menu_11.jpg'),
 menu_13:require('../../assets/categories/menu_13.jpg'),menu_14:require('../../assets/categories/menu_14.jpg'),
 menu_17:require('../../assets/categories/menu_17.jpg'),menu_19:require('../../assets/categories/menu_19.jpg'),
 menu_30:require('../../assets/categories/menu_30.jpg'),menu_31:require('../../assets/categories/menu_31.jpg'),
 menu_32:require('../../assets/categories/menu_32.jpg'),
};
export function StorefrontHeading({title,description}:{title:string;description?:string}){
 return <View style={s.heading}><Text style={s.title}>{title}</Text>{description&&<Text style={s.description}>{description}</Text>}</View>;
}
export function CategoryRail({categories,value,onChange}:{categories:StoreCategory[];value:string|null;onChange:(value:string|null)=>void}){
 if(categories.length===0)return null;
 return <View style={{gap:6}}>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail}>
     {categories.map(c=>{
       const active=value===c.key,asset=c.asset?assets[c.asset]:undefined;
       return <Pressable key={c.key} accessibilityRole="button" accessibilityState={{selected:active}} accessibilityLabel={`Visa ${c.label}`} onPress={()=>onChange(active?null:c.key)} style={({pressed})=>[s.item,pressed&&{opacity:.72}]}>
         <View style={[s.circle,active&&s.active]}>{asset?<Image source={asset} style={s.photo} resizeMode="cover"/>:c.sample?<ProductPhoto product={c.sample} style={s.photo}/>:<Ionicons name="restaurant-outline" size={27} color={tone.purple}/>}</View>
         <Text style={[s.label,active&&s.activeLabel]} numberOfLines={2}>{c.label}</Text>
       </Pressable>;
     })}
   </ScrollView>
   {value&&<Pressable onPress={()=>onChange(null)} accessibilityRole="button" style={s.reset}><Text style={s.resetText}>Visa alla produkter</Text><Ionicons name="close-circle-outline" size={16} color={tone.purple}/></Pressable>}
 </View>;
}
const s=StyleSheet.create({
 heading:{gap:6},title:{fontFamily:fonts.display,fontSize:26,lineHeight:34,color:tone.plum,letterSpacing:-.55},description:{fontSize:13.5,lineHeight:20,color:tone.dim},
 rail:{gap:13,paddingTop:3,paddingBottom:6},item:{width:79,alignItems:'center',gap:7},circle:{width:76,height:76,borderRadius:38,borderWidth:2,borderColor:'transparent',padding:2,alignItems:'center',justifyContent:'center',backgroundColor:tone.soft},active:{borderColor:tone.purple,backgroundColor:tone.surface},photo:{width:68,height:68,borderRadius:34},label:{fontSize:12,lineHeight:16,color:tone.dim,textAlign:'center',fontWeight:'500'},activeLabel:{color:tone.purple,fontWeight:'700'},reset:{flexDirection:'row',alignItems:'center',gap:6,alignSelf:'flex-start',paddingVertical:6},resetText:{fontSize:12.5,fontWeight:'600',color:tone.purple,textDecorationLine:'underline'},
});
