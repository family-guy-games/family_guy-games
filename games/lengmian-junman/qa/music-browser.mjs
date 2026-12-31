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
  // Tap the real WebAudio master bus into a native MediaRecorder without changing
  // its existing output. Recording starts only on explicit QA request.
  const connect=AudioNode.prototype.connect;const streams=new Map()
  AudioNode.prototype.connect=function(target,...args){
    const out=connect.call(this,target,...args)
    if(target===this.context.destination&&this.context.createMediaStreamDestination){
      let tap=streams.get(this.context)
      if(!tap){tap=this.context.createMediaStreamDestination();streams.set(this.context,tap)}
      connect.call(this,tap)
    }
    return out
  }
  window.audioQA.record=async ms=>{
    const tap=[...streams.values()].at(-1)
    if(!tap||!window.MediaRecorder)return null
    const rec=new MediaRecorder(tap.stream),parts=[]
    rec.ondataavailable=e=>parts.push(e.data)
    return await new Promise(resolve=>{rec.onstop=async()=>{
      const bytes=new Uint8Array(await new Blob(parts,{type:rec.mimeType}).arrayBuffer());let data=''
      for(let i=0;i<bytes.length;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192))
      resolve({data:btoa(data),mime:rec.mimeType})
    };rec.start();setTimeout(()=>rec.stop(),ms)})
  }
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
 const menu=await browser.newPage({viewport:{width:1280,height:720}})
 await menu.addInitScript(hook);await menu.goto(url)
 assert.equal(await menu.locator('.music-menu-button').count(),1,'selection has independent music switch')
 assert(await menu.locator('button').first().evaluate(b=>b.classList.contains('card')),'first button is still a character')
 await menu.locator('.music-menu-button').click()
 assert.equal(await menu.evaluate(()=>JSON.parse(localStorage.getItem('junman.audio.v1')).music),false)
 await menu.reload()
 assert.match(await menu.locator('.music-menu-button').innerText(),/音乐关/)
 await menu.locator('.music-menu-button').click()
 assert.equal(await menu.evaluate(()=>JSON.parse(localStorage.getItem('junman.audio.v1')).music),true)
 await menu.evaluate(()=>localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(Adventure.begin('lengmian-junman','upside-down-street'))))
 await menu.reload()
 assert.equal(await menu.locator('.music-menu-button').count(),1,'continue menu has switch')
 assert.match(await menu.locator('button').first().innerText(),/^继续 ·/)
 await menu.close()
 console.log('Music selection/continue menu switch and reload persistence PASS')
 if(process.env.MUSIC_MENU_ONLY==='1')process.exitCode=0
 else {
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
  const expectedDuration=16*8*Math.round(24000*60/[124,112,120,116,98][i]/4)/24000
  await page.waitForFunction(d=>Math.abs((audioQA.starts.filter(x=>x.loop).at(-1)?.duration||0)-d)<.001,expectedDuration,{polling:50})
  const loop=await lastLoop()
  if(role==='lengmian-junman'){
    await page.screenshot({path:screenshotDir+'/music-ui-'+stage+'.png'})
    if(i===0){
      const recorded=await page.evaluate(()=>audioQA.record(12000))
      if(recorded)writeFileSync(screenshotDir+'/music-live-street.webm',Buffer.from(recorded.data,'base64'))
    }
  }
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
 // Direct boss practice is a real packaged entry with no preceding menu click.
 const bossPage=await browser.newPage({viewport:{width:1280,height:720}})
 bossPage.setDefaultTimeout(12000);await bossPage.addInitScript(hook)
 const bossErrors=[];bossPage.on('pageerror',e=>bossErrors.push(e.message))
 await bossPage.goto(url+'?practice=boss')
 await bossPage.locator('iframe').waitFor();await bossPage.locator('.loading').waitFor({state:'detached'})
 await bossPage.frames()[1].locator('canvas').click({position:{x:640,y:350}})
 await bossPage.waitForFunction(()=>audioQA.starts.some(x=>x.loop&&Math.abs(x.duration-13.3333333)<.002),null,{polling:50})
 const bossCapture=await bossPage.evaluate(()=>audioQA.record(12000))
 if(bossCapture)writeFileSync(screenshotDir+'/music-live-boss.webm',Buffer.from(bossCapture.data,'base64'))
 assert.deepEqual(bossErrors,[]);await bossPage.close()
 for(const [index,width,height] of [[0,844,390],[2,390,844]]){
  const p=await browser.newPage({hasTouch:true,viewport:{width,height}});p.setDefaultTimeout(12000);await p.addInitScript(hook)
  await p.goto(url)
  if(index){await p.evaluate(({stage,completed})=>{const r=Adventure.begin('lengmian-junman',stage);r.completed=completed;localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(r))},{stage:stages[index],completed:stages.slice(0,index)});await p.reload();await p.getByRole('button',{name:/继续 ·/}).tap()}
  else await p.getByRole('button',{name:/冷面俊男/}).tap()
  await p.locator('iframe').waitFor();await p.locator('.loading').waitFor({state:'detached'})
  const canvas=p.frames()[1].locator('canvas'),b=await canvas.boundingBox(),portrait=b.height>b.width
  const tap=async(x,y)=>p.touchscreen.tap(b.x+b.width*(portrait?1-y/720:x/1280),b.y+b.height*(portrait?x/1280:y/720))
  await p.waitForFunction(()=>audioQA.starts.some(x=>x.loop),null,{polling:50})
  await tap(416,125);await p.waitForFunction(()=>JSON.parse(localStorage.getItem('junman.audio.v1'))?.music===false)
  await tap(416,125);await p.waitForFunction(()=>JSON.parse(localStorage.getItem('junman.audio.v1'))?.music===true)
  await tap(416,55);await p.waitForFunction(()=>JSON.parse(localStorage.getItem('junman.audio.v1'))?.sfx===false)
  await p.screenshot({path:screenshotDir+'/music-touch-'+width+'x'+height+'.png'})
  rows.push({stage:stages[index],touch:[width,height],passed:true});await p.close()
 }
 writeFileSync(screenshotDir+'/music-browser.json',JSON.stringify(rows,null,2))
 }
}finally{await browser.close();server.close()}
