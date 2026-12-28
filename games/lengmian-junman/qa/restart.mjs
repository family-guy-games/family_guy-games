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
  async function seed(stage,pending=null){
    await page.evaluate(({stage,pending})=>{
      const run=Adventure.begin('maigei',stage)
      run.xp=130
      run.hp=95
      run.hex={active:['meat','fist'],kept:['shoes'],pending,luck:1,dice:2}
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify({...run,revision:'restart-'+stage}))
    },{stage,pending})
    await page.reload()
  }
  async function ready(frame){
    await frame.waitForFunction(()=>typeof assets!=='undefined',null,{polling:20,timeout:6000})
    await frame.evaluate(()=>Promise.all(assets))
    await page.locator('.loading').waitFor({state:'detached',timeout:8000})
    return frame
  }
  async function enter(){
    await page.getByRole('button',{name:/^继续 · /}).click()
    await page.waitForSelector('iframe')
    return ready(page.frames()[1])
  }
  async function nextFrame(old){
    const until=Date.now()+8000
    while(Date.now()<until){
      const frame=page.frames()[1]
      if(frame&&frame!==old)return ready(frame)
      await page.waitForTimeout(30)
    }
    throw Error('关卡没有重新加载')
  }
  const paused=frame=>frame.waitForFunction(()=>mode==='pause',null,{polling:30,timeout:3000})
  const hexState=frame=>frame.evaluate(()=>({hex:Hex.state(),xp:run.xp,hp:hero.hp}))

  // 暂停菜单的「从头开始」必须回到入关检查点：清掉本关临时海克斯，保留
  // 永久海克斯、幸运、骰子与入关经验/生命。
  for(const stage of ['upside-down-street','carrot-rescue']){
    await seed(stage)
    let frame=await enter()
    await page.keyboard.press('Escape')
    await paused(frame)
    const box=await frame.locator('canvas').boundingBox()
    await page.mouse.click(box.x+box.width*496/1280,box.y+box.height*526/720)
    frame=await nextFrame(frame)
    const after=await saved()
    assert.equal(after.stage,stage)
    assert.equal(after.xp,130,stage+' keeps entry XP')
    assert.equal(after.hp,95,stage+' keeps entry HP')
    assert.deepEqual(after.hex.active,[],stage+' clears temporary hex cards')
    assert.equal(after.hex.pending,null,stage+' clears an unopened hex offer')
    assert.deepEqual(after.hex.kept,['shoes'],stage+' keeps permanent hex cards')
    assert.equal(after.hex.luck,1,stage+' keeps luck')
    assert.equal(after.hex.dice,2,stage+' keeps reroll dice')
    const sandbox=await hexState(frame)
    assert.deepEqual(sandbox.hex.active,[])
    assert.deepEqual(sandbox.hex.kept,['shoes'])
    assert.equal(sandbox.xp,130)
    assert.equal(sandbox.hp,95)

    await page.reload()
    frame=await enter()
    const restored=await hexState(frame)
    assert.deepEqual(restored.hex.active,[])
    assert.deepEqual(restored.hex.kept,['shoes'])
    assert.equal(restored.xp,130)
    assert.equal(restored.hp,95)

    assert.equal(await frame.evaluate(()=>{const opened=Hex.open();if(opened)hexPaused=true;return opened}),true)
    await page.waitForSelector('.hex-layer')
    assert.equal(await page.locator('.hex-choice').count(),3,'restarted stage can draw hex again')
    await page.keyboard.press('Digit1')
    await frame.waitForFunction(()=>Hex.activeCount()===1,null,{polling:30,timeout:3000})
    await page.waitForSelector('.hex-layer',{state:'detached',timeout:8000})
  }

  // 脚本或资源解码出错是技术故障，不是玩家失败：保留已拿到的临时海克斯，
  // 让「重试本关」还能带着这些卡重进。
  await seed('upside-down-street')
  let frame=await enter()
  const injected=errors.length
  await frame.evaluate(()=>{Promise.reject(new Error('图片 decode 失败'))})
  await page.waitForTimeout(200)
  assert.equal(errors.length,injected+1,'the injected decode rejection should surface as a page error')
  assert.match(errors[injected],/图片 decode 失败/)
  await page.getByText('关卡运行出错').waitFor()
  const broken=await saved()
  assert.deepEqual(broken.hex.active,['meat','fist'],'technical errors keep temporary hex cards')
  assert.deepEqual(broken.hex.kept,['shoes'])
  assert.equal(broken.hex.luck,1)
  assert.equal(broken.hex.dice,2)
  assert.equal(broken.xp,130)
  assert.equal(broken.hp,95)
  await page.getByRole('button',{name:'重试本关'}).click()
  await page.waitForSelector('iframe')
  frame=await ready(page.frames()[1])
  const retried=await hexState(frame)
  assert.deepEqual(retried.hex.active,['meat','fist'],'retrying after an error keeps the cards in play')
  assert.deepEqual(retried.hex.kept,['shoes'])

  // 玩家死亡仍走失败重试：本轮临时海克斯清空，永久保留与幸运/骰子留着。
  await frame.evaluate(()=>send('lose'))
  await page.getByText('挑战失败').waitFor()
  const lost=await saved()
  assert.deepEqual(lost.hex.active,[])
  assert.deepEqual(lost.hex.kept,['shoes'])
  assert.equal(lost.hex.luck,1)
  assert.equal(lost.hex.dice,2)

  assert.equal(errors.length,injected+1,'no other page errors along the way')
  console.log('Pause restart clears temporary hex; technical errors keep the save; death still retries clean')
  await page.close()
}finally{
  await browser.close()
}
