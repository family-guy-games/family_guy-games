import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {pack,launcher} from '../platform/levels.mjs'
import {offlineFile,screenshotDir} from '../platform/output.mjs'
import {enter as enterScene} from './scene.mjs'

mkdirSync(screenshotDir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',error=>errors.push(error.message))
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  const street=await enterScene(p,pathToFileURL(offlineFile).href+'?practice=1')
  const result=await street.evaluate(()=>{
    Hex.open=()=>false
    function check(test,key){if(!test)throw Error(key)}
    function advance(time){for(let i=0;i<Math.round(time*120);i++)step(1/120)}
    reset();started=true
    let e=enemies[0]
    e.spawn=.4;e.delay=0;e.prep=.05;e.dir=-1;e.x=hero.x+60;e.y=e.floor
    hero.hp=hero.maxHp;hero.inv=0
    const x=e.x,hp=hero.hp
    enemyTick(.1)
    check(hero.hp===hp&&e.prep===.05&&e.x===x,'street pending ai')
    e.spawn=0;enemyTick(.1)
    check(hero.hp<hp,'street landed attack')
    reset();enter(0);started=true
    e=enemies[0];e.spawn=.3;e.x=hero.x+60;e.y=e.floor
    hero.dir=1;const before=e.hp
    action('hit',8,.2,0,120,25);strike(hero.act)
    check(e.hp===before,'street pending hit')
    e.spawn=0;strike(hero.act)
    check(e.hp<before,'street landed hit')
    reset();enter(0);started=true
    e=enemies[0];e.spawn=.001;e.x=-50;e.push=-200
    const edge=e.x
    enemyTick(.1)
    check(e.x===edge,'street pending boundary')
    reset();enter(2);started=true
    e=enemies.find(enemy=>enemy.type===2)
    e.spawn=.35;e.delay=0;e.prep=.05;e.dir=-1;e.x=hero.x+80;e.y=e.floor
    hero.hp=hero.maxHp;hero.inv=0
    enemyTick(.1)
    check(hero.hp===hero.maxHp,'street pending elite')
    e.spawn=0;enemyTick(.1)
    check(hero.hp<hero.maxHp,'street landed elite')
    reset();enter(0);started=true
    e=enemies[0];e.spawn=0;e.hp=1;e.x=hero.x+60;e.y=e.floor
    hero.x=e.x-40;hero.dir=1;hero.inv=999
    const killsBefore=kills
    action('hit',8,.2,0,120,25);strike(hero.act);strike(hero.act)
    check(kills===killsBefore+1,'street one kill')
    advance(.9)
    check(kills===killsBefore+1,'street death animation does not kill twice')
    return 'street OK'
  })
  assert.equal(result,'street OK')

  const carrotFile=screenshotDir+'/spawn-carrot.html'
  writeFileSync(carrotFile,launcher([pack('carrot-rescue')],true,true))
  const farmPage=await browser.newPage({viewport:{width:1280,height:720}})
  farmPage.on('pageerror',error=>errors.push(error.message))
  await farmPage.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await farmPage.goto(pathToFileURL(carrotFile).href)
  await farmPage.getByText('麦给',{exact:true}).click()
  await farmPage.waitForSelector('iframe')
  const farm=farmPage.frames()[1]
  await farm.waitForFunction(()=>typeof startCarrot==='function',null,{polling:20,timeout:6000})
  await farm.evaluate(()=>Promise.all(assets))
  await farmPage.locator('.loading').waitFor({state:'detached',timeout:8000})
  await farm.waitForFunction(()=>playable,null,{polling:30,timeout:4000})
  const farmResult=await farm.evaluate(()=>{
    Hex.open=()=>false
    function check(test,key){if(!test)throw Error(key)}
    function advance(time){for(let i=0;i<Math.round(time*120);i++)step(1/120)}
    startCarrot();started=true
    let e=enemies[0]
    e.spawn=.4;e.delay=0;e.prep=.05;e.dir=-1;e.x=hero.x+60;e.y=e.floor
    hero.hp=hero.maxHp;hero.inv=0
    const x=e.x,hp=hero.hp
    enemyTick(.1)
    check(hero.hp===hp&&e.prep===.05&&e.x===x,'farm pending ai')
    e.spawn=0;enemyTick(.1)
    check(hero.hp<hp,'farm landed attack')
    startCarrot();started=true
    e=enemies[0];e.spawn=.3;e.x=hero.x+60;e.y=e.floor
    hero.dir=1;const before=e.hp
    action('hit',8,.2,0,160,24);strike(hero.act)
    check(e.hp===before,'farm pending hit')
    e.spawn=0;strike(hero.act)
    check(e.hp<before,'farm landed hit')
    startCarrot();started=true
    e=enemies[0];e.spawn=.001;e.x=-50;e.push=-200
    const edge=e.x
    enemyTick(.1)
    check(e.x===edge,'farm pending boundary')
    startCarrot();started=true;enter(1)
    hero.x=path[1][0]+200;hero.y=path[1][2]
    e=enemies.find(enemy=>enemy.type===9)
    e.spawn=.35;e.delay=0;e.prep=.05;e.dir=-1;e.x=hero.x+80;e.y=e.floor
    hero.hp=hero.maxHp;hero.inv=0
    enemyTick(.1)
    check(hero.hp===hero.maxHp,'farm pending elite')
    e.spawn=0;enemyTick(.1)
    check(hero.hp<hero.maxHp,'farm landed elite')
    startRabbit()
    for(const delay of [.46,.52,.58]){
      bugs=[{x:hero.x,y:hero.y,hp:16,flash:0,dir:-1,stun:0,spawn:delay}]
      boss.phase='recover';boss.t=0;boss.stun=0
      hero.hp=hero.maxHp;hero.inv=0
      const bugX=bugs[0].x,hpBefore=hero.hp
      tickRabbit(.08)
      check(hero.hp===hpBefore&&bugs[0].x===bugX,'farm pending bug '+delay)
      bugs[0].spawn=0;hero.inv=0
      tickRabbit(.08)
      check(hero.hp<hero.maxHp,'farm landed bug '+delay)
    }
    startRabbit()
    bugs=[{x:hero.x+40,y:hero.y,hp:16,flash:0,dir:-1,stun:0,spawn:.3}]
    boss.phase='recover';boss.t=0
    hero.dir=1
    action('hit',8,.2,0,160,24);strike(hero.act)
    check(bugs.length===1&&bugs[0].hp===16,'farm pending bug hit')
    bugs[0].spawn=0;strike(hero.act)
    check(bugs.length===0&&deaths.length===1&&deaths[0].kind==='bug','farm landed bug kill')
    advance(.5)
    check(deaths.length===0&&bugs.length===0,'farm bug death anim once')
    startCarrot();started=true
    e=enemies[0];e.spawn=0;e.hp=1;e.x=hero.x+60;e.y=e.floor;hero.x=e.x-40;hero.dir=1;hero.inv=999
    const killsBefore=kills
    action('hit',8,.2,0,160,24);strike(hero.act);strike(hero.act)
    check(kills===killsBefore+1,'farm one kill')
    advance(.8)
    check(kills===killsBefore+1,'farm death animation does not kill twice')
    return 'farm OK'
  })
  assert.equal(farmResult,'farm OK')
  assert.deepEqual(errors,[])
  console.log('Enemy spawn attack, damage and death settlement gates OK')
  await farmPage.close()
  await p.close()
}finally{
  await browser.close()
}
