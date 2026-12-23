import {useEffect,useState} from 'react'
export default function CustomerPlansCount(){
  const [count,setCount]=useState(null)
  useEffect(()=>{
    const controller=new AbortController()
    const base=(import.meta.env.VITE_API_URL||(import.meta.env.DEV?'http://localhost:4000':'')).replace(/\/+$/,'')
    let busy=false
    async function refresh(){
      if(busy||controller.signal.aborted||document.visibilityState==='hidden')return
      const token=localStorage.getItem('token')
      if(!token||!base)return
      busy=true
      try{
        const r=await fetch(`${base}/api/customer-plans/admin/count`,{headers:{Authorization:`Bearer ${token}`},signal:controller.signal,cache:'no-store'})
        const d=await r.json()
        if(!controller.signal.aborted)setCount(r.ok&&d.success&&Number.isSafeInteger(d.count)?d.count:null)
      }catch{if(!controller.signal.aborted)setCount(null)}finally{busy=false}
    }
    void refresh()
    const t=setInterval(refresh,60000)
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('manilacafe:customer-plans-updated',refresh)
    return()=>{controller.abort();clearInterval(t);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('manilacafe:customer-plans-updated',refresh)}
  },[])
  if(count===null||count===0)return null
  return <span className="manila-orders-menu-count" title={`${count} nya företagsförfrågningar`} aria-label={`${count} nya företagsförfrågningar`} style={{display:'inline-flex',alignItems:'center',justifyContent:'center',borderRadius:999,background:'#7950ab',color:'white',fontSize:12,minWidth:22,height:22,padding:'0 5px',flexShrink:0,fontWeight:700}}>{count>99?'99+':count}</span>
}
