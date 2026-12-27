import {Stack} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {AppState,ActivityIndicator,View,Image,StyleSheet} from 'react-native';
import {useEffect,useState} from 'react';
import {useFonts} from 'expo-font';
import {Inter_400Regular} from '@expo-google-fonts/inter/400Regular';
import {Inter_500Medium} from '@expo-google-fonts/inter/500Medium';
import {Inter_600SemiBold} from '@expo-google-fonts/inter/600SemiBold';
import {Inter_700Bold} from '@expo-google-fonts/inter/700Bold';
import {Inter_800ExtraBold} from '@expo-google-fonts/inter/800ExtraBold';
import {Lora_600SemiBold} from '@expo-google-fonts/lora/600SemiBold';
import {FontProvider,Text} from '../components/Typography';
import {AdminProvider,useAdmin} from '../AdminContext';
import {InboxProvider} from '../InboxContext';
import {fonts,tone} from '../theme';
function Navigator(){
 const {client}=useAdmin();const [foreground,setForeground]=useState(true);
 useEffect(()=>{const sub=AppState.addEventListener('change',v=>setForeground(v==='active'));return()=>sub.remove();},[]);
 return <View style={{flex:1,backgroundColor:tone.background}}><StatusBar style="light"/>
 <Stack screenOptions={{headerTintColor:tone.white,headerStyle:{backgroundColor:tone.chrome},headerTitleStyle:{fontFamily:fonts.semibold},headerShadowVisible:false,contentStyle:{backgroundColor:tone.background}}}>
  <Stack.Protected guard={!!client}><Stack.Screen name="(admin)" options={{headerShown:false}}/><Stack.Screen name="statistics" options={{title:"Appstatistik",headerBackTitle:"Hem"}}/><Stack.Screen name="order/[id]" options={{title:'Orderdetaljer',headerBackTitle:'Ordrar'}}/><Stack.Screen name="case/[kind]/[id]" options={{title:'Ärende',headerBackTitle:'Inkorg'}}/></Stack.Protected>
  <Stack.Protected guard={!client}><Stack.Screen name="sign-in" options={{headerShown:false}}/></Stack.Protected>
 </Stack>
 {!foreground&&client?.mode==='connected'&&<View style={[StyleSheet.absoluteFill,{backgroundColor:tone.chrome,alignItems:'center',justifyContent:'center',gap:12}]}><Image source={require('../../assets/manila-logo.png')} resizeMode="contain" style={{width:110,height:85}}/><Text style={{color:tone.white,fontSize:18,fontWeight:'700'}}>Manila Admin</Text></View>}
 </View>;
}
export default function Root(){
 const [ready,error]=useFonts({Inter_400Regular,Inter_500Medium,Inter_600SemiBold,Inter_700Bold,Inter_800ExtraBold,Lora_600SemiBold});
 if(!ready&&!error)return <View style={{flex:1,backgroundColor:tone.chrome,alignItems:'center',justifyContent:'center'}}><ActivityIndicator color={tone.white}/></View>;
 return <FontProvider ready={ready}><AdminProvider><InboxProvider><Navigator/></InboxProvider></AdminProvider></FontProvider>;
}
