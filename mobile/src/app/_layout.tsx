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
    </Stack>
  </ManilaProvider>;
}
