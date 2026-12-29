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
  const skillTotal=run=>Object.values(run.skillLevels).reduce((sum,n)=>sum+n,0)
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
    await page.waitForSelector('.hex-layer .hex-choice')
    await page.waitForFunction(()=>{
      const run=JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))
      return Object.values(run.skillLevels).reduce((sum,n)=>sum+n,0)===1&&!!run.hex.pending
    },null,{polling:30,timeout:4000})
  }

  // ---- 升级与海克斯同时触发：升级直接生效不弹窗，海克斯三选一照常排到前面 ----
  for(const order of ['skill-first','hex-first']){
    await seed()
    const frame=await enter()
    await raiseBoth(frame,order)
    assert.equal(await page.locator('.hex-layer').count(),1,order+' mounts one reward layer')
    assert.equal(await page.locator('.hex-layer').getAttribute('class'),'hex-layer',order+' never opens a skill popup')
    assert.equal(await page.locator('.skill-layer').count(),0,order+' has no skill choice layer')
    const both=await saved()
    assert.equal(both.skillPending,null,order+' 升级不进入待选状态')
    assert.equal(skillTotal(both),1,order+' 升级直接强化一项')
    const offer=[...both.hex.pending.offer]
    assert.equal(offer.length,3)
    assert.equal(await page.locator('.hex-layer .hex-choice').count(),3)

    // 刷新后回到同一组海克斯三选一，技能强化不会重复发放。
    await page.reload()
    await page.waitForSelector('iframe')
    await page.locator('.loading').waitFor({state:'detached',timeout:8000})
    await page.waitForSelector('.hex-layer .hex-choice')
    assert.equal(await page.locator('.skill-layer').count(),0)
    await page.waitForFunction(()=>{
      const run=JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))
      return Object.values(run.skillLevels).reduce((sum,n)=>sum+n,0)===1
    },null,{polling:30,timeout:4000})
    const restored=await page.locator('.hex-choice').evaluateAll(els=>els.map(el=>el.dataset.hexId))
    assert.deepEqual(restored,offer,order+' 刷新恢复同一组海克斯候选')

    await page.keyboard.press('Digit1')
    await page.waitForFunction(()=>{
      const run=JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))
      return run.hex.pending===null&&run.hex.active.length===1
    },null,{polling:30,timeout:4000})
    await page.locator('.hex-layer').waitFor({state:'detached',timeout:4000})
    const done=await saved()
    assert.equal(skillTotal(done),1,order+' never duplicates the skill upgrade')
    assert.deepEqual(done.hex.active,[offer[0]],order+' consumes the queued offer by its original number')
    assert.equal(done.hex.pending,null)
  }

  // ---- 只有海克斯弹层时仍然封住关卡输入，第一次真实点击不会穿透到沙箱 ----
  await seed()
  let frame=await enter()
  await frame.evaluate(()=>{
    window.__strayPointer=0
    addEventListener('pointerdown',()=>window.__strayPointer++,true)
    if(Hex.open())hexPaused=true
  })
  await page.waitForSelector('.hex-layer')
  assert.deepEqual(await page.evaluate(()=>{
    const target=document.querySelector('iframe')
    return {inert:target.inert,pointer:target.style.pointerEvents}
  }),{inert:true,pointer:'none'})
  await page.locator('.hex-layer .hex-choice').first().click()
  await page.waitForFunction(()=>{
    const run=JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))
    return run.hex.active.length===1&&run.hex.pending===null
  },null,{polling:30,timeout:4000})
  await page.locator('.hex-layer').waitFor({state:'detached',timeout:4000})
  assert.equal(await frame.evaluate(()=>window.__strayPointer),0,'first real click stays above the sandbox')
  assert.equal(await page.evaluate(()=>document.querySelector('iframe').inert),false)

  // ---- 同一帧里既有自动升级又有海克斯：右键与拖出都不选牌，也不会重复结算 ----
  await seed()
  frame=await enter()
  await frame.evaluate(()=>{
    window.__strayPointer=0
    addEventListener('pointerdown',()=>window.__strayPointer++,true)
  })
  await raiseBoth(frame,'skill-first')
  await page.locator('.hex-layer .hex-choice').first().click({button:'right'})
  const card=await page.locator('.hex-layer .hex-choice').first().boundingBox()
  await page.mouse.move(card.x+card.width/2,card.y+card.height/2)
  await page.mouse.down()
  await page.mouse.move(card.x-30,card.y-30,{steps:4})
  await page.mouse.up()
  await page.waitForTimeout(120)
  assert.equal((await saved()).hex.pending!==null&&await page.locator('.hex-layer').count()===1,true,
    'right click and drag-off do not choose a reward')
  await page.locator('.hex-layer .hex-choice').first().click()
  await page.locator('.hex-layer').waitFor({state:'detached',timeout:5000})
  assert.equal(await frame.evaluate(()=>window.__strayPointer),0,'queued popup clicks never fall through')
  const final=await saved()
  assert.equal(skillTotal(final),1)
  assert.equal(final.hex.active.length,1)
  assert.equal(await page.locator('.skill-layer').count(),0)

  assert.deepEqual(errors,[])
  console.log('Auto skill upgrades coexist with hex choices, refresh safely and consume once')
  await page.close()
}finally{
  await browser.close()
}
