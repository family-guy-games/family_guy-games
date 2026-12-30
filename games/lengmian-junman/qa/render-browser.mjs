// Real published web entry at DPR2: observe RAF and actual Canvas drawing
// without changing any gameplay source, inputs, time, resolution or state.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readdirSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {webDir,screenshotDir} from '../platform/output.mjs'
const files=new Set(readdirSync(webDir)),stages=['upside-down-street','carrot-rescue','next-stop','gold-coast','mushroom-street']
const server=createServer((req,res)=>{
 const name=decodeURIComponent(req.url.split('?')[0]).replace('/toy/lengmian-junman/','')
 if(name==='favicon.ico'){res.writeHead(204).end();return}
 if(!files.has(name)){res.writeHead(404).end();return}
 res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.webp')?'image/webp':'text/html')
 res.end(readFileSync(webDir+'/'+name))
})
const hook=()=>{
 function install(){
  if(window.renderQA)return
  let active=false,drew=false
  const raf=requestAnimationFrame.bind(window),frames=[],paint=[],cost=[]
  window.requestAnimationFrame=fn=>raf(ts=>{
   const begin=performance.now()
   active=true;drew=false
   try{return fn(ts)}finally{active=false;frames.push(ts);if(drew){paint.push(ts);cost.push(performance.now()-begin)}}
  })
  for(const name of ['drawImage','fillRect','fill']){
   const fn=CanvasRenderingContext2D.prototype[name]
   CanvasRenderingContext2D.prototype[name]=function(...args){if(active)drew=true;return fn.apply(this,args)}
  }
  window.renderQA={reset(){frames.length=paint.length=cost.length=0},result(){
   const unique=[...new Set(paint)],end=frames.at(-1),begin=frames[0],dt=(end-begin)/1000
   const sorted=[...cost].sort((a,b)=>a-b)
   return {dpr:devicePixelRatio,canvas:[document.querySelector('canvas').width,document.querySelector('canvas').height],raf:frames.length,paints:unique.length,seconds:dt,fps:unique.length/dt,p95:sorted[Math.min(sorted.length-1,Math.floor(sorted.length*.95))]}
  }}
 }
 install()
 if(window===top){
  const descriptor=Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype,'srcdoc')
  Object.defineProperty(HTMLIFrameElement.prototype,'srcdoc',{...descriptor,set(html){descriptor.set.call(this,html.replace(/<script(?:\s[^>]*)?>/i,tag=>tag+'('+install.toString()+')();'))}})
 }
}
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port+'/toy/lengmian-junman/index.html',browser=await chromium.launch({channel:'chrome'})
const report=[]
try{
 for(const [i,stage] of stages.entries()){
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:2}),errors=[],failed=[]
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',q=>failed.push(q.url()));page.on('response',q=>{if(q.status()>=400)failed.push(q.url())})
  await page.addInitScript(hook);await page.goto(url)
  if(i){
   await page.evaluate(({stage,completed})=>{const run=Adventure.begin('lengmian-junman',stage);run.completed=completed;localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(run))},{stage,completed:stages.slice(0,i)})
   await page.reload();await page.getByRole('button',{name:/继续 ·/}).click()
  }else await page.getByRole('button',{name:/冷面俊男/}).click()
  await page.locator('iframe').waitFor();await page.locator('.loading').waitFor({state:'detached'})
  await page.waitForTimeout(300) // let the genuine host's reveal/go unseal the iframe
  const f=page.frames()[1],box=await f.locator('canvas').boundingBox()
  assert(box)
  const point={x:box.x+box.width*.50,y:box.y+box.height*.42}
  const target=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,point)
  assert.equal(target,'IFRAME','actual CSS center should reach sandbox')
  await page.mouse.click(point.x,point.y)
  assert.equal(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME')
  await f.waitForFunction(()=>!!window.renderQA)
  await f.evaluate(()=>renderQA.reset())
  await page.keyboard.down('KeyD');await page.keyboard.down('KeyJ');await page.waitForTimeout(1800);await page.keyboard.up('KeyJ');await page.keyboard.up('KeyD')
  const r=await f.evaluate(()=>renderQA.result())
  assert.equal(r.dpr,2);assert.deepEqual(r.canvas,[1280,720]);assert(r.raf>15&&r.paints>10&&r.seconds>1.1,'actual game running and rendering')
  // One partially sampled frame at each endpoint; nominal live cap is 60.
  assert(r.fps<63,'live world paint cadence capped: '+JSON.stringify(r))
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
  report.push({stage,...r,errors,failed});console.log(JSON.stringify(report.at(-1)));await page.close()
 }
 mkdirSync(screenshotDir,{recursive:true});writeFileSync(screenshotDir+'/render-browser.json',JSON.stringify(report,null,2))
}finally{await browser.close();server.close()}
