import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright-core'
import {buildEntry} from '../levels/upside-down-street/build.mjs'
import {catalog,launcher,wrap} from '../platform/levels.mjs'
import {screenshotDir} from '../platform/output.mjs'
const entry=buildEntry(),levels=[wrap(entry.meta,entry.offline),...catalog().filter(x=>x.published)]
const dir=screenshotDir+'/hex-exit-guide';mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const install=({arena,id,count=2,last=false,offscreen=false,noDrop=false})=>{
 const actor=()=>arena?me:hero,balls=()=>arena&&id==='mushroom-street'?orbs:hexOrbs,zone=()=>arena?wave:stage
 const tick=()=>arena?update(1/120):step(1/120),draw=()=>arena?render():frame()
 const road=()=>id==='carrot-rescue'?path[stage]:roads[stage]
 const state=()=>({zone:zone(),camera:arena?0:cam,x:actor().x,y:arena?actor().z:actor().y,ground:arena?actor().z===0:actor().ground,
   balls:balls().filter(o=>!o.used).map(o=>({x:o.x,y:o.y,hold:o.hold||0})),warning:Hex.exitGuideActive(balls()),
   cleared:arena?(id==='mushroom-street'?!foes.length&&!burrows.length:between>0):cleared,boss:!!boss,feed:id==='carrot-rescue'?!!feed:false,waiting:!!Hex.pending()||hexPaused,action:arena?skills.move?.type:hero.act?.type,canPick:!!pickupOrb(),instant:pickupFeedback()?.instant??false,input:arena?[...inputs.values()]:[...held]})
 Math.random=()=>noDrop ? .99 : 0
 if(arena){
   resetInputs();skills.interrupt();skills.move=skills.charge=null;skills.field=0;started=true;boss=null;between=0;hexPaused=false;hazards=[];shots=[];if(last)spawn(waves.length-1)
   if(id==='next-stop'){oilIn=999;pool=null;pickups=[];hexOrbs=[];stop=0}
   else{burrows=[];puddles=[];orbs=[];food=[];confused=0;resetMercy()}
   Object.assign(me,{x:300,z:0,vz:0,dx:0,dir:1,stun:0,immune:0,jumps:0})
   foes=Array.from({length:count},(_,i)=>Object.assign(id==='next-stop'?createFoe('chicken',360+i*35,i):createFoe('belly',360+i*35,i),{hp:1,max:1,cd:99,spawnGuard:0,speed:0}))
 }else{
   if(id==='carrot-rescue')startCarrot();else reset()
   if(last)enter(id==='carrot-rescue'?1:3)
   started=true;freeze=0;hexPaused=false;hexOrbs=[]
   const [,b,y]=road(),x=offscreen?240:b-440
   Object.assign(hero,{x,y,dir:1,ground:true,vy:0,inv:0,stun:0});cam=Math.max(0,x-450)
   const e=enemies[0]
   enemies=Array.from({length:count},(_,i)=>({...e,spawn:0,delay:99,prep:0,swing:0,stun:0,hp:1,max:1,x:x+60+i*35,y,floor:y,push:0,vy:0,hexRolled:false}))
   shots=[]
 }
 Hex.clearExitGuide();draw()
 window.exitQA=(cmd,n=0)=>{
   if(cmd==='advance')for(let i=0;i<n;i++)tick()
   if(cmd==='approach')for(let i=0;i<850;i++){
     if(!balls().length||Math.abs(actor().x-balls().slice().sort((a,b)=>Math.abs(a.x-actor().x)-Math.abs(b.x-actor().x))[0].x)<=22)break
     tick()
   }
   if(cmd==='point'){
     const k=n,r=canvas.getBoundingClientRect(),rotated=r.height>r.width
     let x,y
     if(arena){const b=pads.find(b=>b[0]===k);x=b[1];y=b[2]}
     else{const b=buttons.find(b=>b.key===k);x=b.x+b.w/2;y=b.y+b.h/2}
     return {x:r.left+(rotated?1-y/720:x/1280)*r.width,y:r.top+(rotated?x/1280:y/720)*r.height}
   }
   draw();return state()
 }
 return state()
}
const results=[]
try{
 for(const l of levels){
  const arena=['next-stop','mushroom-street'].includes(l.id)
  const raw=JSON.parse(l.bundle.slice(l.bundle.indexOf(',')+1,-1)),marker=arena?'function update(dt){':'function step(dt){'
  assert(raw.includes(marker))
  const file=resolve(dir,l.id+'.html')
  writeFileSync(file,launcher([wrap(l,raw.replace(marker,()=> 'window.installExitQA=('+install.toString()+');\n'+marker))],true,false))
  for(const [hero,viewport,mobile,full,last] of [
   ['冷面俊男',{width:1280,height:720},false,false,false],
   ['冷面俊男',{width:1280,height:720},false,false,true],
   ...(['upside-down-street','next-stop'].includes(l.id)?[['麦给',{width:844,height:390},true,true],['冷面俊男',{width:390,height:844},true,false]]:[])
  ]){
   const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile})
   const errs=[];page.on('pageerror',e=>errs.push(e.message))
   await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
   await page.goto(pathToFileURL(file).href)
   if(full){
    await page.evaluate(({stage})=>{
      const r=Adventure.begin('maigei',stage);r.hex={...r.hex,active:['gongji','tipo','skin','shoes']};r.hexGuideSeen=true
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(r))
    },{stage:l.id});await page.reload()
    if(!await page.locator('iframe').count())await page.getByRole('button',{name:/继续/}).first().click()
   }else await page.getByText(hero,{exact:true}).click()
   await page.frameLocator('iframe').locator('canvas').waitFor()
   await page.locator('.loading').waitFor({state:'detached'})
   const f=page.frames()[1]
   await f.waitForFunction(()=>{if(typeof window.installExitQA!=='function')return false;try{return playable}catch{return true}},null,{polling:30})
   const initial=await f.evaluate(args=>installExitQA(args),{arena,id:l.id,last})
   const run=(cmd='snap',n=0)=>f.evaluate(([c,n])=>exitQA(c,n),[cmd,n])
   const cdp=mobile?await page.context().newCDPSession(page):null
   const mouse=!mobile&&!last
   const keyMap={left:'KeyA',right:'KeyD',attack:'KeyJ',jab:'KeyJ',jump:'Space',step:'KeyO'}
   const down=async k=>{
    if(mouse){const p=await run('point',k);await page.mouse.move(p.x,p.y);return page.mouse.down()}
    if(!mobile)return page.keyboard.down(keyMap[k])
    const pt=await run('point',k)
    return cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...pt,id:1,force:1}]})
   }
   const up=async k=>mouse?page.mouse.up():mobile?cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}):page.keyboard.up(keyMap[k])
   const attack=arena?'jab':'attack'
   await down(attack);await run('advance',100);await up(attack);await run('advance',80)
   const dropped=await run()
   assert.equal(dropped.balls.length,2,l.id+' authored defeat drops two orbs')
   assert(dropped.cleared,l.id+' district clear')
   // No skip while moving toward the actual exit, even with both orbs still present.
   await down('right');await run('advance',430);await up('right')
   const blocked=await run()
   assert.equal(blocked.zone,initial.zone,l.id+' cannot leave while carrying unpicked orbs')
   assert(blocked.warning&&blocked.balls.length===2,l.id+' direction warning at exit')
   await page.screenshot({path:dir+'/'+l.id+'-'+(mobile?(viewport.width<viewport.height?'portrait':'landscape'):'desktop')+(last?'-last':'')+'-blocked.png'})
   if(!arena&&!mobile){
    await down('step');await run('advance',60);await up('step')
    await down('jump');await run('advance',100);await up('jump')
    assert.equal((await run()).zone,initial.zone,l.id+' dash and jump still blocked')
   }
   for(let count=2;count>=1;count--){
    const s=await run(),nearest=s.balls.slice().sort((a,b)=>Math.abs(a.x-s.x)-Math.abs(b.x-s.x))[0]
    const direction=s.x>nearest.x?'left':'right'
    await down(direction);await run('approach');await up(direction);await run('advance',120)
    const near=await run();assert.equal(near.instant,true,l.id+' cleared district immediately shows pickup')
    await page.screenshot({path:dir+'/'+l.id+'-'+(mobile?(viewport.width<viewport.height?'portrait':'landscape'):'desktop')+(last?'-last':'')+'-quick-'+count+'.png'})
    await down(attack);await up(attack)
    const opened=await run();assert(opened.waiting,l.id+' one fresh press opens pickup without advancing time')
    assert.equal(opened.balls.length,count-1,l.id+' quick input consumes exactly one orb')

    await page.locator('.hex-layer').waitFor({timeout:8000})
    const pending=await run()
    assert.equal(pending.zone,initial.zone,l.id+' selection blocks district exit')
    await page.locator('.hex-choice').first().click()
    if(full){await page.locator('.hex-swap .hex-choice').first().click()}
    await page.locator('.hex-layer').waitFor({state:'detached'})
    await run('advance',2)
    assert.equal((await run()).balls.length,count-1,l.id+' exact single pickup')
   }
   assert(!(await run()).warning,l.id+' warning cleared after all choices')
   if(!arena){await down('right');await run('advance',100);await up('right');await run('advance',5)
    // Need the original real jump across the existing gap. Move right and jump via a real input (desktop).
    if(mouse){
      // A desktop mouse cannot hold two buttons simultaneously; combine the
      // real D click with keyboard jump, then release both physical inputs.
      await down('right');await page.keyboard.down('Space');await run('advance',125);await page.keyboard.up('Space');await up('right')
    }else if(!mobile){
      await down('right');await down('jump');await run('advance',125);await up('jump');await up('right')
    }else{
      // Multi-touch direction + jump on the physical control coordinates.
      const r=await run('point','right'),j=await run('point','jump')
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...r,id:1,force:1},{...j,id:2,force:1}]})
      await run('advance',125);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }
   }else await run('advance',240)
   const after=await run()
   if(last)assert(l.id==='carrot-rescue'?after.feed:after.boss,l.id+' final internal entrance opens after both selections')
   else assert.equal(after.zone,1,l.id+' original transition succeeds after choosing both')
   assert.deepEqual(errs,[],l.id)
   const row={id:l.id,hero,last:!!last,mobile,portrait:viewport.width<viewport.height,full,blocked,after}
   results.push(row);console.log(JSON.stringify(row))
   if(l.id==='upside-down-street'&&!last&&!mobile){
    // Same live formal host, not a new adventure: subsequent drops cannot
    // show #55 "first drop", even when the new district escape gate fires.
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)).hexGuideSeen),true)
    await f.evaluate(args=>installExitQA(args),{arena,id:l.id,offscreen:true})
    await down(attack);await run('advance',100);await up(attack);await run('advance',80)
    assert.equal((await run()).balls.length,2,'two new real drops')
    assert(!(await run()).warning,'no warning until actual exit attempt')
    await down('right');await run('advance',430);await up('right')
    const repeat=await run()
    assert(repeat.warning&&repeat.balls.every(o=>o.x-repeat.camera<58),'offscreen orb direction gate')
    await page.waitForTimeout(200)
    assert.equal(await page.locator('.hex-pickup-guide-wrap').count(),0,'subsequent leak never repeats first-drop tutorial')
    await page.screenshot({path:dir+'/repeat-offscreen-arrow.png'})
    results.push({id:l.id,repeatGate:true,offscreen:true,blocked:repeat})
   }
   await page.close()
  }
 }
}finally{writeFileSync(dir+'/report.json',JSON.stringify(results,null,2));await browser.close()}
