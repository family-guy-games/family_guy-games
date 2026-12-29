import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {pack,launcher} from '../platform/levels.mjs'
import {offlineFile,screenshotDir} from '../platform/output.mjs'

mkdirSync(screenshotDir,{recursive:true})
const slow=page=>page.addInitScript(()=>{
  const audio={started:0,resolved:0,released:false,waiters:[]}
  window.__qaLoad={audio,go:0}
  window.__qaReleaseAudio=()=>{
    audio.released=true
    for(const done of audio.waiters.splice(0))done()
  }
  addEventListener('message',event=>{
    if(event.data?.type==='go')window.__qaLoad.go++
  })
  const decode=Image.prototype.decode
  Image.prototype.decode=function(){
    return new Promise(resolve=>setTimeout(resolve,300)).then(()=>decode.call(this))
  }
  const Audio=window.AudioContext||window.webkitAudioContext
  if(Audio){
    const decodeAudio=Audio.prototype.decodeAudioData
    Audio.prototype.decodeAudioData=function(...args){
      audio.started++
      const pending=decodeAudio.apply(this,args)
      return new Promise((resolve,reject)=>{
        const wait=()=>pending.then(value=>{
          audio.resolved++
          resolve(value)
        },reject)
        if(audio.released)wait()
        else audio.waiters.push(wait)
      })
    }
  }
})
const gameUrl=name=>{
  const file=screenshotDir+'/'+name+'.html'
  writeFileSync(file,launcher([pack(name)],true,true))
  return pathToFileURL(file).href
}
const state=frame=>frame.evaluate(()=>{
  if(window.qaSnapshot)return window.qaSnapshot()
  return {
    x:hero.x,hp:hero.hp,energy:hero.energy,started,mode,
    cd:{...hero.cd}
  }
})
const isPlayable=frame=>frame.evaluate(()=>{try{return playable}catch{return false}})
async function spam(page){
  const until=Date.now()+180
  const box=await page.locator('iframe').boundingBox()
  const keys=['KeyD','KeyJ','KeyU','KeyK','Escape','Space','Enter','ArrowRight']
  let index=0
  while(Date.now()<until){
    await page.keyboard.press(keys[index++%keys.length])
    await page.mouse.click(box.x+box.width*.5,box.y+box.height*.35)
  }
}
async function waitPlayable(page,frame){
  await page.locator('.loading').waitFor({state:'detached',timeout:8000})
  await frame.waitForFunction(()=>{try{return playable}catch{return false}},null,{polling:30,timeout:6000})
}
const browser=await chromium.launch({channel:'chrome'})
try{
  const heat=pack('next-stop')
  heat.bundle=heat.bundle.replace('// 热量城 · 夜市码头',
    "window.qaSnapshot=()=>({x:me.x,hp:level.player.hp,energy:level.player.energy,started,mode:paused?'pause':ended?'over':'play',cd:{...level.player.cd}});")
  const heatFile=screenshotDir+'/loading-next-stop.html'
  writeFileSync(heatFile,launcher([heat],true,true))
  const cases=[
    {name:'upside-down-street',url:pathToFileURL(offlineFile).href+'?practice=1',ready:()=>typeof hero!=='undefined'&&typeof stage!=='undefined',audio:true},
    {name:'carrot-rescue',url:gameUrl('carrot-rescue'),ready:()=>typeof startCarrot==='function',select:true,audio:true},
    {name:'next-stop',url:pathToFileURL(heatFile).href,ready:()=>typeof window.qaSnapshot==='function',select:true}
  ]
  for(const item of cases){
    console.log('loading gate',item.name)
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await slow(page)
    await page.goto(item.url)
    if(item.select)await page.getByText('麦给',{exact:true}).click({timeout:5000})
    await page.waitForSelector('iframe')
    const frame=page.frames()[1]
    await frame.waitForFunction(item.ready,null,{polling:20,timeout:6000})
    await page.locator('.loading').waitFor()
    assert.equal(await page.evaluate(()=>document.activeElement?.className),'loading',item.name+' owns focus')
    assert.equal(await isPlayable(frame),false,item.name+' is locked while decoding')
    const beforeImage=await state(frame)
    await spam(page)
    assert.deepEqual(await state(frame),beforeImage,item.name+' ignores input while decoding')
    if(item.audio){
      await frame.waitForFunction(()=>window.__qaLoad.audio.started>0,null,{polling:20,timeout:6000})
      const beforeAudio=await state(frame)
      assert.equal(await isPlayable(frame),false,item.name+' waits for audio prewarm')
      await spam(page)
      assert.deepEqual(await state(frame),beforeAudio,item.name+' ignores input while audio prewarms')
      await frame.evaluate(()=>window.__qaReleaseAudio?.())
      await frame.waitForFunction(()=>window.__qaLoad.audio.resolved>0,null,{polling:20,timeout:6000})
      assert.equal(await isPlayable(frame),false,item.name+' waits for the final load gate')
    }
    await waitPlayable(page,frame)
    assert.equal(await frame.evaluate(()=>window.__qaLoad.go),1,item.name+' starts exactly once')
    assert.equal(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME',item.name+' takes focus after reveal')
    await page.keyboard.press('Escape')
    await frame.waitForFunction(()=>{try{return window.qaSnapshot?window.qaSnapshot().mode==='pause':mode==='pause'}catch{return false}},null,{polling:30,timeout:3000})
    assert.deepEqual(errors,[],item.name+' has no page errors')
    await page.close()
  }

  {
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await slow(page)
    await page.goto(pathToFileURL(offlineFile).href)
    await page.evaluate(()=>{
      const run=Adventure.begin('maigei','upside-down-street')
      run.xp=30
      run.skillBase=1
      run.skillLevels={jab:0,punch:0,kick:0,step:0,ultimate:0}
      run.skillPending={level:2,offer:['jab','punch','kick']}
      run.hex={...run.hex,active:[],kept:[],
        pending:{stage:'upside-down-street',offer:['gongji','tipo','zhuanzhu']},luck:0,dice:0,stacks:{}}
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify({...run,revision:'loading-pending'}))
    })
    await page.reload()
    await page.locator('.loading').waitFor({timeout:8000})
    const frame=page.frames()[1]
    await frame.waitForFunction(()=>typeof hero!=='undefined'&&typeof stage!=='undefined',null,{polling:20,timeout:6000})
    assert.equal(await page.locator('.hex-layer').count(),0,'pending rewards wait for the loading gate')
    const pendingBefore=await page.evaluate(()=>localStorage.getItem('junman.v1:'+location.pathname))
    await frame.waitForFunction(()=>window.__qaLoad.audio.started>0,null,{polling:20,timeout:6000})
    assert.equal(await isPlayable(frame),false,'pending rewards keep the sandbox locked while loading')
    await spam(page)
    assert.equal(await page.evaluate(()=>localStorage.getItem('junman.v1:'+location.pathname)),pendingBefore,
      'loading accepts no reward or game input')
    await frame.evaluate(()=>window.__qaReleaseAudio?.())
    await waitPlayable(page,frame)
    await page.waitForSelector('.hex-layer')
    assert.equal(await page.locator('.hex-layer').count(),1,'pending rewards mount only after reveal')
    assert.equal(await page.evaluate(()=>document.querySelector('iframe').inert),true,'pending reward keeps the sandbox sealed')
    assert.equal(await page.locator('.hex-layer').getAttribute('class'),'hex-layer')
    assert.equal(await page.locator('.skill-layer').count(),0,'旧档的技能候选在读档时自动补学，不再弹层')
    const settled=await page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
    assert.equal(settled.skillPending,null)
    assert.equal(Object.values(settled.skillLevels).reduce((sum,n)=>sum+n,0),1)
    assert.notEqual(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME','reward owns focus after reveal')
    assert.deepEqual(errors,[])
    await page.close()
  }

  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await slow(page)
  await page.goto(gameUrl('carrot-rescue'))
  await page.getByText('麦给',{exact:true}).click()
  await page.waitForSelector('iframe')
  let frame=page.frames()[1]
  await frame.waitForFunction(()=>typeof startCarrot==='function',null,{polling:20,timeout:6000})
  await page.waitForTimeout(420)
  await page.getByText('取消加载',{exact:true}).click()
  await page.locator('iframe').waitFor({state:'detached'})
  assert.equal(await page.evaluate(()=>document.activeElement?.tagName==='IFRAME'),false)
  await page.waitForTimeout(1100)
  assert.equal(await page.locator('iframe').count(),0,'cancelled iframe never returns')
  assert.equal(await page.evaluate(()=>document.activeElement?.tagName==='IFRAME'),false,'cancelled iframe cannot refocus')
  await page.getByText('麦给',{exact:true}).click()
  await page.waitForSelector('iframe')
  frame=page.frames()[1]
  await frame.waitForFunction(()=>typeof startCarrot==='function',null,{polling:20,timeout:6000})
  await frame.waitForFunction(()=>window.__qaLoad.audio.started>0,null,{polling:20,timeout:6000})
  await frame.evaluate(()=>window.__qaReleaseAudio?.())
  await waitPlayable(page,frame)
  assert.equal(await page.locator('iframe').count(),1)
  assert.equal(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME')
  await page.keyboard.press('Escape')
  await frame.waitForFunction(()=>mode==='pause',null,{polling:30,timeout:3000})
  assert.deepEqual(errors,[])
  console.log('Loading input gate, cancel cleanup and fresh session OK')
  await page.close()

  // ---- 竖屏手机：每关结束后的加载页跟随横屏画布旋转 90° ----
  {
    const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
    const phone=await mobile.newPage()
    const phoneErrors=[]
    phone.on('pageerror',error=>phoneErrors.push(error.message))
    await slow(phone)
    await phone.goto(pathToFileURL(offlineFile).href+'?practice=1')
    await phone.waitForSelector('iframe')
    await phone.locator('.loading').waitFor({timeout:8000})
    const portrait=await phone.evaluate(()=>{
      const layer=document.querySelector('.loading')
      const matrix=new DOMMatrixReadOnly(getComputedStyle(layer).transform)
      const box=layer.getBoundingClientRect()
      const section=layer.querySelector('section')
      return {a:matrix.a,b:matrix.b,c:matrix.c,d:matrix.d,
        box:{x:box.x,y:box.y,width:box.width,height:box.height},
        section:{width:section.offsetWidth,height:section.offsetHeight}}
    })
    assert(Math.abs(portrait.a)<1e-5&&Math.abs(portrait.b-1)<1e-5&&Math.abs(portrait.c+1)<1e-5&&Math.abs(portrait.d)<1e-5,
      '竖屏加载页应旋转 90°，与横屏画布同向: '+JSON.stringify(portrait))
    assert(portrait.box.x>=-1&&portrait.box.y>=-1&&
      portrait.box.x+portrait.box.width<=391&&portrait.box.y+portrait.box.height<=845,
      '旋转后的加载页要铺满竖屏: '+JSON.stringify(portrait))
    assert(portrait.section.width>300&&portrait.section.width<=540,
      '旋转后的加载卡片按横屏宽度排版: '+JSON.stringify(portrait))
    const phoneFrame=phone.frames()[1]
    await phoneFrame.evaluate(()=>window.__qaReleaseAudio?.())
    await phone.locator('.loading').waitFor({state:'detached',timeout:8000})
    assert.deepEqual(phoneErrors,[])
    await mobile.close()
  }
}finally{
  await browser.close()
}
