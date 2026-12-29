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
  async function write(hex){
    await page.evaluate(hex=>{
      const run={
        hero:'maigei',stage:'carrot-rescue',xp:130,hp:135,boons:['power'],
        completed:['upside-down-street'],pending:false,done:false,hex
      }
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify({...run,revision:'legacy-'+Math.random()}))
    },hex)
    await page.reload()
  }
  async function ready(){
    await page.waitForSelector('iframe')
    const frame=page.frames()[1]
    await frame.waitForFunction(()=>typeof assets!=='undefined',null,{polling:20,timeout:6000})
    await frame.evaluate(()=>Promise.all(assets))
    await page.locator('.loading').waitFor({state:'detached',timeout:8000})
    return frame
  }

  await write({active:[],kept:['meat'],pending:null,luck:1,dice:2})
  await page.getByRole('button',{name:/^继续 · /}).click()
  let frame=await ready()
  const resumed=await saved()
  assert.deepEqual(resumed.hex,{active:[],kept:['meat'],pending:null,luck:1,dice:2,stacks:{}})
  assert.equal(resumed.xp,130)
  assert.equal(resumed.hp,135)
  assert.deepEqual(resumed.skillLevels,{jab:0,punch:0,kick:0,step:0,ultimate:0})
  const carried=await frame.evaluate(()=>({xp:run.xp,hp:hero.hp,maxHp:hero.maxHp,hex:Hex.state(),
    name:Hex.card('meat').name}))
  assert.equal(carried.xp,130)
  assert.equal(carried.hp,135)
  assert.equal(carried.maxHp,135)
  assert.equal(carried.name,'多长一块肉')
  assert.deepEqual(carried.hex.kept,['meat'])
  assert.equal(carried.hex.dice,2)

  await write({active:[],kept:['meat'],pending:{stage:'carrot-rescue',offer:['fist','skin','shoes']},
    luck:1,dice:2})
  await page.waitForSelector('.hex-layer .hex-choice')
  assert.deepEqual(await page.locator('.hex-choice strong').allTextContents(),['拳头硬了','脸皮加厚','鞋底抹油'])
  await page.keyboard.press('Digit1')
  await page.waitForFunction(()=>{
    const run=JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))
    return run.hex.pending===null&&run.hex.active.length===1
  },null,{polling:30,timeout:4000})
  await page.locator('.hex-layer').waitFor({state:'detached',timeout:4000})
  const picked=await saved()
  assert.deepEqual(picked.hex.active,['fist'])
  assert.deepEqual(picked.hex.kept,['meat'])
  assert.equal(picked.hex.luck,1)
  assert.equal(picked.hex.dice,2)

  await write({active:['meat','fist','skin','shoes'],kept:[],
    pending:{stage:'carrot-rescue',offer:['battery','fruit','ranged'],pick:'battery'},luck:1,dice:2})
  await page.waitForSelector('.hex-swap')
  assert.deepEqual(await page.locator('.hex-swap .hex-choice strong').allTextContents(),
    ['多长一块肉','拳头硬了','脸皮加厚','鞋底抹油'])
  await page.keyboard.press('Digit2')
  await page.waitForFunction(()=>{
    const run=JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))
    return run.hex.pending===null&&run.hex.active.includes('battery')
  },null,{polling:30,timeout:4000})
  await page.locator('.hex-layer').waitFor({state:'detached',timeout:4000})
  const replaced=await saved()
  assert.deepEqual(replaced.hex.active,['meat','battery','skin','shoes'])
  assert.equal(replaced.hex.pending,null)
  assert.equal(replaced.hex.dice,2)

  await page.reload()
  await page.getByRole('button',{name:/^继续 · /}).click()
  frame=await ready()
  const refreshed=await frame.evaluate(()=>Hex.state())
  assert.deepEqual(refreshed.active,['meat','battery','skin','shoes'])
  assert.equal(refreshed.dice,2)
  assert.deepEqual(errors,[])
  console.log('Official 14-card saves resume, pick, replace and keep HP/XP/dice')
  await page.close()
}finally{
  await browser.close()
}
