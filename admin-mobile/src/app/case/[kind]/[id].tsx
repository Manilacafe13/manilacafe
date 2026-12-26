import {useEffect} from 'react';
import {useLocalSearchParams} from 'expo-router';
import {ScrollView,View,Linking} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useInbox} from '../../../InboxContext';
import {useAdmin} from '../../../AdminContext';
import {Section,Button,Notice,Pill,layout} from '../../../components/UI';
import {Text} from '../../../components/Typography';
import {tone} from '../../../theme';
const statusLabels:Record<string,string>={new:'Ny',contacted:'Kontaktad',offered:'Offert skickad',accepted:'Accepterad',closed:'Avslutad',bot:'Chatbot',needs_staff:'Väntar på personal',staff:'Personal',};
const businessLabels:Record<string,string>={office:'Kontor',events:'Event',recurring:'Återkommande',resale:'Återförsäljning',vending:'Varuautomat',other:'Övrigt'};
const format=(s:string)=>s?new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Stockholm'}).format(new Date(s)):'Tid saknas';
export default function CaseDetail(){
 const {kind,id}=useLocalSearchParams<{kind:string;id:string}>();
 const {offers,chats,refresh,ready,offerError,chatError,signals,read}=useInbox(),{client}=useAdmin();
 useEffect(()=>{const signal=signals.find(s=>s.targetId===id&&s.kind===kind);if(signal)read(signal);},[id,kind,signals,read]);
 const q=kind==='offer'?offers.find(o=>o.id===id):null,c=kind==='chat'?chats.find(o=>o.id===id):null;
 return <SafeAreaView edges={['bottom','left','right']} style={{flex:1,backgroundColor:tone.background}}><ScrollView contentContainerStyle={layout.content}>
 <Text style={layout.title}>{kind==='offer'?'Offertförfrågan':'Kundchatt'}</Text>
 {q?<><Section><Pill label={statusLabels[q.status]||q.status} kind={q.status==='new'?'amber':'purple'}/><Text style={layout.heading}>{q.company||q.name}</Text><Text style={layout.small}>{format(q.at)}</Text><Text style={layout.strong}>{q.name}</Text>{!!q.email&&<Text style={layout.body}>{q.email}</Text>}{!!q.phone&&<Text style={layout.body}>{q.phone}</Text>}{!!q.city&&<Text style={layout.body}>{q.city}</Text>}</Section><Section><Text style={layout.heading}>Önskemål</Text>{!!q.businessType&&<Text style={layout.strong}>{businessLabels[q.businessType]||q.businessType}</Text>}{!!q.people&&<Text style={layout.body}>Antal personer: {q.people}</Text>}<Text style={layout.body}>{q.notes||'Inga ytterligare önskemål.'}</Text>{!!q.offer&&<><Text style={layout.strong}>Sparad offert</Text><Text style={layout.body}>{q.offer}</Text></>}</Section></>:c?<><Section><Pill label={statusLabels[c.status]||c.status} kind={c.status==='needs_staff'?'amber':'purple'}/><Text style={layout.heading}>{c.name||'Kundchatt'}</Text>{!!c.phone&&<Text style={layout.body}>{c.phone}</Text>}<Text style={layout.small}>{format(c.at)}</Text></Section>{c.messages.map(m=><View key={m.id} style={{alignSelf:m.role==='customer'?'flex-start':'flex-end',maxWidth:'90%',backgroundColor:m.role==='customer'?tone.surface:tone.lavender,padding:12,borderRadius:14,gap:5,borderWidth:1,borderColor:tone.border}}><Text style={layout.small}>{m.role==='customer'?'Kund':m.role==='staff'?'Personal':'Chatbot'} · {format(m.at)}</Text><Text style={layout.body}>{m.text}</Text></View>)}</>:<Notice text={ready?'Ärendet finns inte i den aktuella listan.':'Hämtar ärendet…'} kind="amber"/>}
 {(kind==='offer'?offerError:chatError)&&<Notice kind="amber" text={(kind==='offer'?offerError:chatError)}/>}
 <Button label="Uppdatera ärendet" icon="refresh-outline" secondary onPress={()=>void refresh()}/>
 {client?.mode==='demo'?<Notice text="Fiktivt ärende. Ingen riktig kund påverkas."/>:<><Notice text="Läs ärendet här. Svar och offertstatus uppdateras tills vidare på adminhemsidan."/><Button label="Öppna adminhemsidan" icon="open-outline" onPress={()=>void Linking.openURL('https://admin.manilacafe.se').catch(()=>{})}/></>}
 </ScrollView></SafeAreaView>;
}
