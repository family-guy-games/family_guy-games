// Run from games/lengmian-junman with node levels/gold-coast/check.mjs.
import {launcher,pack,skillImages,miniCatalog} from '../../platform/levels.mjs'
import {chromium} from 'playwright-core'
import {execFileSync} from 'node:child_process'
import {createServer} from 'node:http'
import {mkdirSync,readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {reference} from '../../core/difficulty.mjs'

// 可独立执行，不依赖已有 output 目录或上次试玩留下的页面。
const compareFirst=process.argv.includes('--compare-ui')
for(const id of compareFirst?['gold-coast','upside-down-street']:['gold-coast'])
  execFileSync(process.execPath,['platform/levels.mjs','preview',id],{stdio:'inherit'})
const level=pack('gold-coast'),next=pack('after-coast','platform/template'),minis=miniCatalog()
const dir='output/screenshots/gold-coast'
mkdirSync(dir,{recursive:true})
// Install a deterministic clock only in test copies of the level.
const probe=`
window.test={
  prepareFieldAudio(){
    started=true;freeze=0
    const victim=enemies.find(e=>[0,1].includes(e.type))
    Object.assign(victim,{spawn:0,x:hero.x+110,y:hero.y,floor:hero.y,hp:1000,max:1000,delay:99,prep:0,swing:0,speed:0})
    Object.assign(hero,{energy:100,dir:1,stun:0,ground:true,vy:0})
    enemies=[victim];shots=[]
  },
  fieldAudioState(){return {audio:audio?.state,field,hp:enemies[0]?.hp,mode}},
  prepareJunmanSlam(){
    const victim=enemies.find(e=>[0,1].includes(e.type))
    Object.assign(victim,{spawn:0,x:hero.x+120,y:hero.y,floor:hero.y,hp:1000,max:1000,delay:99,prep:0,swing:0})
  },
  slamReady(){return enemies.some(e=>e.junmanAir==='upper')},
  slamPressed(){return hero.act?.type==='air'&&hero.act.junmanImpact==='slam'&&hero.act.junmanTarget?.junmanAir==='upper'&&hero.cd.kick>0},
  inputAt(x,y){
    const r=canvas.getBoundingClientRect()
    return {logical:point({clientX:x,clientY:y}),key:target({clientX:x,clientY:y}),
      bounds:{x:r.x,y:r.y,width:r.width,height:r.height},mode,playable,hexPaused,
      training:Training.paused(),buttons:buttons.map(b=>b.key),focus:document.hasFocus()}
  },
  get state(){
    return {mode,stage,started,book:!!deck?.book,x:Math.round(hero.x),y:Math.round(hero.y),hp:hero.hp,energy:hero.energy,
      kills,phase:boss?.phase,t:boss?.t,hpBoss:boss?.hp,maxBoss:boss?.max,
      chain:boss?.chain,count:boss?.count,bx:boss?.x,aim:boss?.target,gap:boss?.rain?.gap,
      volley:boss?.volley,bubbles:shots.filter(s=>s.kind==='bubble').length,bossEscaped,choosing:hexPaused,
      training:typeof Training!=='undefined'&&Training.paused(),elapsed,field,
      act:hero.act?.type,charge:hero.charge,shotCount:shots.length,level:hero.level,ground:hero.ground,
      orbs:hexOrbs.map(o=>[Math.round(o.x),Math.round(o.y),Math.round(o.floor),o.used,o.hold]),
      enemies:enemies.map(e=>[e.type,Math.round(e.x),Math.round(e.y),e.hp])}
  },
  advance(t){
    for(let i=0;i<Math.round(t*120);i++)step(1/120)
    frame();return this.state
  },
  trainingState(){
    return {training:typeof Training!=='undefined'&&Training.paused(),mode,elapsed,
      hp:hero.hp,level:hero.level,phase:boss?.phase,t:boss?.t,hpBoss:boss?.hp,bx:boss?.x,
      shots:shots.map(s=>[Math.round(s.x),Math.round(s.y)]),
      enemies:enemies.map(e=>[e.type,Math.round(e.x),Math.round(e.y),e.hp]),
      held:[...held],field,cd:{...cooldown},
      skill:{punch:{...hero.skill.punch},ultimate:{...hero.skill.ultimate}},
      ultimateDuration:Combat.ultimateDuration(hero,kit.ultimate.duration),
      scalePunch:Combat.skillScale(hero,'punch'),levels:run.skillLevels}
  },
  trainingSetup(n){
    if(n===3){
      this.move('rain');this.advance(.25);kills=3
    }else{
      kills=7;hero.hp=hero.maxHp;hero.inv=999
    }
    const before=this.trainingState()
    defeated()
    return {before,after:this.trainingState()}
  },
  blockedInput(){
    activate('right');activate('jump');activate('pause')
    return {held:[...held],mode}
  },
  fieldReady(){
    hero.energy=100;press('field')
    return {field,expected:Combat.ultimateDuration(hero,kit.ultimate.duration)}
  },
  damageProbe(){
    const dummy={x:hero.x+40,y:hero.y,floor:hero.y,h:110,hp:9999,type:0,stun:0,prep:0,swing:0,push:0,vy:0,flash:0}
    action('punch',0,.2,0,120,100)
    contact(hero.act,dummy)
    hero.act=null
    return {dealt:9999-dummy.hp,expected:Combat.damage(100,hero.attack,0,1.1),
      base:Combat.damage(100,hero.attack,0,1)}
  },
  pickupGate(){
    reset();started=true
    const floor=hero.y-66
    // 只验证长按计时本身：固定角色在球旁，避免拳头普攻前冲把人带出 56px 拾取圈。
    const advanceNear=t=>{
      for(let i=0;i<Math.round(t*120);i++){
        if(hexOrbs[0])hero.x=hexOrbs[0].x
        step(1/120)
      }
    }
    hexOrbs=[{x:hero.x,y:floor-40,vy:-250,floor,phase:0,hold:0}]
    held.add('attack')
    advanceNear(.30)
    const air={landed:hexOrbs[0].y>=floor,hold:hexOrbs[0].hold,paused:hexPaused}
    // 发球落地时可能还在上一记普攻里；必须等这一记收招后再开始累计完整进度。
    advanceNear(.42)
    const landed={landed:hexOrbs[0].y>=floor,hold:hexOrbs[0].hold,paused:hexPaused}
    held.delete('attack')
    this.advance(.02)
    const released=hexOrbs[0].hold
    held.add('attack')
    advanceNear(.25)
    const beforeLeave=hexOrbs[0].hold
    hero.x+=300
    this.advance(.02)
    const left={hold:hexOrbs[0].hold,paused:hexPaused}
    hero.x-=300
    held.delete('attack')
    this.advance(.25)
    held.add('attack')
    advanceNear(.2)
    const beforePause=hexOrbs[0].hold
    activate('pause')
    const paused=held.size===0&&mode==='pause'
    activate('pause')
    this.advance(.02)
    const afterResume=hexOrbs[0].hold
    // 敌人走进普攻范围时按住普攻照常出招，不累计拾取进度。
    const e=enemies[0]
    Object.assign(e,{x:hero.x+90,y:hero.y,floor:hero.y,spawn:0,hp:999,max:999,stun:0,prep:0,swing:0})
    enemies=[e]
    held.add('attack')
    const comboBefore=hero.combo
    this.advance(.15)
    const fighting={hold:hexOrbs[0]?.hold,attacked:hero.act!==null||hero.combo!==comboBefore,combat:hexPaused}
    held.delete('attack');reset()
    return {air,landed,released,beforeLeave,left,beforePause,paused,afterResume,fighting,holdTime:Hex.HOLD_TIME,
      idle:hexPaused||hexOrbs.length>0}
  },
  pickupCase(opts={}){
    reset()
    Hex.attach({active:opts.hex||[],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    started=true
    const floor=roads[0][2]
    Object.assign(hero,{x:300,y:floor,vy:0,ground:true,stun:0,act:null,charge:0,
      combo:opts.combo||0,chain:opts.chain||0,dir:1})
    if(sword()){
      deck.selectedCards.clear()
      for(const id of opts.cards||[])deck.selectedCards.add(id)
      blade.move=null
      blade.charge=null
    }
    if(sword()&&opts.taps){
      hexOrbs=[];enemies=[]
      for(let i=0;i<opts.taps;i++){
        bladeInput('jab')
        for(let n=0;n<120&&blade.move;n++){blade.tick(1/120);syncBlade()}
      }
      hero.x=300;hero.y=floor;hero.ground=true;hero.vy=0;hero.act=null
    }
    hexOrbs=[{x:hero.x,y:floor-43,vy:0,floor:floor-43,phase:0,hold:0}]
    enemies=[]
    if(opts.enemyX!==undefined){
      enemies=[{type:0,x:hero.x+opts.enemyX,y:floor+(opts.enemyY||0),floor:floor+(opts.enemyY||0),
        h:opts.enemyH||110,hp:999,max:999,spawn:0,stun:0,prep:0,swing:0,push:0,vy:0,flash:0,dir:-1}]
    }
    if(opts.ground===false){hero.ground=false;hero.vy=-400;hero.y=floor-20}
    if(opts.stun)hero.stun=1
    if(opts.charge)hero.charge=.5
    if(opts.act)hero.act={type:'step',pose:12,time:.34,left:.2,travel:100,range:120,damage:20,hit:new Set()}
    const profile=basicProfile(hero)
    const pickupBefore=pickupOrb()===hexOrbs[0]
    let act=null
    if(!opts.probeOnly){
      held.add('attack')
      press('attack')
      act=hero.act?.type||null
    }
    const out={pickupBefore,range:profile.range,advance:profile.advance||0,dir:profile.dir,act}
    reset()
    return out
  },
  legacyNearOrb(){
    reset()
    Hex.attach({active:[],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    started=true
    const floor=roads[0][2]
    Object.assign(hero,{x:300,y:floor,vy:0,ground:true,stun:0,act:null,charge:0,combo:0,chain:0,dir:1})
    hexOrbs=[{x:hero.x,y:floor-43,vy:0,floor:floor-43,phase:0,hold:0}]
    enemies=[]
    held.clear()
    const saved=side.nearOrb
    delete side.nearOrb
    try{
      const inside=pickupOrb()===hexOrbs[0]
      // 默认回退半径与旧关卡一致：56 / 92。
      hexOrbs[0].x=hero.x+70
      const outside=pickupOrb()===null
      hexOrbs[0].x=hero.x
      hero.stun=1
      const stunned=pickupOrb()===null
      hero.stun=0
      // 旧关卡循环固定 56 / 92，持「外卖送到」也不会扩大；回退必须保持一致。
      Hex.attach({active:['delivery'],kept:[],pending:null,luck:0,dice:0,stacks:{}})
      hexOrbs[0].x=hero.x+70
      const deliveryOutside=pickupOrb()===null
      return {inside,outside,stunned,deliveryOutside}
    }finally{
      side.nearOrb=saved
    }
  },
  pickupStates(){
    reset()
    Hex.attach({active:[],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    started=true
    const floor=roads[0][2],remote={...enemies[0]}
    const prep=()=>{
      Object.assign(hero,{x:300,y:floor,vy:0,ground:true,stun:0,act:null,charge:0,combo:0,chain:0,dir:1})
      hexOrbs=[{x:300,y:floor-43,vy:0,floor:floor-43,phase:0,hold:0}]
      // Active combat: a distant live foe must not block pickup, and the
      // district is not cleared, so the full long-hold gate still applies.
      enemies=[{...remote,hp:999,max:999,x:1000,y:floor,floor,spawn:0,stun:999,prep:0,delay:999,push:0}];cleared=false
      held.clear()
    }
    const holdNear=t=>{
      for(let i=0;i<Math.round(t*120);i++){
        hero.x=hexOrbs[0].x
        step(1/120)
      }
    }
    prep()
    held.add('attack')
    holdNear(.2)
    const steady=hexOrbs[0].hold
    press('jump')
    const jumpState={ground:hero.ground,pickup:pickupOrb()===hexOrbs[0]}
    step(1/120)
    const jumpHold=hexOrbs[0].hold
    prep()
    held.add('attack')
    holdNear(.2)
    release('attack')
    const releaseNow=hexOrbs[0].hold
    held.add('attack')
    press('attack')
    step(1/120)
    const reheld=hexOrbs[0].hold
    prep()
    held.add('attack')
    holdNear(1.4)
    const beforePause=hexOrbs[0].hold
    activate('pause')
    const pauseNow={hold:hexOrbs[0].hold,mode,held:held.size}
    activate('pause')
    held.add('attack')
    press('attack')
    step(1/120)
    const resumed=hexOrbs[0].hold
    prep()
    hero.stun=.3
    const stunned=pickupOrb()===hexOrbs[0]
    prep()
    press('kick')
    const charging={charge:hero.charge>0,pickup:pickupOrb()===hexOrbs[0]}
    prep()
    press('step')
    const dashing={act:hero.act?.type||null,pickup:pickupOrb()===hexOrbs[0]}
    prep()
    held.add('attack')
    holdNear(.1)
    clearInput()
    const clearedHold=hexOrbs[0].hold
    reset()
    return {steady,jumpState,jumpHold,releaseNow,reheld,beforePause,pauseNow,resumed,stunned,charging,dashing,cleared:clearedHold}
  },
  arena(){reset(true);started=true;frame()},
  resetHexCombat(){
    Object.assign(hero,{toothAgain:1.2,toothFollowup:true,bondCounts:{'bond-cold-war':3},fistProgress:1,hexFieldPlus:2})
    this.arena()
    return [hero.toothAgain,hero.toothFollowup,Object.keys(hero.bondCounts).length,hero.fistProgress,hero.hexFieldPlus]
  },
  closeFight(second=false){
    this.arena()
    hero.x=boss.x-110
    if(second){
      nextPlay()
      if(boss.phase!=='sweep')throw Error('贴身应先低扫')
      nextPlay()
      if(boss.phase!=='volley')throw Error('两组近战之间应有远程招式')
    }
    nextPlay()
    return this.state
  },
  obstacle(n,kind){
    reset();enter(n);started=true
    for(const e of enemies)e.spawn=10
    hero.y=roads[n][2]
    if(kind==='panel'){
      enemies=[];clearWave()
      hero.x=panels[n].x-55
    }else hero.x=traps.find(h=>h.kind===kind).x
    cam=hero.x-450
    frame()
    return panels.map(b=>b.gone)
  },
  panelGone(){return panels[stage].gone},
  clearedTraps(){
    this.obstacle(0,'drop')
    const before=traps.length
    enemies=[];clearWave()
    const after=traps.length
    this.advance(3.7)
    return [before,after,traps.length,hero.hp,shots.length,cleared]
  },
  backtrack(){
    this.obstacle(1,'panel')
    hero.x=panels[1].end+40
    held.add('left');this.advance(.25);held.clear()
    const back=this.advance(.67)
    return [back.hp,back.x>panels[1].end,back.ground]
  },
  panelLoot(){
    this.obstacle(1,'panel')
    enter(1)
    const e=enemies[0],panel=panels[1]
    e.spawn=0;e.x=panel.x+68
    held.add('right');this.advance(.2);held.clear()
    const jumped=e.leap&&e.y<e.floor
    contact(level.attack(200),e)
    return [jumped,hexOrbs.length,hexOrbs[0].x<panel.x,fruit.every(f=>!overPanel(panel,f.x))]
  },
  goldBubble(){
    this.move('bubble')
    boss.volley=1
    blow(boss)
    hero.x=boss.x-120
    return this.advance(.41).hp
  },
  until(phase){
    for(let i=0;i<1200&&boss?.phase!==phase;i++)step(1/120)
    if(boss?.phase!==phase)throw Error('未进入 '+phase)
    frame();return this.state
  },
  returnBall(){
    const e=enemies[0]
    started=true;e.spawn=0;e.x=hero.x+181;serve(e)
    press('attack')
    this.advance(.17)
    return [e.hp,hero.energy]
  },
  hit(n){
    const a=Object.assign(level.attack(n),{range:2000,area:true})
    strike(a);strike(a)
    return [boss.hp,hero.energy,kills]
  },
  diveAt(maxHp){
    this.move('bubble')
    boss.hp=boss.max=maxHp
    this.hit(maxHp)
    return [boss.phase,boss.hp]
  },
  power(){hero.energy=100;press('field')},
  move(name,n=1){
    this.arena()
    const b=boss
    if(name==='bubble'){
      changeSuit()
      this.advance(1.31)
    }else{
      b.index=rallies.indexOf(name);nextPlay()
    }
    b.count=n;frame()
  },
  patterns(){
    this.arena()
    const rng=Math.random
    try{
      let rests=0
      boss.chain=boss.count=2
      for(let i=0;i<100;i++){
        Math.random=()=>i/100
        finishMove()
        if(boss.phase==='rest')rests++
      }
      const counts=[]
      for(const name of ['smash','sprint'])for(const [hp,p] of [[792,0],[791,.349],[791,.35]]){
        Math.random=()=>p
        boss.hp=hp;boss.index=rallies.indexOf(name)
        nextPlay()
        counts.push(boss.count)
      }
      return [rests,counts]
    }finally{Math.random=rng}
  },
  prepareDrop(stage,index){
    reset();enter(stage);fruit=[]
    const e=enemies[index]
    enemies=[e]
    // 留 25 血，让剑斩第三段或连刺第四段击杀。保留本关生成的类型和精英标记。
    e.spawn=0;e.hp=25
    hero.x=e.x-90;hero.y=e.floor
  },
  finishDrop(roll){
    const e=enemies[0],rng=Math.random
    try{
      Math.random=()=>roll
      const move=sword()?hero.act?.skill?.type:hero.act?.type
      // 只推进真实招式和碰撞，避免角色在统计前自动拾取掉落。
      let hits=0
      for(let i=0;i<180&&e.hp>0;i++){
        const hp=e.hp
        stepSkills(1/120)
        if(e.hp<hp)hits++
      }
      if(!e.hp)contact(hero.act,e) // 重复提交最后一次碰撞
      return {move,hits,type:e.type,elite:e.elite,hp:e.hp,kills,orbs:hexOrbs.length,fruit:fruit.map(f=>f.kind)}
    }finally{Math.random=rng}
  },
  drops(roll){
    const rng=Math.random
    try{
      reset();fruit=[];Math.random=()=>roll
      for(let i=0;i<roads.length;i++){
        enter(i)
        for(const e of enemies){
          e.spawn=0
          const a=level.attack(200)
          contact(a,e);contact(a,e);contact(level.attack(200),e)
        }
      }
      return [kills,hexOrbs.length,...['heal','dice','energy'].map(k=>fruit.filter(f=>f.kind===k).length)]
    }finally{Math.random=rng}
  },
  pickAtDistance(){
    // 隔90像素击倒最后一个精英：发球不会自动拾取；清场后拾取范围内新按J一次即领取。
    started=true
    enter(1)
    hero.x=roads[1][0]+180;hero.y=roads[1][2]
    const e=enemies[0]
    enemies=[e] // 隔离拾取半径测试，避免长按期间新增拳手进入普攻范围。
    Object.assign(e,{x:hero.x+90,spawn:0})
    const rng=Math.random
    try{
      Math.random=()=>.95
      contact(level.attack(200),e)
    }finally{Math.random=rng}
    clearWave()
    // 落地且收招后，清场的下一次真实普攻按下才拾取；未进入半径仍不能领取。
    this.advance(.7)
    const idle=[hexOrbs.length,hexPaused]
    held.add('attack');press('attack')
    this.advance(.1)
    held.delete('attack')
    return [...idle,hexOrbs.length,hexPaused]
  },
  labels(){
    const original=c.fillText, out=[]
    try{
      c.fillText=function(s,...args){out.push(s);return original.call(this,s,...args)}
      frame()
      return out
    }finally{c.fillText=original}
  },
  // 两种形态下从边角和场内不同位置出发，跟着预警移动，不能被首领身体挡住。
  rainAccess(){
    const risks=[]
    for(const suited of [false,true])for(const bx of (suited?[806]:[151,207,316,432,564,709,765])){
      for(let x=48;x<=(suited?708:873);x+=30){
        if(!suited&&abs(x-bx)<98)continue
        this.arena()
        if(suited){boss.bar=2;boss.hp=boss.max=poolHP}
        boss.x=cam+bx;hero.x=cam+x;boss.chain=boss.count=1;beginMove('rain')
        const g1=boss.rain.gap
        let g2
        for(let i=0;i<410&&boss.phase==='rain';i++){
          const safe=cam+column*(boss.rain.gap+1)-hero.x
          if(boss.volley===2)g2=boss.rain.gap
          held.clear();if(abs(safe)>14)held.add(safe>0?'right':'left')
          step(1/120)
        }
        held.clear()
        if(hero.hp!==100)risks.push([bx,x,g1,g2,Math.round(hero.x-cam),hero.hp])
      }
    }
    return risks
  },
  ram(senior){
    reset(false);started=true
    if(senior){
      startBoss();boss.index=2;nextPlay()
      boss.t=.72
    }else{
      enter(3);enemies.length=1 // 在无机关的码头测冲刺去重。
      Object.assign(enemies[0],{spawn:0,dir:1,prep:.001})
    }
    const ram=senior?boss:enemies[0]
    this.power()
    // 冷面K不再减速世界，固定3秒会混入后续独立招式。只覆盖这一次真实
    // 冲刺的整个判定窗；首次命中后显式移除受击保护，严格验证 ramHit 去重。
    const single=()=>{
      const hp=hero.hp,attackChain=ram.chain
      let hit=false,rechecks=0,endedRam=false
      for(let i=0;i<360;i++){
        if(hit&&(senior?ram.phase!=='sprint'||ram.chain!==attackChain:ram.swing<=0)){endedRam=true;break}
        hero.x=ram.x;hero.y=ram.y
        if(hit){hero.inv=0;rechecks++}
        step(1/120)
        hit=hit||!!ram.ramHit
      }
      if(!hit||!endedRam||rechecks<5)throw Error('冲刺完整单次判定窗未覆盖 '+JSON.stringify({senior,hit,endedRam,rechecks,phase:ram.phase,chain:ram.chain,attackChain,t:ram.t,swing:ram.swing,ramHit:ram.ramHit}))
      return hp-hero.hp
    }
    const first=single()
    // 一个新招式必须可以正常重置自己的命中标志并且再次造成同样的单次伤害。
    hero.inv=0;hero.stun=0
    if(senior){
      if(boss.phase!=='sprint'){hero.x=boss.x-250;boss.index=2;nextPlay()}
      if(boss.ramHit||boss.phase!=='sprint')throw Error('下一次冲刺未重置攻击标志')
      boss.t=.72
    }
    else{ram.prep=.001;ram.swing=0}
    if(single()!==first)throw Error('第二次独立冲刺未正常结算')
    return first
  },
  reviveFixture(){
    this.move('bubble')
    kills=checkpoint=14
    Object.assign(hero,Adventure.stats(run,kills))
  },
  reviveSnap(){
    return {x:hero.x,kills,stage,enemies:enemies.map(e=>e.hp),hex:Hex.state(),xp:run.xp,skills:run.skillLevels,
      hp:hero.hp,max:hero.maxHp,inv:hero.inv,revives:run.revivesLeft,boons:run.boons,bar:boss?.bar,phase:boss?.phase,bossHp:boss?.hp,mode}
  },
  hexAutoClear(){
    reset();started=true;enter(0)
    const e=enemies[0]
    enemies=[e]
    Object.assign(e,{spawn:0,hp:1,stun:999,delay:999,x:hero.x+120,y:hero.y,floor:hero.y})
    Hex.attach({active:['zidongquantao'],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    this.advance(4.05)
    return {kills,enemies:enemies.length,cleared,boss:!!boss}
  },
  killPlayer(){hero.inv=0;damage(999,-1,false,boss);frame()},
  go(attack,stopAtBoss=false){
    // 整关测试按距离与预警操作，不修改生命、能量、伤害、敌人或坐标。
    const trace=this.trace??={seconds:0,loss:0,gain:0,maxGain:0,outsideGain:0,lastHP:null,lastMax:null,minHP:Infinity,by:{}}
    const sample=(outside=false)=>{
      const key=boss?'boss'+boss.bar+':'+boss.phase:'wave'+stage
      if(trace.lastHP!==null){
        const diff=hero.hp-trace.lastHP
        if(diff<0){trace.loss-=diff;trace.by[key]=(trace.by[key]||0)-diff}
        else if(diff>0){trace.gain+=diff;trace.maxGain+=Math.max(0,Math.min(diff,hero.maxHp-trace.lastMax));if(outside)trace.outsideGain+=diff}
      }
      trace.lastHP=hero.hp;trace.lastMax=hero.maxHp;trace.minHP=Math.min(trace.minHP,hero.hp)
    }
    sample(true)
    const advance6=()=>{for(let j=0;j<6;j++){step(1/120);trace.seconds+=1/120;sample()}}
    const hold=(k,value)=>{
      if(!value)held.delete(k)
      else if(!held.has(k)){held.add(k);press(k)}
    }
    for(let i=0;i<2400&&mode==='play'&&!hexPaused&&
      !(typeof Training!=='undefined'&&Training.paused())&&bossEscaped===undefined;i++){
      if(stopAtBoss&&boss||!attack&&boss?.phase==='dive'){clearInput();break}
      // 看到海克斯发球后停下等它落地，再按住普攻拾取，不绕过落地门控。
      const orb=hexOrbs.find(orb=>!orb.used)
      const e=boss||enemies.slice().sort((u,v)=>Math.abs(u.x-hero.x)-Math.abs(v.x-hero.x))[0]
      const panel=panels[stage],target=(orb||e)?.x??roads[stage][1]
      // 跳过暗板可能落在悬台上。目标在正下方时先走下悬台再靠近。
      if(!boss&&hero.ground&&(orb?orb.floor+43:e?.floor)>hero.y+120){
        const ledge=roads[stage][3].find(([,y])=>y===hero.y)
        if(ledge){
          const left=target<ledge[0]||target<ledge[0]+ledge[2]/2&&(!panel||ledge[0]<panel.x)
          hold('attack',false);hold('left',left);hold('right',!left)
          advance6()
          continue
        }
      }
      if(panel){
        const right=target>=panel.end&&hero.x>=panel.x-82&&hero.x<panel.end
        const left=target<panel.x&&hero.x<panel.end+82&&hero.x>=panel.x
        if(right||left){
          hold('attack',false);hold('left',left);hold('right',right)
          if(hero.ground)press('jump')
          advance6()
          continue
        }
      }
      if(orb){
        const dx=orb.x-hero.x,dy=orb.y-hero.y+66
        const nearY=Math.abs(dy)<84
        let dir=dx>24?1:dx< -24?-1:0
        if(!dir&&!nearY){
          if(dy>0)dir=dx<=0?-1:1
          else if(hero.ground&&Math.abs(dx)<150)press('jump')
        }
        hold('left',dir<0);hold('right',dir>0)
        if(quickPickupReady()&&pickupOrb())hold('attack',false) // require a new press after clearing, never auto-collect
        hold('attack',Math.abs(dx)<48&&nearY)
        advance6()
        continue
      }
      if(boss?.rain){
        const safe=cam+column*(boss.rain.gap+1)-hero.x
        hold('attack',false);hold('left',safe< -19);hold('right',safe>19)
        advance6()
        continue
      }
      const dx=(e?.x??roads[stage][1]+256)-hero.x
      const gap=roads[stage][1]-hero.x
      const higher=e&&e.y<hero.y-147
      const jumping=hero.ground&&(!e&&stage<3&&gap<91&&gap>0||higher&&Math.abs(dx)<145)
      const faceEnemy=e&&dx*hero.dir<0
      const run=!e||Math.abs(dx)>98||faceEnemy
      hold('right',run&&dx>0);hold('left',run&&dx<0)
      const land=boss?.phase==='smash'?1.28:boss?.phase==='sprint'?.73:0
      const until=land?(land-boss.t)/(field&&run.hero!=='lengmian-junman'?.2:1):Infinity
      if(jumping||hero.ground&&until<.24&&until>0)press('jump')
      hold('attack',!!e&&Math.abs(dx)<120&&!higher&&!faceEnemy&&(!boss||!airborne()))
      // 潜水形态攒能量，等「先潜为敬」再开大打完最后两格。
      if(held.has('attack')&&hero.energy>=100&&(boss?.bar!==2||boss.phase==='dive'))press('field')
      advance6()
    }
    frame();return this.state
  }
}
`
const instrument={...level,bundle:level.bundle.replace('Promise.all(assets)',JSON.stringify(probe).slice(1,-1)+'Promise.all(assets)')}

function parity(){
  canvas.width=1280
  canvas.height=720
  c.lineJoin=c.lineCap='round'
  buttons=[]
  status()
  controls()
  // 两关的关名、序号和暂停提示各有不同。
  c.clearRect(915,0,261,140)
  const hud=canvas.toDataURL()
  const zones=[...buttons]
  c.clearRect(0,0,1280,720)
  for(let n=0;n<16;n++)boy(155+n%4*300,173+Math.floor(n/4)*180,n)
  const poses=canvas.toDataURL()
  c.clearRect(0,0,1280,720)
  buttons=[]
  mode='pause'
  modal()
  c.clearRect(317,422,641,35)
  mode='play'
  return {hud,zones,poses,pause:canvas.toDataURL(),choices:buttons}
}
async function compareUI(browser,hasTouch){
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch})
  try{
    await page.addInitScript(()=>{if(window!==top)window.requestAnimationFrame=()=>0})
    const samples=[]
    for(const id of ['upside-down-street','gold-coast']){
      const file='output/preview/'+id+'.html'
      const url=pathToFileURL(file).href
      const hook=JSON.stringify('window.testParity='+parity+';\n').slice(1,-1)
      const source=readFileSync(file,'utf8').replace('Promise.all(assets)',()=>hook+'Promise.all(assets)')
      await page.route(url,r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:source}))
      await page.goto(url)
      await page.locator('.card').first().click()
      await page.frameLocator('iframe').locator('canvas').waitFor()
      await page.locator('.loading').waitFor({state:'detached'})
      samples.push(await page.frames()[1].evaluate(()=>window.testParity()))
    }
    for(const key of ['hud','poses','pause'])assert(samples[0][key]===samples[1][key],key)
    for(const key of ['zones','choices'])assert.deepEqual(samples[0][key],samples[1][key])
    console.log(hasTouch?'触屏':'键盘','第一关 HUD、16 帧动作、暂停和热区一致')
  }finally{await page.close()}
}

