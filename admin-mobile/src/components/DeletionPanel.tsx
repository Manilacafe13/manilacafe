import {useEffect,useState} from 'react';
import {AppState,View} from 'react-native';
import type {AdminClient,DeletionRequests} from '../api';
import {Text} from './Typography';
import {Section,Button,Notice,layout} from './UI';
export function DeletionPanel({client}:{client:AdminClient}){
 const [result,setResult]=useState<DeletionRequests|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!client.deletionRequests)return;
  let active=true;const c=new AbortController();
  const refresh=async()=>{try{const data=await client.deletionRequests!(c.signal);if(active){setResult(data);setError(false);}}catch{if(active)setError(true);}};
  void refresh();const timer=setInterval(()=>{if(AppState.currentState==='active')void refresh();},30_000);
  return()=>{active=false;c.abort();clearInterval(timer);};
 },[client,attempt]);
 return <Section><Text style={layout.heading}>Kontoradering{result?' · '+result.total:''}</Text>
 {client.mode==='demo'?<Text style={layout.body}>Demoläge – inga riktiga kunduppgifter.</Text>:error?<Notice kind="rose" text="Begäranden kunde inte hämtas. Försök igen."/>:!result?<Text style={layout.body}>Hämtar begäranden…</Text>:result.total===0?<Text style={layout.body}>Inga inkomna begäranden.</Text>:<>
 <Notice text="Behandla dessa ärenden manuellt. Kontrollera uppgifter som måste sparas och bekräfta raderingen för kunden. En begäran innebär inte att kontot är raderat."/>
 {result.items.map(x=><View key={x.id} style={{paddingVertical:6,gap:4}}><Text style={layout.strong}>{x.email}</Text><Text style={layout.small}>{new Intl.DateTimeFormat('sv-SE',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Stockholm'}).format(new Date(x.requestedAt))}</Text><Text style={layout.small}>Ref: {x.id}</Text></View>)}
 {result.total>result.items.length&&<Text style={layout.body}>Visar de {result.items.length} äldsta begärandena.</Text>}</>}
 {client.mode!=='demo'&&<Button secondary label="Uppdatera" onPress={()=>setAttempt(x=>x+1)}/>}
 </Section>;
}
