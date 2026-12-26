import {Tabs} from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useManila} from '../../ManilaContext';
import {tone} from '../../theme';

export default function TabLayout() {
  const {count}=useManila();
  return <Tabs screenOptions={{
    headerShown:false,tabBarActiveTintColor:tone.purple,tabBarInactiveTintColor:tone.dim,
    tabBarStyle:{backgroundColor:tone.surface,borderTopColor:tone.border},
    tabBarLabelStyle:{fontSize:12,fontWeight:'600'},
  }}>
    <Tabs.Screen name="index" options={{title:'Hem',tabBarIcon:({size,focused})=><Ionicons name={focused?'home':'home-outline'} color={focused?tone.purple:tone.dim} size={size}/>}}/>
    <Tabs.Screen name="menu" options={{title:'Meny',tabBarIcon:({size,focused})=><Ionicons name={focused?'restaurant':'restaurant-outline'} color={focused?tone.purple:tone.dim} size={size}/>}}/>
    <Tabs.Screen name="favorites" options={{title:'Favoriter',tabBarIcon:({size,focused})=><Ionicons name={focused?'heart':'heart-outline'} color={focused?tone.purple:tone.dim} size={size}/>}}/>
    <Tabs.Screen name="cart" options={{title:'Varukorg',tabBarBadge:count||undefined,tabBarBadgeStyle:{backgroundColor:tone.purple},tabBarIcon:({size,focused})=><Ionicons name={focused?'bag':'bag-outline'} color={focused?tone.purple:tone.dim} size={size}/>}}/>
    <Tabs.Screen name="more" options={{title:'Mer',tabBarIcon:({size,focused})=><Ionicons name="ellipsis-horizontal" size={size} color={focused?tone.purple:tone.dim}/>}}/>
  </Tabs>;
}
