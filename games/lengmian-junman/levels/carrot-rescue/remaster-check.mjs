import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {pack,launcher} from '../../platform/levels.mjs'
const dir='output/qa/carrot-remaster'
mkdirSync(dir,{recursive:true})
const path=dir+'/play.html';writeFileSync(path,launcher([pack('carrot-rescue')],true,true))
const browser=await chromium.launch({channel:'chrome'})
const all=[],errors=[]
try{
 for(const [heroName,formation,types] of [['麦给','market',[5,6,7,8,9]],['冷面俊男','field',[10,11,6,7,12,13]]]){
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await page.goto(pathToFileURL(path).href);await page.getByText(heroName,{exact:true}).click()
  await page.waitForSelector('iframe');const f=page.frames()[1]
  await f.waitForFunction(()=>typeof startCarrot==='function');await f.evaluate(()=>Promise.all(assets))
  await page.locator('.loading').waitFor({state:'detached'});await f.waitForFunction(()=>playable)
  const lineup=await f.evaluate(()=>{startCarrot();const a=enemies.map(e=>({t:e.type,hp:e.hp,power:e.power,slot:e.slotType}));enter(1);return {formation:a[0].t===10?'field':'market',rows:a.concat(enemies.map(e=>({t:e.type,hp:e.hp,power:e.power,slot:e.slotType})))}})
  assert.equal(lineup.formation,formation);assert.equal(lineup.rows.length,6)
  assert.equal(lineup.rows.reduce((n,e)=>n+e.hp,0),849)
  all.push({heroName,lineup})
  for(const type of types){
   await f.evaluate(t=>{
    startCarrot();let e=enemies.find(v=>v.type===t);if(!e){enter(1);e=enemies.find(v=>v.type===t)}
    // Art framing only: all AI/hit assertions below use a fresh real encounter.
    if(t===7){const ally=enemies.find(v=>v!==e);enemies=[e,ally];ally.x=e.x+205;ally.spawn=0;ally.delay=99;ally.speed=0}
    else enemies=[e]
    started=true;e.spawn=0;e.delay=99;e.speed=0;hero.x=e.x-240;hero.y=e.floor;hero.dir=1
    for(let i=0;i<40;i++)step(1/60)
    clock=.3;frame()
   },type)
   await page.screenshot({path:dir+'/'+formation+'-'+type+'-idle.png'})
   const prepared=await f.evaluate(t=>{
    startCarrot();let e=enemies.find(v=>v.type===t)
    if(!e){enter(1);e=enemies.find(v=>v.type===t)}
    if(!e)throw Error('not in real team: '+t)
    enemies=[e];started=true;e.spawn=0;e.stun=0;e.prep=0;e.delay=0;e.swing=0;hero.x=e.x-Math.min(e.reach-12,210);hero.y=e.floor;hero.dir=1;hero.hp=hero.maxHp;hero.inv=0
    e.delay=99;for(let i=0;i<12;i++)step(.05);e.delay=0;hero.x=e.x-Math.min(e.reach-12,210);hero.y=e.floor;hero.hp=hero.maxHp;hero.inv=0
    if(t===7){e.prep=0;clock=.5;frame();return {name:e.name,flag:true}}
    enemyTick(1/120);if(!(e.prep>0))throw Error('no actual windup '+t)
    const hp=hero.hp,start=e.x;let dt=1/120
    for(let i=0;i<Math.max(1,Math.floor((e.wind-.06)*120));i++){clock+=dt;hero.inv=0;enemyTick(dt)}
    if(hero.hp!==hp)throw Error('early hit '+t)
    frame()
    return {name:e.name,hp,power:e.power,wind:e.wind,start,reach:e.reach}
   },type)
   await page.screenshot({path:dir+'/'+formation+'-'+type+'-windup.png'})
   if(type===7){
    const support=await f.evaluate(()=>{enter(1);const flag=enemies.find(e=>e.type===7),ally=enemies.find(e=>e!==flag);enemies=[flag,ally];for(const e of enemies){e.spawn=0;e.delay=99};ally.x=flag.x-150;hero.x=flag.x+400;enemyTick(.01);const buff=ally.buff;hero.x=ally.x-78;hero.y=ally.y;hero.hp=hero.maxHp;hero.inv=0;ally.dir=-1;ally.prep=.01;const base=ally.power,hp=hero.hp;enemyTick(.02);const boosted=hp-hero.hp;enemies=[ally];enemyTick(.01);return {buff,after:ally.buff,base,boosted}})
    assert.equal(support.buff,true);assert.equal(support.after,false);assert.equal(support.boosted,Math.round(support.base*1.5));all.push({type,formation,support});continue
   }
   const hit=await f.evaluate(t=>{
    const e=enemies[0],hp=hero.hp,steps=[]
    let previous=hero.hp
    for(let i=0;i<Math.round((e.prep+.72)*120);i++){
      clock+=1/120;hero.inv=0;enemyTick(1/120)
      if(hero.hp!==previous){steps.push({i,damage:previous-hero.hp});previous=hero.hp;frame()}
      if(e.releaseAt!=null&&i===Math.round(.12*120))frame()
    }
    return {damage:hp-hero.hp,steps,reach:e.reach,moved:e.x,hitDone:e.hitDone,rest:e.delay,actual:e.power}
   },type)
   assert.equal(hit.steps.length,1,'exactly one hit '+type);assert(hit.damage>0)
   assert(hit.damage<=prepared.power,'no buff damage over declared budget '+type)
   await page.screenshot({path:dir+'/'+formation+'-'+type+'-attack.png'})
   const dodge=await f.evaluate(t=>{
    startCarrot();let e=enemies.find(v=>v.type===t);if(!e){enter(1);e=enemies.find(v=>v.type===t)}
    enemies=[e];started=true;e.spawn=0;e.prep=0;e.delay=0;e.swing=0;hero.x=e.x-70;hero.y=e.y;hero.hp=hero.maxHp;hero.inv=0;enemyTick(1/120)
    const hp=hero.hp
    if(t===6){for(let i=0;i<200&&!shots.length;i++)enemyTick(1/120);if(!shots.length)throw Error('shot not released')}
    hero.y=e.floor-210
    for(let i=0;i<Math.ceil((e.wind+.65)*120);i++){hero.inv=0;enemyTick(1/120)}
    return hp-hero.hp
   },type)
   assert.equal(dodge,0,'jump/dodge '+type)
   all.push({type,formation,prepared,hit,dodge})
  }
  await page.reload();await page.getByText(heroName,{exact:true}).click();await page.waitForSelector('iframe');const rf=page.frames()[1]
  await rf.waitForFunction(()=>typeof startCarrot==='function')
  assert.equal(await rf.evaluate(()=>enemies[0].type===10?'field':'market'),formation)
  await page.close()
 }
 assert.deepEqual(errors,[])
 writeFileSync(dir+'/results.json',JSON.stringify({all,errors},null,2));console.log(JSON.stringify({all,errors},null,2))
}finally{await browser.close()}
