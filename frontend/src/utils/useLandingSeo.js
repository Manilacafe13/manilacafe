import { useEffect } from 'react'
import { metadata, origin, imageUrl, imageAlt, landingSchema } from './landingSeo.js'

function setMeta(attribute,key,content) {
  let tag = document.head.querySelector(`meta[${attribute}="${key}"]`)
  if (!tag) { tag = document.createElement('meta'); tag.setAttribute(attribute,key); document.head.appendChild(tag) }
  tag.setAttribute('content',content)
}
function apply(key) {
  const page = metadata[key]
  document.title=page.title
  const canonical=document.head.querySelector('link[rel="canonical"]')
  if(canonical)canonical.setAttribute('href',origin+page.path)
  setMeta('name','description',page.description)
  for(const [name,value] of Object.entries({'og:title':page.title,'og:description':page.description,'og:url':origin+page.path,'og:image':imageUrl,'og:image:alt':imageAlt}))
    setMeta('property',name,value)
  for(const [name,value] of Object.entries({'twitter:title':page.title,'twitter:description':page.description,'twitter:image':imageUrl}))
    setMeta('name',name,value)
  document.getElementById('landing-structured-data')?.remove()
  const schema=landingSchema(key)
  if(schema){
    const tag=document.createElement('script')
    tag.id='landing-structured-data';tag.type='application/ld+json';tag.textContent=JSON.stringify(schema)
    document.head.appendChild(tag)
  }
}
export function useLandingSeo(key) {
  useEffect(()=>{apply(key);return ()=>apply('home')},[key])
}
