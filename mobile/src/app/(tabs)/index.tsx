import {useMobileOrder} from '../../MobileOrderContext';
import {useRef,useState,useEffect,type ComponentRef} from 'react';
import {AccessibilityInfo,RefreshControl,ScrollView,StyleSheet,View,type LayoutChangeEvent} from 'react-native';
import {useManila} from '../../ManilaContext';
import {tone} from '../../theme';
import {BrandHeader,CatalogFeedback,Page,TestNotice,CartShortcut} from '../../components/UI';
import {Text} from '../../components/Typography';
import {PaymentMethods} from '../../components/PaymentMethods';
import {ActionRow,Section} from '../../components/Sections';
import {router} from 'expo-router';
import {WebsiteHero,JumpLink,DiscoverCards,WebsitePackages,WebsiteProductGroup,WebsiteTasteJourney,WebsiteStory,WebsiteFuture} from '../../components/StorefrontHome';
import {storefrontGroups,storefrontGroup} from '../../storefrontPresentation';

export default function Home(){
 const {products,base,loading,refresh,error,bundles}=useManila();
 const live=useMobileOrder();const activeOrder=live.orders.find(x=>!x.order.terminal);
 const scroll=useRef<ComponentRef<typeof ScrollView>>(null);
 const positions=useRef<Record<string,number>>({});
 const [reduceMotion,setReduceMotion]=useState(false);
 useEffect(()=>{
  let alive=true;
  void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(alive)setReduceMotion(v);}).catch(()=>{});
  const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduceMotion);
  return ()=>{alive=false;sub.remove();};
 },[]);
 const remember=(key:string,event:LayoutChangeEvent)=>{positions.current[key]=event.nativeEvent.layout.y;};
 const jump=(key:string)=>{const y=positions.current[key];if(y!==undefined)scroll.current?.scrollTo({y:Math.max(0,y-12),animated:!reduceMotion});};
 const hasPackages=bundles.some(b=>b.canAdd);
 const groups=storefrontGroups.filter(g=>products.some(p=>storefrontGroup(p)===g.id));
 return <Page><BrandHeader/>
   <ScrollView ref={scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false} refreshControl={base?<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={tone.purple}/>:undefined}>
     <WebsiteHero onMenu={()=>jump('navigation')} onPackages={()=>jump('packages')} hasPackages={hasPackages}/>
     <View onLayout={event=>remember('navigation',event)} style={s.navigation}>
       {hasPackages&&<JumpLink label="Paket" onPress={()=>jump('packages')} highlight/>}
       {groups.map(g=><JumpLink key={g.id} label={g.label} onPress={()=>jump(g.id)}/>)}
     </View>
     <PaymentMethods compact/>
     <Section style={{padding:11,backgroundColor:tone.soft}}><ActionRow label={activeOrder?"Order #"+activeOrder.order.reference:"Följ din beställning"} description={activeOrder?activeOrder.order.status:live.pending?"Betalning kontrolleras":"Se när maten är klar eller på väg"} icon="receipt-outline" onPress={()=>router.push('/track')}/></Section>
     {hasPackages&&<View onLayout={event=>remember('packages',event)}><WebsitePackages/></View>}
     {loading||error||products.length===0?<CatalogFeedback/>:null}
     {groups.some(g=>g.id==='meals')&&<View onLayout={event=>remember('meals',event)}><WebsiteProductGroup group="meals"/></View>}
     <WebsiteTasteJourney/>
     {groups.some(g=>g.id==='desserts')&&<View onLayout={event=>remember('desserts',event)}><WebsiteProductGroup group="desserts"/></View>}
     {groups.some(g=>g.id==='drinks')&&<View onLayout={event=>remember('drinks',event)}><WebsiteProductGroup group="drinks"/></View>}
     {groups.some(g=>g.id==='big-size')&&<View onLayout={event=>remember('big-size',event)}><WebsiteProductGroup group="big-size"/></View>}
     <WebsiteStory/>
     <WebsiteFuture/>
     <DiscoverCards/>
     <TestNotice/><Text style={s.footer}>Alla menypriser inklusive moms</Text>
   </ScrollView>
   <CartShortcut/>
 </Page>;
}
const s=StyleSheet.create({
 content:{paddingHorizontal:16,paddingTop:12,paddingBottom:30,gap:25,maxWidth:680,width:'100%',alignSelf:'center'},
 navigation:{flexDirection:'row',gap:7,flexWrap:'wrap',alignItems:'center',justifyContent:'center',marginTop:-10},
 footer:{color:tone.dim,fontSize:11.5,textAlign:'center',marginTop:-10}
});
