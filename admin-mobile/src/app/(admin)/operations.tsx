import {DeletionPanel} from "../../components/DeletionPanel";
import {CapacityEditor,ClosuresPanel,DiscountsPanel,LoyaltyPanel} from '../../components/ManagementPanels';
import {useState} from 'react';
import {View} from 'react-native';
import {useAdmin} from '../../AdminContext';
import {useInbox} from '../../InboxContext';
import {PushSettings} from '../../components/InboxUI';
import {Text} from '../../components/Typography';
import {Page,PageScroll,Section,Notice,Button,Confirm,layout} from '../../components/UI';
import {tone} from '../../theme';
const minute=(n:number|null)=>n===null?'–':String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
export default function Operations(){
 const {client,capacity,capacityError,logout,refresh}=useAdmin();
 const [confirm,setConfirm]=useState(false),[force,setForce]=useState(false);const {disable,pushBusy}=useInbox();
 const metrics=capacity?[['Personal',capacity.staff+' st'],['Beräknat arbete',capacity.work+' min'],['Aktiva köksordrar',String(capacity.activeOrders)],['Extra kökstid',capacity.extra+' min'],['Förarväntan',capacity.driverWait+' min'],['Leveranskö',capacity.driverQueue+' min']]:[];
 return <Page><PageScroll><Text style={layout.title}>Drift</Text><PushSettings/><Notice text={client?.mode==='demo'?'Demodata. Ingen ändring påverkar er verksamhet.':client?.management?'Ändringar sparas på samma server som hemsidan.':'Läsläge – driftinställningar är inte aktiverade i denna anslutning.'}/>{capacityError&&<Notice kind="rose" text={capacityError+' Uppgifterna kan vara inaktuella.'}/>}
 <Section><Text style={layout.heading}>Kökskapacitet</Text>{metrics.length?<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{metrics.map(([label,value])=><View key={label} style={{width:'48%',padding:11,backgroundColor:tone.lavender,borderRadius:12,gap:5}}><Text style={layout.small}>{label}</Text><Text style={{fontSize:21,fontWeight:'800',color:tone.purple}}>{value}</Text></View>)}</View>:<Text style={layout.body}>Kapacitetsuppgifter saknas.</Text>}{client?.management&&capacity&&!capacityError&&<CapacityEditor management={client.management} current={capacity} refresh={refresh}/>}</Section>
 <Section><Text style={layout.heading}>Tillfälliga stängningar</Text>{capacity?capacity.closures.length?capacity.closures.map((c,i)=><View key={i} style={{gap:4}}><Text style={layout.strong}>{c.date||'Datum saknas'}</Text><Text style={layout.body}>{c.start!==null&&c.end!==null?minute(c.start)+'–'+minute(c.end):'Tid saknas'} · {c.message||'Stängt'}</Text></View>):<Text style={layout.body}>Inga registrerade tillfälliga stängningar i kapacitetssvaret.</Text>:<Text style={layout.body}>Uppgifter saknas.</Text>}</Section>
 {client?.management&&<><ClosuresPanel management={client.management} refresh={refresh}/><DiscountsPanel management={client.management}/><LoyaltyPanel management={client.management}/></>}
 {client&&<DeletionPanel client={client}/>}
 <Section><Text style={layout.heading}>Inloggad</Text><Text style={layout.strong}>{client?.name}</Text><Text style={layout.body}>{client?.mode==='demo'?'Demoläge – testordrar återställs när du loggar ut.':client?.canWrite?'Orderhantering aktiverad.':'Läsläge – inga riktiga orderändringar tillåts.'}</Text><Button label="Logga ut" icon="log-out-outline" secondary disabled={pushBusy} onPress={()=>setConfirm(true)}/></Section>
 <Confirm visible={force} title="Logga ut ändå?" body="Servern kunde inte bekräfta att pushnotiser stängts av. Stäng av Manila Admin-notiser i telefonens inställningar om du inte vill få fler generella signaler." onCancel={()=>setForce(false)} onConfirm={()=>{setForce(false);logout();}}/>
 <Confirm visible={confirm} title="Logga ut?" body="Den här sessionen och dess lokalt visade orderuppgifter rensas." onCancel={()=>setConfirm(false)} onConfirm={()=>{setConfirm(false);void disable().then(ok=>{if(ok)logout();else setForce(true);});}}/>
 </PageScroll></Page>;
}
