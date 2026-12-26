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
    headerShown:false,tabBarActiveTintColor:tone.purple,tabBarInactiveTintColor:tone.dim,
    tabBarStyle:{backgroundColor:tone.surface,borderTopColor:tone.border,height:58+insets.bottom,paddingTop:5,paddingBottom:Math.max(7,insets.bottom)},
    tabBarLabelStyle:{fontSize:11,fontFamily:tabFont,fontWeight:tabFont?'normal':'600'},
  }}>
    <Tabs.Screen name="index" options={{title:'Hem',tabBarIcon:({size,focused})=><Ionicons name={focused?'home':'home-outline'} color={focused?tone.purple:tone.dim} size={size}/>}}/>
    <Tabs.Screen name="menu" options={{title:'Meny',tabBarIcon:({size,focused})=><Ionicons name={focused?'restaurant':'restaurant-outline'} color={focused?tone.purple:tone.dim} size={size}/>}}/>
    <Tabs.Screen name="favorites" options={{title:'Favoriter',tabBarIcon:({size,focused})=><Ionicons name={focused?'heart':'heart-outline'} color={focused?tone.purple:tone.dim} size={size}/>}}/>
    <Tabs.Screen name="cart" options={{title:'Varukorg',tabBarBadge:count||undefined,tabBarBadgeStyle:{backgroundColor:tone.purple},tabBarIcon:({size,focused})=><Ionicons name={focused?'bag':'bag-outline'} color={focused?tone.purple:tone.dim} size={size}/>}}/>
    <Tabs.Screen name="more" options={{title:'Mer',tabBarIcon:({size,focused})=><Ionicons name="ellipsis-horizontal" size={size} color={focused?tone.purple:tone.dim}/>}}/>
  </Tabs>;
}
