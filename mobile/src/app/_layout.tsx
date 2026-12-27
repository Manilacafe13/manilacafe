import {InstallStatsProvider} from "../InstallStatsContext";
import {AccountProvider} from '../AccountContext';
import {CustomerNotificationProvider} from '../components/CustomerNotifications';
import {MobileOrderProvider} from '../MobileOrderContext';
import {Stack} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {ManilaProvider} from '../ManilaContext';
import {fonts,tone} from '../theme';
import {ActivityIndicator,View} from 'react-native';
import {useFonts} from 'expo-font';
import {Inter_400Regular} from '@expo-google-fonts/inter/400Regular';
import {Inter_500Medium} from '@expo-google-fonts/inter/500Medium';
import {Inter_600SemiBold} from '@expo-google-fonts/inter/600SemiBold';
import {Inter_700Bold} from '@expo-google-fonts/inter/700Bold';
import {Inter_800ExtraBold} from '@expo-google-fonts/inter/800ExtraBold';
import {Lora_600SemiBold} from '@expo-google-fonts/lora/600SemiBold';
import {FontProvider} from '../components/Typography';

export default function RootLayout() {
  const [ready,error]=useFonts({Inter_400Regular,Inter_500Medium,Inter_600SemiBold,Inter_700Bold,Inter_800ExtraBold,Lora_600SemiBold});
  if(!ready&&!error)return <View style={{flex:1,backgroundColor:tone.background,alignItems:'center',justifyContent:'center'}}><ActivityIndicator color={tone.purple}/></View>;
  return <FontProvider ready={ready}><ManilaProvider><InstallStatsProvider><AccountProvider><MobileOrderProvider><CustomerNotificationProvider>
    <StatusBar style="light"/>
    <Stack screenOptions={{headerTintColor:tone.chromeText,headerStyle:{backgroundColor:tone.chrome},headerShadowVisible:false,headerTitleStyle:{fontFamily:ready?fonts.semibold:undefined,fontSize:17},contentStyle:{backgroundColor:tone.background}}}>
      <Stack.Screen name="(tabs)" options={{headerShown:false}}/>
      <Stack.Screen name="product/[id]" options={{title:'Produkt',headerBackTitle:'Tillbaka'}}/>
      <Stack.Screen name="packages" options={{title:'Manila-paket',headerBackTitle:'Tillbaka'}}/>
      <Stack.Screen name="rewards" options={{title:'Lojalitetsprogram',headerBackTitle:'Tillbaka'}}/>
      <Stack.Screen name="business" options={{title:'Företag & event',headerBackTitle:'Tillbaka'}}/>
      <Stack.Screen name="checkout" options={{title:'Kassa',headerBackTitle:'Varukorg'}}/>
      <Stack.Screen name="account" options={{title:"Mitt konto",headerBackTitle:"Tillbaka"}}/>
      <Stack.Screen name="track" options={{title:'Orderstatus',headerBackTitle:'Tillbaka'}}/>
    </Stack>
  </CustomerNotificationProvider></MobileOrderProvider></AccountProvider></InstallStatsProvider></ManilaProvider></FontProvider>;
}
