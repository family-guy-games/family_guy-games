// Actual packed-scene regressions for the six-monster tuning. Run after build.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {enter} from '../../qa/scene.mjs'
import {offlineFile,screenshotDir} from '../../platform/output.mjs'

const out=screenshotDir+'/monster-tuning'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  const game=await enter(page,pathToFileURL(offlineFile).href+'?practice=1')
  const result=await game.evaluate(()=>{
    let checks=0
    const check=(v,name)=>{if(!v)throw Error(name);checks++}
    const random=Math.random
    Math.random=()=>.99
    function one(type){
      reset();started=true;Hex.open=()=>false
      const e={type,...enemyStats(type,1),x:700,y:554,floor:554,dir:-1,spawn:0,
        delay:0,prep:0,swing:0,stun:0,flash:0,push:0,vy:0,flight:null,flightDelay:99,
        rain:null,rainDelay:99,critical:false,form:0,dying:0,tile:12,throwTile:12,buff:false}
      enemies=[e];shots=[];fx=[];fruit=[];hero.x=640;hero.y=554;hero.inv=0;hero.hp=hero.maxHp=1000
      return e
    }
    try{
      for(let chapter=1;chapter<=6;chapter++){
        const a=[0,1,2,3,4,10].map(t=>enemyStats(t,chapter)),[b,g,r,c,h,m]=a
        check(c.speed>b.speed&&b.speed===h.speed&&h.speed>m.speed&&m.speed>r.speed&&r.speed===g.speed,'speed order '+chapter)
        check(h.power>r.power&&r.power===b.power&&b.power>m.power&&m.power>c.power&&c.power>g.power,'ordinary damage order '+chapter)
        check(h.critPower>m.sickCrit&&m.sickCrit>m.critPower&&m.critPower>r.critPower&&r.critPower>c.critPower&&c.critPower>b.critPower&&b.critPower>g.critPower,'critical order '+chapter)
      }
      for(const type of [0,1,2,3,4,10]){
        const e=one(type)
        Math.random=()=>enemyCritChance-.0001;check(rollEnemyCrit(e),'roll below threshold '+type)
        Math.random=()=>enemyCritChance;check(!rollEnemyCrit(e),'roll at threshold '+type)
        Math.random=()=>.99
      }
      for(const type of [0,2,4])for(const critical of [false,true]){
        const e=one(type);hero.x=e.x-60
        Math.random=()=>critical?0:.99
        enemyTick(0);check(e.prep===e.wind,'attack starts '+type)
        enemyTick(e.wind-.01);check(hero.hp===1000,'telegraph '+type)
        enemyTick(.02)
        check(hero.hp===1000-(critical?e.critPower:e.power),'actual melee damage '+[type,critical])
        hero.inv=0;enemyTick(.05);check(hero.hp===1000-(critical?e.critPower:e.power),'one melee hit '+type)
      }
      Math.random=()=>.99
      for(const hz of [30,60,120]){
        const cadence=retreat=>{
          const e=one(1)
          let count=0
          for(let n=0;n<hz*5;n++){
            hero.x=e.x-(retreat?100:380);hero.inv=999
            const before=e.prep
            enemyTick(1/hz)
            if(before>0&&!e.prep)count++
          }
          return {count,x:e.x}
        }
        const stationary=cadence(false),walking=cadence(true)
        check(stationary.count===walking.count&&walking.count>=3,'retreat does not delay eggs '+hz)
        check(walking.x>stationary.x+100,'gunner actively retreats '+hz)
      }
      let e=one(1);e.y=550;e.vy=300;e.junmanAir='slam';e.junmanSlamDamage=12
      enemyTick(.02)
      check(!e.junmanAir&&!e.junmanSlamDamage&&fx.some(f=>f.junmanRing),'walking gunner retains shared slam landing')
      e=one(1);e.delay=99;hero.x=500
      shots=[{source:e,kind:'egg',x:400,y:492,vx:1400,vy:0,d:e.power}]
      tickEnemyShots(.15)
      check(hero.hp===994&&shots.length===0&&fx.filter(f=>f.eggBurst).length===1,'swept egg collision and one explosion')
      tickEnemyShots(.2);check(fx.filter(f=>f.eggBurst).length===1,'egg explosion dedup')
      for(const kind of ['egg','stinkEgg']){
        e=one(1);hero.x=1010;hero.y=554
        shots=[{source:e,kind,x:1010,y:320,vx:0,vy:1000,d:6}]
        tickEnemyShots(.3)
        check(hero.hp===1000&&!hero.eggPoison&&shots.length===0,'platform blocks '+kind)
        check(fx.some(f=>f.eggBurst&&f.y===391&&f.stink===(kind==='stinkEgg')),'shell/yolk impact on platform '+kind)
      }
      e=one(1);e.weak=true;Math.random=()=>0
      check(!rollEnemyCrit(e),'stink eggs retain poison-only rule')
      shots=[{source:e,kind:'stinkEgg',x:hero.x,y:hero.y-62,vx:0,vy:0,d:0}]
      tickEnemyShots(0);check(hero.hp===1000&&hero.eggPoison===4&&fx.some(f=>f.eggBurst),'stink impact with poison and burst')
      for(const form of [0,1]){
        e=one(10);e.form=form;hero.x=350;hero.inv=999
        const emitted=[],originalLob=lob
        lob=function(...args){originalLob(...args);emitted.push(shots.at(-1))}
        try{enemyTick(0);for(let i=0;i<110;i++)enemyTick(1/120)}finally{lob=originalLob}
        check(emitted.length===4&&emitted.every(s=>s.tile===emitted[0].tile),'four identical tiles '+form)
        check(emitted.every(s=>s.d===(form?e.sickCrit:e.critPower)),'volley critical power '+form)
        check(fx.some(f=>f.text==='杠上开花'),'volley shout '+form)
        hero.inv=0;hero.x=350;hero.y=554
        for(const s of emitted){hero.inv=0;shots=[{...s,x:hero.x,y:hero.y-62,vx:0,vy:0}];tickEnemyShots(0)}
        check(hero.hp===1000-(form?e.sickCrit:e.critPower),'shared volley successful-hit set '+form)
      }
      e=one(10);hero.x=350;enemyTick(0);enemyTick(e.wind+.01)
      check(e.volley?.left===3,'critical continuation queued')
      e.stun=.5;enemyTick(.01);check(!e.volley,'stun cancels unthrown tiles')
      e=one(4);e.rainDelay=0;e.delay=99;hero.x=470
      enemyTick(0);check(e.rain?.t===henRainWind,'rain begins with raised sword')
      const target=e.rain.x;hero.x=750
      mode='pause';step(1);check(e.rain.t===henRainWind,'rain pauses');mode='play'
      enemyTick(.22);check(!shots.length&&e.rain.x===target,'rain locks lanes')
      enemyTick(.21);check(shots.length===5&&shots.every(s=>s.kind==='swordRain'),'five descending sword waves')
      check(shots.map(s=>s.x).join()===[-136,-68,0,68,136].map(n=>target+n).join(),'rain does not track dodge')
      hero.x=target;hero.y=554;hero.inv=0
      for(const s of [...shots]){hero.inv=0;shots=[{...s,x:hero.x,y:492,vx:0,vy:0}];tickEnemyShots(0)}
      check(hero.hp===1000-e.power,'rain hits only once per cast')
      e=one(4);e.rainDelay=0;enemyTick(0);e.stun=.4;enemyTick(.01)
      check(!e.rain&&!shots.length,'stun cancels unreleased rain')
      e=one(10);e.hp=0;e.dying=berryDying;hero.x=e.x-160;hero.inv=999
      for(let n=0;n<120;n++)enemyTick(1/120)
      check(e.dying>0&&e.dying<.61,'shorter dying chase')
      e.dying=.01;hero.inv=0;hero.x=e.x-160;enemyTick(.02)
      check(kills===1&&hero.hp===hero.maxHp-e.blast,'larger 180px burst and single kill')
      enemyTick(1);check(kills===1,'no repeated burst settlement')
      for(const type of [2,4]){
        e=one(type);e.delay=99
        const draw=c.drawImage,ys=[]
        c.drawImage=function(image,...args){if(image===art[type===2?'roach':'hen'])ys.push(c.getTransform().d);return draw.call(this,image,...args)}
        try{clock=.2;monsters();clock=.5;monsters()}finally{c.drawImage=draw}
        check(ys.length===2&&abs(ys[0]-ys[1])>.0001,'visible grounded breathing '+type)
      }
      reset();check(!shots.length&&!fx.length&&enemies.every(e=>!e.rain&&!e.volley&&!e.critical),'restart clears all new attacks')
      return {checks,ordinary:[0,1,2,3,4,10].map(t=>enemyStats(t,1).power),critical:[0,1,2,3,4,10].map(t=>enemyStats(t,1).critPower),speed:[0,1,2,3,4,10].map(t=>enemyStats(t,1).speed)}
    }finally{Math.random=random}
  })
  await game.evaluate(()=>{
    reset();enter(3);started=true;hero.x=4600;hero.y=535;hero.inv=999;cam=4200
    enemies=enemies.filter(e=>e.type===4);const e=enemies[0];e.spawn=0;e.rainDelay=0;e.delay=99
    enemyTick(0);frame()
  })
  await page.screenshot({path:out+'/hen-raised-sword.png'})
  assert.deepEqual(errors,[])
  writeFileSync(out+'/results.json',JSON.stringify(result,null,2))
  console.log('Six-monster tuning:',JSON.stringify(result))
}finally{await browser.close()}
