import {checkBossTempo} from '../levels/upside-down-street/check-boss-tempo.mjs'
import {checkLoveChick} from '../levels/upside-down-street/check-love-chick.mjs'
import {offlineFile,screenshotDir} from '../platform/output.mjs'
import {pack,launcher} from '../platform/levels.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {enter as enterScene} from './scene.mjs'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
// A new srcdoc can execute before Chrome applies touch emulation or init scripts.
// Declare this device fixture inside the scene, before its input code captures it.
// Tests below still dispatch real touchscreen events and exercise rotation math.
function touchFixture(html){
  const anchor='const touch=phonePad||navigator.maxTouchPoints>0'
  assert(html.includes(anchor),'touch fixture must contain the real input module')
  return html.replaceAll(anchor,"Object.defineProperty(navigator,'maxTouchPoints',{value:1,configurable:true});"+anchor)
}
// requestAnimationFrame is deliberately frozen in these deterministic scenes.
// Keep a wall-clock deadline outside the renderer (even a hung image decode
// must fail the test, not silently consume the whole ten-minute CI job).
async function checkedStep(label,task,timeout=22000){
  console.log('[qa/check] begin '+label)
  let timer
  try{
    const value=await Promise.race([
      Promise.resolve().then(task),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('[qa/check] timed out: '+label+' ('+timeout+'ms)')),timeout)})
    ])
    console.log('[qa/check] passed '+label)
    return value
  }catch(error){
    console.error('[qa/check] failed '+label)
    throw error
  }finally{clearTimeout(timer)}
}
const assetsReady=async frame=>{
  await frame.waitForFunction(()=>typeof assets!=='undefined',null,{polling:30,timeout:8000})
  await checkedStep('decode stage images',()=>frame.evaluate(()=>Promise.all(assets)),20000)
}
const ready=frame=>frame.waitForFunction(()=>{try{return playable}catch{return true}},null,{polling:50,timeout:8000})
try{
  const p=await b.newPage({viewport:{width:1280,height:720}})
  p.setDefaultTimeout(20000);p.setDefaultNavigationTimeout(20000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.stack))
  const url=pathToFileURL(offlineFile).href
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  let levelPage=await enterScene(p,url+'?practice=1')
  await checkLoveChick(levelPage)
  await checkBossTempo(levelPage)
  console.log(await levelPage.evaluate(()=>{
    function check(test,key){if(!test)throw Error(key)}
    function advance(time){
      for(let j=0;j<Math.round(time*120);j++)step(1/120)
      frame()
    }
    reset();activate('right');advance(.5);check(hero.x>380,'move')
    activate('jump');advance(.3);check(hero.y<400,'jump');activate('pause')
    const pos=hero.x;advance(1);check(hero.x===pos,'pause');activate('accept')
    reset();check(enemies.every(e=>e.spawn>0),'spawn pending')
    advance(.3);check(enemies[0].spawn<.2,'spawn animates while idle')
    advance(.6);check(enemies.every(e=>e.spawn===0),'spawn finishes')
    reset();activate('kick');advance(1.1);check(hero.charge===1,'full charge')
    activate('punch');held.clear();release('kick');check(hero.act.type==='blast'&&hero.act.damage===60,'2+1')
    reset();started=true
    const victim=enemies.find(e=>[0,1].includes(e.type))
    Object.assign(victim,{spawn:0,x:hero.x+120,y:hero.y,floor:hero.y,hp:1000,max:1000,delay:99,prep:0,swing:0})
    activate('punch');for(let i=0;i<40&&!victim.junmanAir;i++)advance(1/120)
    check(victim.junmanAir==='upper','1+2 actual U hit')
    activate('kick');check(hero.act.type==='air'&&hero.act.junmanImpact==='slam'&&hero.act.junmanTarget===victim&&hero.cd.kick>0,'1+2 immediate slam')
    reset();activate('step');advance(.28);held.clear();activate('step');advance(.25)
    check(hero.steps===0&&hero.x>650,'dash')
    reset();started=true;hero.x=410;advance(2.2);check(shots.length,'ranged')
    advance(2.4);check(teeth&&hero.hp<100,'damage');const x=teeth.x;activate('back')
    check(hero.x===x&&hero.act.type==='upper'&&!teeth,'return')
    const random=Math.random
    Math.random=()=>.99
    reset();enter(2);started=true;enemies.forEach(e=>e.spawn=0)
    const cheer=enemies.find(e=>e.type===3);cheer.lovePhase='wave';cheer.loveTime=1
    enemyTick(0);check(enemies[0].buff&&enemies[1].buff,'buff')
    const flag=enemies.find(e=>e.type===3);hero.x=flag.x-16;flag.hp=1;attack();advance(.07)
    check(enemies.length===5&&enemies.every(e=>!e.buff),'buff cleared')
    check(deaths.length===1&&deaths[0].type===3,'death anim plays')
    const deathAge=deaths[0].age
    advance(.3);check(deaths.length===1&&deaths[0].age>deathAge,'death anim advances')
    advance(.5);check(deaths.length===0&&kills===1,'death anim ends without extra kill')
    Math.random=random
    reset();activate('attack');advance(.06);activate('punch')
    check(hero.act?.type==='punch','cancel attack')
    reset();activate('field');release('field')
    check(!started&&!field&&hero.energy===0,'empty field at start')
    attack();strike(hero.act);advance(.5);check(hero.energy===0,'no energy on miss or idle')
    hero.x=enemies[0].x-90;attack();strike(hero.act);strike(hero.act)
    check(hero.energy===5,'one charge per enemy hit')
    startBoss();check(hero.energy===5,'carry energy into boss')
    boss.phase='rest';hero.x=boss.x-100
    for(let i=0;i<9;i++){action('hit',8,.2,0,122,25);strike(hero.act)}
    activate('field');release('field')
    check(!field&&hero.energy===95,'field requires full charge')
    action('hit',8,.2,0,122,25);strike(hero.act)
    check(hero.energy===100,'energy cap')
    activate('field');attack();strike(hero.act);advance(.5)
    check(field>5.4&&hero.energy===0,'consume energy and block recharge')
    reset();started=true;hero.hp=1;damage(12,1);check(mode==='lost','death')
    activate('accept');check(hero.hp===100&&mode==='play'&&!started,'reset')
    Math.random=()=>.99 // Noncritical fixture; random selection boundaries are checked separately.
    reset(true);started=true
    hero.x=boss.x;hero.y=boss.y
    attack();strike(hero.act);check(boss.hp===440,'immune on entry')
    for(const phase of ['fly','aim','dive','burrow','tunnel','lock','burst','land','escape']){
      boss.phase=phase;attack();strike(hero.act)
      check(boss.hp===boss.max&&hero.energy===0,'immune in '+phase)
    }
    // Seconds the current phase lasts, stopping early when the fight ends.
    function span(phase){
      let n=0
      for(;n<1200&&boss.phase===phase&&mode==='play';n++)step(1/120)
      frame();return n/120
    }
    function until(phase){
      for(let n=0;n<1200&&boss.phase!==phase&&mode==='play';n++)step(1/120)
      frame();check(boss.phase===phase,'reach '+phase+' from '+boss.phase)
    }
    const near=(spans,base,rate)=>spans.every((s,i)=>abs(s-base[i]/rate)<.02)
    boss.phase='rest';boss.hp=240
    action('hit',8,.2,0,122,25);strike(hero.act)
    check(boss.hp===220&&!boss.rage,'first phase continues at half hp')
    boss.hp=1
    action('hit',8,.2,0,122,25);strike(hero.act);strike(hero.act)
    check(boss.hp===0&&!boss.rage&&boss.phase==='burrow','first bar starts the burrow')
    check(!kills&&mode==='play','first bar does not count as a kill')
    // The killing blow's hit-stop pauses the fight. Clear it so the spans time the burrow alone.
    freeze=0;const firstSpans=['burrow','tunnel','lock','burst','land'].map(span)
    check(boss.hp===440&&boss.rage&&boss.rate>1&&boss.speed>1,'full second bar underground without overkill')
    check(near(firstSpans,[.6,1.4,.4,.35,.4],1),'first burrow timing '+firstSpans)
    check(hero.hp===82&&fx.some(f=>f.text==='正中屁股！')&&!kills,'burrow pecks a hero who stands still')
    check(boss.phase==='needles','lands into the opening needles')
    hero.x=boss.x-100;hero.dir=1
    action('hit',8,.2,0,122,25);strike(hero.act);strike(hero.act)
    check(boss.hp===415,'defense and single hit after landing')
    const locked=boss.lane
    hero.x=locked-102;hero.inv=0;until('stalk')
    check(hero.hp===82&&boss.lane===locked,'dodge the opening needles between lanes')
    function duel(phase,offset){
      reset(true);started=true;boss.phase=phase;hero.x=boss.x-offset
    }
    // Empty a bar with the hero 100px in front of the boss, then wait for the red ring.
    function burrow(rage){
      duel('rest',100);hero.dir=1
      if(rage)Object.assign(boss,{rage:true,rate:1.4,speed:1.35,defense:0})
      boss.hp=1;action('hit',8,.2,0,122,25);strike(hero.act)
      until('lock')
    }
    burrow(false);activate('right');until('land');release('right')
    check(hero.hp===100,'walk out of the ring')
    burrow(false);activate('left');until('land');release('left')
    check(hero.hp===100,'walk back over the mound')
    burrow(false);activate('step');until('land')
    check(hero.hp===100,'dash out of the ring')
    burrow(false);advance(.3);activate('jump');until('land')
    check(hero.hp===100,'jump over the burst')
    burrow(false);activate('jump');advance(.3);held.delete('jump');activate('jump');until('land')
    check(hero.hp===100,'double jump over the burst')
    burrow(false);const lockAt=boss.t;activate('pause');advance(1)
    check(boss.t===lockAt&&boss.phase==='lock','pause holds the burrow')
    activate('accept');field=6
    check(abs(span('lock')-.4)<.02,'Cold K does not slow the burrow')
    duel('rest',100);hero.dir=1;hero.hp=5;hero.inv=0
    Object.assign(boss,{rage:true,rate:1.4,speed:1.35,defense:0,hp:1})
    action('hit',8,.2,0,122,25);strike(hero.act)
    check(boss.finale&&boss.phase==='burrow'&&boss.hp===0&&kills===0,'second bar waits for the final counter')
    freeze=0;const rageSpans=['burrow','tunnel','lock'].map(span)
    check(near(rageSpans,[.6,1.4,.4],1.4),'rage burrow timing '+rageSpans)
    // A lethal final peck starts the death sequence instead of opening the loss modal at once.
    // The boss lands, the hero's hit reaction finishes, then the loss is shown.
    step(1/120)
    check(boss.phase==='burst'&&hero.hp===0&&boss.hp===1&&mode==='dying','lethal final peck starts the death sequence')
    const deathX=hero.x
    let landed=false
    for(let n=0;n<1200&&mode==='dying';n++){
      step(1/120)
      if(boss.phase==='fallen'&&!landed){
        landed=true
        check(mode==='dying','loss waits for the boss landing')
        check(hero.stun<=0&&hero.ground,'hero hit reaction finishes before the loss')
      }
    }
    check(landed&&mode==='lost'&&boss.phase==='fallen'&&boss.hp===1,'boss lands at 1 hp before the loss')
    check(hero.x!==deathX,'hero is knocked back during the death sequence')
    function revived(label){
      check(mode==='play'&&started,label+' resumes the fight')
      check(hero.hp===hero.maxHp&&hero.x===cam+200&&hero.y===arenaY,label+' hero is full at the arena start')
      check(boss.hp===roosterBars[0]&&boss.max===roosterBars[0]&&boss.phase==='intro'&&!boss.rage&&!boss.finale&&!boss.death,
        label+' rooster restarts at full health in the first phase')
      check(kills===0,label+' does not keep the previous boss kill')
    }
    revive()
    revived('lethal finale revive')
    // A death during the first bar also restarts the encounter instead of resuming at residual HP.
    duel('rest',100);boss.hp=123;hero.hp=1;hero.inv=0;damage(999,1)
    check(mode==='lost'&&boss.hp===123,'first-phase residual boss HP before revive')
    revive()
    revived('first-phase revive')
    duel('rest',100);boss.hp=20;clearRoosterPressure();advance(.5)
    check(boss.hp===20&&!boss.rage,'no healing before rage')
    action('hit',8,.2,0,122,25);strike(hero.act)
    check(boss.phase==='burrow'&&boss.hp===0&&!boss.rage,'exact lethal hit starts the burrow')
    until('tunnel');check(boss.rage&&boss.hp===440,'second bar fills underground')
    until('needles')
    // The hero was pecked underground. Refill so the boss loop below cannot end the fight.
    hero.hp=hero.maxHp;hero.x=boss.lane-102;boss.hp=220;advance(2.05)
    check(boss.rage&&boss.hp===224,'regenerate past half without reverting')
    activate('pause');advance(1);check(boss.hp===224,'pause stops healing')
    activate('accept');hero.energy=100;activate('field');const expectedRegen=boss.hp+Math.floor(boss.regen+boss.max*.005*2);advance(2)
    check(boss.hp===expectedRegen,'Cold K preserves normal regeneration clock')
    boss.hp=boss.max-1;advance(3)
    check(boss.hp===boss.max,'healing capped at max')
    field=0;Object.assign(boss,{phase:'rest',t:0,y:arenaY,bombs:[]})
    hero.x=boss.x;boss.hp=1;attack();strike(hero.act)
    check(boss.hp===0&&kills===0&&mode==='play'&&boss.phase==='burrow','second bar does not yet count a kill')
    until('escape');span('escape')
    check(boss.hp===0&&mode==='won'&&kills===1,'second bar stops healing and wins once')
    // Non-lethal final peck: the boss flees at 0 HP and the hero wins with the remaining HP.
    duel('rest',100);hero.dir=1;hero.hp=30
    Object.assign(boss,{rage:true,rate:1.4,speed:1.35,defense:0,hp:1})
    action('hit',8,.2,0,122,25);strike(hero.act)
    until('escape')
    check(boss.hp===0&&kills===0,'boss flees at 0 hp before confirming the kill')
    const escaped=span('escape')
    check(abs(escaped-dig.escape)<.02&&mode==='won'&&hero.hp>0&&hero.hp<30&&kills===1,'boss flies out, then the hero wins '+escaped)
    duel('needles',200);boss.lane=hero.x;advance(1.04)
    check(hero.hp===100,'needle warning')
    advance(.18);check(hero.hp===84,'needle hit')
    duel('stalk',135);advance(.32)
    check(boss.phase==='peck'&&hero.hp===100,'point blank windup')
    advance(.23);check(hero.hp===90,'peck hit')
    duel('peck',110);activate('jump');advance(.63);check(hero.hp===100,'hop over first peck')
    advance(.31);check(hero.hp===90,'second peck hit')
    duel('stalk',653);advance(1.12)
    check(boss.phase==='stalk'&&hero.hp===100,'far player is approached without a flying kick')
    duel('kick',100);advance(.02);check(hero.hp===84,'stationary critical hits immediately')
    duel('kick',100);hero.y=arenaY-180;hero.vy=-350;hero.ground=false;advance(.3)
    check(hero.hp===100,'jump kick dodge')
    duel('sweep',-136);advance(.79)
    check(hero.hp===100,'back sweep warning')
    advance(.21);check(hero.hp===86,'hair sweeps behind')
    duel('sweep',175);boss.rage=true;boss.rate=1.4
    advance(.41);activate('jump');advance(.67)
    check(hero.hp===100,'first wave jump')
    advance(.64);check(hero.hp===86,'second rage wave')
    reset(true);started=true;advance(1.68)
    check(boss.bombs.length===1&&hero.hp===100,'bomb warning')
    const age=boss.bombs[0].age;activate('pause');advance(1)
    check(age===boss.bombs[0].age,'boss pause')
    activate('accept');advance(1);check(hero.hp===88,'bomb impact')
    reset(true);started=true;advance(1.68);activate('right');advance(1)
    check(hero.hp===100,'bomb dodge')
    reset(true);started=true;boss.phase='charge'
    advance(.55);check(hero.hp===100,'beam warning');advance(.2);check(hero.hp===76,'beam hit')
    reset(true);started=true;boss.phase='charge';advance(.4);activate('jump');advance(.34);held.delete('jump');activate('jump');advance(.57)
    check(hero.hp===100,'jump laser')
    reset(true);started=true;boss.phase='charge';hero.x=boss.x+110;advance(1.05)
    check(hero.hp===100,'behind laser')
    reset(true);started=true;boss.phase='aim';boss.sx=boss.x;boss.tx=hero.x
    advance(.92);check(hero.hp===78&&boss.phase==='rest','dive impact')
    hero.hp=1;hero.inv=0;damage(10,1);activate('accept')
    check(mode==='play'&&boss.hp===boss.max&&hero.hp===100&&hero.energy===0,'rematch')
    Math.random=random
    return 'Mechanics and boss thresholds OK'
  }))
  console.log(await levelPage.evaluate(()=>{
    function check(test,key){if(!test)throw Error(key)}
    function advance(time){
      for(let j=0;j<Math.round(time*120);j++)step(1/120)
      frame()
    }
    // Zone 2 with only its blueberry, so no flag buff changes the numbers.
    function lone(){
      reset();enter(1);started=true;hero.y=roads[1][2]
      enemies=enemies.filter(e=>e.type===berryType)
      Object.assign(enemies[0],{form:0,spawn:0})
      return enemies[0]
    }
    check(roads.map(r=>r[4].filter(([t])=>t===berryType).length).join()==='0,1,1,1','berry placement')
    const random=Math.random
    Math.random=()=>.49;enter(3);check(enemies.at(-1).form===1,'poopy form below half')
    Math.random=()=>.5;enter(3);check(enemies.at(-1).form===0,'regular form at and above half')
    Math.random=random
    for(let n=0;n<mahjongTiles;n++){
      Math.random=()=>(n+.5)/mahjongTiles
      enter(1);check(enemies.find(e=>e.type===berryType).tile===n,'tile '+n)
      frame()
    }
    Math.random=random
    Math.random=()=>.99 // Ordinary-hit fixture; critical paths have their own regression.
    check(mahjongTiles===34,'34 tiles without flowers')
    let e=lone()
    for(const form of [0,1]){
      Object.assign(e,{form,prep:.4,swing:0})
      check(berryThrowing(e),'form '+form+' windup pose')
      e.prep=0;e.swing=.2
      check(berryThrowing(e),'form '+form+' release pose')
    }
    check(berryPoop({form:1,dying:0})&&!berryPoop({form:1,dying:1}),'poop look only while alive')
    e=lone()
    check(e.hp===Difficulty.health(50)&&e.power===9&&e.wind===.48&&e.speed===148&&e.blast===16&&e.poisonPower===12&&e.radius===180,'berry stats')
    hero.x=e.x-330;e.delay=0;advance(1.7)
    check(hero.hp===100-e.power,'lob hits a player who stands still')
    e=lone();hero.x=e.x-330;e.delay=0;advance(e.wind+.02)
    check(shots.length===1&&shots[0].g&&!e.prep,'lob released')
    hero.x-=150;advance(1.2)
    check(!shots.length&&hero.hp===100,'walking away dodges the lob')
    e=lone();hero.x=e.x-330;e.delay=0;advance(e.wind+.02)
    const flight=(hero.x-shots[0].x)/shots[0].vx
    advance(flight-.3);activate('jump');advance(.75)
    check(!shots.length&&hero.hp===100,'jumping dodges the lob')
    e=lone();e.delay=9;hero.x=e.x-60;hero.dir=1;e.hp=1
    attack();strike(hero.act)
    check(e.dying===berryDying&&!e.hp&&enemies.includes(e)&&!kills&&!cleared,'dying berry is not a kill yet')
    const energy=hero.energy
    action('hit',8,.2,0,122,25);strike(hero.act)
    check(hero.energy===energy&&!e.push&&!e.hp,'dying berry ignores hits and knockback')
    hero.act=null;hero.x=e.x-400
    let x=e.x;advance(.5)
    // Hit stop from the killing blow pauses the countdown too, so measure speed against it.
    check(abs((x-e.x)/(berryDying-e.dying)-e.speed*berryRush)<.5&&berryRush>1&&!shots.length&&hero.hp===100,
      'dying berry rushes faster without attacking')
    activate('pause');x=e.dying;advance(4);check(e.dying===x,'pause holds the countdown');activate('accept')
    hero.x=e.x;advance(.2)
    check(hero.hp===100,'touching a dying berry is harmless')
    hero.x=e.x-240;advance(e.dying-berryWarn+.03);x=e.x;frame()
    check(e.dying<berryWarn&&e.dying>berryWarn-.05,'warning ring window')
    hero.x=e.x-80;advance(.2)
    check(e.x===x&&e.dying>0&&!kills,'berry stands still while the ring shows')
    advance(.3)
    check(!enemies.length&&kills===1&&hero.hp===100-e.blast&&cleared,'burst hurts nearby player and counts once')
    advance(1);check(kills===1,'no double count')
    e=lone();e.hp=0;e.dying=.1;hero.x=e.x-200;advance(.2)
    check(kills===1&&hero.hp===100,'burst misses players outside the radius')
    function advanceAt(time,hz){
      for(let j=0;j<Math.round(time*hz);j++)step(1/hz)
      frame()
    }
    function startPoison(poisonPower=12,hz=120){
      const b=lone();b.form=1;b.poisonPower=poisonPower;b.hp=0;b.dying=.1;hero.x=b.x-80;advanceAt(.2,hz)
      return b
    }
    // Poopy form: no instant hit; seven visible poison ticks before the effect ends.
    e=startPoison()
    check(kills===1&&hero.hp===100&&hero.poison>0&&hero.poison<=berryPoison,'poison starts without an instant hit')
    for(let i=1;i<=berryPoisonTicks;i++){
      advance(berryPoisonTick)
      check(hero.hp===100-Math.round(e.poisonPower*i/berryPoisonTicks),'poison tick '+i+' hp '+hero.hp)
      if(i<berryPoisonTicks)check(hero.poison>0&&hero.poisonLeft===berryPoisonTicks-i,'poison lasts until the final tick')
    }
    check(hero.hp===88&&!hero.poison&&!hero.poisonLeft,'poison ends after the final tick')
    // High refresh rates must not lose the last tick to a second duration timer.
    e=startPoison(12,240)
    for(let i=1;i<=berryPoisonTicks;i++){
      advanceAt(berryPoisonTick,240)
      check(hero.hp===100-Math.round(e.poisonPower*i/berryPoisonTicks),'240Hz poison tick '+i+' hp '+hero.hp)
    }
    check(hero.hp===88&&!hero.poison&&!hero.poisonLeft,'240Hz poison completes all seven ticks')
    // The poison total uses its own chapter-scaled budget, not the regular blast.
    e=startPoison(enemyStats(berryType,6).poisonPower)
    for(let i=1;i<=berryPoisonTicks;i++){
      advance(berryPoisonTick)
      check(hero.hp===100-Math.round(16*i/berryPoisonTicks),'scaled poison tick '+i+' hp '+hero.hp)
    }
    check(hero.hp===84&&!hero.poison,'chapter-six poison total is 16')
    // Invulnerability skips poison damage without stopping the effect.
    e=startPoison()
    hero.inv=99
    advance(berryPoisonTick)
    check(hero.hp===100&&hero.poisonLeft===berryPoisonTicks-1,'invulnerable hero takes no poison damage')
    hero.inv=0
    advance(berryPoisonTick)
    check(hero.hp===99,'poison damage resumes after invulnerability')
    // Existing damage reduction applies to each tick.
    const taken=Hex.taken
    Hex.taken=d=>Math.max(1,Math.round(d*.5))
    e=startPoison()
    advance(berryPoisonTick)
    Hex.taken=taken
    check(hero.hp===99,'poison tick uses damage reduction')
    // Slow only while poison is active, and it is a small multiplier on walking speed.
    e=lone();e.form=1
    hero.poison=berryPoison;hero.poisonTick=99;hero.poisonLeft=berryPoisonTicks
    hero.x=1600;activate('right');const slowStart=hero.x;advance(.5);const slowDistance=hero.x-slowStart
    release('right');hero.poison=hero.poisonLeft=0
    hero.x=1600;activate('right');const freeStart=hero.x;advance(.5);const freeDistance=hero.x-freeStart
    check(abs(slowDistance/freeDistance-berrySlow)<.01&&berrySlow>.6&&berrySlow<1,'poison slightly slows movement')
    reset();enter(1);started=true;hero.y=roads[1][2]
    const guard=enemies.find(m=>m.type===0)
    enemies=[guard,enemies.find(m=>m.type===berryType)];e=enemies[1]
    guard.x=e.x-40;guard.delay=9;guard.spawn=e.spawn=0;e.hp=0;e.dying=.1;hero.x=e.x-500;advance(.2)
    check(guard.hp===guard.max&&enemies.length===1&&!cleared,'burst spares other enemies and waits for the zone')
    e=lone();e.hp=0;e.dying=berryDying;hero.x=e.x-900;field=6;advance(berryDying-.1)
    check(e.dying>0&&e.dying<.2&&!kills,'Cold K preserves normal countdown')
    advance(.2)
    check(kills===1&&cleared,'field does not stall the burst')
    reset();enter(1)
    check(enemies.some(m=>m.type===berryType&&!m.dying&&m.hp===Difficulty.health(50))&&!kills&&!hero.poison,'retry restores berries')
    Math.random=random
    return 'Blueberry states OK'
  }))
  const run=await levelPage.evaluate(()=>{
    // This is the original no-Hex numerical combat route. Disable actual
    // generation in this isolated fixture, not the mandatory exit gate.
    // The real drop/pick/replace/exit route is exercised in hex-exit-guide.mjs.
    Hex.open=()=>false
    const dropHex=maybeDropHex;maybeDropHex=()=>{}
    const bossRandom=Math.random
    Math.random=()=>.99 // Stable ordinary-mob route; variant/critical cases have dedicated regressions.
    reset()
    const keysAt=(...ks)=>{
      for(const k of [...held])if(!ks.includes(k)){held.delete(k);release(k)}
      for(const k of ks)if(!held.has(k)){held.add(k);press(k)}
    }
    const progress=[],phases=new Set()
    let fieldUsed=-1,bossSeed=0
    for(let j=0;j<1500&&mode==='play';j++){
      if(boss){
        if(!bossSeed){bossSeed=1984;Math.random=()=>{bossSeed=(Math.imul(bossSeed,1664525)+1013904223)>>>0;return bossSeed/4294967296}}
        phases.add(boss.phase)
        const dx=boss.x-hero.x,forward=dx>0?'right':'left'
        const heal=fruit.find(f=>!f.used&&f.kind==='big')
        if(heal&&['burrow','tunnel'].includes(boss.phase))keysAt(...(abs(heal.x-hero.x)>25?[heal.x>hero.x?'right':'left']:[]))
        else if(boss.phase==='fly'){
          const egg=boss.bombs.find(e=>abs(e.x-hero.x)<150)
          if(egg)keysAt(egg.x>cam+640?'left':'right')
          else keysAt()
        }else if(boss.phase==='aim'||boss.phase==='dive'){
          if(abs(hero.x-boss.tx)<200)keysAt(boss.tx>cam+640?'left':'right')
          else keysAt()
        }else if(boss.phase==='charge')keysAt(...(hero.ground&&boss.t>.3?['jump']:[]))
        else if(boss.phase==='beam')keysAt(...(hero.jumps<2&&hero.y>arenaY-220?['jump']:[]))
        else if(boss.phase==='needles'){
          const lane=needles().find(x=>abs(x-hero.x)<85)
          keysAt(...(lane!==undefined?[lane>cam+640?'left':'right']:[]))
        }else if(boss.phase==='sweep'){
          const impact=[roosterTiming.sweep,...(boss.rage?[roosterTiming.sweep+roosterTiming.sweepGap]:[])]
            .some(t=>{const left=(t+abs(dx)/818-boss.t)/boss.rate;return left>0&&left<.35})
          keysAt(...(hero.ground&&impact?['jump']:[]))
        }
        else if(boss.phase==='lock'&&boss.t*boss.dig>.2&&hero.ground)keysAt('jump')
        else if(!hero.ground)keysAt(...(!airborne()&&abs(dx)<190?['attack']:[]))
        else if(!airborne()&&hero.energy>=100&&!field)keysAt('field')
        else if(!airborne()&&teeth&&abs(teeth.x-boss.x)<160)keysAt('back')
        else if(boss.phase==='stalk'&&abs(dx)<220&&hero.inv<.2&&hero.steps>0)keysAt(forward,'step')
        else if(boss.phase==='peck'&&boss.t>.16&&boss.t<.34&&abs(dx)<210)keysAt('jump','attack')
        else if(!airborne()&&abs(dx)>180)keysAt(forward)
        else if(!airborne()&&hero.dir!==sign(dx)&&abs(dx)>16)keysAt(forward)
        else if(!airborne())keysAt('attack')
        else keysAt()
      }else if(cleared){
        const edge=roads[stage][1]
        if(stage<3&&hero.x>edge-60&&hero.ground&&hero.x<edge+10&&!hero.act)keysAt('right','jump')
        else keysAt('right')
      }else if(enemies.some(e=>e.dying&&e.dying<.3&&abs(e.x-hero.x)<e.radius+40)&&hero.ground){
        keysAt('jump')
      }else if(enemies.every(e=>e.dying))keysAt()
      else{
        const nearest=enemies.filter(e=>!e.dying).sort((a,b)=>abs(a.x-hero.x)-abs(b.x-hero.x))[0]
        const d=nearest.x-hero.x,toward=d>0?'right':'left'
        const below=nearest.y>hero.y+120
        if(stage>=2&&fieldUsed!==stage&&hero.energy>=100){keysAt('field');fieldUsed=stage}
        else if(teeth&&abs(teeth.x-nearest.x)<122)keysAt('back')
        else if(abs(d)>99)keysAt(toward)
        else if(nearest.y<hero.y-120&&hero.ground)keysAt('jump')
        else if(!below&&(hero.dir===sign(d)||abs(d)<26))keysAt('attack')
        else keysAt(toward)
      }
      for(let k=0;k<10;k++)step(1/120)
      if(j%15===0){
        frame()
        progress.push([Math.round(hero.x),Math.round(hero.y),stage,hero.hp,kills,hero.act?.type,hero.ground])
      }
    }
    frame()
    maybeDropHex=dropHex
    Math.random=bossRandom
    return {mode,kills,hp:hero.hp,elapsed,phases:[...phases],log:progress.slice(-4)}
  })
  console.log(run);assert.equal(run.mode,'won');assert.equal(run.kills,21)
  for(const phase of ['beam','lock','burst','land','escape'])assert(run.phases.includes(phase),phase)
  levelPage=await enterScene(p,url+'?practice=6')
  assert.deepEqual(await levelPage.evaluate(()=>{
    const first=()=>[enemies[0].hp,enemies[0].power]
    const start=first()
    enter(2)
    const elite=first(),flag=enemies.find(e=>e.type===3).power
    enter(3)
    const last=first()
    reset()
    return [start,elite,flag,last,first()]
  }),[[122,14],[314,14],12,[122,14],[122,14]])
  const failedAssets=[]
  p.on('requestfailed',request=>failedAssets.push(request.url()))
  await p.goto(pathToFileURL('playground/海克斯试抽.html').href)
  assert.deepEqual(failedAssets,[],'试抽页面资源加载失败')
  await p.evaluate(()=>{
    const random=Math.random
    for(const [tier,n] of [.3,.6,.9].entries()){
      const owned=[]
      Math.random=()=>n
      for(let cleared=1;cleared<=5;cleared++){
        const cards=draw(owned)
        if(new Set(cards).size!==3||cards.some(c=>c.tier!==tier||c.unlock>cleared||owned.includes(c))||
           !cards.some(c=>c.kind==='属性')||!cards.some(c=>c.kind!=='属性'))throw Error('invalid reward')
        owned.push(cards[0])
      }
    }
    Math.random=random
    if(deck.length!==195||deck.some(c=>!Number.isInteger(c.unlock)||c.unlock<1||c.unlock>5))throw Error('unlock schedule')
    if(deck.some(c=>['破釜沉舟','全彩扉页','第五脚，提前播'].includes(c.name)&&c.unlock!==5))throw Error('early burst')
  })
  const phone=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  mkdirSync(screenshotDir,{recursive:true})
  const phoneFile=screenshotDir+'/touch-adventure.html'
  writeFileSync(phoneFile,touchFixture(readFileSync(offlineFile,'utf8')))
  const phoneUrl=pathToFileURL(phoneFile).href
  phone.setDefaultTimeout(20000);phone.setDefaultNavigationTimeout(20000)
  phone.on('pageerror',e=>errors.push(e.stack))
  let mobile=await enterScene(phone,phoneUrl+'?practice=1')
  assert(await mobile.evaluate(()=>touch&&navigator.maxTouchPoints===1),'portrait touch device initialized')
  await phone.bringToFront()
  const tap=(x,y)=>phone.touchscreen.tap(390-y*390/720,422+(x-640)*390/720)
  await tap(1220,55);assert.equal(await mobile.evaluate(()=>mode),'pause')
  await tap(775,526);assert.equal(await mobile.evaluate(()=>mode),'play')
  // Use the real rotated touch input, then advance physics deterministically.
  // A loaded runner must not sample after the jump has already landed.
  await mobile.evaluate(()=>{
    window.__qaJumpStep=step
    step=()=>{}
  })
  await tap(1225,622)
  // Wait for the real touch to take effect while physics is frozen.
  await mobile.waitForFunction(()=>hero.vy<0&&!hero.ground&&hero.jumps===1,null,{polling:30,timeout:2000})
  assert(await mobile.evaluate(()=>{
    const update=window.__qaJumpStep
    try{
      if(hero.vy>=0||hero.ground||hero.jumps!==1){
        throw Error('portrait jump input: '+JSON.stringify({mode,playable,hexPaused,
          training:Training.paused(),vy:hero.vy,ground:hero.ground,jumps:hero.jumps}))
      }
      for(let i=0;i<20;i++)update(1/120)
      return hero.y<530
    }finally{step=update;delete window.__qaJumpStep}
  }),'portrait touch starts a jump and moves the hero upward')
  await mobile.waitForFunction(()=>!ambient&&soundCtx?.state==='running')
  assert(await mobile.evaluate(async()=>{const clips=await soundBank;return !!clips&&clips.duration>9.03}),'battle SFX bank is decoded; no old wind loop')
  await tap(416,55)
  await mobile.waitForFunction(()=>muted&&soundCtx.state==='suspended')
  await tap(416,55)
  await mobile.waitForFunction(()=>!muted&&soundCtx.state==='running')
  await phone.setViewportSize({width:844,height:390});mobile=await enterScene(phone,phoneUrl+'?practice=1')
  assert(await mobile.evaluate(()=>touch&&navigator.maxTouchPoints===1),'landscape touch device initialized')
  const tapMobile=async key=>{
    const {x,y}=await mobile.evaluate(key=>{
      const b=buttons.find(b=>b.key===key)
      if(!b)throw Error('Missing touch button: '+key)
      return {x:(b.x+b.w/2)/1280,y:(b.y+b.h/2)/720}
    },key)
    const r=await phone.frameLocator('iframe').locator('canvas').boundingBox()
    const rotated=r.height>r.width
    await phone.touchscreen.tap(r.x+r.width*(rotated?1-y:x),r.y+r.height*(rotated?x:y))
  }
  await phone.screenshot({path:screenshotDir+'/mobile.png'})
  // Read the live canvas bounds after rotation; mobile viewport settling can
  // temporarily differ from the fixed 844x390 coordinate assumption.
  await tapMobile('field')
  const emptyField=await mobile.evaluate(()=>({field,started,energy:hero.energy}))
  assert.deepEqual(emptyField,{field:0,started:false,energy:0})
  await mobile.evaluate(()=>{hero.energy=100;frame()})
  await tapMobile('field')
  assert(await mobile.evaluate(()=>field>0&&hero.energy===0))
  mobile=await enterScene(phone,phoneUrl+'?practice=boss')
  assert.equal(await mobile.evaluate(()=>boss.phase),'intro')
  await phone.touchscreen.tap(422+(222-640)*390/720,626*390/720)
  await mobile.waitForFunction(()=>boss.phase==='fly'&&boss.bombs.length===1)
  await phone.screenshot({path:screenshotDir+'/boss-mobile.png'})
  await phone.touchscreen.tap(422+(1220-640)*390/720,55*390/720)
  assert.equal(await mobile.evaluate(()=>mode),'pause')
  await mobile.waitForFunction(()=>soundCtx.state==='suspended')
  await phone.touchscreen.tap(422+(775-640)*390/720,526*390/720)
  assert.equal(await mobile.evaluate(()=>mode),'play')
  await mobile.waitForFunction(()=>soundCtx.state==='running'&&!ambient)
  mkdirSync(screenshotDir,{recursive:true})
  const carrotPage=pathToFileURL(screenshotDir+'/carrot-rescue.html').href
  writeFileSync(screenshotDir+'/carrot-rescue.html',launcher([pack('carrot-rescue')],true,true))
  const touchCarrotFile=screenshotDir+'/touch-carrot-rescue.html'
  writeFileSync(touchCarrotFile,touchFixture(readFileSync(screenshotDir+'/carrot-rescue.html','utf8')))
  const touchCarrotPage=pathToFileURL(touchCarrotFile).href
  await p.goto(carrotPage)
  await p.getByText('麦给',{exact:true}).click()
  await p.waitForSelector('iframe')
  let farm=p.frames()[1]
  await farm.waitForFunction(()=>typeof startCarrot==='function')
  await assetsReady(farm)
  await ready(farm)
  const extra=await farm.evaluate(()=>{
    Hex.open=()=>false
    function check(test,key){if(!test)throw Error(key)}
    function advance(time){for(let j=0;j<Math.round(time*120);j++)step(1/120)}
    function land(){for(const e of enemies)e.spawn=0;for(const b of bugs)b.spawn=0}
    // Keep this boss alive on its first bar throughout the stun measurement.
    startRabbit()
    boss.phase='stalk';boss.x=hero.x+150;boss.defense=0
    hero.energy=99;press('field')
    check(!hero.act&&hero.energy===99,'ultimate requires 100')
    hero.energy=100;press('field')
    check(hero.act.type==='dragon'&&hero.energy===0&&!field,'no old field')
    blade.tick(.70)
    check(boss.hp===560&&!boss.stun,'no damage before landing')
    blade.tick(.011)
    check(boss.hp===415&&!boss.rage&&boss.stun===1.5,'dragon 145 and stun on surviving rabbit')
    check(blade.sword.boost===5&&blade.defend(20)===14,'five seconds of defense')
    tickRabbit(1.49)
    check(boss.t===0&&boss.stun>0,'boss clock stopped')
    tickRabbit(.02);tickRabbit(.01)
    check(boss.t>0,'stun expires')
    blade.tick(.23);attack();blade.tick(.02)
    check(boss.hp===401&&hero.energy===0,'boosted sword does not gain energy')
    blade.tick(4.75)
    check(blade.sword.boost===0&&blade.defend(20)===20,'boost expires')
    startCarrot();land()
    const source=enemies[0]
    for(const invalid of [null,{...source},Object.assign(source,{hp:0})]){
      hero.inv=0;damage(1,1,false,invalid)
      check(!blade.anger,'reject hazard, foreign and dead sources')
    }
    source.hp=70;hero.inv=0;damage(1,1,false,source)
    check(blade.anger===source,'remember exact attacker')
    source.hp=0;press('back')
    check(!blade.anger&&!hero.cd.lasso&&!hero.act,'recheck attacker on F')
    source.hp=70;hero.inv=0;damage(1,1,false,source)
    press('back')
    check(hero.cd.lasso===5&&!blade.anger,'one counter per valid hit')
    blade.tick(.34);blade.tick(.03)
    check(source.hp===43,'lash damage')
    hero.inv=0;damage(1,1,false,source)
    check(!blade.anger,'no counter on cooldown')
    startCarrot();land()
    hero.hp=70;hero.x=enemies[0].x-72
    press('punch')
    for(let i=0;i<59;i++)blade.tick(.008)
    check(hero.hp===78&&hero.energy===20&&enemies[0].hp===51,'four thrusts, heal and charge')
    press('kick')
    check(Math.abs(hero.charge-.35)<.001,'preloaded draw')
    press('step')
    check(hero.cd.step&&hero.cd.kick&&hero.act.damage===34,'linked flash')
    startCarrot()
    check(run.hero==='maigei'&&sword()&&fighter.name==='麦给','maigei selected')
    started=true
    activate('attack');advance(.05)
    check(hero.act&&hero.act.damage===11&&hero.combo===0,'sword combo starts')
    held.clear();release('attack')
    startCarrot();land();check(quest===1&&enemies.length===3&&enemies[0].type===5&&kills===0,'carrot zone 1')
    enemies.forEach(e=>e.hp=1)
    hero.x=enemies[0].x-40;attack();advance(.2)
    check(drops.length>=2,'carrots drop')
    check(deaths.length===1&&deaths[0].kind==='raider','raider death anim plays')
    advance(.7);check(deaths.length===0,'raider death anim ends')
    hexOrbs=[] // isolating the legacy carrot assertions from random orb pickups
    drops.forEach(d=>{hero.x=d.x;hero.y=path[0][2]})
    advance(.05)
    check(carrots>=1,'carrot pickup')
    enter(1);land();check(enemies.some(e=>e.type===9)&&enemies.some(e=>e.type===7),'zone 2 cast')
    const guard=enemies.find(e=>e.type===9)
    guard.prep=.4;hero.x=guard.x-30
    action('hit',8,.2,0,140,24);strike(hero.act)
    check(guard.prep>0,'light hit does not interrupt guard')
    guard.prep=.4
    action('kick',12,.3,0,148,40);hero.act.charged=true;strike(hero.act)
    check(guard.prep===0,'charged heavy interrupts guard')
    hexOrbs=[];carrots=3;enter(2)
    check(feed&&carrots===6&&feed.time===45&&feed.need===5,'feed starts with minimum carrots')
    const bank=feed.bank,hpNow=hero.hp
    feed.time=0;tickFeed(1/120)
    check(mode==='lost'&&feed.phase==='fail','feed timeout fails zone only')
    retryFeed()
    check(mode==='play'&&carrots===bank&&hero.hp===hpNow&&feed.time===45,'zone 3 retry restores carrots')
    activate('pause');const left=feed.time;advance(1);check(feed.time===left,'pause freezes feed timer')
    activate('accept')
    feed.aim=-.6;feed.power=.8;throwCarrot(feed.aim,feed.power)
    check(feed.shots.length===1&&carrots===bank-1,'carrot throw')
    const shot=feed.shots[0];activate('pause');const sx=shot.x;advance(.4);check(feed.shots[0].x===sx,'pause freezes carrot')
    activate('accept')
    feed.full=feed.need-1;feed.shots=[{x:ally.x,y:ally.y-40,vx:0,vy:10}]
    tickFeed(.05)
    check(feed.phase==='burp','feeding the rabbit fills it')
    advance(2.4)
    check(feed.phase==='blast'&&ally.mood==='evil','rabbit reveals the grin and blasts crates')
    advance(1.2)
    check(boss&&boss.kind==='rabbit'&&stage===2&&hero.x<path[2][1],'rabbit boss starts in the feeding yard')
    startRabbit();check(boss.kind==='rabbit'&&boss.hp===boss.max&&!boss.rage,'rabbit boss')
    boss.phase='intro';hero.x=boss.x-80
    action('hit',8,.2,0,160,40);strike(hero.act)
    check(boss.hp===boss.max,'rabbit immune while growing')
    boss.phase='stalk';boss.defense=0;boss.hp=1
    action('hit',8,.2,0,160,40);strike(hero.act);strike(hero.act)
    const beforeBar=kills
    check(boss.rage&&boss.hp===boss.max&&kills===beforeBar,'first rabbit bar is not a kill')
    advance(2.65)
    check(boss.phase==='swarm'&&bugs.length===3,'three roaches are released only after the protected break cutscene')
    bugs=[{x:hero.x+40,y:hero.y,hp:8,flash:0,dir:-1},{x:hero.x+70,y:hero.y,hp:8,flash:0,dir:-1}]
    hero.dir=1;action('hit',8,.2,0,160,24);strike(hero.act)
    check(bugs.length===0,'one swing clears several cockroaches')
    check(deaths.length===2&&deaths.every(d=>d.kind==='bug'),'bug death anim plays')
    startCarrot();started=true
    activate('punch');advance(.05)
    check(hero.act&&hero.act.type==='thrust','maigei thrust')
    activate('kick')
    check(hero.act&&hero.act.type!=='air'&&!fx.some(f=>f.text==='凌空飞踢'),'maigei thrust does not chain into flying kick')
    held.clear();release('punch');release('kick')
    startCarrot();land();carrots=2;gathered=2
    const basket=enemies.find(e=>e.type===5)
    const swing=()=>{
      basket.dir=1;basket.prep=.001;basket.stun=0;basket.swing=0
      hero.x=basket.x+36;hero.y=basket.floor;hero.ground=true;hero.stun=0
      enemyTick(1/60)
    }
    hero.inv=0;hero.hp=hero.maxHp
    const hpBefore=hero.hp
    swing()
    check(hero.hp<hpBefore&&carrots===1,'normal basket hit steals a carrot')
    carrots=2;hero.inv=0;hero.stun=0;hero.hp=hero.maxHp;hero.act=null
    activate('step');release('step')
    check(!hero.inv,'flash has windup');advance(.17)
    check(hero.inv>0,'dodge grants invulnerability')
    const dodgeHp=hero.hp
    swing()
    check(hero.hp===dodgeHp&&carrots===2,'dodge invulnerability keeps the carrot')
    hero.inv=0;hero.hp=hero.maxHp;damage(8,1)
    check(hero.inv>0,'hit protection starts')
    const guardHp=hero.hp,guardCarrots=carrots
    swing()
    check(hero.hp===guardHp&&carrots===guardCarrots,'hit protection keeps the carrot')
    startCarrot();enter(2)
    feed.full=feed.need;feed.phase='burp';feed.burp=0
    const yard=path[2]
    let starts=0,seen=null
    for(let i=0;i<120*6;i++){
      step(1/120)
      if(boss&&seen!==boss){starts++;seen=boss}
      if(boss)break
    }
    check(boss&&starts===1&&stage===2&&hero.x>=yard[0]&&hero.x<=yard[1],'fed rabbit starts boss in the feeding yard')
    boss.phase='stalk';boss.defense=0;boss.hp=1
    const phaseKills=kills
    hero.x=boss.x-70;hero.dir=1;hero.inv=0
    action('hit',8,.2,0,180,40);strike(hero.act)
    check(boss.rage&&kills===phaseKills,'phase change keeps the kill count')
    hero.inv=0;hero.stun=0;hero.hp=1;damage(30,1)
    activate('accept')
    check(mode==='play'&&hero.hp===hero.maxHp&&kills===phaseKills,'continuous retry keeps recorded kills')
    boss.phase='stalk';boss.defense=0;boss.hp=1;boss.rage=false
    hero.x=boss.x-70;hero.dir=1
    action('hit',8,.2,0,180,40);strike(hero.act)
    check(boss.rage&&kills===phaseKills,'first bar still not a kill after retry')
    boss.hp=1;boss.rage=true;boss.defense=0;boss.phase='stalk'
    hero.x=boss.x-70
    action('hit',8,.2,0,180,40);strike(hero.act);advance(1)
    check(mode==='won'&&kills===phaseKills+1,'final rabbit defeat adds one kill')
    return 'Carrot level and maigei OK'
  })
  console.log(extra)
  await checkedStep('reopen carrot preview',()=>p.goto(carrotPage))
  await checkedStep('select Maige and enter carrot',async()=>{
    await p.getByText('麦给',{exact:true}).click()
    await p.waitForSelector('iframe')
    farm=p.frames()[1]
  })
  await assetsReady(farm)
  await checkedStep('carrot preview playable',()=>ready(farm))
  await checkedStep('rabbit defeat and keyboard retry',async()=>{
    await farm.evaluate(()=>{startCarrot();startRabbit();hero.inv=0;hero.hp=1;damage(30,1);frame()})
    assert.equal(await farm.evaluate(()=>mode),'lost')
    await p.keyboard.press('Enter')
    assert.equal(await farm.evaluate(()=>mode+' '+hero.hp+' '+(boss&&boss.kind)),'play '+await farm.evaluate(()=>hero.maxHp)+' rabbit')
  })
  // Actual canvas can be letterboxed inside its iframe. Click the same
  // logical button coordinates using the real visible canvas geometry.
  const retryClick=async(x,y)=>{
    const box=await farm.locator('canvas').boundingBox()
    assert(box&&box.width>0&&box.height>0,'retry canvas has no visible bounds')
    await p.mouse.click(box.x+x*box.width/1280,box.y+y*box.height/720)
  }
  await checkedStep('rabbit defeat and mouse retry',async()=>{
    await farm.evaluate(()=>{hero.inv=0;hero.hp=1;damage(30,1);frame()})
    await retryClick(775,526)
    assert.equal(await farm.evaluate(()=>mode+' '+hero.hp+' '+(!!boss)),'play '+await farm.evaluate(()=>hero.maxHp)+' true')
  })
  await checkedStep('retry movement and third defeat',()=>farm.evaluate(()=>{
    const x=hero.x
    held.add('right');for(let i=0;i<40;i++)step(1/120);held.delete('right')
    if(hero.x<=x)throw Error('retry input')
    hero.inv=0;hero.hp=1;damage(30,1);frame()
  }))
  await checkedStep('mouse restart and new iframe',async()=>{
    await retryClick(496,526)
    // 「从头开始」交给宿主重开这一关，旧沙盒会整个换掉。
    for(const until=Date.now()+8000;!p.frames()[1]||p.frames()[1]===farm;){
      if(Date.now()>until)throw Error('restart did not reload the stage')
      await p.waitForTimeout(30)
    }
    farm=p.frames()[1]
  })
  await assetsReady(farm)
  await checkedStep('new iframe playable and clean stage',async()=>{
    await ready(farm)
    assert.equal(await farm.evaluate(()=>mode+' '+stage+' '+!boss+' '+hero.hp),'play 0 true '+await farm.evaluate(()=>hero.maxHp))
  })

  const canvasPoint=async(page,x,y)=>{
    const frame=page.frames()[1]
    const box=await frame.evaluate(()=>{
      const rect=canvas.getBoundingClientRect()
      return {x:rect.x,y:rect.y,w:rect.width,h:rect.height}
    })
    const view=page.viewportSize()
    if(view.height>view.width){
      const u=1-y/720,v=x/1280
      return {x:box.x+u*box.w,y:box.y+v*box.h}
    }
    return {x:box.x+x/1280*box.w,y:box.y+y/720*box.h}
  }
  const feedShot=async(page,finish)=>{
    const frame=page.frames()[1]
    await frame.evaluate(()=>{startCarrot();enter(2);frame()})
    await ready(frame)
    const start=await canvasPoint(page,640,360)
    const end=await canvasPoint(page,760,250)
    const before=await frame.evaluate(()=>({carrots,shots:feed.shots.length}))
    await page.mouse.move(start.x,start.y)
    await page.mouse.down()
    await page.mouse.move(end.x,end.y)
    const pointerId=await frame.evaluate(()=>[...pointers.keys()][0])
    if(finish==='cancel'){
      await frame.evaluate(id=>{
        canvas.dispatchEvent(new PointerEvent('pointercancel',{pointerId:id,bubbles:true}))
      },pointerId)
      await page.mouse.up()
    }else{
      await page.mouse.up()
      await frame.evaluate(id=>{
        canvas.dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:id,bubbles:true}))
      },pointerId)
    }
    const after=await frame.evaluate(()=>({carrots,shots:feed.shots.length,drag:feed.drag}))
    return {before,after}
  }
  for(const [page,label] of [[p,'landscape'],[phone,'portrait']]){
    if(label==='portrait'){
      await phone.setViewportSize({width:390,height:844})
      await phone.goto(touchCarrotPage)
      await phone.getByText('麦给',{exact:true}).click()
      await phone.waitForSelector('iframe')
      await assetsReady(phone.frames()[1])
    }
    const cancelled=await feedShot(page,'cancel')
    assert.equal(cancelled.after.carrots,cancelled.before.carrots,label+' cancel keeps carrots')
    assert.equal(cancelled.after.shots,cancelled.before.shots,label+' cancel keeps shots')
    assert.equal(cancelled.after.drag,null,label+' cancel clears drag')
    const fired=await feedShot(page,'up')
    assert.equal(fired.after.carrots,fired.before.carrots-1,label+' release spends one carrot')
    assert.equal(fired.after.shots,fired.before.shots+1,label+' release fires once')
  }
  await p.goto(carrotPage)
  await p.getByText('冷面俊男',{exact:true}).click()
  await p.waitForSelector('iframe')
  farm=p.frames()[1]
  await assetsReady(farm)
  assert.equal(await farm.evaluate(()=>{
    startCarrot();started=true
    const victim=enemies.find(e=>[0,1,5,6].includes(e.slotType??e.type))||enemies[0]
    Object.assign(victim,{spawn:0,x:hero.x+120,y:hero.y,floor:hero.y,hp:1000,max:1000,delay:99,prep:0,swing:0})
    activate('punch');for(let j=0;j<40&&!victim.junmanAir;j++)step(1/120)
    const punched=victim.junmanAir==='upper'&&hero.act?.type==='punch'
    activate('kick')
    return punched&&hero.act?.type==='air'&&hero.act.junmanImpact==='slam'&&hero.act.junmanTarget===victim&&hero.cd.kick>0
  }),true)
  await p.goto(carrotPage)
  await p.getByText('麦给',{exact:true}).click()
  await p.waitForSelector('iframe')
  farm=p.frames()[1]
  await assetsReady(farm)
  await ready(farm)
  const chapterStats=await farm.evaluate(()=>{
    const snap=()=>enemies.map(e=>({type:e.type,hp:e.hp,power:e.power}))
    startCarrot()
    const zone1=snap()
    enter(1)
    const zone2=snap()
    startCarrot()
    const retry=snap()
    return {zone1,zone2,retry}
  })
  const basket=chapterStats.zone1.find(e=>e.type===5)
  const flag=chapterStats.zone2.find(e=>e.type===7)
  assert.equal(basket.hp,84)
  assert.equal(basket.power,12)
  assert.equal(flag.power,0)
  assert.deepEqual(chapterStats.retry,chapterStats.zone1)
  assert(chapterStats.zone2.every(e=>e.hp===Math.round(Math.round({5:58,6:46,7:50,8:148,9:228}[e.type]*1.2)*1.2)))
  assert(chapterStats.zone2.filter(e=>e.type!==7).every(e=>e.power===Math.round(({6:8,8:17,9:16}[e.type]+1)*1.18)))

  await farm.evaluate(()=>{startCarrot();enter(2);frame()})
  await p.keyboard.down('j')
  await farm.evaluate(()=>{for(let i=0;i<36;i++)step(1/120)})
  const feedCharge=await farm.evaluate(()=>({charge:!!feed.charge,power:feed.power,carrots,shots:feed.shots.length}))
  assert.equal(feedCharge.charge,true)
  await p.keyboard.press('Escape')
  assert.equal(await farm.evaluate(()=>mode+' '+!!feed.charge),'pause false')
  await p.keyboard.up('j')
  await farm.evaluate(()=>{for(let i=0;i<48;i++)step(1/120)})
  assert.deepEqual(await farm.evaluate(()=>({power:feed.power,carrots,shots:feed.shots.length,mode})),{power:feedCharge.power,carrots:feedCharge.carrots,shots:feedCharge.shots,mode:'pause'})
  await p.keyboard.press('Enter')
  await farm.evaluate(()=>{for(let i=0;i<48;i++)step(1/120)})
  assert.deepEqual(await farm.evaluate(()=>({charge:!!feed.charge,power:feed.power,carrots,shots:feed.shots.length,mode})),{charge:false,power:feedCharge.power,carrots:feedCharge.carrots,shots:feedCharge.shots,mode:'play'})
  await farm.evaluate(()=>{
    feed.drag={x:hero.x,y:hero.y}
    activate('pause')
    if(feed.drag||feed.charge)throw Error('pause keeps feed aim')
    activate('accept')
  })

  await farm.evaluate(()=>{startRabbit();hero.ground=true;hero.act=null;frame()})
  await p.keyboard.down('i')
  await farm.evaluate(()=>{for(let i=0;i<24;i++)step(1/120)})
  assert.equal(await farm.evaluate(()=>hero.charge>0),true)
  await farm.evaluate(()=>onblur())
  assert.equal(await farm.evaluate(()=>mode+' '+hero.charge),'pause 0')
  await p.keyboard.up('i')
  await farm.evaluate(()=>{activate('accept');for(let i=0;i<36;i++)step(1/120)})
  assert.deepEqual(await farm.evaluate(()=>({mode,charge:hero.charge,act:hero.act,cd:hero.cd.kick})),{mode:'play',charge:0,act:null,cd:0})
  await farm.evaluate(()=>{
    startRabbit();hero.ground=true;hero.act=null
    press('kick');held.add('kick')
    if(!(hero.charge>0))throw Error('kick charge missing')
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>true})
    document.onvisibilitychange()
    if(mode!=='pause'||hero.charge)throw Error('hidden keeps kick charge')
    held.delete('kick')
    activate('accept')
    for(let i=0;i<24;i++)step(1/120)
    if(hero.act||hero.cd.kick||hero.charge)throw Error('hidden release fired kick')
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>false})
  })

  const carrotHit=await farm.evaluate(()=>{
    function advance(time){for(let j=0;j<Math.round(time*120);j++)step(1/120)}
    function toss(){
      startRabbit();boss.phase='carrot';boss.t=.41;boss.x=hero.x+300;boss.y=hero.y
      hero.inv=0;hero.stun=0;hero.hp=hero.maxHp;hero.ground=true
      step(1/120)
      if(shots.length!==1)throw Error('carrot toss')
    }
    toss()
    const hp=hero.hp
    for(let i=0;i<180&&shots.length;i++)step(1/120)
    const stood=hero.hp<hp
    toss()
    for(let i=0;i<48;i++)step(1/120)
    press('jump')
    const dodgedHp=hero.hp
    for(let i=0;i<180&&shots.length;i++)step(1/120)
    return {stood,dodged:hero.hp===dodgedHp}
  })
  assert.equal(carrotHit.stood,true)
  assert.equal(carrotHit.dodged,true)

  await farm.evaluate(()=>{
    startCarrot();startRabbit()
    if(hero.edge)throw Error('boss entry kept sword heart')
    press('step')
    for(let i=0;i<21;i++)step(1/120)
    if(hero.edge!==1)throw Error('dodge did not ready sword heart')
    hero.inv=0;hero.hp=1;damage(30,1);frame()
  })
  assert.equal(await farm.evaluate(()=>mode),'lost')
  await p.keyboard.press('Enter')
  assert.deepEqual(await farm.evaluate(()=>{
    hero.act=null;hero.chain=0;hero.combo=0
    attack()
    return {edge:hero.edge,damage:hero.act&&hero.act.damage,mode}
  }),{edge:0,damage:11,mode:'play'})

  await farm.evaluate(()=>{
    startCarrot();enter(2);frame()
  })
  const attackPoint=await farm.evaluate(()=>{
    const button=buttons.find(b=>b.key==='attack')
    return {x:button.x+button.w/2,y:button.y+button.h/2}
  })
  const attackScreen=await canvasPoint(p,attackPoint.x,attackPoint.y)
  const beforeAttack=await farm.evaluate(()=>({carrots,shots:feed.shots.length}))
  await p.mouse.move(attackScreen.x,attackScreen.y)
  await p.mouse.down()
  assert.equal(await farm.evaluate(()=>!!feed.charge),true)
  const attackId=await farm.evaluate(()=>[...pointers.keys()][0])
  await farm.evaluate(id=>{
    canvas.dispatchEvent(new PointerEvent('pointercancel',{pointerId:id,bubbles:true}))
  },attackId)
  await p.mouse.up()
  const afterAttack=await farm.evaluate(()=>({carrots,shots:feed.shots.length,charge:!!feed.charge,held:held.has('attack')}))
  assert.equal(afterAttack.carrots,beforeAttack.carrots)
  assert.equal(afterAttack.shots,beforeAttack.shots)
  assert.equal(afterAttack.charge,false)
  assert.equal(afterAttack.held,false)

  await farm.evaluate(()=>{
    startRabbit()
    for(let n=0;n<8;n++){
      shots=[{x:boss.x,y:boss.y-90,vx:340,vy:-40,d:10,carrot:true},{x:boss.x,y:boss.y-90,vx:-340,vy:-40,d:10,carrot:true}]
      for(let i=0;i<240;i++)tickRabbit(1/60)
      if(shots.length)throw Error('rabbit shots linger '+shots.length)
    }
  })

  await farm.evaluate(()=>{unlockSound();syncSound()})
  await farm.waitForFunction(()=>soundCtx&&soundCtx.state==='running',null,{polling:50})
  await farm.evaluate(()=>soundBank)
  assert.equal(await farm.evaluate(()=>ambient),undefined,'old wind ambience must not start')
  await farm.evaluate(()=>activate('pause'))
  await farm.waitForFunction(()=>soundCtx.state==='suspended',null,{polling:50})
  await farm.evaluate(()=>{activate('accept');unlockSound();syncSound()})
  await farm.waitForFunction(()=>soundCtx.state==='running'&&!ambient,null,{polling:50})
  await farm.evaluate(()=>activate('mute'))
  assert.equal(await farm.evaluate(()=>muted),true)
  await farm.waitForFunction(()=>soundCtx.state==='suspended',null,{polling:50})
  await farm.evaluate(()=>{activate('mute');unlockSound();syncSound()})
  assert.equal(await farm.evaluate(()=>muted),false)
  await farm.waitForFunction(()=>soundCtx.state==='running'&&!ambient,null,{polling:50})

  await phone.setViewportSize({width:390,height:844})
  await phone.goto(touchCarrotPage)
  await phone.getByText('麦给',{exact:true}).click()
  await phone.waitForSelector('iframe')
  let mobileFarm=phone.frames()[1]
  await assetsReady(mobileFarm)
  await ready(mobileFarm)
  const jumpAndFeed=async()=>{
    await phone.bringToFront()
    await mobileFarm.evaluate(()=>{startCarrot();frame()})
    const before=await mobileFarm.evaluate(()=>hero.y)
    await mobileFarm.evaluate(()=>frame())
    const jump=await canvasPoint(phone,1225,622)
    await phone.touchscreen.tap(jump.x,jump.y)
    await mobileFarm.waitForFunction(y=>hero.y<y-10,before,{polling:30,timeout:2000})
    await mobileFarm.evaluate(()=>{enter(2);frame()})
    const feedBefore=await mobileFarm.evaluate(()=>({carrots,shots:feed.shots.length}))
    const start=await canvasPoint(phone,640,360)
    const end=await canvasPoint(phone,760,250)
    await phone.mouse.move(start.x,start.y)
    await phone.mouse.down()
    await phone.mouse.move(end.x,end.y)
    await phone.mouse.up()
    const feedAfter=await mobileFarm.evaluate(()=>({carrots,shots:feed.shots.length}))
    assert.equal(feedAfter.carrots,feedBefore.carrots-1)
    assert.equal(feedAfter.shots,feedBefore.shots+1)
  }
  const canvasBox=async()=>mobileFarm.evaluate(()=>{
    const box=canvas.getBoundingClientRect()
    return {w:box.width,h:box.height}
  })
  let oriented=await canvasBox()
  assert(oriented.h>oriented.w)
  await jumpAndFeed()
  await phone.setViewportSize({width:844,height:390})
  await phone.waitForTimeout(100)
  oriented=await canvasBox()
  assert(oriented.w>oriented.h)
  await jumpAndFeed()
  await phone.setViewportSize({width:390,height:844})
  await phone.waitForTimeout(100)
  oriented=await canvasBox()
  assert(oriented.h>oriented.w)
  await jumpAndFeed()

  const adventure=pathToFileURL(offlineFile).href
  await p.goto(adventure)
  await p.evaluate(()=>{
    const run=Adventure.begin('qiao-bu-re','carrot-rescue')
    run.xp=130;run.hp=50;run.completed=['upside-down-street'];run.skillBase=99
    localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(run))
  })
  await p.reload()
  await p.getByText('继续 · 胡萝卜营救').click()
  await p.waitForSelector('iframe')
  farm=p.frames()[1]
  await assetsReady(farm)
  const growth=await farm.evaluate(()=>{
    Hex.open=()=>false
    function land(){for(const e of enemies)e.spawn=0}
    startCarrot();land()
    const wipe=()=>{
      land()
      for(const e of enemies){
        e.hp=1;hero.x=e.x-46;hero.y=e.floor;hero.dir=1;hero.inv=0;hero.act=null
        action('hit',8,.2,0,180,24);strike(hero.act)
      }
    }
    wipe();enter(1);wipe()
    if(kills!==6)throw Error('farm kills '+kills)
    startRabbit();boss.phase='stalk';boss.defense=0;boss.hp=1
    hero.x=boss.x-70;hero.dir=1;hero.inv=0
    action('hit',8,.2,0,180,40);strike(hero.act)
    if(!boss.rage||kills!==6)throw Error('first bar')
    hero.hp=50;boss.hp=1;boss.rage=true;boss.defense=0;boss.phase='stalk'
    hero.x=boss.x-70
    action('hit',8,.2,0,180,40);strike(hero.act)
    for(let j=0;j<Math.round(1.1*120);j++)step(1/120)
    if(mode!=='won')throw Error('rabbit clear '+mode)
    return {kills,hp:hero.hp,maxHp:hero.maxHp,level:hero.level,mode}
  })
  assert.deepEqual(growth,{kills:7,hp:59,maxHp:125,level:6,mode:'won'})
  await p.getByText(/通关成功/).waitFor()
  await p.getByText(/生命 59\/125/).waitFor()
  await p.getByText(/经验 200/).waitFor()
  const settled=await p.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
  assert.equal(settled.xp,200)
  assert.equal(settled.hp,59)
  assert.equal(settled.pending,true)
  await p.reload()
  await p.getByText(/通关成功/).waitFor()
  await p.getByText(/经验 200/).waitFor()
  await p.getByText(/生命 59\/125/).waitFor()

  // The real first-level finale: a non-lethal final peck leaves the hero alive and the host accepts one win.
  await p.goto(adventure)
  await p.evaluate(()=>localStorage.removeItem('junman.v1:'+location.pathname))
  await p.reload()
  await p.evaluate(()=>{window.wins=[];addEventListener('message',e=>{if(e.data?.type==='win')wins.push(e.data)})})
  await p.getByText('冷面俊男',{exact:true}).click()
  await p.waitForSelector('iframe')
  const street=p.frames()[1]
  await street.evaluate(()=>Promise.all(assets))
  const finale=await street.evaluate(()=>{
    startBoss();started=true
    Object.assign(boss,{phase:'rest',rage:true,rate:1.4,speed:1.35,defense:0,hp:1})
    hero.x=boss.x-100;hero.dir=1;hero.hp=30
    action('hit',8,.2,0,122,25);strike(hero.act)
    for(let j=0;j<720&&mode==='play';j++)step(1/120)
    for(let j=0;j<240;j++)step(1/120)
    return {mode,kills,hp:hero.hp}
  })
  assert.deepEqual(finale,{mode:'won',kills:1,hp:finale.hp})
  assert(finale.hp>0&&finale.hp<30)
  await p.getByText(/通关成功/).waitFor()
