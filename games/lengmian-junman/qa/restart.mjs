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
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
  async function ready(expectFocus=true){
    await page.waitForSelector('iframe')
    const frame=page.frames()[1]
    await frame.waitForFunction(()=>typeof assets!=='undefined',null,{polling:20,timeout:6000})
    await frame.evaluate(()=>Promise.all(assets))
    await page.locator('.loading').waitFor({state:'detached',timeout:8000})
    // The host sends the asynchronous 'go' message after removing the loader.
    // Await the actual input gate and host focus before sending Escape.
    await frame.waitForFunction(()=>typeof playable!=='undefined'&&playable,null,{polling:30,timeout:6000})
    if(expectFocus)await page.waitForFunction(()=>document.activeElement===document.querySelector('iframe'),null,{polling:30,timeout:6000})
    return frame
  }
  for(const stage of ['upside-down-street','carrot-rescue']){
    await page.evaluate(stage=>{
      const run=Adventure.begin('maigei',stage)
      run.xp=130
      run.hp=95
      run.hex={active:['huaban','meat'],kept:['bozhong','diejiaolong'],pending:null,
        luck:1,dice:2,stacks:{bud:5,dragon:7,hits:4}}
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify({...run,revision:'restart-'+stage}))
    },stage)
    await page.reload()
    await page.getByRole('button',{name:/^继续 · /}).click()
    let frame=await ready()
    await page.keyboard.press('Escape')
    await frame.waitForFunction(()=>mode==='pause',null,{polling:30,timeout:3000})
    const box=await frame.locator('canvas').boundingBox()
    await page.mouse.click(box.x+box.width*496/1280,box.y+box.height*526/720)
    const old=frame
    await page.locator('.loading').waitFor({state:'detached',timeout:8000})
    frame=await ready()
    assert.notEqual(frame,old,stage+' restarts through a fresh sandbox')
    const run=await saved()
    assert.equal(run.stage,stage)
    assert.equal(run.xp,130,stage+' keeps entry XP')
    assert.equal(run.hp,95,stage+' keeps entry HP')
    assert.deepEqual(run.hex.active,[],stage+' clears temporary hex cards')
    assert.equal(run.hex.pending,null,stage+' clears an unopened hex offer')
    assert.deepEqual(run.hex.kept,['bozhong','diejiaolong'],stage+' keeps permanent hex cards')
    assert.equal(run.hex.luck,1,stage+' keeps luck')
    assert.equal(run.hex.dice,2,stage+' keeps reroll dice')
    assert.deepEqual(run.hex.stacks,{bud:5,dragon:7},stage+' drops temporary stacks only')
    const sandbox=await frame.evaluate(()=>({stage:run.stage,hex:Hex.state(),xp:run.xp,hp:hero.hp}))
    assert.equal(sandbox.stage,stage)
    assert.deepEqual(sandbox.hex.active,[])
    assert.deepEqual(sandbox.hex.kept,['bozhong','diejiaolong'])
    assert.equal(sandbox.xp,130)

    await page.reload()
    await page.getByRole('button',{name:/^继续 · /}).click()
    frame=await ready()
    const restored=await frame.evaluate(()=>({hex:Hex.state(),xp:run.xp,hp:hero.hp}))
    assert.deepEqual(restored.hex.active,[])
    assert.deepEqual(restored.hex.stacks,{bud:5,dragon:7})
    assert.equal(restored.xp,130)
  }
  // A broken asset is a technical failure, not a death: the saved run (hex
  // cards, stacks, luck, dice, XP, HP) must survive until the player retries.
  const key=await page.evaluate(()=>'junman.v1:'+location.pathname)
  const offered=await page.evaluate(()=>{
    let run=Adventure.begin('maigei','carrot-rescue')
    run.xp=130
    run.hp=95
    run.hex={active:['huaban','meat'],kept:['bozhong','diejiaolong'],pending:null,
      luck:1,dice:2,stacks:{bud:5,dragon:7,hits:4}}
    run=Adventure.offerHex(run,3,()=>0.2)||run
    localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify({...run,revision:'decode-failure'}))
    return run.hex.pending?.offer||[]
  })
  assert.equal(offered.length,3)
  // Fault injection must last until the actual failed decode, independent of
  // host reload/render time or parallel CI work. Disable only after verification.
  let rejectDecode=true,failedDecodes=0
  await page.exposeFunction('qaRejectAssetDecode',()=>{
    if(rejectDecode)failedDecodes++
    return rejectDecode
  })
  await page.addInitScript(()=>{
    const decode=Image.prototype.decode
    Image.prototype.decode=function(...args){
      if(parent!==window)return window.qaRejectAssetDecode().then(fail=>
        fail?Promise.reject(new Error('QA decode failure')):decode.apply(this,args))
      return decode.apply(this,args)
    }
  })
  await page.reload()
  const resume=page.getByRole('button',{name:/^继续 · /})
  if(await resume.count())await resume.click()
  await page.getByRole('heading',{name:'关卡运行出错'}).waitFor({timeout:8000})
  assert(failedDecodes>0,'readiness regression must actually inject a failing decode')
  const afterError=await saved()
  assert.equal(afterError.xp,130,'technical failure keeps XP')
  assert.equal(afterError.hp,95,'technical failure keeps HP')
  assert.deepEqual(afterError.hex.active,['huaban','meat'],'technical failure keeps temporary hex')
  assert.deepEqual(afterError.hex.kept,['bozhong','diejiaolong'],'technical failure keeps permanent hex')
  assert.deepEqual(afterError.hex.pending.offer,offered,'technical failure keeps the unopened hex offer')
  assert.equal(afterError.hex.luck,1)
  assert.equal(afterError.hex.dice,2)
  assert.equal(afterError.hex.stacks.bud,5)
  assert.equal(afterError.hex.stacks.dragon,7)
  rejectDecode=false
  await page.getByRole('button',{name:'重试本关'}).click()
  let frame=await ready(false)
  await page.waitForSelector('.hex-layer:not(.skill-layer)',{timeout:5000})
  assert.deepEqual(await page.locator('.hex-layer .hex-choice').evaluateAll(els=>els.map(el=>el.dataset.hexId)),offered,
    'retry reopens the same unopened hex offer')
  const kept=await saved()
  assert.equal(kept.stage,'carrot-rescue')
  assert.equal(kept.xp,130,'retry after a technical error keeps XP')
  assert.equal(kept.hp,95,'retry after a technical error keeps HP')
  assert.deepEqual(kept.hex.active,['huaban','meat'],'retry after a technical error keeps temporary hex')
  assert.deepEqual(kept.hex.kept,['bozhong','diejiaolong'],'retry after a technical error keeps permanent hex')
  assert.deepEqual(kept.hex.pending.offer,offered,'retry after a technical error keeps the unopened hex offer')
  assert.equal(kept.hex.luck,1)
  assert.equal(kept.hex.dice,2)
  assert.equal(kept.hex.stacks.bud,5)
  assert.equal(kept.hex.stacks.dragon,7)
  const sandbox=await frame.evaluate(()=>({hex:Hex.state(),xp:run.xp,hp:hero.hp}))
  assert.deepEqual(sandbox.hex.active,['huaban','meat'])
  assert.deepEqual(sandbox.hex.kept,['bozhong','diejiaolong'])
  assert.equal(sandbox.hex.stacks.bud,5)
  assert.equal(sandbox.hex.stacks.dragon,7)
  assert.equal(sandbox.xp,130)
  assert.deepEqual(errors.filter(error=>!/QA decode failure/.test(error)),[])
  console.log('Pause -> restart clears temporary hex state across reloads and stages')
  await page.close()
}finally{
  await browser.close()
}
