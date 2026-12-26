import {Tabs} from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useManila} from '../../ManilaContext';
import {fonts,tone} from '../../theme';
import {useFontFamily} from '../../components/Typography';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

export default function TabLayout() {
  const {count}=useManila();
  const tabFont=useFontFamily(fonts.semibold);
  const insets=useSafeAreaInsets();
  return <Tabs screenOptions={{
    headerShown:false,tabBarActiveTintColor:tone.chromeActive,tabBarInactiveTintColor:tone.chromeMuted,
    tabBarStyle:{backgroundColor:tone.chrome,borderTopColor:'#8A5DB5',height:58+insets.bottom,paddingTop:5,paddingBottom:Math.max(7,insets.bottom)},
    tabBarLabelStyle:{fontSize:11,fontFamily:tabFont,fontWeight:tabFont?'normal':'600'},
  }}>
    <Tabs.Screen name="index" options={{title:'Hem',tabBarIcon:({size,focused})=><Ionicons name={focused?'home':'home-outline'} color={focused?tone.chromeActive:tone.chromeMuted} size={size}/>}}/>
    <Tabs.Screen name="menu" options={{title:'Meny',tabBarIcon:({size,focused})=><Ionicons name={focused?'restaurant':'restaurant-outline'} color={focused?tone.chromeActive:tone.chromeMuted} size={size}/>}}/>
    <Tabs.Screen name="favorites" options={{title:'Favoriter',tabBarIcon:({size,focused})=><Ionicons name={focused?'heart':'heart-outline'} color={focused?tone.chromeActive:tone.chromeMuted} size={size}/>}}/>
    <Tabs.Screen name="cart" options={{title:'Varukorg',tabBarBadge:count||undefined,tabBarBadgeStyle:{backgroundColor:tone.chromeActive,color:tone.plum},tabBarIcon:({size,focused})=><Ionicons name={focused?'bag':'bag-outline'} color={focused?tone.chromeActive:tone.chromeMuted} size={size}/>}}/>
    <Tabs.Screen name="more" options={{title:'Mer',tabBarIcon:({size,focused})=><Ionicons name="ellipsis-horizontal" size={size} color={focused?tone.chromeActive:tone.chromeMuted}/>}}/>
  </Tabs>;
}
