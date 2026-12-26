import {useState} from 'react';
import {Image,KeyboardAvoidingView,Platform,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useAdmin} from '../AdminContext';
import {Text} from '../components/Typography';
import {Button,Notice,Section,layout} from '../components/UI';
import {fonts,tone} from '../theme';
export default function SignIn(){
 const {login,demo}=useAdmin();
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const signIn=async()=>{if(busy||!email.trim()||!password)return;setBusy(true);setError('');try{await login(email,password);setPassword('');}catch(e){setError(e instanceof Error?e.message:'Inloggningen misslyckades.');setPassword('');}finally{setBusy(false);}};
 return <SafeAreaView style={s.page}><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
  <View style={s.hero}><View style={s.logo}><Image source={require('../../assets/manila-logo.png')} style={{height:66,width:95}} resizeMode="contain"/></View><Text style={s.title}>Manila Admin</Text><Text style={s.subtitle}>Er verksamhet. Ett ställe.</Text></View>
  <View style={s.body}><Section style={{padding:19,gap:14}}><Text style={layout.heading}>Logga in som administratör</Text><Text style={layout.body}>Använd ditt befintliga admin-konto. Servern verifierar behörigheten.</Text>
  <View style={{gap:6}}><Text style={layout.strong}>E-post</Text><TextInput value={email} onChangeText={setEmail} accessibilityLabel="E-post" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" placeholder="din e-postadress" placeholderTextColor={tone.dim} style={s.input}/></View>
  <View style={{gap:6}}><Text style={layout.strong}>Lösenord</Text><TextInput value={password} onChangeText={setPassword} accessibilityLabel="Lösenord" secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" placeholder="Ditt lösenord" placeholderTextColor={tone.dim} style={s.input}/></View>
  {error&&<Notice kind="rose" text={error}/>}
  <Button label={busy?'Loggar in…':'Logga in'} icon="lock-closed-outline" disabled={busy||!email.trim()||!password} onPress={()=>void signIn()}/>
  <Text style={layout.small}>Inloggningsuppgifter sparas inte på enheten. Anslutning via HTTPS.</Text></Section>
  <Section style={{backgroundColor:tone.lavender}}><View style={{flexDirection:'row',gap:10,alignItems:'center'}}><Ionicons name="flask-outline" size={25} color={tone.purple}/><Text style={layout.heading}>Testa först</Text></View><Text style={layout.body}>Prova kökschecklistan, avhämtning och leverans med fiktiva ordrar. Ingen riktig beställning ändras.</Text><Button label="Starta demoläge" secondary icon="play-outline" disabled={busy} onPress={demo}/></Section></View>
 </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:tone.chrome},content:{flexGrow:1,alignItems:'center',backgroundColor:tone.background},hero:{width:'100%',backgroundColor:tone.chrome,paddingHorizontal:24,paddingTop:30,paddingBottom:31,alignItems:'center',gap:9},logo:{width:110,height:81,backgroundColor:tone.lavender,borderRadius:17,alignItems:'center',justifyContent:'center'},title:{fontFamily:fonts.display,fontSize:35,color:tone.white},subtitle:{color:tone.gold,fontSize:15},body:{padding:17,width:'100%',maxWidth:500,gap:14,paddingBottom:30},input:{minHeight:48,paddingHorizontal:13,paddingVertical:10,borderRadius:11,borderWidth:1,borderColor:tone.border,backgroundColor:tone.background,color:tone.plum,fontSize:16}});
