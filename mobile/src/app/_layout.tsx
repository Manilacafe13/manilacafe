import {Stack} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import {ManilaProvider} from '../ManilaContext';
import {tone} from '../theme';

export default function RootLayout() {
  return <ManilaProvider>
    <StatusBar style="dark"/>
    <Stack screenOptions={{headerTintColor:tone.plum,headerStyle:{backgroundColor:tone.surface},headerShadowVisible:false,contentStyle:{backgroundColor:tone.background}}}>
      <Stack.Screen name="(tabs)" options={{headerShown:false}}/>
      <Stack.Screen name="product/[id]" options={{title:'Produkt',headerBackTitle:'Tillbaka'}}/>
      <Stack.Screen name="packages" options={{title:'Manila-paket',headerBackTitle:'Tillbaka'}}/>
      <Stack.Screen name="rewards" options={{title:'Lojalitetsprogram',headerBackTitle:'Tillbaka'}}/>
      <Stack.Screen name="business" options={{title:'Företag & event',headerBackTitle:'Tillbaka'}}/>
      <Stack.Screen name="checkout" options={{title:'Kassa',headerBackTitle:'Varukorg'}}/>
    </Stack>
  </ManilaProvider>;
}
