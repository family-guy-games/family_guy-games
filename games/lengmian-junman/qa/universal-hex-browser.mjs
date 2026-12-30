// True formal host: both selectable roles, seeded-draw real enemy drop, J
// pickup, actual skill and enemy damage adapters, replace and cross-level
// kept ownership. Fixture settlement isolates the save transition.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {Script} from 'node:vm'
import {catalog,launcher,wrap} from '../platform/levels.mjs'
import {buildEntry} from '../levels/upside-down-street/build.mjs'
import {screenshotDir} from '../platform/output.mjs'
const {meta,offline}=buildEntry()
const scenes=[wrap(meta,offline),...catalog().filter(x=>x.published)]
const sideProbe=`window.universalQA=()=>({
ready:playable,
loadedHit(){
  reset();started=true;mode='play'
  const p=hero,e=enemies[0];enemies=[e]
  Object.assign(e,{hp:1000,max:1000,spawn:0,x:p.x+55,y:p.y,floor:p.y,delay:90})
  p.dir=1;p.act=null;p.stun=0;p.energy=100
  press('attack')
  for(let i=0;i<90&&e.hp===1000;i++)step(1/120)
  return 1000-e.hp
},
springHurt(){
  const p=hero;p.hp=60;p.shield=0;p.inv=0;field=0;p.cd.step=2
  if(sword()){blade.sword.boost=0;blade.interrupt()}
  damage(12,-1,false,null,'melee')
  return 2-p.cd.step
},
plainHurt(){
  const p=hero;p.hp=60;p.shield=0;p.inv=0;field=0
  if(sword()){blade.sword.boost=0;blade.interrupt()}
  damage(10,-1,false,null,'melee')
  return 60-p.hp
},
finish(){return send('win',0,100)}
});`
for(const scene of scenes){
  if(scene.id==='next-stop'||scene.id==='mushroom-street'){
    const hook=`window.universalQA=()=>({ready,finish(){send('win',0,100)}});`
    scene.bundle=scene.bundle.replace(scene.id==='next-stop'?'// 热量城 · 夜市码头':'// 菌街：复用公共实时战斗，独立善良值与两阶段菌菇审判者。',()=>JSON.stringify(hook).slice(1,-1))
  }else{
    assert(scene.bundle.includes('function strike(a){'))
    scene.bundle=scene.bundle.replace('function strike(a){',()=>JSON.stringify(sideProbe).slice(1,-1)+'function strike(a){')
  }
  new Script(scene.bundle,{filename:'universal browser fixture '+scene.id})
}
assert.equal(scenes.length,5)
mkdirSync(screenshotDir,{recursive:true})
const file=screenshotDir+'/universal-hex-formal.html'
const html=launcher(scenes,true,false,false)
writeFileSync(file,html)
if(process.argv.includes('--fixture-only')){
  console.log('Universal formal browser fixture generated and level bundles parse')
  process.exit(0)
}
const browser=await chromium.launch({channel:'chrome'})
const B='universal-b-impact-spring',C='skin',A='universal-a-loaded',D='universal-b-warm-thread'
try{
for(const name of ['冷面俊男','麦给']){
  const errors=[]
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',err=>errors.push(err.message));page.setDefaultTimeout(15000)
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
  const ready=async stage=>{
    await page.waitForFunction(stage=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))?.stage===stage,stage,{polling:30})
    await page.waitForSelector('iframe')
    const frame=page.frames()[1]
    await frame.waitForFunction(()=>window.universalQA?.().ready,null,{polling:30})
    await page.locator('.loading').waitFor({state:'detached'})
    await frame.waitForFunction(stage=>run.stage===stage,stage,{polling:30})
    return frame
  }
  const seed=async id=>page.evaluate(id=>{
    const r=JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))
    const stage=['upside-down-street','carrot-rescue','next-stop','gold-coast','mushroom-street'].indexOf(r.stage)+1
    const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    for(let seed=1;seed<500000;seed++)if(Adventure.hex.draw(r.hex,r.hero,stage,rng(seed),[],r.stage==='next-stop'?['sugar']:[]).some(c=>c.id===id)){Math.random=rng(seed);return}
    throw Error('seed not found '+id)
  },id)
  const pick=async(frame,id,first=false)=>{
    await seed(id)
    if(first){
      assert.deepEqual(await frame.evaluate(()=>{
        reset();started=true;mode='play'
        const p=hero;enemies=enemies.slice(0,1)
        const e=enemies[0];Object.assign(e,{hp:1,spawn:0,x:p.x+48,y:p.y,floor:p.y,delay:90})
        p.dir=1;const old=Math.random;Math.random=()=>0
        try{press('attack');for(let i=0;i<100&&enemies.length;i++)step(1/120)}
        finally{Math.random=old}
        return [hexOrbs.length,kills]
      }),[1,1])
      await frame.evaluate(()=>{const o=hexOrbs[0];o.y=o.floor;o.vy=0;hero.x=o.x})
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
  const after=async(frame,id)=>{
    await page.locator('.hex-layer').waitFor({state:'detached'})
    await frame.waitForFunction(id=>Hex.has(id),id,{polling:30})
    assert((await save()).hex.active.includes(id))
  }
  const settle=async(frame,keep)=>{
    await frame.evaluate(()=>universalQA().finish())
    await page.getByText(/通关成功/).waitFor()
    if(keep)await page.locator('.hex-reward button',{hasText:'脸皮加厚'}).click()
    else await page.locator('.hex-reward .hex-skip').click()
  }
  await page.goto(pathToFileURL(file).href)
  await page.getByText(name,{exact:true}).click()
  let frame=await ready(scenes[0].id)
  const base=await frame.evaluate(()=>universalQA().loadedHit());assert(base>0)
  assert.equal(await frame.evaluate(()=>universalQA().springHurt()),0)
  await pick(frame,B,true);await after(frame,B)
  assert.equal(await frame.evaluate(()=>universalQA().springHurt()),.25)
  await pick(frame,A);await after(frame,A)
  assert.equal(await frame.evaluate(()=>universalQA().loadedHit()),base+8,name+' actual basic-hit bonus')
  assert.equal(await frame.evaluate(()=>universalQA().plainHurt()),10)
  await pick(frame,C);await after(frame,C)
  assert.equal(await frame.evaluate(()=>universalQA().plainHurt()),9,name+' actual damage reduction')
  await pick(frame,'universal-a-anticipate');await after(frame,'universal-a-anticipate')
  await pick(frame,D)
  await page.locator('.hex-swap').waitFor()
  await page.locator('.hex-swap .hex-choice[data-hex-id="'+B+'"]').click()
  await after(frame,D)
  assert.equal(await frame.evaluate(()=>universalQA().springHurt()),0)
  await page.reload()
  if(!await page.locator('iframe').count())await page.getByRole('button',{name:/继续/}).first().click()
  frame=await ready(scenes[0].id)
  assert(await frame.evaluate(id=>Hex.has(id),C))
  await settle(frame,true)
  for(const scene of scenes.slice(1)){
    frame=await ready(scene.id)
    assert.deepEqual((await save()).hex.kept,[C])
    assert(await frame.evaluate(id=>Hex.has(id),C))
    if(scene!==scenes.at(-1))await settle(frame,false)
  }
  assert.deepEqual(errors,[])
  await page.close()
  console.log(name+'：顺身冷却2→1.75→2、满能量普攻+8、受伤10→9；正式J拾取/替换/刷新/跨五关保留')
}
}finally{await browser.close()}
