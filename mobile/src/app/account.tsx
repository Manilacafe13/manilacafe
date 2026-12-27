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
 const {available,account,rewards,loading,error,login,logout,refresh}=useAccount();
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[message,setMessage]=useState('');
 const submit=async()=>{setMessage('');try{await login(email,password);setPassword('');}catch(e){setMessage(e instanceof Error?e.message:'Inloggningen misslyckades.');}};
 const input={minHeight:48,padding:12,borderWidth:1,borderColor:tone.border,borderRadius:12,color:tone.plum};
 return <Screen><Text style={layout.title}>Mitt Manila</Text>
 {!available?<Section><Text style={layout.heading}>Mitt konto</Text><Text style={layout.body}>Kontot är ännu inte aktiverat i denna appmiljö.</Text><Button label="Mitt konto på hemsidan" onPress={()=>openWebsite('/myorders')}/></Section>:!account?<Section><Text style={layout.heading}>Logga in</Text><Text style={layout.body}>Använd samma konto som på manilacafe.se. Dina betalda beställningar från hemsidan och appen visas automatiskt.</Text><TextInput style={input} placeholder="E-post" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} accessibilityLabel="E-post"/><TextInput style={input} placeholder="Lösenord" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" accessibilityLabel="Lösenord"/><Button label="Logga in" disabled={loading||!email.trim()||!password} onPress={()=>void submit()}/><Button secondary label="Skapa konto på hemsidan" onPress={()=>openWebsite('/myorders')}/></Section>:<>
 <Section><Text style={layout.heading}>Hej, {account.name}!</Text>{rewards&&<><Text style={{fontWeight:'800',fontSize:26,color:tone.purple}}>{rewards.count} stämplar</Text><Text style={layout.body}>{rewards.enabled?'Manila Rewards':'Lojalitetsprogrammet är pausat'}</Text>{rewards.rewards.map((r,i)=><Text key={i} style={layout.body}>{r.state==='available'?'Tillgänglig belöning':'Reserverad belöning'} · upp till {formatPrice(r.capOre/100)}</Text>)}</>}<Button secondary label="Uppdatera konto" icon="refresh-outline" onPress={()=>void refresh()}/></Section>
 <Section><Text style={layout.heading}>Mina beställningar</Text>{account.orders.length===0?<Text style={layout.body}>Inga betalda beställningar ännu.</Text>:account.orders.map(o=><View key={o.reference} style={{paddingVertical:12,borderTopWidth:1,borderColor:tone.border,gap:5}}><Text style={layout.strong}>#{o.reference} · {o.status}</Text><Text style={layout.body}>{Number.isFinite(Date.parse(o.date))?new Intl.DateTimeFormat('sv-SE',{dateStyle:'medium',timeZone:'Europe/Stockholm'}).format(new Date(o.date)):''} {o.amount!==null?'· '+formatPrice(o.amount):''}</Text>{o.items.map((i,n)=><Text key={n} style={layout.body}>{i.quantity} × {i.name}</Text>)}{o.tracking&&!o.tracking.terminal&&<Button secondary label="Följ beställningen" onPress={()=>router.push({pathname:'/track',params:{reference:o.reference}})}/>}</View>)}</Section>
 <Button secondary label="Logga ut" onPress={()=>Alert.alert('Logga ut?','Ditt kontos beställningshistorik tas bort från den här enheten. Privata orderlänkar som sparats separat finns kvar.',[{text:'Avbryt',style:'cancel'},{text:'Logga ut',onPress:()=>void logout().catch(()=>setMessage('Kontot har stängts men säker lagring kunde inte rensas. Försök igen.'))}])}/>
 </>}
 {!!(message||error)&&<Text style={{color:tone.rose}}>{message||error}</Text>}
 </Screen>;
}
