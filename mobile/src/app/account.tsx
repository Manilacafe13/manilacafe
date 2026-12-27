import {useState} from 'react';
import {TextInput,View,Alert} from 'react-native';
import {router} from 'expo-router';
import {useAccount} from '../AccountContext';
import {Text} from '../components/Typography';
import {Screen,Section,layout} from '../components/Sections';
import {Button,openWebsite} from '../components/UI';
import {tone} from '../theme';
import {formatPrice} from '../catalog';
export default function AccountScreen(){
 const {available,account,rewards,loading,error,login,register,requestDeletion,logout,refresh}=useAccount();
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[message,setMessage]=useState('');
 const [creating,setCreating]=useState(false),[name,setName]=useState(''),[deleting,setDeleting]=useState(false),[busy,setBusy]=useState(false);
 const submit=async()=>{setMessage('');try{if(creating)await register(name,email,password);else await login(email,password);setPassword('');}catch(e){setMessage(e instanceof Error?e.message:'Inloggningen misslyckades.');}};
 const sendDeletion=async()=>{setBusy(true);setMessage('');try{await requestDeletion(password);setDeleting(false);setPassword('');}catch(e){setMessage(e instanceof Error?e.message:'Begäran kunde inte skickas.');}finally{setBusy(false);}};
 const input={minHeight:48,padding:12,borderWidth:1,borderColor:tone.border,borderRadius:12,color:tone.plum};
 return <Screen><Text style={layout.title}>Mitt Manila</Text>
 {!available?<Section><Text style={layout.heading}>Mitt konto</Text><Text style={layout.body}>Kontot är ännu inte aktiverat i denna appmiljö.</Text><Button label="Mitt konto på hemsidan" onPress={()=>openWebsite('/myorders')}/></Section>:!account?<Section><Text style={layout.heading}>{creating?'Skapa konto':'Logga in'}</Text>
 {creating?<TextInput style={input} placeholder="Namn" value={name} onChangeText={setName} maxLength={80} autoCapitalize="words" accessibilityLabel="Namn"/>:<Text style={layout.body}>Använd samma konto som på manilacafe.se.</Text>}
 <TextInput style={input} placeholder="E-post" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254} accessibilityLabel="E-post"/>
 <TextInput style={input} placeholder={creating?'Lösenord – minst 8 tecken':'Lösenord'} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" accessibilityLabel="Lösenord"/>
 {creating&&<Text style={layout.body}>Läs hur vi behandlar dina uppgifter.</Text>}{creating&&<Button secondary label="Integritetspolicy" onPress={()=>openWebsite('/integritet')}/>}
 <Button label={creating?'Skapa konto':'Logga in'} disabled={loading||!email.trim()||!password||(creating&&(name.trim().length<2||password.length<8))} onPress={()=>void submit()}/>
 <Button secondary label={creating?'Jag har redan konto':'Skapa konto'} disabled={loading} onPress={()=>{setCreating(x=>!x);setPassword('');setMessage('');}}/>
 </Section>:<>
 <Section><Text style={layout.heading}>Hej, {account.name}!</Text>{rewards&&<><Text style={{fontWeight:'800',fontSize:26,color:tone.purple}}>{rewards.count} stämplar</Text><Text style={layout.body}>{rewards.enabled?'Manila Rewards':'Lojalitetsprogrammet är pausat'}</Text>{rewards.rewards.map((r,i)=><Text key={i} style={layout.body}>{r.state==='available'?'Tillgänglig belöning':'Reserverad belöning'} · upp till {formatPrice(r.capOre/100)}</Text>)}</>}<Button secondary label="Uppdatera konto" icon="refresh-outline" onPress={()=>void refresh()}/></Section>
 <Section><Text style={layout.heading}>Mina beställningar</Text>{account.orders.length===0?<Text style={layout.body}>Inga betalda beställningar ännu.</Text>:account.orders.map(o=><View key={o.reference} style={{paddingVertical:12,borderTopWidth:1,borderColor:tone.border,gap:5}}><Text style={layout.strong}>#{o.reference} · {o.status}</Text><Text style={layout.body}>{Number.isFinite(Date.parse(o.date))?new Intl.DateTimeFormat('sv-SE',{dateStyle:'medium',timeZone:'Europe/Stockholm'}).format(new Date(o.date)):''} {o.amount!==null?'· '+formatPrice(o.amount):''}</Text>{o.items.map((i,n)=><Text key={n} style={layout.body}>{i.quantity} × {i.name}</Text>)}{o.tracking&&!o.tracking.terminal&&<Button secondary label="Följ beställningen" onPress={()=>router.push({pathname:'/track',params:{reference:o.reference}})}/>}</View>)}</Section>
 <Section><Text style={layout.heading}>Hantera konto</Text>
 {account.deletionRequestedAt?<Text style={layout.body}>Din begäran om kontoradering är mottagen. Vi återkommer via e-post när den har behandlats.</Text>:deleting?<><Text style={layout.body}>Vi behandlar raderingen manuellt och bekräftar via e-post. Uppgifter som måste bevaras enligt lag hanteras separat. Dina aktiva beställningar påverkas inte av begäran.</Text><TextInput style={input} placeholder="Bekräfta lösenord" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" accessibilityLabel="Bekräfta lösenord"/><Button label="Skicka begäran" disabled={busy||!password} onPress={()=>void sendDeletion()}/><Button secondary label="Avbryt" disabled={busy} onPress={()=>{setDeleting(false);setPassword('');setMessage('');}}/></>:<Button secondary label="Begär att radera mitt konto" onPress={()=>{setPassword('');setMessage('');setDeleting(true);}}/>}
 </Section>
 <Button secondary label="Logga ut" onPress={()=>Alert.alert('Logga ut?','Ditt kontos beställningshistorik tas bort från den här enheten. Privata orderlänkar som sparats separat finns kvar.',[{text:'Avbryt',style:'cancel'},{text:'Logga ut',onPress:()=>void logout().catch(()=>setMessage('Kontot har stängts men säker lagring kunde inte rensas. Försök igen.'))}])}/>
 </>}
 {!!(message||error)&&<Text style={{color:tone.rose}}>{message||error}</Text>}
 </Screen>;
}
