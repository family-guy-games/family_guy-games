import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {pack,launcher} from '../platform/levels.mjs'
import {offlineFile,screenshotDir} from '../platform/output.mjs'

mkdirSync(screenshotDir,{recursive:true})
const slow=page=>page.addInitScript(()=>{
  const decode=Image.prototype.decode
  Image.prototype.decode=function(){
    return new Promise(resolve=>setTimeout(resolve,300)).then(()=>decode.call(this))
  }
  const Audio=window.AudioContext||window.webkitAudioContext
  if(Audio){
    const decodeAudio=Audio.prototype.decodeAudioData
    window.__audioDecodeWait=[]
    Audio.prototype.decodeAudioData=function(...args){
      const pending=decodeAudio.apply(this,args)
      return new Promise((resolve,reject)=>{
        window.__audioDecodeWait.push(()=>pending.then(resolve,reject))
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
async function holdAudio(frame){
  await frame.waitForFunction(()=>window.__audioDecodeWait?.length>0,null,{polling:20,timeout:8000})
}
async function releaseAudio(frame){
  await frame.evaluate(()=>{
    const wait=window.__audioDecodeWait||[]
    window.__audioDecodeWait=[]
    for(const release of wait)release()
  })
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
      await holdAudio(frame)
      assert.equal(await isPlayable(frame),false,item.name+' waits for audio prewarm')
      const beforeAudio=await state(frame)
      await spam(page)
      assert.deepEqual(await state(frame),beforeAudio,item.name+' ignores input while audio prewarms')
      await releaseAudio(frame)
    }
    await waitPlayable(page,frame)
    assert.equal(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME',item.name+' takes focus after reveal')
    await page.keyboard.press('Escape')
    await frame.waitForFunction(()=>{try{return window.qaSnapshot?window.qaSnapshot().mode==='pause':mode==='pause'}catch{return false}},null,{polling:30,timeout:3000})
    assert.deepEqual(errors,[],item.name+' has no page errors')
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
  await holdAudio(frame)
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
  await holdAudio(frame)
  await releaseAudio(frame)
  await waitPlayable(page,frame)
  assert.equal(await page.locator('iframe').count(),1)
  assert.equal(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME')
  await page.keyboard.press('Escape')
  await frame.waitForFunction(()=>mode==='pause',null,{polling:30,timeout:3000})
  assert.deepEqual(errors,[])
  console.log('Loading input gate, cancel cleanup and fresh session OK')
  await page.close()
}finally{
  await browser.close()
}