async function offlineSmoke(browser,errors){
  const file='output/preview/gold-coast.html'
  assert(readFileSync(file,'utf8')===launcher([level],true,true),'请先运行 npm run dev -- gold-coast')
  const live=await browser.newPage({viewport:{width:1280,height:720}})
  live.on('pageerror',e=>errors.push(e.message))
  try{
    await live.goto(pathToFileURL(file).href)
    await live.locator('.card').first().click()
    await live.frameLocator('iframe').locator('canvas').waitFor()
    await live.locator('.loading').waitFor({state:'detached'})
    const child=live.frames()[1]
    await child.waitForFunction(()=>level.player.x===210)
    await live.waitForTimeout(800)
    await live.screenshot({path:dir+'/court.png'})
    await live.keyboard.down('d')
    await child.waitForFunction(()=>level.player.x>=268)
    await live.keyboard.up('d')
    await live.keyboard.press('Escape')
    const x=await child.evaluate(()=>level.player.x)
    await live.screenshot({path:dir+'/pause.png'})
    assert.equal(await child.evaluate(()=>level.player.x),x)
    await live.keyboard.press('Enter')
    await live.keyboard.press('Space')
    await child.waitForFunction(()=>level.player.y<500)
    assert.equal(await child.evaluate(()=>typeof window.test),'undefined')
  }finally{await live.close()}
}

