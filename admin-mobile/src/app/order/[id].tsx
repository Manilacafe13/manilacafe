import {useState,useEffect} from 'react';
import {FlatList,Pressable,StyleSheet,View} from 'react-native';
import {useLocalSearchParams} from 'expo-router';
import {SafeAreaView} from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useAdmin} from '../../AdminContext';
import {useInbox} from '../../InboxContext';
import {Text} from '../../components/Typography';
import {Button,Confirm,Notice,Pill,Section,SyncStatus,layout} from '../../components/UI';
import {canPause,canPrepare,canReopen,canResume,dateKind,formatDay,formatMoney,kitchenReady,kitchenUnits,nextStatus,reference,recipeFor,type Mutation,type Order} from '../../models';
import {tone} from '../../theme';
type Pending={title:string;body:string;order:Order;action:Mutation};
export default function Detail(){
 const {id}=useLocalSearchParams<{id:string}>();
 const {orders,client,synced,busy,mutate,refresh,actionError,recipes,recipesReady,loadRecipes}=useAdmin();
 const [pending,setPending]=useState<Pending|null>(null),[showRecipes,setShowRecipes]=useState(false);
 const order=orders.find(o=>o.id===id);const {signals,read}=useInbox();
 useEffect(()=>{const signal=signals.find(s=>s.kind==='order'&&s.targetId===id);if(signal)read(signal);},[id,signals,read]);
 if(!order)return <SafeAreaView edges={['bottom','left','right']} style={s.page}><View style={layout.content}><Notice kind="amber" text="Ordern finns inte i den aktuella listan."/><Button label="Uppdatera ordrar" onPress={()=>void refresh()}/></View></SafeAreaView>;
 const units=kitchenUnits(order),checked=units.filter(u=>order.checked.includes(u.key)).length,allChecked=units.length>0&&checked===units.length;
 const next=nextStatus(order),canChange=!!client?.canWrite&&synced&&!busy,canCheck=canChange&&canPrepare(order);
 const send=(action:Mutation,title?:string,body?:string)=>{if(title&&body)setPending({title,body,order,action});else void mutate(order,action);};
 const header=<View style={{gap:13}}>
 <View style={s.hero}><View style={s.row}><Pill label={dateKind(order)} kind={dateKind(order)==='Försenad'?'rose':'gray'}/><Text style={s.heroSmall}>{reference(order)}</Text></View><Text style={s.heroTitle}>{order.time||'Tid saknas'}</Text><Text style={s.heroSmall}>{formatDay(order.date)} · {order.method==='pickup'?'Avhämtning':order.method==='delivery'?'Leverans':'Leveranssätt saknas'}</Text><View style={s.row}><Pill label={order.paused?'Vilande':order.status} kind="purple"/><Pill label={order.paid?'Betald':'Obetald'} kind={order.paid?'green':'amber'}/></View><Text style={{color:tone.white,fontSize:19,fontWeight:'700'}}>{formatMoney(order.amount)}</Text></View>
 <SyncStatus/>
 {client?.mode==='demo'?<Notice text="Testorder – inga meddelanden skickas till kunder."/>:!client?.canWrite?<Notice kind="amber" text="Läsläge: ändringar görs fortfarande på adminhemsidan."/>:null}
 {!order.valid&&<Notice kind="rose" text="Orderuppgifter behöver kontrolleras. Köksändringar är låsta."/>}
 {order.status==='Betalning mottagen - lagerkontroll krävs'&&<Notice kind="rose" text="Lagerkontroll krävs. Hantera detta på adminhemsidan innan ordern förbereds."/>}
 {!order.paid&&<Notice kind="amber" text="Inväntar betalning. Förbered inte ordern."/>}
 {order.etaReview&&<Notice kind="amber" text="Leverans- eller avhämtningstiden behöver kontrolleras."/>}
 {actionError&&<Notice kind="rose" text={actionError}/>}
 <Section><Text style={layout.heading}>Kund & {order.method==='delivery'?'leverans':'avhämtning'}</Text><Text style={layout.strong}>{order.customer.name}</Text>{!!order.customer.phone&&<Text style={layout.body}>{order.customer.phone}</Text>}{!!order.customer.email&&<Text style={layout.body}>{order.customer.email}</Text>}{order.method==='delivery'&&<Text style={layout.body}>{[order.customer.street,order.customer.zipcode,order.customer.city].filter(Boolean).join(', ')||'Leveransadress saknas'}</Text>}{order.bundles.length>0&&<Text style={layout.body}>Paket: {order.bundles.join(', ')}</Text>}</Section>
 <Section><Text style={layout.heading}>Orderstatus</Text>{next?<><Button label={busy?'Sparar…':next.label} icon="arrow-forward" disabled={!canChange||(next.requiresPack&&!kitchenReady(order))} onPress={()=>send({kind:'status',status:next.status},next.confirm?next.label:undefined,next.confirm??undefined)}/>{next.requiresPack&&!kitchenReady(order)&&<Text style={layout.small}>Bocka av alla produkter och bekräfta packningen först.</Text>}</>:<Text style={layout.body}>{order.paused?'Aktivera ordern när köket är redo.':order.status}</Text>}{canPause(order)&&<Button label="Lägg vilande" icon="pause-outline" secondary disabled={!canChange} onPress={()=>send({kind:'workflow',action:'pause'},'Lägg vilande','Ordern flyttas till vilande ordrar. Kundens bokade tid ändras inte.')}/ >}{canResume(order)&&<Button label="Aktivera order" icon="play-outline" disabled={!canChange} onPress={()=>send({kind:'workflow',action:'resume'})}/ >}{canReopen(order)&&<Button label="Återöppna order" secondary icon="refresh-outline" disabled={!canChange} onPress={()=>send({kind:'workflow',action:'reopen'},'Återöppna order','Använd endast för att rätta en felaktigt avslutad order. Detta återställer statusen till Förbereds.')}/ >}{order.notice&&<Notice text={order.notice}/>}</Section>
 <View style={s.row}><Text style={[layout.heading,{flex:1}]}>Kökschecklista</Text><Pill label={checked+' / '+units.length} kind={allChecked?'green':'purple'}/></View>
 <View style={s.progress}><View style={{backgroundColor:tone.purple,height:8,borderRadius:4,width:`${units.length?checked/units.length*100:0}%`}}/></View>
 <Button secondary label={showRecipes?'Dölj recept':'Visa recept'} icon="book-outline" onPress={()=>{if(!showRecipes)void loadRecipes();setShowRecipes(!showRecipes);}}/>
 {showRecipes&&!recipesReady&&<Text style={layout.small}>Hämtar sparade recept…</Text>}
 </View>;
 return <SafeAreaView edges={['bottom','left','right']} style={s.page}><FlatList data={units} keyExtractor={u=>u.key} ListHeaderComponent={header} contentContainerStyle={layout.content} showsVerticalScrollIndicator={false} ItemSeparatorComponent={()=> <View style={{height:8}}/>} renderItem={({item:u})=>{
 const done=order.checked.includes(u.key),recipe=showRecipes&&recipesReady?recipeFor(u.item,recipes):null;
 return <Section style={{borderColor:done?'#B6D7BC':tone.border,backgroundColor:done?tone.greenBg:tone.surface}}><Pressable accessibilityRole="checkbox" accessibilityState={{checked:done,disabled:!canCheck}} accessibilityLabel={u.item.name+' '+u.index+' av '+u.item.quantity} disabled={!canCheck} onPress={()=>send({kind:'kitchen',action:done?'uncheck':'check',unitKey:u.key})} style={s.check}><Ionicons name={done?'checkmark-circle':'ellipse-outline'} size={29} color={done?tone.green:tone.purple}/><View style={{flex:1,gap:3}}><Text style={layout.strong}>{u.item.name}</Text><Text style={layout.small}>Produkt {u.index} av {u.item.quantity}{u.item.flavor?' · '+u.item.flavor:''}</Text>{!!u.item.bundleKey&&<Text style={layout.small}>Ingår i paket</Text>}</View></Pressable>{u.item.choices.map((choice,i)=><Notice key={i} kind="amber" text={choice}/>)}{showRecipes&&recipesReady&&(recipe?<View style={{gap:5}}>{recipe.ingredients.map((v,i)=><Text key={'i'+i} style={layout.small}>{v}</Text>)}{recipe.steps.map((v,i)=><Text key={'s'+i} style={layout.body}>{i+1}. {v}</Text>)}</View>:<Text style={layout.small}>Inget sparat recept.</Text>)}</Section>;
 }} ListFooterComponent={<View style={{gap:12,marginTop:4}}><Section><Text style={layout.heading}>Packning & kontroll</Text><Text style={layout.body}>Kontrollera att rätt produkter, kundval och antal finns i beställningen.</Text><Button label={order.packed?'Packning kontrollerad – ångra':'Bekräfta packning'} secondary={order.packed} icon={order.packed?'checkmark-circle':'cube-outline'} disabled={!canCheck||(!allChecked&&!order.packed)} onPress={()=>send({kind:'kitchen',action:order.packed?'unpack':'pack'})}/></Section>{next?.requiresPack&&<Button label={next.label} icon="arrow-forward" disabled={!canChange||!kitchenReady(order)} onPress={()=>send({kind:'status',status:next.status},next.label,next.confirm??'Bekräfta den nya statusen.')}/>}<Text style={layout.small}>Avbokningar och återbetalningar hanteras på befintliga adminhemsidan.</Text></View>}/>
 <Confirm visible={!!pending} title={pending?.title??''} body={pending?.body??''} onCancel={()=>setPending(null)} onConfirm={()=>{if(pending){const p=pending;setPending(null);void mutate(p.order,p.action);}}}/></SafeAreaView>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:tone.background},hero:{backgroundColor:tone.purple,padding:17,borderRadius:17,gap:10},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:9},heroSmall:{fontSize:13,color:'#F4E9FF'},heroTitle:{fontSize:30,fontWeight:'800',color:tone.white},check:{flexDirection:'row',alignItems:'center',gap:12,minHeight:44},progress:{height:8,borderRadius:4,overflow:'hidden',backgroundColor:tone.lavender}});
