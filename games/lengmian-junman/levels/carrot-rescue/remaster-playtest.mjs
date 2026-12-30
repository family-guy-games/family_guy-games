import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {offlineFile} from '../../platform/output.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
const dir='output/qa/carrot-remaster';mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const results=[]
const tough=process.env.ROACH_HOTFIX==='1',entryXp=tough?150:130,expectedXp=entryXp+70
try{
 for(const [id,card] of (tough?[['maigei','fruit'],['lengmian-junman','fruit']]:[['maigei','skin'],['maigei','fruit'],['lengmian-junman','skin'],['lengmian-junman','fruit']])){
  const page=await b.newPage({viewport:{width:1280,height:720}})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await page.goto(pathToFileURL(offlineFile).href)
  await page.evaluate(([id,card,entryXp])=>{const r=Adventure.begin(id,'carrot-rescue');r.completed=['upside-down-street'];r.xp=entryXp;r.hex.kept=[card];r.hexGuideSeen=true;r.hp=115;localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(r))},[id,card,entryXp])
  await page.reload();await page.getByRole('button',{name:/继续 ·/}).click();await page.waitForSelector('iframe')
  const f=page.frames()[1];await f.waitForFunction(()=>typeof startCarrot==='function');await f.evaluate(()=>Promise.all(assets));await page.locator('.loading').waitFor({state:'detached'});await f.waitForFunction(()=>playable)
  const route=id+'-'+card;let cards=[],training=[],log=[],lastStage=-1,lastKills=-1,feedDone=false,revives=0,lastState=null,settled=null,feedProgress=[],bossPhases=new Set(),roachKinds=new Set(),roachMax={},phaseAt={}
  // Input events reach the real stage handlers. A fixed 120Hz clock is advanced between inputs; no combat-state injection.
  const advance=async(time)=>f.evaluate(t=>{for(let i=0;i<Math.round(t*120);i++)step(1/120);frame()},time)
  const read=async()=>f.evaluate(()=>({hp:hero.hp,max:hero.maxHp,x:hero.x,y:hero.y,clock,stage,kills,mode,held:[...held],ground:hero.ground,boss:boss&&{hp:boss.hp,rage:boss.rage,phase:boss.phase,x:boss.x,y:boss.y,released:!!boss.released},bugs:bugs.map(e=>({kind:e.kind,hp:e.hp,max:e.max,x:e.x,y:e.y,phase:e.phase})),feed:feed&&{phase:feed.phase,full:feed.full,time:feed.time,carrots,bank:feed.bank},enemies:enemies.map(e=>({type:e.type,x:e.x,y:e.y,prep:e.prep,hp:e.hp})),hexPaused,orbs:hexOrbs.map(o=>({x:o.x,y:o.y,hold:o.hold})),level:hero.level}))
  const choose=async()=>{
    const h=page.locator('.hex-choice:visible').first()
    if(await h.count()){if(await page.locator('.hex-picked:visible').count()){await page.waitForTimeout(550);return true};cards.push((await h.innerText()).split('\n')[0]);await h.click({force:true,timeout:3000});await page.waitForTimeout(550);return true}
    return false
  }
  for(let loop=0;loop<1600;loop++){
   if(f.isDetached()){settled=await page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)));break}
   if(await choose()){await new Promise(r=>setTimeout(r,150));continue}
   let state;try{state=await read()}catch(err){if(f.isDetached()){settled=await page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)));break}throw err};lastState=state
   if(state.boss){bossPhases.add(state.boss.phase);phaseAt[state.boss.phase]??=state.clock}
   for(const bug of state.bugs)if(bug.kind){roachKinds.add(bug.kind);roachMax[bug.kind]=bug.max}
   if(state.stage!==lastStage||state.kills!==lastKills){log.push({stage:state.stage,kills:state.kills,hp:state.hp,x:Math.round(state.x),clock:state.clock,types:state.enemies.map(e=>e.type)});lastStage=state.stage;lastKills=state.kills;console.log(id,JSON.stringify(log.at(-1)))}
   if(state.mode==='won'){await page.screenshot({path:dir+'/'+route+'-won.png'});break}
   if(state.mode==='lost'){console.log(id,'lost',state);break}
   if(state.feed&&state.feed.phase==='play'){
    // Use movement while feeding to close distance, then solve a legal pointer drag against the actual moving rabbit.
    await f.evaluate(()=>{for(const k of ['KeyA','KeyD','KeyJ','KeyI','KeyU','KeyK','Space'])window.dispatchEvent(new KeyboardEvent('keyup',{code:k,bubbles:true}))})
    let target=await f.evaluate(()=>{
      let best=null,dt=1/120;const y0=hero.y-78,x0=hero.x+36
      for(let power=.30;power<=1.001;power+=.025)for(let angle=-1.25;angle<=-.12;angle+=.025){
       let x=x0,y=y0,vx=Math.cos(angle)*(420+380*power),vy=Math.sin(angle)*(420+380*power)
       for(let t=dt;t<2;t+=dt){
        vy+=980*dt;x+=vx*dt;y+=vy*dt
        const c=clock+t,ax=path[2][1]-240+Math.sin(c*2.15)*88,hop=Math.max(0,Math.sin(c*2.7)),ay=path[2][2]-hop*hop*46
        const metric=Math.max(Math.abs(x-ax)/40,Math.abs(y-ay+48)/44)
        if(metric<.55&&(!best||metric<best.metric))best={angle,power,metric}
        if(y>ay+20||x>path[2][1]+40)break
       }
      }
      return best
    })
    if(!target){await f.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyD',bubbles:true})));await advance(.35);await f.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyD',bubbles:true})));continue}
    const rect=await f.locator('canvas').boundingBox(),x=rect.x+rect.width*.40,y=rect.y+rect.height*.4
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+Math.cos(target.angle)*220*target.power*rect.width/1280,y+Math.sin(target.angle)*220*target.power*rect.height/720);await page.mouse.up();await advance(1.65)
    const fstate=await read();feedProgress.push(fstate.feed);console.log(id,'feed',fstate);continue
   }
   if(state.feed){await advance(.25);continue}
   await f.evaluate(()=>{
    const keys=['KeyA','KeyD','KeyJ','KeyU','KeyI','KeyK','Space']
    const emit=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}))
    for(const k of keys)emit('keyup',k)
    const near=hexOrbs.filter(o=>!o.used).sort((a,b)=>Math.abs(a.x-hero.x)-Math.abs(b.x-hero.x))[0]
    const between=boss&&['break','swarm'].includes(boss.phase)
    const living=between?bugs.filter(e=>e.hp>0&&e.spawn<=0):[]
    let target=(between?living.sort((a,b)=>Math.abs(a.x-hero.x)-Math.abs(b.x-hero.x))[0]:boss)||(!boss&&enemies.filter(e=>e.hp>0).sort((a,b)=>Math.abs(a.x-hero.x)-Math.abs(b.x-hero.x))[0])
    if(between&&!target){for(let j=0;j<36;j++)step(1/120);frame();return}
    let dx=target?target.x-hero.x:near?near.x-hero.x:path[stage+1]?.[0]-hero.x
    // A target beneath a raised platform requires stepping off an edge first.
    // Never teleport or alter HP/physics; use actual movement input.
    if(target&&hero.ground&&target.y>hero.y+80){
      const ledge=path[stage][3].find(([x,y,w])=>Math.abs(hero.y-y)<5&&hero.x>=x-10&&hero.x<=x+w+10)
      if(ledge){const [x,,w]=ledge;emit('keydown',target.x<x+w/2?'KeyA':'KeyD');for(let j=0;j<36;j++)step(1/120);frame();return}
    }
    if(!target&&near&&Math.abs(dx)<56&&Math.abs(near.y-hero.y+66)<92){emit('keydown','KeyJ');for(let j=0;j<200;j++)step(1/120);frame();return}
    if(!target&&near&&near.y<hero.y-120&&Math.abs(dx)<210&&hero.ground)emit('keydown','Space')
    if(!target&&near&&hero.y<near.y-20){const ledge=path[stage][3].find(([x,y,w])=>Math.abs(hero.y-y)<5&&hero.x>=x-10&&hero.x<=x+w+10);if(ledge)dx=near.x<ledge[0]+ledge[2]/2?ledge[0]-hero.x-65:ledge[0]+ledge[2]-hero.x+65}
    if(boss?.phase==='rain'&&boss.atk?.lanes){
     const safe=boss.atk.lanes[boss.atk.safe];dx=safe-hero.x
     if(Math.abs(dx)>40)emit('keydown',dx>0?'KeyD':'KeyA')
     if(Math.abs(dx)>78){for(let j=0;j<36;j++)step(1/120);frame();return}
    }
    if(Math.abs(dx)>(!target&&near?35:58))emit('keydown',dx>0?'KeyD':'KeyA')
    if(boss&&hero.ground){
      const a=boss.atk,k=boss.phase,t=boss.t
      const warned=(k==='bowl'&&t>.30&&t<.78||k==='leap'&&t>.35&&t<1.06||k==='disco'&&t%0.94>.20&&t%0.94<.88)&&a&&Math.abs(hero.x-a.target)<150
      const sweeping=(k==='spin'&&t>.24&&t<.66||k==='ears'&&t>.25&&t<.58||k==='roll'&&t>.38)&&Math.abs(hero.x-boss.x)<260
      const bugWarn=between&&target?.phase==='wind'&&target?.t>.28&&Math.abs(dx)<170
      if(warned||sweeping||bugWarn)emit('keydown','Space')
    }
    if(target&&target.y<hero.y-75&&Math.abs(dx)<210&&hero.ground)emit('keydown','Space')
    if(!target&&hero.ground&&hero.x>path[stage][1]-145)emit('keydown','Space')
    if(target&&Math.abs(dx)<185){
     if(hero.energy>=100)emit('keydown','KeyK')
     emit('keydown','KeyU');emit('keydown','KeyJ')
    }
    for(let j=0;j<(!target&&near&&Math.abs(dx)<100&&!hero.ground?16:36);j++)step(1/120)
    frame()
   })
   if(loop%50===0){console.log('progress',id,loop,JSON.stringify(await read()).slice(0,280))}
   await new Promise(r=>setTimeout(r,5))
  }
  const final=f.isDetached()?lastState:await read();if(settled){await page.screenshot({path:dir+'/'+route+'-settlement.png'});console.log('settled',id,JSON.stringify(settled));if(settled.xp!==expectedXp||!settled.pending)throw Error('unexpected checkpoint')}assert(settled&&settled.xp===expectedXp&&settled.hp>0&&settled.revivesLeft===5&&settled.pending,'real host settlement');assert.equal(final.kills,7);assert.equal(final.stage,2);assert.deepEqual([...roachKinds].sort(),['boxer','sumo','wing']);assert.deepEqual(roachMax,{boxer:300,sumo:400,wing:300});assert(bossPhases.has('swarm')&&bossPhases.has('reveal'),'actual full transition');assert(feedProgress.some(x=>x?.full===5&&x.time>0),'five real hits within timer');assert(settled.hex.active.length>=1&&settled.hexGuideSeen,'real pickup');assert.deepEqual(settled.hex.kept,[card]);assert.equal(log[0].types[0]===10,card==='fruit');assert.deepEqual(errors,[]);results.push({id,card,route,final,settled,log,cards,training,feedProgress,bossPhases:[...bossPhases],roachKinds:[...roachKinds],roachMax,phaseAt,errors})
  writeFileSync(dir+'/natural-route.json',JSON.stringify(results,null,2))
  if(!f.isDetached()&&final.mode==='won'){
   await f.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true})))
   await page.waitForTimeout(250)
   console.log('settlement',id,await page.locator('body').innerText().then(s=>s.slice(0,180)))
  }
  await page.close()
 }
}finally{await b.close()}
