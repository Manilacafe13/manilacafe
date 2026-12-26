import {Pressable,StyleSheet,View,ScrollView,type StyleProp,type ViewStyle} from 'react-native';
import {Text} from './Typography';
import {SafeAreaView} from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import type {ReactNode,ComponentProps} from 'react';
import {fonts,tone} from '../theme';
export const layout=StyleSheet.create({
 content:{width:'100%',maxWidth:680,alignSelf:'center',padding:18,gap:16,paddingBottom:32,flexGrow:1},
 page:{flex:1,backgroundColor:tone.background},title:{fontFamily:fonts.display,fontSize:31,letterSpacing:-.8,color:tone.plum},
 heading:{fontFamily:fonts.display,fontSize:22,color:tone.plum},body:{fontSize:15,lineHeight:22,color:tone.dim},
 surface:{backgroundColor:tone.surface,borderColor:tone.border,borderWidth:1,borderRadius:18,padding:16,gap:12},
 row:{flexDirection:'row',alignItems:'center',gap:12},strong:{fontSize:16,fontWeight:'700',color:tone.plum},label:{fontSize:13,fontWeight:'600',color:tone.dim},
});
export function Screen({children}:{children:ReactNode}){return <SafeAreaView edges={['bottom','left','right']} style={layout.page}><ScrollView contentContainerStyle={layout.content} showsVerticalScrollIndicator={false}>{children}</ScrollView></SafeAreaView>;}
export function Section({children,style}:{children:ReactNode;style?:StyleProp<ViewStyle>}){return <View style={[layout.surface,style]}>{children}</View>;}
export function ActionRow({label,description,icon,onPress,external=false}:{label:string;description?:string;icon:ComponentProps<typeof Ionicons>['name'];onPress:()=>void;external?:boolean}){
 return <Pressable onPress={onPress} accessibilityRole="button" style={({pressed})=>[styles.action,pressed&&{opacity:.6}]}><View style={styles.icon}><Ionicons name={icon} color={tone.purple} size={22}/></View><View style={{flex:1,gap:3}}><Text style={layout.strong}>{label}</Text>{description&&<Text style={layout.label}>{description}</Text>}</View><Ionicons name={external?'open-outline':'chevron-forward'} size={19} color={tone.dim}/></Pressable>;
}
const styles=StyleSheet.create({action:{flexDirection:'row',gap:12,alignItems:'center',paddingVertical:9,minHeight:52},icon:{width:42,height:42,borderRadius:14,backgroundColor:tone.soft,alignItems:'center',justifyContent:'center'}});
