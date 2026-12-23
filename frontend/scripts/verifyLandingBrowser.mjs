import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { chromium } from 'playwright'
import { metadata, origin } from '../src/utils/landingSeo.js'
const dist=resolve('dist')
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2'}
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname
  if(path==='/rewards'){res.writeHead(308,{Location:'/lojalitetsprogram'});return res.end()}
  const relative=path==='/'?'index.html':path==='/foretag'||path==='/lojalitetsprogram'?path.slice(1)+'.html':path.slice(1)
  let file=resolve(dist,relative)
  if(!file.startsWith(dist+sep)){res.writeHead(404);return res.end()}
  try{
    let data
    try{data=await readFile(file)}catch{file=resolve(dist,'index.html');data=await readFile(file)}
    res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(data)
  }catch{res.writeHead(500);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const base='http://127.0.0.1:'+server.address().port
let browser
try{
  browser=await chromium.launch({headless:true})
  for(const viewport of [{width:1280,height:900},{width:375,height:812}]){
    const context=await browser.newContext({viewport})
    let enabled=false, writes=0
    await context.addInitScript(()=>localStorage.setItem('manilacafe_cookie_consent','rejected'))
    await context.route('**/*',async route=>{
      const req=route.request(),u=new URL(req.url())
      if(u.pathname.startsWith('/api/')){
        if(!['GET','OPTIONS'].includes(req.method()))writes++
        const data=u.pathname==='/api/loyalty/public'?{success:true,enabled,minimumOre:10000,firstCapOre:6000,secondCapOre:10000,firstProducts:[],secondProducts:[]}:u.pathname==='/api/food/list'?{success:true,data:[]}:{success:false}
        return route.fulfill({status:200,json:data,headers:{'access-control-allow-origin':'*'}})
      }
      if(u.origin===base)return route.continue()
      return route.abort()
    })
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const checkWidth=async()=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'horizontal overflow '+viewport.width)
    }
    const checkSeo=async key=>{
      assert.equal(await page.title(),metadata[key].title)
      assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),origin+metadata[key].path)
      assert.equal(await page.locator('meta[property="og:title"]').count(),1)
    }
    await page.goto(base)
    await page.locator('.manila-discover-business').waitFor()
    await page.getByText('Inte aktivt ännu',{exact:true}).waitFor()
    assert.equal(await page.locator('.manila-discover-card').count(),2)
    assert.equal(await page.locator('.manila-special-nav a').count(),2)
    assert.equal(await page.locator('.manila-discover-card img, .manila-discover-card picture').count(),0,'discovery cards are text only')
    assert.equal(await page.locator('.manila-discover-card .manila-discover-cta').count(),2)
    assert.ok(await page.locator('.manila-discover-rewards .manila-discover-cta').isVisible())
    await checkWidth()
    await page.locator('.manila-discover-business').click()
    await page.getByRole('heading',{name:'Företag & event',exact:true}).waitFor()
    await page.getByRole('heading',{name:'Offertförfrågan',exact:true}).waitFor()
    await checkSeo('business')
    await page.locator('.cp-hero-cta').click()
    assert.ok(page.url().endsWith('#offertforfragan'))
    await page.getByRole('radio',{name:'Event & möten'}).check()
    assert.equal(await page.getByRole('radio',{name:'Event & möten'}).isChecked(),true)
    assert.equal(await page.locator('form.cp-form').evaluate(el=>el.checkValidity()),false)
    await checkWidth()
    await page.locator('.manila-special-nav a[href="/lojalitetsprogram"]').click()
    await page.getByText('Planerade belöningar och villkor',{exact:true}).waitFor()
    await checkSeo('loyalty')
    assert.ok((await page.locator('.mr-levels').innerText()).includes('60 kr'))
    assert.ok((await page.locator('.mr-levels').innerText()).includes('100 kr'))
    assert.equal(await page.getByRole('button',{name:'Logga in / skapa konto'}).count(),0)
    await checkWidth()
    await page.goto(base+'/rewards')
    await page.getByText('Planerade belöningar och villkor',{exact:true}).waitFor()
    assert.ok(page.url().endsWith('/lojalitetsprogram'))
    enabled=true
    await page.reload()
    await page.getByRole('button',{name:'Logga in / skapa konto'}).waitFor()
    await page.getByRole('button',{name:'Logga in / skapa konto'}).click()
    assert.ok(await page.locator('.login-popup').isVisible())
    assert.equal(writes,0,'only read-only requests')
    assert.deepEqual(errors,[])
    console.log('PASS desktop/mobile width '+viewport.width+': text-only home cards, navigation, offer form, rewards settings, login, SEO, redirect')
    await context.close()
  }
}finally{await browser?.close();await new Promise(r=>server.close(r))}
