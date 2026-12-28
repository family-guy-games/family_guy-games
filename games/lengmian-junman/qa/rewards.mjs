import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {offlineFile} from '../platform/output.mjs'

const url=pathToFileURL(offlineFile).href
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.stack))
  await page.goto(url)

  const saved=()=>page.evaluate(()=>{
    const key='junman.v1:'+location.pathname
    return JSON.parse(localStorage.getItem(key))
  })
  async function seed(){
    await page.evaluate(()=>{
      const run=Adventure.begin('maigei','upside-down-street')
      run.xp=30
      run.hex={...run.hex,luck:0,dice:0,stacks:{}}
      run.skillBase=1
      run.skillLevels={jab:0,punch:0,kick:0,step:0,ultimate:0}
      run.skillPending=null
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify({...run,revision:'rewards-'+Math.random()}))
    })
    await page.reload()
  }
  async function enter(){
    const again=page.getByRole('button',{name:/^继续 · /})
    if(await again.count())await again.click()
    await page.waitForSelector('iframe')
    const frame=page.frames()[1]
    await frame.waitForFunction(()=>typeof assets!=='undefined',null,{polling:20,timeout:6000})
    await frame.evaluate(()=>Promise.all(assets))
    await page.locator('.loading').waitFor({state:'detached',timeout:8000})
    return frame
  }
  async function raiseBoth(frame,order){
    await frame.evaluate(async order=>{
      if(order==='skill-first'){
        Training.request(2)
        await Promise.resolve()
        if(Hex.open())hexPaused=true
      }else{
        if(Hex.open())hexPaused=true
        Training.request(2)
        await Promise.resolve()
      }
    },order)
    await page.waitForSelector('.hex-layer')
    assert.equal(await page.locator('.hex-layer').count(),1,order+' mounts one reward layer')
    assert.equal(await page.locator('.hex-layer').getAttribute('class'),
      order==='skill-first'?'hex-layer skill-layer':'hex-layer',order+' shows the first request')
  }

  for(const order of ['skill-first','hex-first']){
    await seed()
    const frame=await enter()
    await raiseBoth(frame,order)
    const before=await saved()
    assert(before.skillPending&&before.hex.pending,order+' keeps both rewards in the save')
    const offer=[...before.hex.pending.offer]
    const skillOffer=[...before.skillPending.offer]

    await page.keyboard.press('Digit1')
    await page.waitForFunction(first=>{
      const run=JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))
      return first==='skill'?run.skillPending===null&&!!run.hex.pending:
        run.hex.pending===null&&!!run.skillPending
    },order==='skill-first'?'skill':'hex',{polling:30,timeout:4000})
    await page.waitForSelector(order==='skill-first'?'.hex-layer:not(.skill-layer)':'.skill-layer')
    assert.equal(await page.locator('.hex-layer').count(),1,order+' still has one reward layer')
    const firstDone=await saved()
    if(order==='skill-first'){
      assert.deepEqual(firstDone.hex.pending.offer,offer,order+' queues the exact hex offer')
      assert.equal(Object.values(firstDone.skillLevels).reduce((sum,n)=>sum+n,0),1,'one key press gains one skill level')
      assert.equal(firstDone.hex.active.length,0,'one key press does not pick a hex card')
    }else{
      assert.deepEqual(firstDone.hex.active,[offer[0]],'one key press picks only the visible hex card')
      assert.deepEqual(firstDone.skillPending.offer,skillOffer,'one key press queues the exact skill choice')
      assert.equal(Object.values(firstDone.skillLevels).reduce((sum,n)=>sum+n,0),0,'one key press does not gain a skill level')
    }

    await page.reload()
    await page.waitForSelector('iframe')
    await page.locator('.loading').waitFor({state:'detached',timeout:8000})
    await page.waitForSelector(order==='skill-first'?'.hex-layer:not(.skill-layer)':'.skill-layer')
    assert.equal(await page.locator('.hex-layer').count(),1,order+' refresh restores one pending layer')
    const restored=await page.locator('.hex-choice').evaluateAll(els=>els.map(el=>el.dataset.hexId))
    assert.deepEqual(restored,order==='skill-first'?offer:skillOffer)

    await page.keyboard.press('Digit1')
    await page.waitForFunction(()=>{
      const run=JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))
      return run.hex.pending===null&&run.hex.active.length===1
    },null,{polling:30,timeout:4000})
    await page.locator('.hex-layer').waitFor({state:'detached',timeout:4000})
    const done=await saved()
    assert.equal(Object.values(done.skillLevels).reduce((sum,n)=>sum+n,0),1,order+' never duplicates the skill reward')
    assert.deepEqual(done.hex.active,[offer[0]],order+' consumes the queued offer by its original number')
    assert.equal(done.hex.pending,null)
  }

  assert.deepEqual(errors,[])
  console.log('Concurrent skill/hex rewards stay exclusive, refresh safely and consume once')
  await page.close()
}finally{
  await browser.close()
}
