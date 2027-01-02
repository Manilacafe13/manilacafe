import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { metadata, origin, landingSchema } from '../src/utils/landingSeo.js'

const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function renderLanding(html,key){
  const page=metadata[key]
  if(!page || key==='home')throw new Error('Invalid landing page')
  const url=origin+page.path
  const tags=[
    ['name','description',page.description],['property','og:title',page.title],
    ['property','og:description',page.description],['property','og:url',url],
    ['name','twitter:title',page.title],['name','twitter:description',page.description]
  ]
  function replaceOne(pattern,replacement){
    if(!pattern.test(html))throw new Error('Missing HTML template tag: '+pattern)
    html=html.replace(pattern,()=>replacement)
  }
  replaceOne(/<title>[\s\S]*?<\/title>/i,'<title>'+escape(page.title)+'</title>')
  replaceOne(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,'<link rel="canonical" href="'+url+'">')
  for(const [attr,name,content] of tags){
    replaceOne(new RegExp('<meta\\s+'+attr+'="'+name+'"\\s+content="[^"]*"\\s*\\/?>','i'),'<meta '+attr+'="'+name+'" content="'+escape(content)+'">')
  }
  replaceOne(/<\/head>/i,'<script type="application/ld+json" id="landing-structured-data">'+JSON.stringify(landingSchema(key)).replaceAll('<','\\u003c')+'</script>\n</head>')
  const sections=page.sections.map(([h,p])=>'<section><h2>'+escape(h)+'</h2><p>'+escape(p)+'</p></section>').join('')
  replaceOne(/<div id="root"><\/div>/,'<div id="root"><main><h1>'+escape(page.heading)+'</h1><p>'+escape(page.text)+'</p>'+sections+'<p><a href="/">Till menyn</a></p></main></div>')
  return html
}
async function build(){
  const dist=new URL('../dist/',import.meta.url)
  const html=await readFile(new URL('index.html',dist),'utf8')
  for(const key of ['business','loyalty','unlock']){
    await writeFile(new URL(metadata[key].path.slice(1)+'.html',dist),renderLanding(html,key))
  }
}
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]) await build()
