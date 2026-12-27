import {useAccount} from '../AccountContext';
import {router} from 'expo-router';
import {View,StyleSheet} from 'react-native';
import {Text} from '../components/Typography';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useManila} from '../ManilaContext';
import {Button,openWebsite} from '../components/UI';
import {Screen,Section,layout} from '../components/Sections';
import {formatPrice} from '../catalog';
import {fonts,tone} from '../theme';

export default function Rewards(){
 const {loyalty,loading}=useManila();
 const {rewards,account}=useAccount();
 return <Screen><View style={s.hero}><Ionicons name="gift-outline" color={tone.gold} size={38}/><Text style={s.title}>Manila Rewards</Text><Text style={s.subtitle}>Ditt digitala stämpelkort hos Manila Café.</Text><View style={s.status}><Text style={s.statusText}>{loading?'Hämtar status…':loyalty?loyalty.enabled?'Aktivt':'Pausat just nu':'Status ej tillgänglig'}</Text></View></View>
 {loyalty&&<><Section><Text style={layout.heading}>Så fungerar det</Text><Text style={layout.body}>{loyalty.enabled?'En betald och slutförd kvalificerad beställning ger en stämpel.':'När programmet är aktivt ger en betald och slutförd kvalificerad beställning en stämpel. Inga nya stämplar eller belöningar kan användas medan det är pausat.'}</Text><Text style={layout.body}>Minst {formatPrice(loyalty.minimumOre/100)} i produktvärde efter rabatter. Leveransavgift räknas inte.</Text><View style={s.stamps}>{Array.from({length:10},(_,i)=><View key={i} style={[s.stamp,(i===4||i===9)&&{backgroundColor:tone.soft}]}><Ionicons color={tone.purple} size={22} name={rewards&&i<Math.min(rewards.count,10)?'checkmark-circle':i===4||i===9?'gift-outline':'ellipse-outline'}/></View>)}</View><Text style={layout.label}>{rewards?'Du har '+rewards.count+' stämplar.':'Illustration – logga in för ditt personliga saldo.'}</Text></Section><Section><Text style={layout.heading}>{loyalty.enabled?'Belöningar och villkor':'Planerade belöningar'}</Text>{!loyalty.enabled&&<Text style={layout.label}>Villkor kan ändras innan programmet aktiveras.</Text>}<View style={layout.row}><Ionicons name="cafe-outline" size={28} color={tone.purple}/><View style={{flex:1}}><Text style={layout.strong}>Efter 5 stämplar</Text><Text style={layout.body}>Utvald produkt upp till {formatPrice(loyalty.firstCapOre/100)}</Text></View></View><View style={layout.row}><Ionicons name="gift-outline" size={28} color={tone.purple}/><View style={{flex:1}}><Text style={layout.strong}>Efter 10 stämplar</Text><Text style={layout.body}>Utvald produkt upp till {formatPrice(loyalty.secondCapOre/100)}</Text></View></View></Section></>}
 <Button label="Läs villkor på hemsidan" secondary icon="open-outline" onPress={()=>openWebsite('/lojalitetsprogram')}/><Button label={account?"Mina belöningar och beställningar":"Logga in för ditt saldo"} onPress={()=>router.push("/account")}/>
 </Screen>;
}
const s=StyleSheet.create({hero:{backgroundColor:tone.plum,borderRadius:22,padding:23,gap:12},title:{fontFamily:fonts.display,fontSize:30,color:tone.white},subtitle:{fontSize:16,lineHeight:23,color:'#f1e4f8'},status:{backgroundColor:tone.white,borderRadius:12,paddingHorizontal:13,paddingVertical:8,alignSelf:'flex-start'},statusText:{color:tone.plum,fontSize:13,fontWeight:'700'},stamps:{flexDirection:'row',flexWrap:'wrap',gap:10,justifyContent:'center'},stamp:{width:'17%',aspectRatio:1,borderWidth:1,borderColor:tone.border,borderRadius:14,alignItems:'center',justifyContent:'center'}});
