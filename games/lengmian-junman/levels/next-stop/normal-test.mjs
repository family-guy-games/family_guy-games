import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {launcher,pack} from '../../platform/levels.mjs'

// Inspect the scene in memory only. Drive movement and attacks through browser input.
const file=process.argv[2]||'output/preview/next-stop.html'
const source=readFileSync(file,'utf8')
assert(source===launcher([pack('next-stop')],true,true),'请先重新生成热量城预览')
const url='https://preview.test/next-stop/'
const html=source.replace('let last=0',
  'window.probe=()=>({me,p,skills,foes,boss,wave,film,between,hazards,shots,ended,ready,level,debug});let last=0')
assert(html!==source,'找不到热量城主循环')
const browser=await chromium.launch({channel:'chrome'})
try{
for(const [width,height] of [[1280,720],[844,390],[390,844]]){
 const mobile=width!==1280
 const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
 page.setDefaultTimeout(7000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
 await page.addInitScript(()=>{
   if(self===top)return
   // Repeat the same enemy rolls on reruns. Leave all timers, damage and resources in game control.
   let seed=27
   Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
   let now=0,next
   window.requestAnimationFrame=fn=>{next=fn}
   window.advance=()=>next(now+=66)
 })
 await page.goto(url)
 const select=page.getByText('麦给',{exact:true})
 if(mobile)await select.tap();else await select.click()
 await page.frameLocator('iframe').locator('canvas').waitFor()
 const f=page.frames()[1]
 await f.waitForFunction(()=>window.probe?.().ready,null,{polling:50})
 const box=await page.frameLocator('iframe').locator('canvas').boundingBox()
 const keymap={left:'a',right:'d',jump:'Space',jab:'j',punch:'u',kick:'i',step:'o',field:'k',lasso:'f'}
 const pad={left:[86,601],right:[222,601],jump:[1225,622],jab:[1100,610],punch:[975,518],kick:[1086,496],step:[1197,494],field:[866,627],lasso:[972,627]}
 const cdp=await page.context().newCDPSession(page)
 let held=[]
 async function input(keys){
   const update=async(k,on)=>{
     if(on)held.push(k);else held=held.filter(h=>h!==k)
     if(!mobile)return on?page.keyboard.down(keymap[k]):page.keyboard.up(keymap[k])
     const touchPoints=held.map(key=>({
       id:Object.keys(pad).indexOf(key)+1,
       x:box.x+box.width*(height>width?1-pad[key][1]/720:pad[key][0]/1280),
       y:box.y+box.height*(height>width?pad[key][0]/1280:pad[key][1]/720)
     }))
     await cdp.send('Input.dispatchTouchEvent',{type:on?'touchStart':'touchEnd',touchPoints})
   }
   for(const k of [...held])if(!keys.includes(k))await update(k,false)
   for(const k of keys)if(!held.includes(k))await update(k,true)
 }
 const phases={},moves=new Set()
 const initial=await f.evaluate(()=>{const {p,debug}=probe();return [p.level,p.hp,p.energy,debug.invincible,debug.infinite]})
 assert.deepEqual(initial,[1,100,0,false,false])
 for(let i=0;i<4000;i++){
  const state=await f.evaluate(()=>{
   const {me,p,foes,boss,skills:s,film,between,hazards,shots,wave}=probe()
   const e=boss||[...foes].sort((a,b)=>Math.abs(a.x-me.x)-Math.abs(b.x-me.x))[0]
   function choose(){
     if(film||between||!e)return []
     const d=e.x-me.x,a=Math.abs(d),forward=d<0?'left':'right'
     const ready=!s.move||s.move.type==='jab'
     const danger=foes.some(f=>['wind','whip','spin','fist','ladle','leap','launch'].includes(f.state)&&f.left<.33&&Math.abs(f.x-me.x)<350)
       ||hazards.some(h=>h.t<.32&&Math.abs(h.x-me.x)<h.r+14)
       ||shots.some(h=>Math.abs(me.x-h.x)<166&&(me.x-h.x)*h.dir>0)
     if(s.anger&&ready)return ['lasso']
     if(p.energy===100&&ready&&a<360&&!s.sword.boost)return [forward,'field']
     if(ready&&s.steps&&danger&&me.immune<.12)return [forward,'step']
     if(ready&&danger&&me.immune<.1&&me.z<30&&!s.charge)return ['jump']
     if(s.charge)return []
     if(a>179&&s.steps>1&&a<430&&ready)return [forward,'step']
     if(a>141)return [forward]
     if(ready&&!p.cd.punch)return [forward,'punch']
     if(ready&&!p.cd.kick&&s.sword.ui)return [forward,'kick']
     return [forward,'jab']
   }
   return {keys:choose(),hp:p.hp,phase:wave+'-'+(boss?.bar||0),move:s.move?.type}
  })
  phases[state.phase]??=state.hp
  if(state.move)moves.add(state.move)
  await input(state.keys)
  const result=await f.evaluate(()=>{advance();const {ended,p,level}=probe();return {ended,hp:p.hp,kills:level.kills}})
  if(result.ended||i===3999){
    console.log(width,{phases,initial,result,moves:[...moves],errors})
    assert(result.ended&&result.hp>0)
    assert.deepEqual(Object.keys(phases),['0-0','1-0','2-0','3-0','4-1','4-2'])
    assert.deepEqual([...moves].sort(),['dragon','draw','flash','jab','lasso','thrust'])
    await page.getByText('通关成功 · 选择一项强化',{exact:true}).waitFor()
    assert.deepEqual(errors,[])
    break
  }
 }
 await page.close()
}
}finally{await browser.close()}
