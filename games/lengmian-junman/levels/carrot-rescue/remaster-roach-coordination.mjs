import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {pack,launcher} from '../../platform/levels.mjs'
const dir='output/qa/carrot-coordination';mkdirSync(dir,{recursive:true})
const file=dir+'/play.html';writeFileSync(file,launcher([pack('carrot-rescue')],true,true))
const b=await chromium.launch({channel:'chrome'}),results=[]
try{
 for(const role of ['麦给','冷面俊男']){
  const page=await b.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>{if(window!==window.parent)window.requestAnimationFrame=()=>0})
  await page.goto(pathToFileURL(file).href);await page.getByText(role,{exact:true}).click();await page.waitForSelector('iframe')
  const f=page.frames()[1];await f.waitForFunction(()=>typeof startRabbit==='function',null,{polling:30});await f.evaluate(()=>Promise.all(assets))
  await page.locator('.loading').waitFor({state:'detached'});await f.waitForFunction(()=>playable,null,{polling:30})
  const timing=await f.evaluate(()=>{
   const measure=(rage,phase,rest)=>{startCarrot();startRabbit();boss.rage=rage;boss.rate=rage?1.35:1;boss.phase=phase;boss.t=0;if(rest!==undefined)boss.rest=rest;let i=0;while(i<180&&boss.phase===phase){tickRabbit(1/120);i++}return i/120}
   return {p1Stalk:measure(false,'stalk'),p2Stalk:measure(true,'stalk'),p1Recover:measure(false,'recover',.58),p2Recover:measure(true,'recover',.46),rollRecover:measure(true,'recover',1.05)}
  })
  assert(timing.p1Stalk>=.65&&timing.p1Stalk<.67);assert(timing.p2Stalk>=.65/1.35&&timing.p2Stalk<.51);assert(timing.p1Recover>=.58&&timing.p1Recover<.60);assert(timing.p2Recover>=.46&&timing.p2Recover<.48);assert(timing.rollRecover>=1.05&&timing.rollRecover<1.07)
  const swarm=await f.evaluate(()=>{
   // Construct a simultaneous eligible attack stress fixture by arranging the actual three live summoned enemies;
   // all AI warning/attack transitions and player HP are real. No artificial HP boost or invulnerability.
   startCarrot();startRabbit();boss.phase='stalk';boss.defense=0;boss.hp=1;hero.x=boss.x-65;hero.dir=1;hero.inv=0
   action('hit',8,.2,0,160,30);strike(hero.act);for(let i=0;i<400&&boss.phase!=='swarm';i++)step(1/120)
   if(boss.phase!=='swarm'||bugs.length!==3)throw Error('actual summon required')
   hero.x=4100;hero.y=550;hero.ground=true;hero.vy=0;hero.jumps=0;hero.inv=0
   for(const e of bugs){e.spawn=0;e.phase='walk';e.delay=0;e.x=hero.x+({boxer:-125,sumo:145,wing:220}[e.kind]);e.y=e.floor}
   const events=[],attacks=[],hps=[],maxConcurrent=[],start=hero.hp
   for(let i=0;i<900&&mode==='play';i++){
    const old=new Map(bugs.map(e=>[e.kind,e.phase])),prev=hero.hp
    // Actual keyboard jump only when a warning is near contact. Keep all enemies eligible.
    const need=hero.ground&&bugs.some(e=>e.phase==='wind'&&e.t>.35&&Math.abs(e.x-hero.x)<230||e.phase==='attack'&&e.kind==='wing'&&e.t>.15)
    if(need)window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true,cancelable:true}))
    step(1/120)
    if(need)window.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',bubbles:true,cancelable:true}))
    for(const e of bugs){if(old.get(e.kind)==='walk'&&['guard','wind'].includes(e.phase))events.push({kind:e.kind,at:clock});if(old.get(e.kind)==='wind'&&e.phase==='attack')attacks.push({kind:e.kind,at:clock})}
    maxConcurrent.push(bugs.filter(e=>e.phase==='attack').length)
    if(hero.hp<prev)hps.push({at:clock,damage:prev-hero.hp})
   }
   frame();return {events,attacks,hps,maxConcurrent:Math.max(...maxConcurrent),start,finish:hero.hp,mode,kills,types:bugs.map(e=>e.kind)}
  })
  assert.deepEqual([...new Set(swarm.events.map(e=>e.kind))].sort(),['boxer','sumo','wing'])
  assert.deepEqual([...new Set(swarm.attacks.map(e=>e.kind))].sort(),['boxer','sumo','wing'])
  const gaps=swarm.events.slice(1).map((e,i)=>e.at-swarm.events[i].at);assert(gaps.every(g=>g>=.46-1/120-1e-7),'new warning starts must stagger')
  assert(swarm.finish>0&&swarm.mode==='play','stress player remains alive without forced invulnerability')
  assert.deepEqual(errors,[]);await page.screenshot({path:dir+'/'+role+'.png'})
  results.push({role,timing,swarm,minGap:Math.min(...gaps),errors});console.log('COORDINATION PASS',role,JSON.stringify(results.at(-1)))
  await page.close()
 }
 writeFileSync(dir+'/results.json',JSON.stringify(results,null,2));console.log('ALL COORDINATION PASS',results.length)
}finally{await b.close()}
