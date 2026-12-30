// Formal (non-preview) host + real level adapters. Deterministic random seeds,
// controlled sparring/dropped-orb positions and synthetic settlement messages
// isolate ownership/selection from the rest of the full-run gameplay suite.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {catalog,launcher,wrap} from '../platform/levels.mjs'
import {buildEntry} from '../levels/upside-down-street/build.mjs'
import {screenshotDir} from '../platform/output.mjs'

const {meta,offline}=buildEntry()
const levels=[wrap(meta,offline),...catalog().filter(x=>x.published)]
for(const scene of levels){
  if(scene.id==='next-stop'||scene.id==='mushroom-street')scene.bundle=scene.bundle.replace(scene.id==='next-stop'?'// 热量城 · 夜市码头':'// 菌街：复用公共实时战斗，独立善良值与两阶段菌菇审判者。',
    'window.cardQA=()=>({s:skills,deck,player:p,body:me,ready});')
  else{
    const needle='function strike(a){'
    assert(scene.bundle.includes(needle))
    scene.bundle=scene.bundle.replace(needle,`window.cardQA=()=>({s:blade,deck,player:hero,body:hero,ready:playable,contact:typeof contact==='function'?contact:null,sideAction,action});`+needle)
  }
}
assert.equal(levels.length,5)
mkdirSync(screenshotDir,{recursive:true})
const file=screenshotDir+'/maigei-hex-formal.html'
writeFileSync(file,launcher(levels,true,false,false))
const url=pathToFileURL(file).href
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
const page=await browser.newPage({viewport:{width:1280,height:720}})
page.setDefaultTimeout(12000)
page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
const FIRST='maigei-hop'
const FILL=[FIRST,'maigei-jStep','maigei-ojEnd','maigei-uReach']
async function ready(stage){
  await page.waitForSelector('iframe')
  await page.waitForFunction(stage=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)).stage===stage,stage,{polling:30})
  await page.waitForSelector('iframe')
  const frame=page.frames()[1]
  await frame.waitForFunction(()=>window.cardQA?.().ready,null,{polling:30})
  await page.locator('.loading').waitFor({state:'detached'})
  await frame.waitForFunction(stage=>run.stage===stage,stage,{polling:30})
  return frame
}
async function count(frame){
  return frame.evaluate(()=>{
    const q=cardQA(),s=q.s
    s.interrupt();q.player.cd.punch=0;q.body.stun=0
    s.press('punch')
    const count=s.move?.count
    s.interrupt()
    return {count,deck:q.deck.has('uCount'),owner:Hex.has('maigei-uCount'),book:q.deck.book}
  })
}
const check=async(f,n)=>assert.deepEqual(await count(f),{count:n,deck:n===5,owner:n===5,book:false})
async function seedCard(id){
  return page.evaluate(id=>{
    const run=JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))
    const stage=['upside-down-street','carrot-rescue','next-stop','gold-coast','mushroom-street'].indexOf(run.stage)+1
    const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    for(let seed=1;seed<200000;seed++){
      const draw=Adventure.hex.draw(run.hex,'maigei',stage,rng(seed),[],run.stage==='next-stop'?['sugar']:[])
      if(draw.some(c=>c.id===id)){Math.random=rng(seed);return seed}
    }
    throw Error('seed not found '+id)
  },id)
}
async function pick(frame,id,first=false){
  await seedCard(id)
  if(first){
    const prep=await frame.evaluate(()=>{
      // Real drop roll through collision and ordinary loot path. Force only
      // target health, location, random drop; no override of attack/Hex code.
      const before=Hex.activeCount(),p=hero
      reset();started=true;mode='play'
      enemies=enemies.slice(0,1)
      const e=enemies[0];e.hp=1;e.spawn=0;e.x=p.x+48;e.y=e.floor=p.y;e.delay=90;p.dir=1
      const old=Math.random;Math.random=()=>0
      try{blade.press('jab');for(let i=0;i<70&&enemies.length;i++)step(1/120)}
      finally{Math.random=old}
      return {before,orbs:hexOrbs.length,kills}
    })
    assert.equal(prep.orbs,1)
    assert.equal(prep.kills,1)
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
  const choice=page.locator('.hex-choice[data-hex-id="'+id+'"]')
  await choice.click()
}
async function afterPick(frame,id){
  await page.locator('.hex-layer').waitFor({state:'detached'})
  await frame.waitForFunction(id=>Hex.has(id),id,{polling:30})
  assert((await save()).hex.active.includes(id))
}
async function verifyHit(frame){
  const evidence=await frame.evaluate(()=>{
    const snapshot=Hex.state(),p=hero,s=blade,oldHp=p.hp
    const e=enemies[0],saved={...e},oldPos={x:p.x,y:p.y,dir:p.dir}
    const oldCombo=s.combo
    const strikeWith=cards=>{
      Hex.attach({...Hex.begin(),active:cards})
      Object.assign(p,{hp:60,dir:1,stun:0})
      Object.assign(e,{hp:9999,spawn:0,delay:90,x:p.x+48,y:p.y})
      s.interrupt();s.combo=0;s.chargedSword=false
      s.press('jab')
      const a=cardQA().sideAction(s.move)
      strike(a);strike(a)
      return {dealt:9999-e.hp,heal:p.hp-60,will:Hex.stack('will')}
    }
    try{return [strikeWith([]),strikeWith(['jianru','xueshi'])]}
    finally{
      Hex.attach(snapshot);Object.assign(e,saved);Object.assign(p,oldPos,{hp:oldHp})
      s.interrupt();s.combo=oldCombo
    }
  })
  assert(evidence[0].dealt>0)
  assert.deepEqual(evidence[0],{dealt:evidence[0].dealt,heal:0,will:0})
  assert.deepEqual(evidence[1],{dealt:evidence[0].dealt,heal:1,will:1})
}
async function settle(frame,keep){
  await frame.evaluate(()=>send('win',0,100))
  await page.getByText(/通关成功/).waitFor()
  if(keep)await page.locator('.hex-reward button',{hasText:'第五封信'}).click()
  else await page.locator('.hex-reward .hex-skip').click()
}
try{
  await page.goto(url)
  await page.getByText('麦给',{exact:true}).click()
  let frame=await ready(levels[0].id)
  await check(frame,4)
  await verifyHit(frame)
  await pick(frame,FIRST,true)
  await afterPick(frame,FIRST)
  await page.reload()
  if(!await page.locator('iframe').count())await page.getByRole('button',{name:/继续/}).first().click()
  frame=await ready(levels[0].id)
  await check(frame,4)
  await pick(frame,'maigei-uCount')
  await afterPick(frame,'maigei-uCount')
  await check(frame,5)
  // The fifth selection displaces uCount while it is temporary: its
  // effect disappears immediately, and the discarded card can be drawn again.
  for(const id of FILL.slice(1,3)){
    await pick(frame,id);await afterPick(frame,id)
  }
  await pick(frame,'maigei-uEnd')
  await page.locator('.hex-swap').waitFor()
  await page.locator('.hex-swap .hex-choice[data-hex-id="maigei-uCount"]').click()
  await afterPick(frame,'maigei-uEnd')
  await check(frame,4)
  await pick(frame,'maigei-uCount')
  await page.locator('.hex-swap').waitFor()
  await page.locator('.hex-swap .hex-choice[data-hex-id="'+FILL[1]+'"]').click()
  await afterPick(frame,'maigei-uCount')
  await check(frame,5)
  await settle(frame,true)
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)).hex.kept.includes('maigei-uCount'),null,{polling:30})
  assert.deepEqual((await save()).hex.kept,['maigei-uCount'])
  for(const scene of levels.slice(1)){
    frame=await ready(scene.id)
    await check(frame,5)
    if(scene.id==='carrot-rescue'){
      await verifyHit(frame)
      for(const id of FILL){
        await pick(frame,id);await afterPick(frame,id)
      }
      await pick(frame,'maigei-uEnd')
      await page.locator('.hex-swap').waitFor()
      await page.locator('.hex-swap .hex-choice[data-hex-id="'+FILL[0]+'"]').click()
      await afterPick(frame,'maigei-uEnd')
      assert(!await frame.evaluate(id=>Hex.has(id),FILL[0]))
      await check(frame,5)
    }
    if(scene!==levels.at(-1))await settle(frame,false)
  }
  // Cold-face Gold Coast coverage: supported character-specific + common
  // effects on actual collision, with an unchanged no-card control.
  await page.evaluate(()=>{
    const state=Adventure.begin('lengmian-junman','gold-coast')
    localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(state))
  })
  await page.reload()
  if(!await page.locator('iframe').count())await page.getByRole('button',{name:/继续/}).first().click()
  frame=await ready('gold-coast')
  const gold=await frame.evaluate(()=>{
    const q=cardQA(),p=q.player
    const strikeWith=cards=>{
      Hex.attach({...Hex.begin(),active:cards})
      p.hp=60
      const e={x:p.x+40,y:p.y,h:110,hp:900,max:900,type:0,
        stun:0,prep:0,swing:0,push:0,vy:0,flash:0}
      q.action('hit',8,.2,0,120,100)
      const a=p.act,base=Combat.damage(100,p.attack,0,1)
      q.contact(a,e);q.contact(a,e)
      return {dealt:900-e.hp,base,heal:p.hp-60,fist:Hex.stack('fist'),will:Hex.stack('will')}
    }
    return [strikeWith([]),strikeWith(['qishi','lianhuan','jianru','xueshi'])]
  })
  assert.deepEqual(gold[0],{dealt:gold[0].base,base:gold[0].base,heal:0,fist:0,will:0})
  assert.deepEqual(gold[1],{dealt:Math.round(gold[1].base*1.10),base:gold[0].base,heal:1,fist:1,will:1})
  assert.deepEqual(errors,[])
  console.log('Formal host: ordinary drop → fresh cleared J pickup → seeded official 第五封信 → 5 thrust; reload and kept crosses side-scroller and arena; fifth-slot replacement retains kept.')
}finally{await browser.close()}
