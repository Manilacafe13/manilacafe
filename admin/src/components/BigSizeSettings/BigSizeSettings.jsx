import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'

export default function BigSizeSettings({ product, url, onSaved }) {
  const [values,setValues] = useState({ leadHours:48, servings:'', size:'' })
  const [saving,setSaving] = useState(false)
  useEffect(() => {
    setValues({ leadHours:product.bigSize?.leadHours ?? 48, servings:product.bigSize?.servings ?? '', size:product.bigSize?.size ?? '' })
  }, [product._id, product.bigSize?.leadHours, product.bigSize?.servings, product.bigSize?.size])
  const change = e => setValues(prev => ({...prev,[e.target.name]:e.target.value}))
  async function save() {
    if (saving) return
    const hours = Number(values.leadHours)
    if (!Number.isInteger(hours) || hours < 24 || hours > 168) return toast.error('Ange 24–168 hela timmar.')
    const token = localStorage.getItem('token')
    if (!token) return toast.error('Logga in som administratör.')
    setSaving(true)
    try {
      const response = await axios.post(`${url}/api/food/big-size`,{id:product._id,bigSize:{...values,leadHours:hours}},{headers:{Authorization:`Bearer ${token}`}})
      if (!response.data?.success || !response.data?.data?.bigSize) throw new Error(response.data?.message || 'Kunde inte spara.')
      onSaved(response.data.data)
      toast.success('Big Size-inställningarna har sparats.')
    } catch (error) { toast.error(error.response?.data?.message || error.message) }
    finally { setSaving(false) }
  }
  return <fieldset style={{display:'grid',gap:8,border:'1px solid #d6c6e8',borderRadius:10,padding:12,minWidth:0}}>
    <legend>Big Size</legend>
    <label>Förbeställning (timmar)<input style={{display:'block',width:'100%'}} type="number" min="24" max="168" step="1" name="leadHours" value={values.leadHours} onChange={change} disabled={saving} /></label>
    <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>{[24,48,72,168].map(h => <button key={h} type="button" disabled={saving} aria-pressed={Number(values.leadHours)===h} onClick={()=>setValues(v=>({...v,leadHours:h}))}>{h} h</button>)}</div>
    <label>Portionsantal<input style={{display:'block',width:'100%'}} name="servings" value={values.servings} maxLength={60} onChange={change} disabled={saving} /></label>
    <label>Storlek<input style={{display:'block',width:'100%'}} name="size" value={values.size} maxLength={60} onChange={change} disabled={saving} /></label>
    <button className="save-stock-button" type="button" disabled={saving} onClick={save}>{saving?'Sparar…':'Spara Big Size'}</button>
  </fieldset>
}
