import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {webDir,screenshotDir} from '../platform/output.mjs'
const files=new Set(readdirSync(webDir))
const server=createServer((req,res)=>{
  const name=req.url.split('?')[0].split('/').at(-1)
  if(!files.has(name))return res.writeHead(404).end()
  res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.webp')?'image/webp':'text/html')
  res.end(readFileSync(webDir+'/'+name))
})
const hook=()=>{
 function install(){
  if(window.audioQA)return
  const starts=[],stops=[],contexts=[],native=window.AudioContext||window.webkitAudioContext
  window.audioQA={starts,stops,contexts}
  if(!native)return
  const ids=new WeakMap();let seq=0
  const source=native.prototype.createBufferSource,osc=native.prototype.createOscillator
  native.prototype.createBufferSource=function(...a){
    const n=source.apply(this,a),id=++seq;ids.set(n,id)
    const start=n.start,stop=n.stop,context=this
    n.start=function(...args){
      starts.push({id,loop:n.loop,kind:n.loop?'music':'sfx',duration:n.buffer?.duration,sampleRate:n.buffer?.sampleRate,channels:n.buffer?.numberOfChannels,loopStart:n.loopStart,loopEnd:n.loopEnd,args,at:context.currentTime})
      return start.apply(this,args)
    }
    n.stop=function(...args){stops.push({id,args,at:context.currentTime});return stop.apply(this,args)}
    return n
  }
  native.prototype.createOscillator=function(...a){
    const n=osc.apply(this,a),id=++seq,context=this;ids.set(n,id)
    const start=n.start,stop=n.stop
    n.start=function(...args){starts.push({id,loop:false,kind:'osc',at:context.currentTime});return start.apply(this,args)}
    n.stop=function(...args){stops.push({id,args,at:context.currentTime});return stop.apply(this,args)}
    return n
  }
  const resume=native.prototype.resume
  native.prototype.resume=function(){contexts.push(this.state);return resume.call(this)}
 }
 install()
 if(window===top){
  // srcdoc sandbox initialization is also instrumented before any scene code.
  const descriptor=Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype,'srcdoc')
  Object.defineProperty(HTMLIFrameElement.prototype,'srcdoc',{...descriptor,set(html){
    descriptor.set.call(this,html.replace(/<script(?:\s[^>]*)?>/i,tag=>tag+'('+install.toString()+')();'))
  }})
 }
}
const stages=['upside-down-street','carrot-rescue','next-stop','gold-coast','mushroom-street']
const channels=['lengmian-junman','maigei']
const browser=await chromium.launch({channel:'chrome'})
mkdirSync(screenshotDir,{recursive:true})
const rows=[]
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port+'/toy/lengmian-junman/index.html'
try{
 for(const role of channels)for(const [i,stage] of stages.entries()){
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.setDefaultTimeout(12000)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(hook)
  await page.goto(url)
  const name=role==='maigei'?'麦给':'冷面俊男'
  // Real initial click unlocks WebAudio. Later levels are valid controlled saves.
  if(i){
   await page.evaluate(({role,stage,completed})=>{
     const state=Adventure.begin(role,stage);state.completed=completed
     localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(state))
   },{role,stage,completed:stages.slice(0,i)})
   await page.reload();await page.getByRole('button',{name:/继续 ·/}).click()
  }else await page.getByRole('button',{name:new RegExp(name)}).click()
  await page.locator('iframe').waitFor();await page.locator('.loading').waitFor({state:'detached'})
  const frame=page.frames()[1]
  await frame.locator('canvas').waitFor()
  await page.waitForFunction(()=>audioQA.starts.some(x=>x.loop),null,{polling:50})
  const snapshot=()=>page.evaluate(()=>JSON.parse(JSON.stringify(audioQA)))
  const lastLoop=async()=> (await snapshot()).starts.filter(x=>x.loop).at(-1)
  const loop=await lastLoop()
  assert.equal(loop.sampleRate,24000);assert.equal(loop.channels,2);assert(loop.duration>12&&loop.duration<21)
  await frame.locator('canvas').click({position:{x:640,y:320}})
  await page.keyboard.press('KeyN')
  await page.waitForFunction(id=>audioQA.stops.some(x=>x.id===id),loop.id,{polling:30})
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('junman.audio.v1')).music),false)
  await page.keyboard.press('KeyJ')
  await page.waitForTimeout(180)
  assert.equal((await lastLoop()).id,loop.id,'SFX does not start music when music disabled')
  await page.keyboard.press('KeyN')
  await page.waitForFunction(id=>audioQA.starts.filter(x=>x.loop).at(-1)?.id!==id,loop.id,{polling:30})
  const restored=await lastLoop()
  await page.keyboard.press('KeyM')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('junman.audio.v1')).sfx),false)
  await page.waitForTimeout(350)
  const fxCount=await frame.evaluate(()=>audioQA.starts.length)
  await page.keyboard.press('KeyJ');await page.waitForTimeout(450)
  assert.equal(await frame.evaluate(()=>audioQA.starts.length),fxCount,'SFX mute suppresses new sounds')
  assert.equal((await lastLoop()).id,restored.id,'mute SFX does not stop music')
  // Pause stops background; normal input while paused cannot create a new voice.
  await page.keyboard.press('Escape')
  await page.waitForFunction(id=>audioQA.stops.some(x=>x.id===id),restored.id,{polling:30})
  await page.keyboard.press('ArrowRight');await page.waitForTimeout(160)
  assert.equal((await lastLoop()).id,restored.id)
  await page.keyboard.press('Escape')
  await page.waitForFunction(id=>audioQA.starts.filter(x=>x.loop).at(-1)?.id!==id,restored.id,{polling:30})
  const child=await frame.evaluate(()=>JSON.parse(JSON.stringify(audioQA)))
  assert(child.starts.every(x=>!x.loop),'no old looping wind remains')
  assert.deepEqual(errors,[])
  rows.push({role,stage,trackDuration:loop.duration,hostLoops:(await snapshot()).starts.filter(x=>x.loop).length,childLoopCount:child.starts.filter(x=>x.loop).length,errors})
  console.log(JSON.stringify(rows.at(-1)));await page.close()
 }
 writeFileSync(screenshotDir+'/music-browser.json',JSON.stringify(rows,null,2))
}finally{await browser.close();server.close()}
