// Run after npm run build. Exercise actual packed art and combat in the sandbox.
import {chromium} from 'playwright-core'
import {enter} from '../../qa/scene.mjs'
import {offlineFile} from '../../platform/output.mjs'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const out=fileURLToPath(new URL('../../output/screenshots/monster-integration/',import.meta.url))
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  const level=await enter(page,pathToFileURL(offlineFile).href+'?practice=1')
  const result=await level.evaluate(()=>{
    const originalRandom=Math.random;Math.random=()=>.99
    const check=(v,m)=>{if(!v)throw Error(m)}
    const advance=t=>{for(let i=0;i<Math.round(t*240);i++)step(1/240)}
    function one(type,zone=0){
      reset();enter(zone);started=true;freeze=0
      const e=enemies.find(e=>e.type===type)
      check(e,'missing enemy '+type);enemies=[e];e.spawn=0;e.delay=99
      hero.x=e.x-80;hero.y=e.floor;hero.hp=hero.maxHp=1000;hero.inv=0
      return e
    }
    for(const [key,width,height] of [['gunner',1536,768],['roach',1536,384],['hen',1152,768],['berry',1536,1536],
      ['boxer',3072,704],['loveChick',1536,1127]]){
      check(art[key].complete&&art[key].naturalWidth===width&&art[key].naturalHeight===height,key+' atlas decoded')
    }
    check(Object.keys(monsterFrames).length===31&&!Object.keys(monsterFrames).some(key=>key.startsWith('chick-')),
      'four atlases contain 29 poses and two projectiles, including three blood-rage poses')
    check(species.slice(0,5).map(s=>s[0]).join('|')==='忧郁拳手|呕蛋炮手|大力螂|纯爱雏鸡|赢叽副官','names')
    check(species[10][0]==='爆浆麻将莓','berry name')
    check(species.slice(0,5).map(s=>s[1]).join()==='54,43,132,78,216','authored health with thicker chick')
    check([0,1,2,3,4,10].map(type=>enemyStats(type,1).hp).join()==='49,39,125,70,205,45','main calibrated health')
    check(enemyStats(10,1).blast===16&&enemyStats(10,6).blast===20,'calibrated berry blast by chapter')
    reset(true);check(boss.hp===440&&boss.max===440,'calibrated boss first bar')
    let e=one(1)
    e.hp=e.max*.35+1;check(!gunnerWeak(e),'gunner above threshold')
    e.hp=e.max*.35;enemyTick(0)
    check(e.weak&&monsterPose(e)==='gunner-weak','gunner at threshold')
    e.prep=.01;enemyTick(.02)
    check(shots.length===1&&shots[0].kind==='stinkEgg'&&shots[0].d===0,'weak gunner shoots zero-impact egg')
    Object.assign(shots[0],{x:hero.x,y:hero.y-62,vx:0,vy:0})
    enemyTick(0)
    e.delay=99
    check(hero.hp===1000&&hero.eggPoison===4,'stink hit has no direct damage')
    advance(.5)
    check(hero.hp===998&&abs(hero.eggPoison-3.5)<.01,'first poison tick')
    stinkEggHit()
    check(abs(hero.eggPoison-7.5)<.01&&hero.eggPoisonLeft===15,'duration stacks')
    const pending=hero.eggPoison
    activate('pause');advance(2)
    check(hero.eggPoison===pending,'poison freezes on pause');activate('accept')
    advance(7.5)
    check(hero.hp===968&&!hero.eggPoison&&!hero.eggPoisonLeft,'all sixteen ticks including final tick at 240Hz: '+[hero.hp,hero.eggPoison,hero.eggPoisonLeft])
    e=one(1);e.prep=.01;enemyTick(.02)
    check(shots[0].kind==='egg'&&shots[0].d===6,'normal egg damage')
    Object.assign(shots[0],{x:hero.x,y:hero.y-62,vx:0,vy:0});enemyTick(0)
    check(hero.hp===994&&!hero.eggPoison,'normal egg direct hit only')
    e=one(1);hero.inv=1;stinkEggHit();check(!hero.eggPoison,'invulnerability prevents poison')
    for(const [type,zone] of [[0,0],[1,0],[2,2],[3,1],[4,3]]){
      e=one(type,zone);hero.dir=1;e.hp=1
      action('hit',8,.2,0,122,25);strike(hero.act);strike(hero.act)
      check(kills===1&&deaths.length===1&&!enemies.length,'one defeat and kill '+type)
      check(monsterPose(deaths[0],true)===monsterKinds[type]+'-defeated','approved defeated pose '+type)
      if(type===1)check(!e.weak,'normal gunner lethal hit still uses only weak defeat art')
      if(type===2||type===4)check(fruit.some(f=>f.kind==='heal'&&f.x===e.x),'guaranteed heal '+type)
      freeze=0;advance(.8);check(!deaths.length&&kills===1,'death effect ends '+type)
    }
    e=one(2,2);hero.x=e.x-300;e.flightDelay=0;e.delay=0;enemyTick(.01)
    check(e.flight?.phase==='takeoff','roach takeoff')
    advance(.7);check(e.flight?.phase==='air'&&e.y<e.floor,'roach airborne')
    const pos=[e.x,e.y,e.flight.phase]
    activate('pause');advance(1);check(pos.join()===[e.x,e.y,e.flight.phase].join(),'flight pauses');activate('accept')
    e.stun=.3;advance(1.1)
    check(!e.flight&&e.y===e.floor&&!e.vy,'stunned roach lands')
    e.flightDelay=0;hero.x=e.x-300;advance(.8)
    check(e.y<e.floor,'second flight')
    hero.x=e.x-30;hero.y=e.y;hero.dir=1;e.hp=1
    action('hit',8,.2,0,122,25);strike(hero.act);freeze=0
    check(!e.flight&&kills===1&&deaths[0].type===2,'airborne death clears flight')
    advance(.8);check(!deaths.length,'airborne corpse finishes')
    reset();enter(2);check(enemies[0].flight===null&&enemies[0].y===enemies[0].floor,'retry clears flight')
    for(const form of [0,1]){
      e=one(berryType,1);e.form=form;e.hp=0;e.dying=berryDying;hero.x=e.x-500
      check(berryPose(e)==='sweet','sweet phase '+form)
      advance(berryDying-berryWarn+.03);check(berryPose(e)==='raise','raise within last .4 '+form)
      const x=e.x;advance(.23)
      check(berryPose(e)==='smash'&&e.x===x&&!kills,'self-smash before burst '+form)
      advance(.15);check(kills===1&&!enemies.length&&deaths[0].type===berryType,'burst counts once '+form)
      check(monsterPose(deaths[0],true)===(form?'berry-sick':'berry')+'-burst','approved explosion '+form)
      advance(1);check(kills===1&&!deaths.length,'burst fades without extra kill '+form)
    }
    e=one(berryType,1);e.throwTile=33;lob(e,8)
    check(shots[0].tile===33,'released projectile keeps held tile face')
    for(let tile=0;tile<34;tile++)for(const dir of [-1,1]){
      for(const form of [0,1])for(const dying of [0,.5,.1]){
        Object.assign(e,{tile,throwTile:tile,dir,form,dying,prep:dying?0:.5})
        frame()
      }
    }
    reset();check(!hero.eggPoison&&!deaths.length,'retry clears status and effects')
    Math.random=originalRandom
    return {sprites:Object.keys(monsterFrames).length,tiles:34,forms:2,gunner:'threshold, normal/poison hits, stacking, pause, invulnerability, lethal normal-state defeat',roach:'takeoff, air, pause, stun, landing, airborne death, retry',berry:'sweet, raise, self-smash, preserved burst, single kill, projectile face',errors:0}
  })
  console.log(JSON.stringify(result,null,2))
  // Real game renderer, controlled state snapshots for reproducible visual review.
  for(const state of ['idle','attack','defeated','berry-normal','berry-sick']){
    await level.evaluate(state=>{
      reset();started=true;hero.x=105;hero.y=554;cam=0;clock=0;shots=[];fx=[];fruit=[]
      const types=state.startsWith('berry')?[10,10,10,10,10,10]:[0,1,2,3,4,10]
      enemies=types.map((type,i)=>({type,...enemyStats(type,1),x:270+i*160,y:554,floor:554,dir:-1,
        spawn:0,flash:0,stun:0,delay:99,push:0,vy:0,prep:0,swing:state==='attack'?.2:0,
        tile:i===3?0:32,throwTile:26,form:state==='berry-sick'?1:0,dying:0,buff:false}))
      if(state==='attack'){
        Object.assign(enemies[1],{weak:true,hp:10})
        Object.assign(enemies[2],{flight:{phase:'air',t:0},y:475})
      }
      if(state==='defeated'){
        for(const e of enemies.slice(0,5))recordDefeat(e,1)
        deaths.forEach(d=>d.age=.34);enemies=[]
      }
      if(state.startsWith('berry')){
        enemies[1].prep=.5;enemies[2].dying=1;enemies[3].dying=.45;enemies[4].dying=.1
        const e=enemies.pop();deaths=[{...e,age:.1,end:.7}]
      }
      const originalTeam=roads[0][4]
      roads[0][4]=types.map((type,i)=>[type,270+i*160])
      frame()
      roads[0][4]=originalTeam
    },state)
    await page.screenshot({path:out+state+'.png'})
  }
  assert.deepEqual(errors,[])
  writeFileSync(out+'results.json',JSON.stringify(result,null,2))
  console.log('Monster integration regression and five in-game screenshots passed.')
}finally{await browser.close()}
