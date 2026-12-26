import {Tabs} from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {tone,fonts} from '../../theme';
import {useInbox} from '../../InboxContext';
export default function AdminTabs(){
 const insets=useSafeAreaInsets();const {unread}=useInbox();
 return <Tabs screenOptions={{headerShown:false,tabBarActiveTintColor:tone.gold,tabBarInactiveTintColor:'#F3E9FC',tabBarStyle:{backgroundColor:tone.chrome,borderTopColor:'#5F466F',height:66+insets.bottom,paddingTop:4,paddingBottom:Math.max(6,insets.bottom)},tabBarLabelStyle:{fontFamily:fonts.medium,fontSize:11}}}>
  <Tabs.Screen name="index" options={{title:'Hem',tabBarIcon:({size,color})=><Ionicons name="grid-outline" size={size} color={typeof color==='string'?color:tone.white}/>}}/>
  <Tabs.Screen name="orders" options={{title:'Ordrar',tabBarIcon:({size,color})=><Ionicons name="receipt-outline" size={size} color={typeof color==='string'?color:tone.white}/>}}/>
  <Tabs.Screen name="notices" options={{title:'Inkorg',tabBarBadge:unread.size?Math.min(unread.size,99):undefined,tabBarIcon:({size,color})=><Ionicons name="notifications-outline" size={size} color={typeof color==='string'?color:tone.white}/>}}/>
  <Tabs.Screen name="products" options={{title:'Lager',tabBarIcon:({size,color})=><Ionicons name="cube-outline" size={size} color={typeof color==='string'?color:tone.white}/>}}/>
  <Tabs.Screen name="operations" options={{title:'Drift',tabBarIcon:({size,color})=><Ionicons name="settings-outline" size={size} color={typeof color==='string'?color:tone.white}/>}}/>
 </Tabs>;
}
