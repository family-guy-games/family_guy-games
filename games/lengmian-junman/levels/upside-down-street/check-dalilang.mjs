import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createServer} from 'node:http'
import {resolve,extname} from 'node:path'
import {chromium} from 'playwright-core'
import {offlineFile,screenshotDir} from '../../platform/output.mjs'
import {enter} from '../../qa/scene.mjs'

// Run from games/lengmian-junman after npm run build.
const out=screenshotDir+'/dalilang'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
let server
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  const game=await enter(page,pathToFileURL(resolve(offlineFile)).href+'?practice=1')
  const setup=()=>game.evaluate(()=>{
    reset();enter(2);started=true;Hex.open=()=>false
    const e=enemies.find(e=>e.type===2)
    enemies=[e];e.spawn=0;e.delay=0;e.flightDelay=0
    hero.x=e.x-400;hero.y=e.floor;hero.inv=999
    cam=e.x-660;clock=1;fx=[]
    return {name:e.name,hp:e.hp,power:e.power,wind:e.wind,speed:e.speed,reach:e.reach,x:e.x,floor:e.floor,
      image:art.monsters.complete&&art.monsters.naturalWidth>0}
  })
  assert.deepEqual(await setup(),{name:'大力螂',hp:125,power:14,wind:.9,speed:88,reach:192,x:3210,floor:555,image:true})
  await game.evaluate(()=>frame())
  await page.screenshot({path:out+'/idle.png'})

  const flight=await game.evaluate(()=>{
    const e=enemies[0],hp=hero.hp
    enemyTick(.01)
    if(e.flight?.phase!=='takeoff')throw Error('missing takeoff')
    activate('pause')
    const before=JSON.stringify([e.x,e.y,e.vy,e.flight,e.flightDelay])
    for(let i=0;i<120;i++)step(1/120)
    if(JSON.stringify([e.x,e.y,e.vy,e.flight,e.flightDelay])!==before)throw Error('flight advances during pause')
    activate('accept')
    for(let i=0;i<70;i++)enemyTick(1/120)
    if(e.flight?.phase!=='air'||e.y>=e.floor-60)throw Error('missing airborne wings')
    frame()
    return {height:e.floor-e.y,hpUnchanged:hero.hp===hp}
  })
  assert(flight.height>60&&flight.height<110&&flight.hpUnchanged)
  await page.screenshot({path:out+'/flight.png'})
  assert.equal(await game.evaluate(()=>{
    const e=enemies[0]
    let landed=false
    for(let i=0;i<160;i++){enemyTick(1/120);if(e.flight?.phase==='land')landed=true}
    return landed&&!e.flight&&e.y===e.floor&&e.vy===0
  }),true,'normal leap lands and clears its state')

  await setup()
  assert.equal(await game.evaluate(()=>{
    const e=enemies[0];enemyTick(.01)
    hero.x=e.x-60;hero.dir=1;hero.y=e.y
    action('hit',8,.2,0,122,25);strike(hero.act);enemyTick(0)
    return !e.flight&&e.y===e.floor
  }),true,'hit cancels takeoff')

  await setup()
  assert.equal(await game.evaluate(()=>{
    const e=enemies[0]
    for(let i=0;i<50;i++)enemyTick(1/120)
    hero.x=e.x-60;hero.y=e.y;hero.dir=1
    const hp=e.hp
    action('hit',8,.2,0,122,25);strike(hero.act)
    const damaged=e.hp;strike(hero.act)
    if(!(damaged<hp&&damaged===e.hp&&e.flight?.phase==='air'&&e.stun>0))return false
    for(let i=0;i<180;i++)enemyTick(1/120)
    return !e.flight&&e.y===e.floor&&e.vy===0
  }),true,'air hit is deduplicated, cancels forward flight and lands')

  await setup()
  assert.equal(await game.evaluate(()=>{
    const e=enemies[0];e.flightDelay=99
    hero.x=e.x-100;hero.inv=0;e.prep=e.wind;e.dir=-1
    const hp=hero.hp
    enemyTick(.89)
    if(hero.hp!==hp)return false
    enemyTick(.02)
    if(hero.hp!==hp-14||e.swing<=0)return false
    const once=hero.hp
    enemyTick(.1);frame()
    return hero.hp===once&&fx.some(f=>f.color==='#ff8b35')
  }),true,'original .9s windup, calibrated 14 damage, one hit and orange shock')
  await page.screenshot({path:out+'/slam.png'})

  for(const [distance,height] of [[200,0],[100,110]]){
    await setup()
    assert.equal(await game.evaluate(({distance,height})=>{
      const e=enemies[0];e.flightDelay=99;e.prep=.01;e.dir=-1
      hero.x=e.x-distance;hero.y=e.floor-height;hero.ground=!height;hero.inv=0
      const hp=hero.hp;enemyTick(.02)
      return hero.hp===hp
    },{distance,height}),true,'range and airborne dodge '+[distance,height])
  }

  await setup()
  assert.equal(await game.evaluate(()=>{
    const e=enemies[0]
    for(let i=0;i<50;i++)enemyTick(1/120)
    hero.x=e.x-60;hero.y=e.y;hero.dir=1;e.hp=1
    const before=kills,heal=fruit.filter(f=>f.kind==='heal').length
    action('hit',8,.2,0,122,25);strike(hero.act);strike(hero.act)
    const d=deaths[0]
    if(kills!==before+1||enemies.length||!d||e.flight||fruit.filter(f=>f.kind==='heal').length!==heal+1)return false
    if(!fruit.some(f=>f.kind==='heal'&&f.x===e.x&&f.y===e.floor-49))return false
    // Draw the grounded defeated frame from the actual death renderer.
    d.age=.4;frame()
    return true
  }),true,'air death: one kill, one life fruit, no flight remains')
  await page.screenshot({path:out+'/defeated.png'})
  assert.equal(await game.evaluate(()=>{
    freeze=0;const before=kills
    for(let i=0;i<120;i++)step(1/120)
    if(kills!==before||deaths.length)return false
    reset();enter(2)
    const e=enemies.find(e=>e.type===2)
    return !e.flight&&e.y===e.floor&&e.vy===0&&e.hp===125&&deaths.length===0
  }),true,'death expires once and retry starts grounded')

  await setup()
  assert.equal(await game.evaluate(()=>{
    for(let i=0;i<50;i++)enemyTick(1/120)
    const e=enemies[0],before=JSON.stringify([e.x,e.y,e.vy,e.flight])
    hexPaused=true;for(let i=0;i<60;i++)step(1/120)
    const same=JSON.stringify([e.x,e.y,e.vy,e.flight])===before
    hexPaused=false;reset();enter(2)
    return same&&!enemies.find(e=>e.type===2).flight
  }),true,'hex pause and restart leave no stale flight')

  // Measure actual draw transforms at the approved PNG's contact points, rather
  // than assuming the bottom of the sprite is a foot (it can be sparks/a hammer).
  await setup()
  const contacts=await game.evaluate(()=>{
    const e=enemies[0],draw=ctx.drawImage,results=[]
    const points={
      // Measured opaque toe tips: rear 753+41 / near 794, rear 662+28 / near 690.
      // Check BOTH feet, not just the one used to choose the frame's anchor.
      'roach-idle':{crop:[64,135,708],points:[[243,794],[645,794]]},
      'roach-attack':{crop:[17,177,720],points:[[316,690],[695,690]]},
      'roach-defeated':{crop:[24,24,741],points:[[520,365]]}
    }
    let contact
    ctx.drawImage=function(image,...args){
      if(image===art.monsters){
        const key=Object.keys(points).find(k=>monsterFrames[k].rect[0]===args[0]&&monsterFrames[k].rect[1]===args[1])
        if(key){
          const {crop,points:feet}=points[key],ratio=args[2]/crop[2]
          const m=this.getTransform()
          contact=feet.map(([x,y])=>m.b*(x-crop[0])*ratio+m.d*(y-crop[1])*ratio+m.f)
        }
      }
      return draw.call(this,image,...args)
    }
    try{
      for(const dir of [-1,1])for(const time of [0,.2,.5,.8]){
        clock=time;Object.assign(e,{dir,y:e.floor,spawn:0,flash:0,stun:0,prep:0,swing:0,flight:null})
        for(const state of ['idle','windup','attack','takeoff','land','defeated']){
          enemies=[e];deaths=[];e.prep=state==='windup'?.4:0;e.swing=state==='attack'?.2:0
          e.flight=['takeoff','land'].includes(state)?{phase:state,t:.1}:null
          if(state==='defeated'){
            deaths=[{...e,dir,age:.06+time*.3,end:.62,hard:true}];enemies=[]
          }
          contact=undefined;frame()
          if(!contact||contact.some(y=>Math.abs(y-e.floor)>.5))throw Error(`floating ${state} dir=${dir} clock=${time}: ${contact} vs ${e.floor}`)
          results.push({state,dir,time,gaps:contact.map(y=>y-e.floor)})
        }
      }
      // Airborne corpses descend to the same contact plane without an extra hop.
      enemies=[];deaths=[{...e,dir:1,y:e.floor-80,age:0,end:.62,hard:true}]
      let previous=-Infinity
      for(const age of [0,.04,.08,.16,.24,.33]){
        deaths[0].age=age;frame()
        if(contact[0]<previous-.5||contact[0]>e.floor+.5)throw Error('airborne corpse rises or sinks through floor')
        previous=contact[0]
      }
      if(Math.abs(contact[0]-e.floor)>.5)throw Error('airborne corpse never grounds')
    }finally{ctx.drawImage=draw}
    return results.length
  })
  assert.equal(contacts,48,'both facings: idle, windup, attack, takeoff, landing and grounded defeat')

  // Contact patches must move with mirrored/squashed feet, and disappear as soon
  // as the body actually leaves the floor (including a hit that lifts idle art).
  await setup()
  assert.equal(await game.evaluate(()=>{
    const e=enemies[0],ellipse=ctx.ellipse,fill=ctx.fill
    const probe=document.createElement('canvas').getContext('2d')
    probe.fillStyle='#10091db3'
    const contactColor=probe.fillStyle
    let patches=[],lastEllipse
    ctx.ellipse=function(x,y,rx,ry,...rest){
      const p=new DOMPoint(x,y).matrixTransform(this.getTransform())
      lastEllipse=[p.x,p.y]
      return ellipse.call(this,x,y,rx,ry,...rest)
    }
    ctx.fill=function(...args){
      if(this.fillStyle===contactColor)patches.push(lastEllipse)
      return fill.apply(this,args)
    }
    try{
      for(const dir of [-1,1])for(const state of ['idle','attack','takeoff','land','air','lift']){
        Object.assign(e,{dir,y:e.floor,spawn:0,prep:0,swing:state==='attack'?.2:0,flight:null})
        if(['takeoff','land','air'].includes(state))e.flight={phase:state,t:.1}
        if(['air','lift'].includes(state))e.y-=60
        patches=[];frame()
        if(['air','lift'].includes(state)){
          if(patches.length)throw Error('contact patches follow airborne body')
        }else if(patches.length!==2||patches.some(([,y])=>Math.abs(y-e.floor)>.5)||Math.abs(patches[0][0]-patches[1][0])<60){
          throw Error('missing or misplaced individual foot shadows '+state)
        }
      }
    }finally{ctx.ellipse=ellipse;ctx.fill=fill}
    return true
  }),true,'separate foot contacts follow both facings and squash, never airborne bodies')

  // Exercise actual packaging from a Toy-style nested URL as well as the offline data URLs.
  const root=resolve('output/web')
  server=createServer((req,res)=>{
    const relative=decodeURIComponent(req.url.split('?')[0]).replace(/^\/toy\/nested\//,'')
    const file=resolve(root,relative||'index.html')
    if(!file.startsWith(root+'/')){res.writeHead(404).end();return}
    try{
      res.setHeader('content-type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.webp':'image/webp'})[extname(file)]||'application/octet-stream')
      res.end(readFileSync(file))
    }catch{res.writeHead(404).end()}
  })
  await new Promise(r=>server.listen(0,'127.0.0.1',r))
  const web=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
  web.on('pageerror',e=>errors.push(e.message))
  await web.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  const loaded=await enter(web,`http://127.0.0.1:${server.address().port}/toy/nested/index.html?practice=1`)
  assert.equal(await loaded.evaluate(()=>art.monsters.complete&&art.monsters.naturalWidth===2304),true)
  await loaded.evaluate(()=>{reset();enter(2);started=true;cam=2700;enemies.forEach(e=>e.spawn=0);frame()})
  await web.screenshot({path:out+'/landscape-touch.png'})
  await web.setViewportSize({width:390,height:844})
  await loaded.evaluate(()=>{resize();frame()})
  // Convert canvas game coordinates to portrait screen coordinates for the real pause button.
  const box=await loaded.locator('canvas').boundingBox()
  await web.touchscreen.tap(box.x+box.width*(1-55/720),box.y+box.height*(1220/1280))
  assert.equal(await loaded.evaluate(()=>mode),'pause')
  await web.screenshot({path:out+'/portrait-touch.png'})
  assert.deepEqual(errors,[])
  console.log('大力螂 V3: 48 grounded poses with both feet, mirrored/squashed contact shadows, airborne corpse descent, stats/spawn, leap/pause/hit/landing, slam/dodge, kill/drop/retry, offline + Toy subdirectory and portrait touch passed')
}finally{
  await browser.close()
  if(server)await new Promise(r=>server.close(r))
}
