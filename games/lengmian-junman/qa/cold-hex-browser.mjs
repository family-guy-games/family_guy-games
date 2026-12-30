// Formal host, both realtime engines. Deterministic kill/drop and offer seeds
// isolate the real keyboard pickup, live ability and cross-level ownership.
// No debug loadout; synthetic settlement isolates the ownership transitions.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {catalog,launcher,wrap} from '../platform/levels.mjs'
import {buildEntry} from '../levels/upside-down-street/build.mjs'
import {screenshotDir} from '../platform/output.mjs'

const {meta,offline}=buildEntry()
const scenes=[wrap(meta,offline),...catalog().filter(x=>x.published)]
for(const scene of scenes){
  if(scene.id==='next-stop'||scene.id==='mushroom-street'){
    scene.bundle=scene.bundle.replace(scene.id==='next-stop'?'// 热量城 · 夜市码头':'// 菌街：复用公共实时战斗，独立善良值与两阶段菌菇审判者。',
      'window.coldQA=()=>({ready,range(){skills.interrupt();skills.press(\'jab\');const range=skills.move?.reach;skills.interrupt();return range},finish(){return send(\'win\',0,100)}});')
  }else{
    const needle='function strike(a){'
    assert(scene.bundle.includes(needle))
    scene.bundle=scene.bundle.replace(needle,`window.coldQA=()=>({ready:playable,range(){hero.chain=0;hero.act=null;attack();const range=hero.act.range;hero.act=null;return range},finish(){return send('win',0,100)},fieldCheck(){hero.energy=100;field=0;hero.act=null;hero.stun=0;press('field');const value=field;field=0;return value},fifth(){const p=hero,e=enemies[0];Object.assign(e,{hp:9000,spawn:0,x:p.x+45,y:p.y,stun:0,delay:90});e.marks=0;p.dir=1;p.combo=4;p.chain=.4;p.act=null;attack();const a=p.act;strike(a);strike(a);p.act=null;return {marks:e.marks,last:a.last}}});`+needle)
  }
}
assert.equal(scenes.length,5)
mkdirSync(screenshotDir,{recursive:true})
const file=screenshotDir+'/cold-hex-formal.html'
writeFileSync(file,launcher(scenes,true,false,false))
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
const page=await browser.newPage({viewport:{width:1280,height:720}})
page.on('pageerror',err=>errors.push(err.message))
page.setDefaultTimeout(12000)
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
async function ready(stage){
  await page.waitForFunction(stage=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))?.stage===stage,stage,{polling:30})
  await page.waitForSelector('iframe')
  const frame=page.frames()[1]
  await frame.waitForFunction(()=>window.coldQA?.().ready,null,{polling:30})
  await page.locator('.loading').waitFor({state:'detached'})
  await frame.waitForFunction(stage=>run.stage===stage,stage,{polling:30})
  return frame
}
const close=()=>page.locator('.hex-layer').waitFor({state:'detached'})
async function seedCard(id){
  return page.evaluate(id=>{
    const run=JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))
    const stage=['upside-down-street','carrot-rescue','next-stop','gold-coast','mushroom-street'].indexOf(run.stage)+1
    const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    for(let seed=1;seed<200000;seed++){
      if(Adventure.hex.draw(run.hex,run.hero,stage,rng(seed),run.stage==='next-stop'?['sugar']:[]).some(c=>c.id===id)){
        Math.random=rng(seed);return seed
      }
    }
    throw Error('seed not found '+id)
  },id)
}
async function pick(frame,id,first=false){
  await seedCard(id)
  if(first){
    assert.deepEqual(await frame.evaluate(()=>{
      reset();started=true;mode='play'
      const p=hero;enemies=enemies.slice(0,1)
      const e=enemies[0];Object.assign(e,{hp:1,spawn:0,x:p.x+48,y:p.y,floor:p.y,delay:90})
      p.dir=1
      const old=Math.random;Math.random=()=>0
      try{attack();for(let i=0;i<60&&enemies.length;i++)step(1/120)}
      finally{Math.random=old}
      return [hexOrbs.length,kills]
    }),[1,1])
    await frame.evaluate(()=>{
      const o=hexOrbs[0];o.y=o.floor;o.vy=0;hero.x=o.x
    })
    await page.frameLocator('iframe').locator('canvas').click({position:{x:640,y:300}})
    // After the actual final kill, wait for recovery and stand beside the landed orb.
    const ready=await frame.evaluate(()=>{
      const o=hexOrbs[0]
      for(let i=0;i<180&&!pickupFeedback()?.instant;i++){hero.x=o.x;step(1/120)}
      return {instant:!!pickupFeedback()?.instant,cleared,orbs:hexOrbs.length}
    })
    assert.deepEqual(ready,{instant:true,cleared:true,orbs:1})
    await page.keyboard.down('KeyJ');await page.keyboard.up('KeyJ')
    assert.equal(await frame.evaluate(()=>hexPaused),true,'fresh J after clear opens actual choice immediately')
  }else await frame.evaluate(()=>{if(Hex.open())hexPaused=true})
  await page.locator('.hex-layer').waitFor()
  await page.locator('.hex-choice[data-hex-id="'+id+'"]').click()
}
async function after(frame,id){
  await close()
  await frame.waitForFunction(id=>Hex.has(id),id,{polling:30})
  assert((await save()).hex.active.includes(id))
}
async function checkRange(frame,stage,factor){
  const expected=(['next-stop','mushroom-street'].includes(stage)?130:122)*factor
  const actual=await frame.evaluate(()=>coldQA().range())
  assert(Math.abs(actual-expected)<1e-7,stage+' range '+actual+' expected '+expected)
}
async function settle(frame,keep){
  await frame.evaluate(()=>coldQA().finish())
  await page.getByText(/通关成功/).waitFor()
  if(keep){
    const card=await page.evaluate(()=>Adventure.hex.card('cold-reach').name)
    await page.locator('.hex-reward button',{hasText:card}).click()
  }else await page.locator('.hex-reward .hex-skip').click()
}
try{
  await page.goto(pathToFileURL(file).href)
  await page.getByText('冷面俊男',{exact:true}).click()
  let frame=await ready(scenes[0].id)
  await checkRange(frame,scenes[0].id,1)
  const baseField=await frame.evaluate(()=>coldQA().fieldCheck())
  await pick(frame,'cold-reach',true);await after(frame,'cold-reach')
  await checkRange(frame,scenes[0].id,1.12)
  await pick(frame,'cold-fieldtime');await after(frame,'cold-fieldtime')
  assert.equal(await frame.evaluate(()=>coldQA().fieldCheck()),baseField+.5)
  await pick(frame,'cold-marknormal');await after(frame,'cold-marknormal')
  // Fixture enemy may have been killed for the real drop; restore ordinary wave.
  await frame.evaluate(()=>{reset();started=true;mode='play'})
  assert.deepEqual(await frame.evaluate(()=>coldQA().fifth()),{marks:1,last:true})
  // Fill 4, replace the mark card; once it is no longer owned, the same
  // real fifth move does not leave a mark.
  await pick(frame,'cold-fieldentry');await after(frame,'cold-fieldentry')
  await pick(frame,'cold-stepcharge')
  await page.locator('.hex-swap').waitFor()
  await page.locator('.hex-swap .hex-choice[data-hex-id="cold-marknormal"]').click()
  await after(frame,'cold-stepcharge')
  assert.deepEqual(await frame.evaluate(()=>coldQA().fifth()),{marks:0,last:true})
  await page.reload()
  if(!await page.locator('iframe').count())await page.getByRole('button',{name:/继续/}).first().click()
  frame=await ready(scenes[0].id)
  await checkRange(frame,scenes[0].id,1.12)
  await settle(frame,true)
  for(const scene of scenes.slice(1)){
    frame=await ready(scene.id)
    assert.deepEqual((await save()).hex.kept,['cold-reach'])
    await checkRange(frame,scene.id,1.12)
    if(scene!==scenes.at(-1))await settle(frame,false)
  }
  assert.deepEqual(errors,[])
  console.log('Cold formal: true drop/J pickup, skill range, field duration, marked fifth strike, 5th-slot replacement, reload, kept range in all five levels.')
}finally{await browser.close()}
