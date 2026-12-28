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
  async function ready(){
    await page.waitForSelector('iframe')
    const frame=page.frames()[1]
    await frame.waitForFunction(()=>typeof assets!=='undefined',null,{polling:20,timeout:6000})
    await frame.evaluate(()=>Promise.all(assets))
    await page.locator('.loading').waitFor({state:'detached',timeout:8000})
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
  assert.deepEqual(errors,[])
  console.log('Pause -> restart clears temporary hex state across reloads and stages')
  await page.close()
}finally{
  await browser.close()
}
