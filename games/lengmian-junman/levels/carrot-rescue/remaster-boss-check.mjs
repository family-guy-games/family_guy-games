import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {pack,launcher} from '../../platform/levels.mjs'
const dir='output/qa/carrot-boss-remaster';mkdirSync(dir,{recursive:true})
const url=pathToFileURL(dir+'/play.html').href;writeFileSync(dir+'/play.html',launcher([pack('carrot-rescue')],true,true))
const b=await chromium.launch({channel:'chrome'}),all=[],errors=[]
const skills=[
 ['fist',1,.50],['carrot',1,.40],['bowl',1,.78],['jar',1,.64],['leap',1,.62],
 ['spin',2,.50],['disco',2,.49],['rain',2,.60],['roll',2,.68],['cute',2,1.02],['ears',2,.58]
]
try{
 for(const role of ['麦给','冷面俊男']){
  const p=await b.newPage({viewport:{width:1280,height:720}})
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await p.goto(url);await p.getByText(role,{exact:true}).click();await p.waitForSelector('iframe')
  const f=p.frames()[1];await f.waitForFunction(()=>typeof startRabbit==='function');await f.evaluate(()=>Promise.all(assets))
  await p.locator('.loading').waitFor({state:'detached'});await f.waitForFunction(()=>playable)
  await f.evaluate(()=>{startCarrot();startRabbit();boss.phase='stalk';boss.x=4230;hero.x=3980;hero.dir=1;boss.dir=-1;frame()})
  await p.screenshot({path:dir+'/'+role+'-P1-idle.png'})
  // Scoped fixtures select an existing real attack state; damage, projectiles, positions, timers and visuals run in the actual engine.
  for(const [key,bar,wind] of skills){
   const prepared=await f.evaluate(([key,bar,wind])=>{
    startCarrot();startRabbit();boss.rage=bar===2;boss.phase=key;boss.t=0;boss.x=4120;boss.y=hero.y;boss.defense=0;boss.atk=null;hero.x=boss.x-(key==='carrot'||key==='jar'?300:key==='roll'?245:135);hero.dir=1;hero.hp=hero.maxHp;hero.inv=0;hero.ground=true
    const hp=hero.hp
    // For each move confirm real HP remains unchanged throughout windup.
    for(let i=0;i<Math.floor((wind-.035)*120);i++)tickRabbit(1/120)
    if(hero.hp!==hp)throw Error('hit before windup ends '+key)
    frame();return {hp,phase:boss.phase,atk:boss.atk&&{dir:boss.atk.dir,target:boss.atk.target}}
   },[key,bar,wind])
   await p.screenshot({path:dir+'/'+role+'-'+key+'-wind.png'})
   const hit=await f.evaluate(key=>{
    const hp=hero.hp,a=boss.atk
    if(key==='rain')hero.x=a.lanes.find((_,i)=>i!==a.safe)
    let first=null,last=hero.hp,events=[]
    for(let i=0;i<500;i++){
      const k=boss.phase
      tickRabbit(1/120)
      if(hero.hp!==last){events.push({i,loss:last-hero.hp});last=hero.hp;if(first==null){first=i;frame()}}
      if(k!=='recover'&&boss.phase==='recover'&&!shots.length)break
      if(boss.phase==='stalk'&&!shots.length)break
    }
    return {damage:hp-hero.hp,events,first,phase:boss.phase}
   },key)
   assert(hit.damage>0,key+' hit');assert(hit.damage<=21,key+' shared damage cap');assert.equal(hit.events.length,1,key+' single invulnerability window')
   await p.screenshot({path:dir+'/'+role+'-'+key+'-hit.png'})
   const dodge=await f.evaluate(([key,bar])=>{
    startCarrot();startRabbit();boss.rage=bar===2;boss.phase=key;boss.t=0;boss.x=4120;boss.y=hero.y;boss.defense=0;boss.atk=null;hero.x=boss.x-(key==='carrot'||key==='jar'?300:key==='roll'?245:135);hero.dir=1;hero.hp=hero.maxHp;hero.inv=0
    tickRabbit(1/120);const a=boss.atk,hp=hero.hp,y=hero.y
    for(let i=0;i<500;i++){
      if(key==='rain'){
        hero.x=a.lanes[a.safe];hero.y=y
      }else if(key==='disco'){
        hero.y=y-200
      }else if(key==='ears'){
        hero.x=boss.x-a.dir*300;hero.y=y
      }else if(key==='carrot'||key==='jar'){
        hero.y=y-220
      }else if(key==='roll'){
        hero.y=y-180
      }else{
        hero.y=y-200;hero.x=a.target-a.dir*300
      }
      const k=boss.phase;tickRabbit(1/120)
      if(k!=='recover'&&boss.phase==='recover'&&!shots.length)break
      if(boss.phase==='stalk'&&!shots.length)break
    }
    return hp-hero.hp
   },[key,bar])
   assert.equal(dodge,0,key+' safe zone/jump')
   all.push({role,key,bar,wind,prepared,hit,dodge});console.log(role,key,hit.damage,'dodge',dodge)
  }
  for(const kind of ['boxer','sumo','wing']){
   const test=await f.evaluate(kind=>{
    function setup(){
      startCarrot();startRabbit();boss.phase='stalk';boss.hp=1;boss.defense=0;hero.x=boss.x-65;hero.dir=1
      action('hit',8,.2,0,160,30);strike(hero.act);for(let i=0;i<380&&boss.phase!=='swarm';i++)step(1/120)
      const e=bugs.find(v=>v.kind===kind);if(!e)throw Error('missing '+kind)
      bugs=[e];e.x=4100;e.y=e.floor=hero.y=path[2][2];e.phase='walk';e.delay=0;e.spawn=0;e.stun=0;hero.x=3980;hero.hp=hero.maxHp;hero.inv=0
      return e
    }
    let e=setup(),before=hero.hp,guard=null
    if(kind==='sumo'){
      tickRabbit(1/120);if(e.phase!=='guard')throw Error('guard phase')
      hero.dir=1;action('hit',8,.2,0,160,9);const hp=e.hp;strike(hero.act);const frontal=e.hp===hp
      hero.x=e.x+70;hero.dir=-1;action('hit',8,.2,0,160,9);strike(hero.act)
      guard={frontal,flank:e.hp<hp};if(!frontal||!guard.flank)throw Error('directional guard')
      e=setup();before=hero.hp
    }
    let windSeen=false,damage=0
    for(let i=0;i<250;i++){
      tickRabbit(1/120)
      if(e.phase==='guard'||e.phase==='wind'){windSeen=true;if(hero.hp!==before)throw Error('premature hit')}
      if(hero.hp<before){damage=before-hero.hp;frame();break}
    }
    if(!windSeen||damage<=0||damage>21)throw Error('roach attack '+kind+' '+damage)
    const hitPhase=e.phase;e=setup();before=hero.hp
    for(let i=0;i<250;i++){
      if(e.phase==='wind'||e.phase==='attack')hero.y=e.floor-220
      tickRabbit(1/120)
    }
    return {kind,damage,hitPhase,dodge:before-hero.hp,guard}
   },kind)
   assert.equal(test.dodge,0);all.push({role,roach:test});console.log(role,'roach',kind,test.damage,test.dodge)
  }
  const retreatStart=await f.evaluate(role=>{
    function verify(v,n){if(!v)throw Error(n)}
    startCarrot();startRabbit();boss.phase='stalk';boss.defense=0;boss.hp=1
    boss.x=4160;hero.x=boss.x+(role==='麦给'?-65:65);hero.dir=hero.x<boss.x?1:-1;hero.inv=0
    // Deliberately lethal while airborne with existing upward and lateral momentum.
    hero.y=boss.y-75;hero.vy=-460;hero.ground=false;hero.jumps=1;hero.knock=210
    const originalKills=kills,start={x:hero.x,y:hero.y,hp:hero.hp,energy:hero.energy,bx:boss.x}
    action('hit',8,.2,0,160,30);strike(hero.act);verify(boss.rage&&boss.phase==='break'&&boss.hp===610&&kills===originalKills,'P1 no kill')
    for(let i=0;i<24;i++)step(1/120)
    verify(hero.x===start.x&&hero.y===start.y&&!hero.act&&hero.vy===0&&hero.knock===0,'airborne and previous motion truly locked')
    verify(Math.abs(boss.x-start.bx)>10&&Math.sign(boss.x-start.bx)===Math.sign(start.bx-start.x),'boss retreats away without crossing')
    frame();return {originalKills,start,bx:boss.x,phase:boss.phase}
  },role)
  await p.screenshot({path:dir+'/'+role+'-retreat.png'})
  const breakSpeech=await f.evaluate(retreat=>{
    function verify(v,n){if(!v)throw Error(n)}
    for(let i=0;i<76;i++)step(1/120)
    const start={x:hero.x,y:hero.y,hp:hero.hp,t:boss.t,energy:hero.energy}
    const corner=retreat.start.bx>start.x?path[2][1]-120:path[2][0]+160
    verify(Math.abs(boss.x-corner)<.001&&hero.x===retreat.start.x&&hero.y===retreat.start.y,'same-side safe corner and exact coordinates')
    const emit=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}))
    for(const code of ['KeyD','KeyJ','KeyK','KeyU','KeyI','KeyO','Space'])emit('keydown',code)
    for(let i=0;i<20;i++)step(1/120)
    // Intentionally keep attack and direction keys physically down through the remaining cutscene.
    verify(hero.x===start.x&&hero.y===start.y&&hero.hp===start.hp&&hero.energy===start.energy&&!hero.act&&!held.has('attack'),'cinema freezes both coordinates, all input')
    verify(!bugs.length&&!boss.released&&boss.hp===610,'no early spawn or reserved bar damage')
    const paused=boss.t;activate('pause');for(let i=0;i<60;i++)step(1/120)
    verify(mode==='pause'&&boss.t===paused&&hero.x===start.x&&hero.y===start.y,'cinema pauses')
    activate('pause');verify(mode==='play','cinema resumes')
    const ctx=canvas.getContext('2d'),captions=[],orig=ctx.fillText;ctx.fillText=function(v,...args){captions.push(v);return orig.call(this,v,...args)}
    try{frame()}finally{ctx.fillText=orig}
    verify(captions.includes('破罐子破摔！'),'exact canvas-rendered first dialogue');return {originalKills:retreat.originalKills,start,paused,corner,phase:boss.phase,captions}
  },retreatStart)
  await p.screenshot({path:dir+'/'+role+'-break-speech.png'})
  const interlude=await f.evaluate(()=>{
    function verify(v,n){if(!v)throw Error(n)}
    const originalKills=kills,start=hero.hp
    for(let i=0;i<140&&!boss.released;i++)step(1/120)
    verify(bugs.length===3&&boss.released&&boss.phase==='break','release exactly 3')
    const lineup=bugs.map(e=>({kind:e.kind,hp:e.hp,max:e.max,spawn:e.spawn}))
    verify(bugs.every((e,i)=>e.hp===[300,400,300][i]&&e.fromX===boss.x),'strengthened warriors use exact scaled HP and actual corner origin')
    for(let i=0;i<25;i++)step(1/120)
    verify(bugs.length===3&&hero.hp===start&&boss.hp===610,'no damage while launching')
    frame();return {lineup,start,hp:boss.hp}
  })
  await p.screenshot({path:dir+'/'+role+'-roaches-launch.png'})
  const formation=await f.evaluate(()=>{
    const fix={x:hero.x,y:hero.y};for(let i=0;i<140&&boss.phase==='break';i++)step(1/120)
    if(hero.x!==fix.x||hero.y!==fix.y||held.size||hero.act||hero.vy!==0)throw Error('exact lock through final frame/held cleanup')
    if(boss.phase!=='swarm'||bugs.length!==3||!boss.released)throw Error('swarm exactly three after cinema')
    const hp=boss.hp;hero.x=boss.x-65;hero.y=boss.y;hero.dir=1;action('hit',8,.2,0,30,99);strike(hero.act)
    if(boss.hp!==hp||bugs.length!==3)throw Error('reserved second bar immune')
    hero.x=path[2][0]+65;hero.y=path[2][2];frame();return {hp,kills,count:bugs.length}
  })
  assert.equal(formation.kills,breakSpeech.originalKills)
  await p.screenshot({path:dir+'/'+role+'-roaches.png'})
  // An actual hit finishes every interlude opponent; inspect the entire second cutscene.
  const revealSpeech=await f.evaluate(()=>{
    const old=kills
    for(const bug of [...bugs]){bug.spawn=0;bug.hp=1;bug.phase='recover';hero.x=bug.x-50;hero.y=bug.y-62;hero.ground=false;hero.vy=390;hero.knock=190;hero.dir=1;action('hit',8,.2,0,160,40);strike(hero.act)}
    const before=hero.hp,lock={x:hero.x,y:hero.y}
    for(let i=0;i<90;i++)step(1/120)
    if(boss.phase!=='reveal'||boss.transformed||bugs.length||kills!==old||boss.hp!==610||fruit.length||hero.hp!==before||hero.x!==lock.x||hero.y!==lock.y||hero.vy!==0)throw Error('reveal speech preserves exact state')
    const pos={x:hero.x,y:hero.y};for(const k of ['left','right','jump','attack','field','step','punch','kick'])activate(k);for(let i=0;i<10;i++)step(1/120)
    if(hero.x!==pos.x||hero.y!==pos.y||hero.act||hero.vy!==0)throw Error('reveal input gated')
    const t=boss.t;activate('pause');for(let i=0;i<60;i++)step(1/120);if(boss.t!==t)throw Error('reveal pause')
    activate('pause')
    const ctx=canvas.getContext('2d'),captions=[],orig=ctx.fillText;ctx.fillText=function(v,...args){captions.push(v);return orig.call(this,v,...args)}
    try{frame()}finally{ctx.fillText=orig}
    if(!captions.includes('废物！还得本兔亲自来！'))throw Error('exact canvas-rendered second dialogue')
    return {old,before,t,hp:boss.hp,captions}
  })
  await p.screenshot({path:dir+'/'+role+'-reveal-speech.png'})
  await f.evaluate(()=>{for(let i=0;i<160&&!boss.transformed;i++)step(1/120);for(let i=0;i<30;i++)step(1/120);if(!boss.transformed||boss.phase!=='reveal'||fruit.length)throw Error('transformation timing');frame()})
  await p.screenshot({path:dir+'/'+role+'-reveal-impact.png'})
  const transitions=await f.evaluate(()=>{
    const old=kills,lock={x:hero.x,y:hero.y}
    for(let i=0;i<160&&boss.phase==='reveal';i++)step(1/120)
    if(hero.x!==lock.x||hero.y!==lock.y||held.size||hero.vy!==0)throw Error('reveal lock until final frame')
    if(bugs.length||boss.phase!=='stalk'||!boss.rage)throw Error('not transformed')
    if(kills!==old||boss.hp!==610)throw Error('swarm changes settlement')
    const count=fruit.filter(x=>x.kind==='big').length;if(count!==1)throw Error('big fruit must occur once')
    frame();return {kills,fruit:count,hp:boss.hp,phase:boss.phase}
  })
  assert.equal(transitions.kills,breakSpeech.originalKills)
  await f.evaluate(()=>{hero.x=boss.x>path[2][0]+400?boss.x-245:boss.x+245;hero.y=boss.y;hero.dir=hero.x<boss.x?1:-1;boss.dir=-hero.dir;frame()})
  await p.screenshot({path:dir+'/'+role+'-phase2.png'})
  const retry=await f.evaluate(()=>{
    const tally=kills;hero.inv=0;hero.hp=1;damage(40,1);if(mode!=='lost')throw Error('not defeated')
    activate('accept')
    if(boss.rage||boss.hp!==560||bugs.length||shots.length||fruit.length||kills!==tally||mode!=='play')throw Error('retry not clean')
    return {boss:boss.phase,hp:boss.hp,kills,fruit:fruit.length,bugs:bugs.length}
  })
  all.push({role,retreatStart,breakSpeech,interlude,formation,revealSpeech,transitions,retry});await p.close()
 }
 assert.deepEqual(errors,[])
 writeFileSync(dir+'/results.json',JSON.stringify({all,errors},null,2))
 console.log('BOSS REGRESSION PASS',all.length,errors)
}finally{await b.close()}