assert.deepEqual(await p.evaluate(()=>wins.map(({type,kills,hp})=>({type,kills,hp}))),[{type:'win',kills:1,hp:finale.hp}])

  // Lethal final peck: the player loses, the boss keeps 1 HP and no win is sent.
  await p.goto(adventure)
  await p.evaluate(()=>localStorage.removeItem('junman.v1:'+location.pathname))
  await p.reload()
  await p.evaluate(()=>{window.wins=[];addEventListener('message',e=>{if(e.data?.type==='win')wins.push(e.data)})})
  await p.getByText('冷面俊男',{exact:true}).click()
  await p.waitForSelector('iframe')
  const lost=await p.frames()[1].evaluate(()=>{
    startBoss();started=true
    Object.assign(boss,{phase:'rest',rage:true,rate:1.4,speed:1.35,defense:0,hp:1})
    hero.x=boss.x-100;hero.dir=1;hero.hp=10
    action('hit',8,.2,0,122,25);strike(hero.act)
    for(let j=0;j<720;j++)step(1/120)
    return {mode,kills,hp:hero.hp,bossHp:boss.hp,phase:boss.phase}
  })
  assert.deepEqual(lost,{mode:'lost',kills:0,hp:0,bossHp:1,phase:'fallen'})
  assert.deepEqual(await p.evaluate(()=>wins),[],'lethal finale never reports a win to the host')

  await p.goto(adventure)
  await p.evaluate(()=>{
    const run=Adventure.begin('qiao-bu-re','upside-down-street')
    run.skillBase=99
    localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(run))
  })
  await p.reload()
  await p.getByText('继续 · 倒悬街区').click()
  await p.waitForSelector('iframe')
  farm=p.frames()[1]
  await assetsReady(farm)
  await farm.evaluate(()=>{
    for(let i=0;i<13;i++)defeated()
    hero.hp=80
    send('win',13,hero.hp)
  })
  await p.getByText(/通关成功/).waitFor()
  const rewardButton=await p.getByText('继续冒险',{exact:true}).boundingBox()
  await p.mouse.move(rewardButton.x+rewardButton.width/2, rewardButton.y+rewardButton.height-1)
  const rewardBox=await p.getByText('继续冒险',{exact:true}).boundingBox()
  await p.waitForTimeout(80)
  assert.deepEqual(await p.getByText('继续冒险',{exact:true}).boundingBox(), rewardBox)
  await p.getByText('继续冒险',{exact:true}).click()
  await p.waitForSelector('iframe')
  farm=p.frames()[1]
  await farm.waitForFunction(()=>typeof startCarrot==='function')
  await assetsReady(farm)
  assert.equal(await farm.evaluate(()=>run.xp),130)
  const carried=await farm.evaluate(()=>{
    function land(){for(const e of enemies)e.spawn=0}
    startCarrot();land()
    const wipe=()=>{
      land()
      for(const e of enemies){
        e.hp=1;hero.x=e.x-46;hero.y=e.floor;hero.dir=1;hero.inv=0;hero.act=null
        action('hit',8,.2,0,180,24);strike(hero.act)
      }
    }
    wipe();enter(1);wipe()
    startRabbit();boss.phase='stalk';boss.defense=0;boss.hp=1
    hero.x=boss.x-70;hero.dir=1
    action('hit',8,.2,0,180,40);strike(hero.act)
    hero.hp=50;boss.hp=1;boss.rage=true;boss.defense=0;boss.phase='stalk'
    action('hit',8,.2,0,180,40);strike(hero.act)
    for(let j=0;j<Math.round(1.1*120);j++)step(1/120)
    if(mode!=='won')throw Error('carried clear '+mode)
    return {xp:run.xp,kills,hp:hero.hp,mode}
  })
  assert.equal(carried.xp,130)
  assert.equal(carried.kills,7)
  assert.equal(carried.mode,'won')
  await p.getByText(/通关成功/).waitFor()
  await p.getByText(new RegExp('生命 '+carried.hp+'/')).waitFor()
  await p.getByText(/经验 200/).waitFor()
  const carriedSave=await p.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
  assert.equal(carriedSave.xp,200)
  assert.equal(carriedSave.pending,true)
  await p.reload()
  await p.getByText(/通关成功/).waitFor()
  await p.getByText(/经验 200/).waitFor()
  const guide='跳砸时离开落点，跳过胡萝卜，及时清理蟑螂。'
  for(const page of [p,phone]){
    await page.goto(page===phone?touchCarrotPage:carrotPage)
    await page.getByText('麦给',{exact:true}).click()
    await page.waitForSelector('iframe')
    const guideFrame=page.frames()[1]
    await assetsReady(guideFrame)
    for(const rage of [false,true]){
      const lines=await guideFrame.evaluate(rage=>{
        startRabbit();boss.rage=rage;boss.phase='stalk';activate('pause');frame()
        return {lines:pauseGuide(),touch,mode,keys:buttons.map(b=>b.key)}
      },rage)
      assert.equal(lines.mode,'pause')
      assert.equal(lines.lines.at(-1),guide)
      assert.equal(lines.lines.some(line=>/俯冲|激光/.test(line)),false)
      assert.equal(lines.touch,page===phone,`touch emulation ${page===phone?'phone':'desktop'}: ${await page.evaluate(()=>navigator.maxTouchPoints)}`)
    }
  }

  const adventureMenu=pathToFileURL(offlineFile).href
  const seedCarrot=async page=>{
    await page.goto(page===phone?phoneUrl:adventureMenu)
    await page.evaluate(()=>{
      const run=Adventure.begin('maigei','carrot-rescue')
      run.completed=['upside-down-street'];run.hp=100;run.boons=['power'];run.skillBase=99
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(run))
    })
    await page.reload()
    await page.getByText('继续 · 胡萝卜营救').click()
    await page.waitForSelector('iframe')
    const frame=page.frames()[1]
    await frame.waitForFunction(()=>typeof startRabbit==='function')
    await assetsReady(frame)
    return frame
  }
  const menuClear=async page=>{
    await page.getByText('继续 · 胡萝卜营救').waitFor()
    assert.equal(await page.getByText(/通关成功/).count(),0)
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
    assert.equal(saved.pending,false)
    assert.equal(saved.stage,'carrot-rescue')
  }

  farm=await seedCarrot(p)
  await ready(farm)
  await farm.evaluate(()=>{startRabbit();frame()})
  await p.keyboard.press('Escape')
  assert.equal(await farm.evaluate(()=>mode+' '+buttons.some(b=>b.key==='levels')),'pause true')
  await p.keyboard.press('Enter')
  assert.equal(await farm.evaluate(()=>mode),'play')
  await p.keyboard.press('Escape')
  await p.keyboard.press('l')
  await menuClear(p)
  await p.getByText('继续 · 胡萝卜营救').click()
  await p.waitForSelector('iframe')
  farm=p.frames()[1]
  await assetsReady(farm)
  await ready(farm)
  await farm.evaluate(()=>{startRabbit();hero.inv=0;hero.hp=1;damage(30,1);frame()})
  assert.equal(await farm.evaluate(()=>mode),'lost')
  await p.keyboard.press('l')
  await menuClear(p)

  const tapMenu=async(page,label)=>{
    const frame=await seedCarrot(page)
    await ready(frame)
    await frame.evaluate(()=>{startRabbit();activate('pause');frame()})
    const point=await canvasPoint(page,640,640)
    if(label==='portrait')await page.touchscreen.tap(point.x,point.y)
    else await page.touchscreen.tap(point.x,point.y)
    await menuClear(page)
    await page.getByText('继续 · 胡萝卜营救').click()
    await page.waitForSelector('iframe')
    const again=page.frames()[1]
    await assetsReady(again)
    await ready(again)
    await again.evaluate(()=>{startRabbit();activate('pause');frame()})
    const resume=await canvasPoint(page,775,526)
    await page.touchscreen.tap(resume.x,resume.y)
    await again.waitForFunction(()=>mode==='play',null,{polling:30,timeout:2000})
    assert.equal(await again.evaluate(()=>mode),'play')
    await again.evaluate(()=>{hero.inv=0;hero.hp=1;damage(30,1);frame()})
    assert.equal(await again.evaluate(()=>mode),'lost')
    const menu=await again.evaluate(()=>buttons.find(b=>b.key==='levels'))
    const back=await canvasPoint(page,menu.x+menu.w/2,menu.y+menu.h/2)
    await page.touchscreen.tap(back.x,back.y)
    await menuClear(page)
  }
  await phone.setViewportSize({width:844,height:390})
  await tapMenu(phone,'landscape')
  await phone.setViewportSize({width:390,height:844})
  await tapMenu(phone,'portrait')

  farm=await seedCarrot(p)
  const bugHit=await farm.evaluate(()=>{
    startRabbit();boss.phase='stalk';field=0
    hero.edge=0;hero.energy=0;hero.dir=1;hero.act=null;hero.chain=0;hero.combo=0
    bugs=[{x:hero.x+40,y:hero.y,hp:16,flash:0,dir:-1}]
    attack()
    const first=hero.act.damage
    strike(hero.act)
    const after={hp:bugs[0]?.hp||0,energy:hero.energy,attack:hero.attack,damage:first,left:bugs.length}
    strike(hero.act)
    const again={hp:bugs[0]?.hp||0,energy:hero.energy,left:bugs.length}
    blade.sword.boost=1;hero.energy=0;blade.move=null;blade.chain=0
    bugs=[{x:hero.x+40,y:hero.y,hp:16,flash:0,dir:-1}]
    attack();strike(hero.act)
    return {after,again,fieldEnergy:hero.energy,fieldLeft:bugs.length}
  })
  assert.equal(bugHit.after.damage,11)
  assert.equal(bugHit.after.attack,1.15)
  assert.equal(bugHit.after.left,1)
  assert.equal(bugHit.after.hp,3)
  assert.equal(bugHit.after.energy,5)
  assert.deepEqual(bugHit.again,{hp:3,energy:5,left:1})
  assert.equal(bugHit.fieldEnergy,0)
  assert.equal(bugHit.fieldLeft,0)
  assert.deepEqual(errors,[]);console.log('Touch, rotation and direct boss launch OK')
}catch(error){
  // Preserve the assertion when browser cleanup itself also times out.
  console.error('[qa/check] original failure',error)
  throw error
}finally{await checkedStep('browser close',()=>b.close(),30000)}
