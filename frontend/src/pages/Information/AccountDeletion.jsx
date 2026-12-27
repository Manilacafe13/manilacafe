import React,{useContext,useRef,useState} from 'react';
import {StoreContext} from '../../context/StoreContext';

export default function AccountDeletion(){
 const {url}=useContext(StoreContext),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[message,setMessage]=useState(''),[done,setDone]=useState(false),[busy,setBusy]=useState(false),lock=useRef(false);
 async function submit(event){
  event.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setMessage('');
  try{
   const base=new URL(url);if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('En säker anslutning krävs.');
   const post=async(path,body,token)=>{const response=await fetch(base.origin+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),redirect:'error',cache:'no-store'});if(!response.ok)throw Error(response.status===429?'För många försök. Vänta en stund.':'Begäran kunde inte bekräftas. Kontrollera dina uppgifter.');const data=await response.json();if(data.success!==true)throw Error('Begäran kunde inte bekräftas.');return data;};
   const auth=await post('/api/user/login',{email:email.trim().toLowerCase(),password});
   if(typeof auth.token!=='string'||!auth.token)throw Error('Inloggningen kunde inte bekräftas.');
   const result=await post('/api/user/account-deletion',{password},auth.token);
   if(!Number.isFinite(Date.parse(result.data?.requestedAt)))throw Error('Begäran kunde inte bekräftas.');
   setDone(true);setPassword('');setEmail('');
  }catch(error){setMessage(error.message||'Försök igen.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <main style={{maxWidth:540,margin:'60px auto',padding:'20px',color:'#321944'}}>
  <h1>Radera mitt Manila Café-konto</h1>
  {done?<p role="status">Din begäran är mottagen. Vi återkommer via e-post när den har behandlats.</p>:<><p>Logga in för att begära permanent radering. Vi behandlar begäran manuellt och bekräftar via e-post. Uppgifter som måste bevaras enligt lag hanteras separat.</p>
  <form onSubmit={submit} style={{display:'grid',gap:12,marginTop:24}}>
   <label>E-post<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254} style={{display:'block',width:'100%',padding:12,border:'1px solid #d6c6e5',borderRadius:8}}/></label>
   <label>Lösenord<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} style={{display:'block',width:'100%',padding:12,border:'1px solid #d6c6e5',borderRadius:8}}/></label>
   <button disabled={busy} type="submit" style={{padding:14,background:'#7040a0',color:'#fff',border:0,borderRadius:8,fontWeight:700}}>{busy?'Skickar…':'Begär kontoradering'}</button>
   {message&&<p role="alert">{message}</p>}
  </form></>}
  <p style={{marginTop:24}}>Behöver du hjälp? Kontakta <a href="mailto:info@manilacafe.se">info@manilacafe.se</a>.</p>
  <a href="/integritet">Integritetspolicy</a>
 </main>;
}