const server=createServer((req,res)=>{
  const path=req.url.split('/').at(-1)
  res.setHeader('Content-Type',path.endsWith('.js')?'text/javascript':path.endsWith('.webp')?'image/webp':'text/html')
  if(path===level.file)return res.end(instrument.bundle)
  if(path===next.file)return res.end(next.bundle)
  if(skillImages.has(path))return res.end(skillImages.get(path))
  const mini=minis.find(m=>m.file===path)
  if(mini)return res.end(mini.bundle)
  res.end(launcher([instrument,next],path==='offline.html',path==='debug.html',false,minis))
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const base='http://127.0.0.1:'+server.address().port+'/toy/sub/'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  page.setDefaultTimeout(12000)
  const errors=[]
  await offlineSmoke(browser,errors)
  // 使用真实键盘、启用音频和 rAF；没有声卡/AudioContext 的假测试不会触发此回归。
  for(const hold of [0,550,1500]){
    const soundLive=await browser.newPage({viewport:{width:1280,height:720}})
    soundLive.on('pageerror',e=>errors.push(e.message))
    try{
      await soundLive.goto(base+'offline.html')
      await soundLive.locator('.card').first().click()
      await soundLive.frameLocator('iframe').locator('canvas').waitFor()
      await soundLive.locator('.loading').waitFor({state:'detached'})
      const sf=soundLive.frames()[1]
      await sf.locator('canvas').click({position:{x:640,y:300}})
      await sf.evaluate(()=>test.prepareFieldAudio())
      await soundLive.keyboard.press('k')
      await sf.waitForFunction(()=>test.fieldAudioState().audio==='running'&&test.fieldAudioState().field>0)
      await soundLive.keyboard.down('k');if(hold)await soundLive.waitForTimeout(hold);await soundLive.keyboard.up('k')
      await sf.waitForFunction(()=>test.fieldAudioState().hp<1000)
      const landed=await sf.evaluate(()=>test.fieldAudioState())
      assert.equal(landed.mode,'play');assert.equal(landed.audio,'running')
      assert(landed.hp<=930,'K2 actually damages a target')
      if(hold===1500)assert.equal(landed.hp,900)
      assert.deepEqual(errors,[])
      assert.equal(await soundLive.getByText('关卡运行出错',{exact:true}).count(),0)
      console.log('黄金海岸真实音频 K2',hold,'ms',1000-landed.hp,'damage')
    }finally{await soundLive.close()}
  }
  // 这页不关闭 rAF：真实宿主收到升级请求后直接随机强化一项，不弹三选一。
  const live=await browser.newPage({viewport:{width:1280,height:720}})
  live.on('pageerror',e=>errors.push(e.message))
  try{
    await live.goto(base+'offline.html')
    await live.locator('.card').first().click()
    await live.frameLocator('iframe').locator('canvas').waitFor()
    await live.locator('.loading').waitFor({state:'detached'})
    const lf=live.frames()[1]
    await lf.waitForFunction(()=>!!window.test)
    // 宿主的随机强化由顶层 Math.random 决定：第一次抽到终极技，第二次抽到普攻。
    await live.evaluate(()=>{
      const rolls=[.95,.25]
      Math.random=()=>rolls.length?rolls.shift():.5
    })
    const started=await lf.evaluate(()=>test.trainingSetup(3))
    assert.equal(started.after.level,2)
    await lf.waitForFunction(()=>!Training.paused()&&Training.state().ultimate===1)
    assert.equal(await live.locator('.skill-layer').count(),0,'升级不再弹出三选一弹层')
    await live.locator('.skill-toast').waitFor({state:'visible'})
    const afterUlt=await lf.evaluate(()=>test.trainingState())
    assert.equal(afterUlt.skill.ultimate.level,1)
    assert.equal(afterUlt.skill.ultimate.duration,.4)
    const onField=await lf.evaluate(()=>test.fieldReady())
    assert.equal(onField.field,onField.expected)
    assert(Math.abs(onField.field-afterUlt.ultimateDuration)<1e-9)
    const beforeResume=await lf.evaluate(()=>test.trainingState())
    await live.waitForTimeout(350)
    const afterResume=await lf.evaluate(()=>test.trainingState())
    assert(afterResume.elapsed>beforeResume.elapsed,'随机升级后应继续正常战斗')
    const second=(await lf.evaluate(()=>test.trainingSetup(7))).before
    assert.equal(second.training,false)
    await lf.waitForFunction(()=>!Training.paused()&&Training.state().punch===1)
    assert.equal(await live.locator('.skill-layer').count(),0)
    const afterPunch=await lf.evaluate(()=>test.trainingState())
    assert.equal(afterPunch.skill.punch.level,1)
    assert.equal(afterPunch.skill.punch.damage,1.1)
    assert.equal(afterPunch.skill.punch.cooldown,.08)
    assert.equal(afterPunch.scalePunch,1.1)
    assert(Math.abs(afterPunch.cd.punch-Math.max(.3,second.cd.punch-.08))<1e-9)
    const hit=await lf.evaluate(()=>test.damageProbe())
    assert.equal(hit.dealt,hit.expected)
    assert(hit.dealt>hit.base)
    await live.reload()
    await live.getByText(/继续 · 黄金海岸俱乐部/).click()
    await live.frameLocator('iframe').locator('canvas').waitFor()
    await live.locator('.loading').waitFor({state:'detached'})
    const reloaded=live.frames()[1]
    await reloaded.waitForFunction(()=>!!window.test)
    const resumed=await reloaded.evaluate(()=>test.trainingState())
    assert.equal(resumed.training,false)
    assert.deepEqual(resumed.levels,{jab:0,punch:1,kick:0,step:0,ultimate:1})
    assert.equal(resumed.skill.punch.damage,1.1)
    assert.equal(resumed.skill.ultimate.duration,.4)
    assert.equal(resumed.scalePunch,1.1)
    console.log('黄金海岸升级自动随机生效、不弹层、刷新续玩通过')
  }finally{await live.close()}
  if(compareFirst)for(const touch of [false,true])await compareUI(browser,touch)
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  await page.addInitScript(()=>{
    if(window!==top){
      const realRAF=window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame=fn=>document.getElementById('board')?realRAF(fn):0
      let seed=51
      Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
    }else{
      // 让平台在每次测试中提供相同的海克斯选项。
      let seed=519
      Math.random=()=>((seed=seed*16807%2147483647)/2147483647)
      window.wins=[]
      window.restartReports=[]
      addEventListener('message',e=>{
        if(e.data?.type==='win'&&Number.isSafeInteger(e.data.kills)&&typeof e.data.bossEscaped==='boolean')window.wins.push(e.data)
        if(e.data?.type==='restart'&&e.source===document.querySelector('iframe')?.contentWindow)window.restartReports.push({time:Date.now()})
      })
    }
  })
  const child=()=>page.frames()[1]
  const screen=name=>page.screenshot({path:dir+'/'+name+'.png'})
  const run=(fn,arg)=>child().evaluate(fn,arg)
  const tick=t=>run(t=>test.advance(t),t)
  async function waitForGame(){
    await page.frameLocator('iframe').locator('canvas').waitFor()
    await page.locator('.loading').waitFor({state:'detached'})
    await child().waitForFunction(()=>!!window.test&&document.querySelector('canvas')?.width>=1280,null,{polling:30})
  }
  async function start(url,index=0){
    await page.goto(url)
    const card=page.locator('.card').nth(index)
    if(!url.endsWith('debug.html')&&(index===1||index===2)){
      // The public build now locks these two roles; preserve four-role
      // cross-stage coverage through the supported existing-save path.
      assert(await card.isDisabled())
      await page.evaluate(i=>{
        const hero=Object.keys(Adventure.roster)[i]
        localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(Adventure.begin(hero,'gold-coast')))
      },index)
      await page.reload()
      await page.getByText('继续 · 黄金海岸俱乐部',{exact:true}).click()
    }else{
      assert(await card.isEnabled())
      await card.click()
    }
    await waitForGame()
  }
  async function takeCard(){
    const full=await run(()=>Hex.activeCount()===Hex.MAX_ACTIVE)
    const offer=page.locator('.hex-layer:not(.hex-locking):not(.hex-closing) .hex-grid:not(.hex-swap) .hex-choice').first()
    let selected,removed
    try{
      await offer.waitFor()
      selected=await offer.getAttribute('data-hex-id')
      assert(selected)
      await offer.click()
      if(full){
        const swap=page.locator('.hex-layer:not(.hex-locking):not(.hex-closing) .hex-swap .hex-choice').first()
        await swap.waitFor()
        removed=await swap.getAttribute('data-hex-id')
        assert(removed)
        await swap.click()
      }
      await page.locator('.hex-layer').waitFor({state:'detached'})
      await child().waitForFunction(()=>!test.state.choosing,null,{polling:25})
      const after=await run(()=>Hex.state())
      assert.equal(after.pending,null)
      assert(after.active.includes(selected),'selected card applied to actual scene')
      if(removed)assert(!after.active.includes(removed),'replaced card no longer applied')
    }catch(error){
      console.error('takeCard diagnostics',JSON.stringify({selected,removed,full,
        frame:await run(()=>({state:test.state,hex:Hex.state()})).catch(e=>String(e)),
        host:await page.evaluate(()=>({layers:[...document.querySelectorAll('.hex-layer')].map(el=>({className:el.className,text:el.innerText,buttons:[...el.querySelectorAll('button')].map(b=>({id:b.dataset.hexId,disabled:b.disabled}))})),
          storage:JSON.parse(localStorage.getItem('junman.v1:'+location.pathname))})).catch(e=>String(e))}))
      await screen('take-card-failure').catch(()=>{})
      throw error
    }
  }
  await start(base+'debug.html')
  await tick(1.12);await screen('touch')
  assert.deepEqual(await run(()=>test.returnBall()),[34,10]) // 70 HP minus the same 36 reflected damage
  await start(base+'debug.html')
  await tick(.85)
  await page.keyboard.press('j')
  assert.equal((await tick(.28)).energy,0)
  await page.keyboard.down('d');assert((await tick(.3)).x>260);await page.keyboard.up('d')
  await page.keyboard.press('Space');assert((await tick(.2)).y<500)
  await page.keyboard.press('Escape')
  const paused=await tick(0)
  assert.equal(paused.mode,'pause');assert.deepEqual(await tick(1),paused)
  await page.keyboard.press('Enter')
  assert.equal((await tick(0)).mode,'play')
  assert.deepEqual(await run(()=>test.resetHexCombat()),[0,false,0,0,0])
  assert.deepEqual(await run(()=>test.hit(1500)),[1320,0,0])
  for(const [dt,file] of [[.32,'boss'],[2,'ready'],[.26,'volley']]){
    const s=await tick(dt)
    if(file==='volley')assert.equal(s.shotCount,1)
    await screen(file)
  }
  await run(()=>test.until('smash'))
  await tick(.27);await screen('smash')
  assert.equal((await tick(.35)).phase,'smash')
  await screen('smash2')
  // 空中不回能，每次命中只记一次，换装时不继承伤害。
  assert.deepEqual(await run(()=>test.hit(1500)),[1320,0,0])
  await tick(.39);await screen('shuttle')
  const smash2=await tick(.98)
  assert.equal(smash2.phase,'smash');assert.equal(smash2.chain,2)
  assert(smash2.bx>4400)
  await screen('smash-return')
  await run(()=>test.until('rally'))
  const secondHP=1452,diveHP=Math.floor(secondHP*2/10)
  assert.deepEqual(await run(()=>test.hit(10)),[1310,5,0])
  assert.deepEqual(await run(()=>test.hit(1500)),[secondHP,15,0])
  assert.deepEqual(await run(()=>test.hit(1500)),[secondHP,15,0])
  assert.equal((await tick(.4)).phase,'reveal');await screen('reveal')
  assert.equal((await tick(1.1)).phase,'bubble')
  const active=await tick(1.64)
  assert.equal(active.bubbles,3);assert.equal(active.hpBoss,secondHP);await screen('bubbles')
  assert.deepEqual(await run(n=>test.hit(n),secondHP-diveHP-1),[diveHP+1,25,0])
  assert.equal((await tick(0)).phase,'bubble')
  assert(!(await run(()=>test.labels())).includes('他要逃跑！快阻止他'))
  assert.deepEqual(await run(()=>test.hit(1)),[diveHP,30,0])
  const warning=await tick(.4)
  assert.equal(warning.phase,'dive');assert.equal(warning.maxBoss,secondHP);assert.equal(warning.shotCount,0)
  const callout=await run(()=>test.labels())
  assert(callout.includes('他要逃跑！快阻止他')&&callout.includes('先潜为敬！'))
  assert(callout.includes(diveHP+' / '+secondHP))
  await screen('escape-warning')
  await page.keyboard.press('p')
  const timer=await tick(0)
  assert.equal(timer.mode,'pause');assert.deepEqual(await tick(5),timer)
  await page.keyboard.press('p')
  await run(()=>test.power())
  assert.equal((await tick(0)).energy,0)
  // 经过 140 点时倒计时已经开始，不能再次触发或重置。
  assert.deepEqual(await run(n=>test.hit(n),diveHP-140),[140,0,0])
  assert.equal((await tick(0)).t,warning.t)
  assert.deepEqual(await run(()=>test.hit(139)),[1,0,0])
  const aim=await tick(2.65)
  assert(aim.field>3&&aim.t>3.04&&aim.t<3.06)
  await screen('dive')
  assert.equal((await tick(.52)).bossEscaped,undefined)
  const escaped=await tick(.28)
  assert.equal(escaped.bossEscaped,true)
  assert.equal(escaped.kills,0)
  assert.deepEqual(await run(()=>test.hit(1500)),[1,0,0])
  await screen('jump')
  await tick(.33);await screen('entry')
  await tick(.55);await screen('escaped')
  // 超额伤害停在最后两格，最后几帧仍能击杀，重叠或重复攻击不重复计数。
  await run(()=>test.arena())
  await tick(1.6)
  await run(()=>test.hit(1500))
  await tick(1.5)
  assert.deepEqual(await run(()=>test.hit(1500)),[diveHP,20,0])
  await tick(.4);await screen('gate')
  assert.equal((await tick(3.15)).phase,'dive')
  assert.deepEqual(await run(n=>test.hit(n),diveHP),[0,30,1])
  assert.equal((await tick(.3)).bossEscaped,false)
  assert.deepEqual(await run(()=>test.hit(99)),[0,30,1])
  // 改变当前血条上限，跨线后仍须保留十格中的两格。
  assert.deepEqual(await run(()=>test.diveAt(1500)),['dive',300])
  console.log('金满贯二阶段',secondHP,'血，剩',diveHP+1,'继续战斗，剩',diveHP,'触发潜逃，跨线保留两格通过')
  // 扣杀、折返冲刺按整组抽一次喘气，跨过六成血线后可打第三段。
  assert.deepEqual(await run(()=>test.rainAccess()),[])
  assert.deepEqual(await run(()=>test.patterns()),[50,[2,3,2,2,3,2]])
  await run(()=>test.move('sprint',2))
  const out=await tick(.9)
  assert.equal(out.chain,1);await screen('sprint')
  const back=await tick(.65)
  assert.equal(back.phase,'sprint');assert.equal(back.chain,2);assert(back.bx<out.bx)
  await screen('sprint-return')
  const finish=await tick(1.2)
  assert(finish.bx>out.bx&&['rest','rally'].includes(finish.phase))
  // 同一波金币全中只扣一次，两波空隙都能靠正常移动到达。
  await run(()=>test.move('rain'))
  const forecast=await tick(.25)
  assert.equal(forecast.gap,3);assert.equal(forecast.shotCount,24)
  await screen('rain-warning')
  assert.equal((await tick(.75)).hp,100);await screen('money-rain')
  const rain2=await tick(1.65)
  assert.equal(rain2.gap,5);assert.equal(rain2.hp,80);assert.equal(rain2.shotCount,24)
  await screen('money-rain2')
  assert.equal((await tick(.63)).hp,60)
  await run(()=>test.move('rain'))
  for(const wait of [1.16,1.21]){
    await page.keyboard.down('d');await tick(.49);await page.keyboard.up('d')
    assert.equal((await tick(wait)).hp,100)
  }
  await run(()=>test.move('fan'))
  await tick(.38);await screen('spin-wind')
  assert.equal((await tick(.77)).shotCount,1);await screen('spin-out')
  const spin=await tick(1.07)
  assert.equal(spin.hp,82);assert.equal(spin.shotCount,1);await screen('spin-back')
  assert.equal((await tick(.82)).shotCount,0)
  // 用普通攻击戳破泡泡，只有金色的反弹伤害为英雄回能。
  await run(()=>test.move('bubble'))
  await page.keyboard.down('d');await tick(.83);await page.keyboard.up('d')
  await page.keyboard.down('j');await tick(.4);await screen('bubble-counter')
  const refund=await tick(.55)
  await page.keyboard.up('j')
  assert.deepEqual([refund.hp,refund.hpBoss,refund.energy],[100,secondHP-26,10])
  await run(()=>test.move('bubble'))
  assert.equal((await tick(1.9)).bubbles,3)
  assert.equal((await tick(.76)).hp,86);await screen('bubbles2')
  // 强制跳过喘气，气泡不应遗留在下一轮金雨的绿色空隙里。
  const immediate=await run(()=>{
    const rng=Math.random
    try{
      Math.random=()=>.5
      return test.until('rain')
    }finally{Math.random=rng}
  })
  assert.equal(immediate.bubbles,0);assert.equal(immediate.shotCount,24)
  const pool=await tick(1.04)
  assert.equal(pool.maxBoss,secondHP);assert.equal(pool.shotCount,24)
  await screen('dive-money')
  assert.deepEqual(await run(n=>test.hit(n),secondHP),[diveHP,10,0])
  assert.equal((await tick(.1)).shotCount,0)
  console.log('扣杀、折返、喘气概率、两波金币、回旋钞、泡泡反击和潜逃边界通过')
  assert.equal(await run(()=>test.ram(true)),21)
  assert.equal(await run(()=>test.ram(false)),15)
  await run(()=>test.move('volley'))
  assert.equal((await tick(1.73)).hp,85)
  await run(()=>test.move('smash'))
  assert.equal((await tick(1.39)).hp,74)
  assert.equal(await run(()=>test.goldBubble()),82)
  // 两招均由贴身选招触发，不指定招式直接扣血。原地吃满两拍时经过正常受击保护。
  assert.equal((await run(()=>test.closeFight())).phase,'sweep')
  assert.equal((await tick(.49)).hp,100);await screen('sweep-wind')
  assert.equal((await tick(.04)).hp,80);await screen('sweep-hit')
  await run(()=>test.closeFight())
  await tick(.28);await page.keyboard.press('Space')
  assert.equal((await tick(.31)).hp,100)
  assert.equal((await run(()=>test.closeFight(true))).phase,'doubleTap')
  assert.equal((await tick(.49)).hp,100)
  assert.equal((await tick(.04)).hp,80)
  const follow=await tick(1.13)
  assert.equal(follow.chain,2);assert.equal(follow.hp,80)
  assert.equal((await tick(.09)).hp,60);await screen('double-tap')
  await run(()=>test.closeFight(true))
  await page.keyboard.down('a');await tick(.45);await page.keyboard.up('a')
  assert.equal((await tick(1.4)).hp,100)
  for(const n of [0,1,2]){
    assert.deepEqual(await run(i=>test.obstacle(i,'panel'),n),[false,false,false])
    if(!n)await screen('panel')
    await page.keyboard.down('d');await tick(.14)
    assert.equal(await run(()=>test.panelGone()),false)
    const fall=await tick(.09)
    assert.equal(await run(()=>test.panelGone()),true)
    assert(!fall.ground)
    await page.keyboard.up('d')
    if(!n)await screen('panel-gone')
    const back=await tick(.65)
    assert.equal(back.hp,88);assert(back.ground&&back.x<fall.x)
    assert.equal(await run(()=>test.panelGone()),true)
    await run(i=>test.obstacle(i,'panel'),n)
    await page.keyboard.down('d');await page.keyboard.press('Space')
    await tick(.24);assert.equal(await run(()=>test.panelGone()),true)
    const landed=await tick(.78)
    await page.keyboard.up('d')
    assert.deepEqual([landed.stage,landed.ground,landed.hp],[n,true,100])
    assert(landed.x>fall.x+148)
  }
  assert.deepEqual(await run(()=>test.backtrack()),[88,true,true])
  assert.deepEqual(await run(()=>test.panelLoot()),[true,1,true,true])
  assert.deepEqual(await run(()=>test.clearedTraps()),[1,0,0,100,0,true])
  for(const [n,kind] of [[0,'drop'],[1,'spike'],[2,'drop'],[2,'spike']]){
    await run(([i,k])=>test.obstacle(i,k),[n,kind])
    const spike=kind==='spike'
    assert.equal((await tick(spike?.44:.89)).hp,100)
    await page.keyboard.press('p')
    const paused=await tick(0)
    assert.equal(paused.mode,'pause');assert.deepEqual(await tick(2),paused)
    await page.keyboard.press('p')
    if(!spike)await screen('shuttle-'+n)
    assert.equal((await tick(.22)).hp,spike?90:88)
    if(spike)await screen('spikes-'+n)
    assert.equal((await tick(1.3)).hp,spike?90:88)
    await run(([i,k])=>test.obstacle(i,k),[n,kind])
    await page.keyboard.down('d');await tick(.37);await page.keyboard.up('d')
    assert.equal((await tick(1.1)).hp,100)
  }
  console.log('近战 0.5 秒前摇、二连击、闪避、地刺、落球、路中暗板和落坑返回通过')
  await start(base+'debug.html',3)
  await run(()=>{test.arena();test.killPlayer()})
  assert.equal((await tick(0)).mode,'lost')
  await page.keyboard.press('Enter')
  const retry=await tick(0)
  assert.equal(retry.phase,'intro');assert.equal(retry.hp,100);assert.equal(retry.energy,0)
  assert.equal(retry.bossEscaped,undefined)
  assert.equal(await page.evaluate(()=>localStorage.getItem('junman.v1:'+location.pathname)),null)
  for(const [width,height] of [[844,390],[390,844]]){
    await page.setViewportSize({width,height})
    await start(base+'debug.html')
    await tick(.85)
    const r=await page.frameLocator('iframe').locator('canvas').boundingBox()
    const xy=(x,y)=>({x:r.x+r.width*(width>height?x/1280:1-y/720),y:r.y+r.height*(width>height?y/720:x/1280)})
    const tap=(x,y)=>page.touchscreen.tap(xy(x,y).x,xy(x,y).y)
    await tap(1225,622);assert((await tick(.2)).y<500)
    await tap(1100,610);assert.equal((await tick(.04)).act,'hit')
    await screen(width>height?'landscape':'portrait')
    await tap(1220,55);assert.equal((await tick(.2)).mode,'pause')
    await tap(775,526);assert.equal((await tick(0)).mode,'play')
    await tap(1220,55);await tap(496,526)
    assert.equal((await tick(.85)).started,false)
    // 被系统取消的蓄力触点不应在松开时踢出。
    const cdp=await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[xy(1086,496)]})
    assert((await tick(.1)).charge>0)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
    await cdp.detach()
    const cancel=await tick(.05)
    assert.equal(cancel.charge,0)
    assert.equal(cancel.act,undefined)
  }
  await page.setViewportSize({width:1280,height:720})
  console.log('键盘、横竖屏触控、暂停、重试、回球、命中去重和最后一击边界通过')
  await start(base+'debug.html')
  await tick(.85)
  await run(()=>test.prepareJunmanSlam())
  await page.keyboard.press('u')
  assert.equal((await tick(.045)).act,'punch')
  await tick(.12)
  assert(await run(()=>test.slamReady()))
  await page.keyboard.down('i')
  assert(await run(()=>test.slamPressed()))
  await page.keyboard.up('i')
  assert.equal((await tick(.03)).act,'air')
  await start(base+'debug.html')
  await tick(.85)
  await page.keyboard.down('i')
  assert((await tick(.2)).charge>0)
  await page.keyboard.press('u')
  await page.keyboard.up('i')
  assert.equal((await tick(.035)).act,'blast')
  await start(base+'debug.html')
  await tick(.85)
  await page.keyboard.press('o')
  assert.equal((await tick(.035)).act,'step')
  await run(()=>test.arena())
  const struck=await tick(3.55)
  assert(struck.hp<100)
  await page.keyboard.press('f')
  assert.equal((await tick(.05)).act,'upper')
  await start(base+'debug.html',3)
  await tick(.85)
  await page.keyboard.press('h')
  assert(await run(()=>test.state.book))
  await page.keyboard.press('h')
  await page.keyboard.press('u')
  assert.equal((await tick(.06)).act,'thrust')
  await tick(.78)
  await page.keyboard.down('i')
  assert((await tick(.09)).charge>0)
  await page.keyboard.press('o')
  await page.keyboard.up('i')
  assert.equal((await tick(.03)).act,'flash')
  await run(()=>test.arena())
  await tick(1.55)
  await run(()=>test.power())
  assert.equal((await tick(.08)).act,'dragon')
  await tick(1.45)
  await start(base+'debug.html',3)
  await tick(.95)
  await run(()=>test.power())
  const boost=await tick(1.25)
  assert.deepEqual(await run(()=>test.returnBall()),[boost.enemies[0][3]-36,0])
  console.log('上勾拳接下砸、蓄力冲击拳、顺身、回牙、麦给试装、连刺、穿身斩和大招通过')
  const saves=await page.evaluate(()=>{
    const r=Adventure.begin('qiao-bu-re','gold-coast'),list=[{id:r.stage},{id:'after-coast'}]
    const report={hp:100,kills:14,bossEscaped:true}
    const won=Adventure.clear(r,report,15)
    const next=Adventure.keepHex(won,null,list)
    const again=Adventure.clear(next,{...report,bossEscaped:false},15)
    const done=Adventure.keepHex(again,null,list)
    const resumed=Adventure.resume(done,[...list,{id:'easter-egg'}])
    return [Adventure.valid(r,list),Adventure.clear(r,{...report,bossEscaped:'true'},15),
      Adventure.clear(won,report,15),Adventure.valid({...r,bossEscaped:{'after-coast':true}},list),
      Adventure.valid({...won,bossEscaped:{'gold-coast':1}},list),Adventure.valid(won,list),
      Adventure.valid(done,list),Adventure.clear(next,{hp:100,kills:1},15).bossEscaped,
      resumed.stage,resumed.bossEscaped]
  })
  assert.deepEqual(saves,[true,null,null,false,false,true,true,{'gold-coast':true},
    'easter-egg',{'gold-coast':true,'after-coast':false}])
  // 普通模板 level.win()、横版 send() 都能记录结果。模板重复上报不会覆盖第一次。
  await start(base+'contract.html')
  await run(()=>{level.win({bossEscaped:false});level.win({bossEscaped:true})})
  await page.locator('.hex-skip').click()
  await page.frameLocator('iframe').getByText(/矿虫/).waitFor()
  assert.deepEqual(await run(()=>level.run.bossEscaped),{'gold-coast':false})
  assert.equal(await page.evaluate(()=>wins.length),1)
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
  // 用真实的宿主和选卡界面重开，保留入口值，连同之前关卡的结局一起校验。
  async function enterSaved(){
    await page.reload()
    await page.getByText('继续 · 黄金海岸俱乐部',{exact:true}).click()
    await waitForGame()
  }
  async function fixture(name,active=[],revivesLeft=5){
    await page.goto(base+name+'.html')
    await page.evaluate(({cards,revivesLeft})=>{
      const s=Adventure.begin('lengmian-junman','gold-coast')
      Object.assign(s,{xp:80,hp:67,revivesLeft,completed:['before-coast'],bossEscaped:{'before-coast':true}})
      s.skillBase=Adventure.stats(s).level
      Object.assign(s.hex,{active:cards,kept:['meat'],luck:2,dice:2})
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(s))
    },{cards:active,revivesLeft})
    await enterSaved()
    await tick(.85)
  }
  async function checkEntry(dice){
    const expected={active:[],kept:['meat'],pending:null,luck:2,dice,stacks:{}}
    const saved=await save()
    assert.deepEqual(saved.hex,expected)
    assert.deepEqual(saved.bossEscaped,{'before-coast':true})
    assert.deepEqual([saved.hp,saved.xp,saved.pending],[67,80,false])
    const state=await run(()=>[level.run.hex,Hex.state(),level.run.bossEscaped,level.run.xp,level.player.hp,
      level.player.maxHp,level.player.energy,test.state.stage,test.state.kills,test.state.choosing])
    assert.deepEqual(state,[expected,expected,saved.bossEscaped,80,67,130,0,0,0,false])
  }
  async function restart(click){
    const old=child()
    const before=await page.evaluate(()=>restartReports.length)
    const diagnostic=async()=>({
      host:await page.evaluate(()=>({
        viewport:[innerWidth,innerHeight],focus:document.activeElement?.tagName,
        frameInert:document.querySelector('iframe')?.inert,framePointer:document.querySelector('iframe')?.style.pointerEvents,
        overlays:[...document.querySelectorAll('.hex-layer,.loading')].map(e=>e.className),
        reports:restartReports.length
      })).catch(e=>String(e)),
      oldDetached:old.isDetached(),
      scene:await old.evaluate(()=>test.state).catch(e=>String(e))
    })
    try{
      await Promise.all([page.waitForEvent('framedetached',frame=>frame===old),click()])
      await waitForGame()
      assert(old.isDetached())
      assert.notEqual(child(),old)
      assert.equal(await page.evaluate(()=>restartReports.length),before+1,'one restart from the active game iframe')
    }catch(error){
      console.error('restart diagnostics',JSON.stringify(await diagnostic()))
      await screen('restart-failure').catch(()=>{})
      throw error
    }
  }
  async function clickPauseRestart(){
    // A fixed top-page pixel (496,526) assumes an exact 1280×720 iframe,
    // ignores letterboxing and bypasses Playwright’s hit-target checks.
    // Use the real canvas box; game.js maps portrait through a 90° rotation.
    const canvas=page.frameLocator('iframe').locator('canvas')
    await page.locator('.hex-layer').waitFor({state:'detached'})
    await page.waitForFunction(()=>{
      const f=document.querySelector('iframe')
      return f&&!f.inert&&f.style.pointerEvents!=='none'
    },null,{polling:25})
    const box=await canvas.boundingBox()
    assert(box,'visible pause canvas')
    const rotated=box.height>box.width
    const position={x:box.width*(rotated?1-526/720:496/1280),
      y:box.height*(rotated?496/1280:526/720)}
    const before=await run(({x,y})=>{
      const r=document.querySelector('canvas').getBoundingClientRect()
      return test.inputAt(r.x+x,r.y+y)
    },position)
    const top=await page.evaluate(({x,y})=>({target:document.elementFromPoint(x,y)?.tagName,
      focus:document.activeElement?.tagName,viewport:[innerWidth,innerHeight]}),
      {x:box.x+position.x,y:box.y+position.y})
    console.log('暂停菜单重试实际坐标',JSON.stringify({box,position,before,top}))
    assert.deepEqual([before.key,before.mode,before.playable,before.hexPaused,before.training,top.target],
      ['reset','pause',true,false,false,'IFRAME'])
    await screen('restart-before')
    await canvas.click({position})
  }
  await fixture('restart')
  assert.equal((await run(()=>test.go(true))).choosing,true)
  await page.locator('.hex-reroll').click()
  await page.locator('.hex-reroll').filter({hasText:'剩 1）'}).waitFor()
  await takeCard()
  assert.equal((await save()).hex.active.length,1)
  // Regression: a non-16:9 viewport letterboxes the scene, so the old raw
  // top-page pixel (496,526) must not be used for the pause-menu click.
  await page.setViewportSize({width:1040,height:720})
  await page.keyboard.press('Escape')
  assert.equal((await tick(0)).mode,'pause')
  await restart(clickPauseRestart)
  await checkEntry(1)
  await page.setViewportSize({width:1280,height:720})
  await enterSaved()
  await checkEntry(1)
  await tick(.85)
  // 同一个接口也能清掉已经写入存档、还没选定的三张候选。
  assert.equal((await run(()=>test.go(true))).choosing,true)
  await page.locator('.hex-choice').first().waitFor()
  assert.equal((await save()).hex.pending.offer.length,3)
  await restart(()=>run(()=>level.restart()))
  await checkEntry(1)
  assert.equal(await page.locator('.hex-layer').count(),0)
  await fixture('loss',['fist'])
  await run(()=>test.killPlayer())
  assert.equal((await tick(0)).mode,'lost')
  await restart(()=>page.keyboard.press('Enter'))
  await checkEntry(2)
  await enterSaved()
  await checkEntry(2)
  // 不带“外卖送到”时差 90 像素够不到发球。有拾取增益且已满四张时，清场新按普攻后弹出替换。
  assert.deepEqual(await run(()=>test.pickAtDistance()),[1,false,1,false])
  const four=['delivery','skin','saver','battery']
  await fixture('replace',four)
  assert.deepEqual(await run(()=>test.pickAtDistance()),[1,false,0,true])
  const fresh=await page.locator('.hex-choice').first().getAttribute('data-hex-id')
  await page.locator('.hex-choice').first().click()
  await page.locator('.hex-swap').waitFor()
  assert.equal((await save()).hex.pending.pick,fresh)
  await page.reload()
  await page.locator('.hex-swap .hex-choice').nth(2).click()
  await child().waitForFunction(()=>!test.state.choosing,null,{polling:25})
  const replaced={active:[four[0],four[1],fresh,four[3]],kept:['meat'],pending:null,luck:2,dice:2,stacks:{}}
  assert.deepEqual(await run(()=>Hex.state()),replaced)
  assert.deepEqual((await save()).hex,replaced)
  // 临时卡满格后，仍然要对每个敌人分别判定一次。检查公共概率在边界的两侧。
  for(const [roll,counts] of [[.119,[14,14,4,4,5]],[.12,[14,14,4,4,0]],[.159,[14,14,4,4,0]],
      [.16,[14,4,4,4,0]],[.2,[14,4,4,0,0]]])
    assert.deepEqual(await run(p=>test.drops(p),roll),counts)
  console.log('整关重开、临时卡清理、入口存档、掉落边界、拾取增益和满格换卡通过')
  async function earnRevive(real=false){
    await page.keyboard.press('g')
    let mini
    for(let i=0;i<100&&!mini;i++){
      mini=page.frames().find(f=>f!==page.mainFrame()&&f!==child())
      if(!mini)await page.waitForTimeout(50)
    }
    assert(mini,'黄金海岸复活小游戏未打开')
    await mini.waitForFunction(()=>window.miniGame&&document.getElementById('start'),null,{polling:25,timeout:8000})
    // The normal sandbox clock is disabled for deterministic combat; the
    // mini-game uses its own native rAF in real mode (see init-script gate).
    if(real)await mini.evaluate(()=>miniGame.debug.setSeed(303))
    await mini.locator('#start').click()
    if(real){
      for(let layer=1;layer<=3;layer++){
        await mini.waitForFunction(n=>miniGame.debug.snapshot().layer===n,layer,{polling:25,timeout:10000})
        const path=await mini.evaluate(()=>RollBlocks.solvePath(miniGame.debug.snapshot().level))
        for(const [i,dir] of path.entries()){
          await mini.locator('#dir-'+dir).click()
          if(i+1<path.length)await mini.waitForFunction(n=>miniGame.debug.snapshot().moves===n,i+1,{polling:25,timeout:10000})
        }
      }
    }else await mini.evaluate(()=>window.miniGame.win())
    await page.getByRole('button',{name:/体魄/}).click()
    await child().waitForFunction(()=>test.reviveSnap().mode==='play',null,{polling:25,timeout:8000})
  }
  // Inject only the fatal hit and checkpoint in combat. Boss case uses
  // actual mini-game solution moves and consumes the final remaining revive.
  for(const duel of [false,true]){
    const left=duel?1:5
    await fixture('revive-'+duel,['fist'],left)
    if(duel)await run(()=>test.reviveFixture())
    const before=await run(()=>test.reviveSnap())
    await run(()=>test.killPlayer())
    assert.equal((await tick(0)).mode,'lost')
    await earnRevive(duel)
    const after=await run(()=>test.reviveSnap())
    assert.deepEqual([after.kills,after.stage,after.hex,after.xp,after.skills],[before.kills,before.stage,before.hex,before.xp,before.skills])
    assert.equal(after.hp,after.max)
    assert.equal(after.inv,2)
    assert.equal(after.revives,left-1)
    assert.deepEqual(after.boons,['life'])
    if(duel)assert.deepEqual([after.bar,after.phase,after.bossHp],[1,'intro',1320])
    else assert.deepEqual([after.x,after.enemies],[before.x,before.enemies])
    assert.equal((await save()).revivesLeft,left-1)
    assert.equal((await save()).xp,before.xp)
    if(duel){
      await run(()=>test.killPlayer())
      assert.deepEqual(await run(()=>[test.state.mode,canRevive()]),['lost',false])
      const deadLabels=await run(()=>test.labels())
      assert(deadLabels.includes('重试本关'))
      assert(!deadLabels.some(s=>String(s).includes('玩小游戏变强')))
      await page.keyboard.press('g')
      assert.equal(page.frames().length,2)
      assert.equal((await tick(0)).mode,'lost')
      await restart(()=>page.keyboard.press('Enter'))
      const retry=await run(()=>test.reviveSnap())
      assert.deepEqual([retry.kills,retry.stage,retry.bar,retry.revives,retry.xp],[0,0,undefined,0,before.xp])
      assert.deepEqual(retry.hex.active,[])
    }
  }
  console.log('黄金海岸普通战斗原地满血复活、二阶段死亡重开首领第一形态、最后一次真实小游戏与零次数整关重试通过')
  await start(base+'debug.html')
  const gate=await run(()=>test.pickupGate())
  assert.deepEqual(gate.air,{landed:false,hold:0,paused:false})
  assert(gate.landed.landed&&gate.landed.hold>.02&&gate.landed.hold<gate.holdTime&&!gate.landed.paused,
    JSON.stringify(gate))
  assert.equal(gate.released,0)
  assert(gate.beforeLeave>.2)
  assert.deepEqual(gate.left,{hold:0,paused:false})
  assert(gate.beforePause>.15)
  assert.equal(gate.paused,true)
  assert.equal(gate.afterResume,0)
  assert.deepEqual(gate.fighting,{hold:0,attacked:true,combat:false},'普攻范围内有敌人时按住普攻照常出招')
  assert.equal(gate.idle,false)
  console.log('发球落地后才累计长按，松手、离开范围和暂停都会清零通过')
  const pickStates=await run(()=>test.pickupStates())
  assert(pickStates.steady>.15,JSON.stringify(pickStates))
  assert.deepEqual(pickStates.jumpState,{ground:false,pickup:false})
  assert.equal(pickStates.jumpHold,0)
  assert.equal(pickStates.releaseNow,0)
  assert(pickStates.reheld>0&&pickStates.reheld<.05,JSON.stringify(pickStates))
  assert(pickStates.beforePause>1.35)
  assert.deepEqual(pickStates.pauseNow,{hold:0,mode:'pause',held:0})
  assert(pickStates.resumed>0&&pickStates.resumed<.05,JSON.stringify(pickStates))
  assert.equal(pickStates.stunned,false)
  assert.deepEqual(pickStates.charging,{charge:true,pickup:false})
  assert.deepEqual(pickStates.dashing,{act:'step',pickup:false})
  assert.equal(pickStates.cleared,0)
  console.log('跳跃、受击、蓄力、冲锋、松手同帧重按与暂停 1.4 秒都会立即清空拾取进度通过')
  const legacyNearOrb=await run(()=>test.legacyNearOrb())
  assert.deepEqual(legacyNearOrb,{inside:true,outside:true,stunned:true,deliveryOutside:true},
    '旧关卡缺少 side.nearOrb 时应回退到默认拾取半径并保持状态门控')
  console.log('旧关卡缺少 nearOrb 适配器时按固定 56 / 92 回退、不随外卖送到扩大且不阻断状态门控通过')
  await start(base+'debug.html',0)
  const fifthNoCard=await run(()=>test.pickupCase({combo:4,chain:1,enemyX:150}))
  assert(!fifthNoCard.pickupBefore&&fifthNoCard.act==='hit',JSON.stringify(fifthNoCard))
  assert.equal(fifthNoCard.advance,46,JSON.stringify(fifthNoCard))
  const beyondBase=await run(()=>test.pickupCase({combo:4,chain:1,enemyX:205}))
  assert(beyondBase.pickupBefore&&beyondBase.act===null,JSON.stringify(beyondBase))
  const reachHit=await run(()=>test.pickupCase({combo:4,chain:1,enemyX:200,hex:['cold-reach']}))
  assert(Math.abs(reachHit.range-173.6)<1e-9&&!reachHit.pickupBefore&&reachHit.act==='hit',JSON.stringify(reachHit))
  const reachMiss=await run(()=>test.pickupCase({combo:4,chain:1,enemyX:222,hex:['cold-reach']}))
  assert(reachMiss.pickupBefore&&reachMiss.act===null,JSON.stringify(reachMiss))
  const upperMiss=await run(()=>test.pickupCase({combo:4,chain:1,enemyX:100,enemyY:-200,hex:['cold-reach']}))
  assert(upperMiss.pickupBefore,JSON.stringify(upperMiss))
  const upperHit=await run(()=>test.pickupCase({combo:4,chain:1,enemyX:100,enemyY:-120,hex:['cold-reach']}))
  assert(!upperHit.pickupBefore&&upperHit.act==='hit',JSON.stringify(upperHit))
  console.log('冷面俊男按实际普攻段数、前冲位移、拳风加成与上下层高度判定通过')
  await start(base+'debug.html',3)
  const bladeBaseHit=await run(()=>test.pickupCase({enemyX:148}))
  assert(bladeBaseHit.range===151&&!bladeBaseHit.pickupBefore&&bladeBaseHit.act==='jab',JSON.stringify(bladeBaseHit))
  assert(Math.abs(bladeBaseHit.advance-94*.218*.77)<1e-9,JSON.stringify(bladeBaseHit))
  const bladeAdvanceHit=await run(()=>test.pickupCase({enemyX:165}))
  assert(bladeAdvanceHit.range===151&&!bladeAdvanceHit.pickupBefore&&bladeAdvanceHit.act==='jab',JSON.stringify(bladeAdvanceHit))
  const bladeBaseMiss=await run(()=>test.pickupCase({enemyX:168}))
  assert(bladeBaseMiss.pickupBefore&&bladeBaseMiss.act===null,JSON.stringify(bladeBaseMiss))
  const bladeReachHit=await run(()=>test.pickupCase({cards:['jReach'],taps:2,enemyX:225}))
  assert(bladeReachHit.range===195&&!bladeReachHit.pickupBefore&&bladeReachHit.act==='jab',JSON.stringify(bladeReachHit))
  const bladeReachMiss=await run(()=>test.pickupCase({cards:['jReach'],taps:2,enemyX:240}))
  assert(bladeReachMiss.pickupBefore&&bladeReachMiss.act===null,JSON.stringify(bladeReachMiss))
  console.log('麦给按三段剑斩、前冲位移与长袖善舞真实范围判定，超过固定 175 的敌人仍优先出招通过')
  await start(base+'debug.html')
  assert.deepEqual(await run(()=>test.hexAutoClear()),{kills:1,enemies:0,cleared:true,boss:false},
    '海克斯特效击杀最后一只小怪也要进入清场状态')
  console.log('自动拳套击杀最后一只小怪后正常清场通过')
  // 同为 type 0 的拳手只有第三段是精英。0.18 高于普通发球概率、低于骰子概率。
  const targets=[[0,1,0,false],[1,0,2,true],[2,0,0,true],[2,3,2,true],[3,0,2,true],[3,1,0,false]]
  for(let hero=0;hero<4;hero++){
    await start(base+'debug.html',hero)
    await tick(.85)
    for(const key of hero===3?['j','u']:['j']){
      const move=hero!==3?'hit':key==='j'?'jab':'thrust'
      for(const [stage,index,type,elite] of targets)for(const roll of [.18,.95]){
        await run(([n,i])=>test.prepareDrop(n,i),[stage,index])
        await page.keyboard.down(key)
        const result=await run(p=>test.finishDrop(p),roll)
        await page.keyboard.up(key)
        const fruit=elite?(roll===.18?['heal','dice']:['heal']):[]
        assert.deepEqual(result,{move,hits:key==='u'?4:3,type,elite,hp:0,kills:1,orbs:elite?1:0,fruit},
          JSON.stringify({hero,key,stage:stage+1,index,roll,result}))
      }
      console.log('掉落验证',hero,move,'四名精英、两名普通拳手、骰子和重复命中通过')
    }
  }
  const nextState=()=>run(()=>[level.run.bossEscaped['gold-coast'],level.run.xp,
    Object.isFrozen(level.run.bossEscaped),level.player.energy,level.run.completed,level.run.hero])
  // 真正的宿主与下一关页面。两条路径走同一个结算入口，离线内嵌和 Toy 子目录都验证。
  // 独立第四关集成 fixture 仅模拟标准入关基础经验/生命，无已得卡、增益或额外技能。
  // Lv1 仍覆盖可进入、技能、伤害、死亡重试、拾取与Boss机制，不假定零成长可过第四关。
  const standard=reference(JSON.parse(readFileSync('levels/gold-coast/level.json','utf8')).difficulty.entryXp)
  for(const attack of [true,false])for(let index=0;index<4;index++){
    const name=attack?'kill':'escape'
    const url=index===0&&attack?'offline.html':name+index+'.html'
    await start(base+url,index)
    await page.evaluate(({entryXp,hp,level})=>{
      const key='junman.v1:'+location.pathname,run=JSON.parse(localStorage.getItem(key))
      Object.assign(run,{xp:entryXp,hp,skillBase:level})
      localStorage.setItem(key,JSON.stringify(run))
    },standard)
    await page.reload()
    await page.getByRole('button',{name:/^继续 · /}).click()
    await waitForGame()
    assert.deepEqual(await run(()=>[level.run.xp,level.player.hp]),[standard.entryXp,standard.hp])
    await tick(.85)
    if(attack)await screen('hero-'+index)
    const retry=!attack&&index===0
    let picked=0
    async function play(){
      let result=await run(([k,stop])=>test.go(k,stop),[attack,retry])
      for(;;){
        if(result.training){
          // 升级自动随机强化一项，没有弹层；等宿主回传 skill-apply 后继续自动通关。
          assert.equal(await page.locator('.skill-layer').count(),0,'升级不再弹窗')
          await child().waitForFunction(()=>!Training.paused(),null,{polling:25})
          result=await run(([k,stop])=>test.go(k,stop),[attack,retry])
          continue
        }
        if(result.choosing){
          assert(++picked<=14,'每个小怪最多掉落一个发球')
          await takeCard()
          result=await run(([k,stop])=>test.go(k,stop),[attack,retry])
          continue
        }
        return result
      }
    }
    let result=await play()
    assert(picked>0)
    if(retry){
      assert.equal(result.kills,14)
      const before=await run(()=>Hex.state())
      assert(before.active.length>0)
      await run(()=>test.killPlayer())
      await earnRevive()
      const checkpoint=await tick(0)
      assert.equal(checkpoint.kills,14)
      assert.equal(checkpoint.phase,'intro')
      assert.equal(checkpoint.level,1+Math.floor((standard.entryXp+140)/40))
      assert.equal(checkpoint.hp,await run(()=>level.player.maxHp))
      assert.equal(checkpoint.energy,0)
      assert.deepEqual(await run(()=>Hex.state()),before)
      assert.deepEqual((await save()).hex,before)
      result=await run(()=>test.go(false))
      while(result.training){
        assert.equal(await page.locator('.skill-layer').count(),0,'升级不再弹窗')
        await child().waitForFunction(()=>!Training.paused(),null,{polling:25})
        result=await run(()=>test.go(false))
      }
    }
    if(!attack&&result.phase==='dive')result=await tick(3.82)
    console.log(name,index,result.phase,result.kills,'HP',result.hp,'TELEMETRY',JSON.stringify(await run(()=>test.trace)))
    assert.equal(result.bossEscaped,!attack,JSON.stringify(result))
    assert.equal(result.kills,attack?15:14)
    if(attack||index===0){
      await tick(.96)
      await page.locator('.hex-toast-wrap').waitFor({state:'detached'})
      if(attack)await screen('end-'+index)
      if(index===0)await screen(attack?'victory':'escape-result')
    }
    await tick(2.5)
    await page.getByText(/通关成功/).waitFor()
    const pending=await save()
    assert.equal(pending.pending,true)
    assert.equal(pending.hp,result.hp)
    assert.deepEqual(pending.bossEscaped,{'gold-coast':!attack})
    assert.equal(pending.xp,standard.entryXp+(attack?150:140))
    assert.equal(await page.evaluate(()=>wins.length),1)
    await page.reload()
    await page.locator('.hex-skip').waitFor()
    const restored=await save()
    assert.equal(restored.pending,true)
    assert.deepEqual(restored.bossEscaped,pending.bossEscaped)
    assert.equal(restored.xp,pending.xp)
    await page.locator('.hex-skip').click()
    await page.frameLocator('iframe').getByText(/矿虫/).waitFor()
    const expected=[!attack,standard.entryXp+(attack?150:140),true,0,['gold-coast'],pending.hero]
    assert.deepEqual(await nextState(),expected)
    await page.reload()
    await page.getByText(/继续 · 回声矿井/).click()
    await page.frameLocator('iframe').getByText(/矿虫/).waitFor()
    assert.deepEqual(await nextState(),expected)
    assert.equal((await save()).stage,'after-coast')
  }
  await page.reload()
  await page.getByText('新冒险',{exact:true}).click()
  await page.getByText('重新选人',{exact:true}).click()
  await page.locator('.card').first().click()
  await waitForGame()
  assert.equal((await save()).bossEscaped,undefined)
  assert.equal(await run(()=>level.run.bossEscaped),undefined)
  assert.deepEqual(errors,[])
  console.log('gold-coast OK')
}finally{await browser.close();server.close()}
