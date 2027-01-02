import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { metadata, origin, landingSchema } from '../src/utils/landingSeo.js'
import { renderLanding } from '../scripts/buildLandingPages.mjs'
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const source=read('index.html'), sitemap=read('public/sitemap.xml'), routes=read('src/App.jsx')
const vercel=JSON.parse(read('vercel.json'))
for(const key of ['business','loyalty','unlock'])test(key+' has unique indexable metadata, contents, canonical and route',()=>{
  const page=metadata[key],html=renderLanding(source,key)
  assert.equal((html.match(/<title>/g)||[]).length,1)
  assert.equal((html.match(/property="og:title"/g)||[]).length,1)
  assert.equal((html.match(/name="description"/g)||[]).length,1)
  assert.ok(html.includes('href="'+origin+page.path+'"'))
  assert.ok(html.includes('content="'+origin+page.path+'"'))
  assert.ok(html.includes('<h1>'))
  assert.equal(landingSchema(key).url,origin+page.path)
  assert.ok(routes.includes('path="'+page.path+'"'))
  assert.ok(sitemap.includes('<loc>'+origin+page.path+'</loc>'))
  assert.ok(vercel.rewrites.some(r=>r.source===page.path&&r.destination===page.path+'.html'))
  if(existsSync(new URL('../dist/index.html',import.meta.url))){
    const built=read('dist'+page.path+'.html')
    assert.ok(built.includes('href="'+origin+page.path+'"'))
    assert.ok(built.includes('src="/assets/'))
  }
})
test('old route redirects without duplicate sitemap entry',()=>{
  assert.ok(vercel.redirects.some(r=>r.source==='/rewards'&&r.destination==='/lojalitetsprogram'&&r.permanent))
  assert.ok(!sitemap.includes(origin+'/rewards'))
  assert.ok(routes.includes('path="/rewards" element={<Navigate to="/lojalitetsprogram" replace />'))
})
test('loyalty copy never implies enrollment or earnings before activation',()=>{
  const page=read('src/pages/Rewards/Rewards.jsx'),home=read('src/pages/Home/Home.jsx')
  assert.ok(page.includes('Lojalitetsprogrammet är inte aktivt just nu'))
  assert.ok(page.includes('state.enabled&&!token'))
  assert.ok(home.includes('loyaltyEnabled!==true'))
  assert.ok(home.includes('Inte aktivt ännu'))
})
