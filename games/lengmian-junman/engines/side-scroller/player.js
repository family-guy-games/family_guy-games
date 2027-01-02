function hexFieldActive(){return field>0||!!(sword()&&(blade?.sword.boost>0||blade?.move?.type==='dragon'))}
function walk(){return +held.has('right')-held.has('left')}
function action(type,pose,time,travel,range,damage,lift=0,area=false){
  const p=hero
  p.junmanUpperReady=run.hero==='lengmian-junman'&&type==='punch'
  const tune=Hex.cast(p,type,{inField:field>0,ground:!!p.ground})
  p.act={type,pose,time,left:time,travel:travel*(tune.travelScale||1),range:range*Hex.rangeScale(type),damage,lift,area,slot:Combat.skillSlot(type),hit:new Set(),hexChainBonus:tune.chainBonus||0}
  if(tune.immuneBonus)p.inv=Math.max(p.inv||0,.25+tune.immuneBonus)
  if(type==='hit')sfx('swing',damage>=22?1.15:1.65,.55)
  else if(type==='upper'||type==='step')sfx('dash',1.4)
  else sfx('swing',type==='kick'?.78:1.03)
}
function attack(){
  const p=hero
  if(walk())p.dir=walk()
  if(sword())return bladeInput('jab')
  const n=p.chain>0?p.combo:0
  p.combo=(n+1)%5;p.chain=.62
  action('hit',[8,9,10,9,10][n],n===4?.32:.19,n===4?46:22,n===4?155:122,kit.jab.damage[n],n===4?280:0)
  p.chain+=p.act.hexChainBonus;p.act.combo=n;p.act.last=n===4;p.act.heavy=false
}
// 站在已落地的海克斯发球旁按住普攻是长按拾取：期间不出招，到确认时间才拾起。
// 走动中或普攻范围内还有活着的敌人时以战斗为先，路过发球、贴身打怪都不会被禁止攻击。
function clearHexHold(){
  if(typeof hexOrbs==='undefined')return
  for(const orb of hexOrbs)orb.hold=0
}
function basicProfile(p){
  if(sword()&&blade){
    const info=blade.normalInfo()
    return {range:info.reach,rear:info.rear===128?128:0,dir:blade.aimDir(),advance:info.advance}
  }
  const hit=p.chain>0?p.combo:0
  const last=hit===4,travel=last?46:22
  const range=(last?155:122)*(typeof Hex!=='undefined'?Hex.rangeScale('hit'):1)
  return {range,rear:0,dir:p.dir,advance:travel,backLoss:travel*.13}
}
function basicHits(p,basic,e,reach=0,rear=32){
  if(!e||!(e.hp>0)||e.spawn>0)return false
  const d=(e.x-p.x)*basic.dir
  const back=Math.max(0,(basic.rear||rear)-(basic.backLoss||0))
  if(d>basic.range+reach+(basic.advance||0)||d<-back)return false
  return e.y>=p.y-161&&e.y-e.h<=p.y+8
}
function foeInReach(p){
  const basic=basicProfile(p)
  if(side.foeInReach)return side.foeInReach(p,basic)
  return Boolean(boss&&basicHits(p,basic,boss))||
    (typeof enemies!=='undefined'&&enemies.some(e=>basicHits(p,basic,e)))
}
function canPickupOrb(p){
  if(mode!=='play'||hexPaused||Training.paused())return false
  if(deck?.book)return false
  if(!p.ground||p.vy!==0||p.stun>0||p.act||p.charge||p.fieldCharge||walk())return false
  return !(sword()&&(blade?.move||blade?.charge))
}
// 旧关卡分支的预览会混用最新引擎，可能没有 side.nearOrb：沿用它原本固定的发球位置判定，
// 不随「外卖送到」等拾取加成变化，保证和旧关卡自己的拾取循环一致。
function defaultNearOrb(orb,p){
  return Math.abs(orb.x-p.x)<56&&Math.abs(orb.y-p.y+66)<92
}
function pickupOrb(){
  if(typeof hexOrbs==='undefined')return null
  const p=hero
  const near=typeof side.nearOrb==='function'?side.nearOrb:defaultNearOrb
  if(!canPickupOrb(p)||foeInReach(p))return null
  for(const orb of hexOrbs){
    if(orb.used||orb.y<orb.floor)continue
    if(near(orb,p))return orb
  }
  return null
}
// Quick pickup only in a fully cleared district, never during a boss or
// special interaction. A fresh press opens one nearby orb; a held attack
// crossing the clear boundary cannot silently open the reward picker.
function quickPickupReady(){
  return !boss&&cleared&&!enemies.length&&(side.quickPickupAllowed?.()??true)
}
function quickPickupOrb(){return quickPickupReady()?pickupOrb():null}
function pickupFeedback(){
  const orb=pickupOrb()
  if(!orb)return null
  return Hex.pickupUi(orb,quickPickupReady())
}
// A dead foe may have been knocked beyond its small platform; land the
// orb on a real surface in its current district so the gate is never a trap.
function safeHexOrb(e,road,x=e.x){
  const [a,b,y,ledges]=road
  x=Math.max(a+38,Math.min(b-38,x))
  const same=ledges.find(([left,top,w])=>Math.abs(top-e.floor)<1&&x>=left+10&&x<=left+w-10)
  const floor=(same?same[1]:y)-43
  return {x,y:Math.min(e.y-e.h*.55,floor-8),vy:-250,floor,phase:e.x*.013,hold:0}
}
function blockHexExit(p,edge,orbs){
  const attempt=p.x>=edge
  if(!Hex.exitGate(orbs,attempt)||!attempt)return false
  p.x=edge
  return true
}
function finishCharge(punch){
  if(sword()){blade.release();syncBlade();return}
  const p=hero,q=p.charge
  p.charge=0;p.cd.kick=cooldown.kick
  const spec=punch?kit.scroll.blast:kit.scroll.kick
  const damage=spec.base+Math.round(q*spec.bonus)
  if(punch){
    p.cd.punch=cooldown.punch
    action('blast',13,.34,62,spec.range+q*spec.extra,damage,400,true)
    p.act.charged=true
    p.act.full=q>=.9;p.act.heavy=true
    if(run.hero==='lengmian-junman')Object.assign(p.act,{junmanImpact:'blast',junmanCharge:q})
    label(p.x,p.y-150,'蓄力冲击拳！',yellow)
  }else{
    action('kick',12,.34,spec.travel+spec.extra*q,123,damage,310)
    p.act.charged=q>=.35
    p.act.full=q>=.9;p.act.heavy=true
    if(run.hero==='lengmian-junman')Object.assign(p.act,{junmanImpact:q>=.9?'kick':'release',junmanCharge:q})
  }
}
function press(k){
  if(mode!=='play'||hexPaused||Training.paused())return
  const p=hero
  if(k==='field'&&(field?run.hero!=='lengmian-junman'||p.fieldBurstUsed:p.energy<100))return
  started=true
  if(side.feed?.(k))return
  if(k==='attack'){
    const orb=quickPickupOrb()
    if(orb){
      if(Hex.open()){orb.used=true;hexOrbs=hexOrbs.filter(o=>!o.used);hexPaused=true;clearInput()}
      return
    }
    if(pickupOrb())return
    clearHexHold()
  }
  if(sword())engaged=true
  if(sword())return bladeInput(({attack:'jab',back:'lasso'})[k]||k)
  if(k==='back'&&Hex.canTooth(p,teeth)){
    p.toothFollowup=!teeth
    p.toothAgain=0
    if(teeth){
      p.x=teeth.x;p.y=teeth.y;p.dir=teeth.dir;p.stun=0;p.inv=.45
      p.charge=0;p.vy=-440;p.ground=false;teeth=null
    }
    action('upper',...kit.scroll.tooth);label(p.x,p.y-140,'回牙！',yellow)
    return
  }
  if(k==='attack')recoverAttack(p)
  if(p.stun>0||p.fieldCharge)return
  if(k==='field'&&field&&run.hero==='lengmian-junman'){
    if(walk())p.dir=walk()
    p.fieldBurstUsed=true;cancelCharge();p.act=null
    p.fieldCharge=JunmanImpact.beginFieldCharge(p.x,p.dir)
    label(p.x,p.y-165,'聚力爆拳！',yellow,33);sfx('charge',1.1,.40);return
  }
  if(p.charge){
    if(k==='punch'&&!p.cd.punch)finishCharge(true)
    return
  }
  if(k==='field'){
    sfx('boom',.72);sfx('spark',.78)
    if(!Combat.ultimate(p))return
    field=Combat.ultimateDuration(p,kit.ultimate.duration);p.fieldBurstUsed=false;shake=8
    Hex.cast(p,'field',{inField:true})
    Hex.fieldStart(p)
    label(p.x,p.y-235,'动漫力场！',yellow,37)
    return
  }
  if(k==='kick'&&!p.cd.kick){
    const cold=run.hero==='lengmian-junman',upper=p.act?.type==='punch'
    if(cold&&!p.ground&&(upper||!p.act&&p.junmanUpperReady)){
      const target=enemies.find(e=>JunmanImpact.upperTarget(e)&&Math.abs(e.x-p.x)<=kit.scroll.air[3]*Hex.rangeScale('air')+35&&(upper?p.act.hit.has(e):true))
      if(target){junmanSlam(target);return}
      // Buffer fast U+I only through the initial U strike. Even a missed U
      // must follow with a visible empty slam rather than swallowing I.
      if(upper&&!p.act.hit.size&&p.act.time-p.act.left<.12){p.act.slamQueued=true;return}
      junmanSlam(null);return
    }
    if(upper){
      p.cd.kick=cooldown.kick;p.vy=230
      action('air',...kit.scroll.air);if(cold)p.act.junmanImpact='air';label(p.x,p.y-130,'凌空飞踢',yellow)
      return
    }
  }
  // A held basic attack must not lock out skills or platform jumps.
  if(p.act?.type==='hit'){
    if(k==='jump'&&p.jumps<2||k==='punch'&&!p.cd.punch||k==='kick'&&p.ground&&!p.cd.kick||k==='step'&&p.steps)p.act=null
  }
  if(p.act&&!(k==='punch'&&p.act.type==='upper'))return
  if(k==='jump'&&p.jumps<2&&p.y>162){
    sfx('swing',1.9,.6)
    p.vy=-850;p.jumps++;p.ground=false
    burst(p.x,p.y-5,'#fff',19)
  }
  if(k==='attack')attack()
  if(k==='punch'&&!p.cd.punch){
    p.cd.punch=cooldown.punch
    p.vy=run.hero==='lengmian-junman'?-630:-515;p.ground=false;p.jumps=max(1,p.jumps)
    action('punch',...kit.scroll.punch)
    if(run.hero==='lengmian-junman')p.act.junmanImpact='upper'
  }
  if(k==='kick'&&!p.cd.kick&&p.ground)p.charge=.001
  if(k==='step'&&p.steps>0){
    if(walk())p.dir=walk()
    p.steps--;p.cd.step=cooldown.step;p.inv=.25
    action('step',...kit.scroll.step)
    if(Hex.has('canying'))p.afterimage=1.5
  }
}
function revive(){
  clearInput()
  // Levels with a boss arena can restart the whole encounter instead of resuming
  // at the exact spot where the hero fell. Other levels keep the shared revive.
  const restarted=side.revive?.()
  if(!restarted)Combat.revive(hero,kills)
  if(run.hero==='lengmian-junman'){
    JunmanImpact.cancelPending(boss?[...enemies,boss]:enemies)
    if(hero.act?.junmanImpact||hero.act?.junmanFieldBurst)hero.act=null
    hero.fieldBurstUsed=true;field=0
  }
  Object.assign(hero,{stun:0,knock:0,vy:0,inv:2,junmanLanding:false})
  cooldown=Combat.cooldown(hero)
  mode='play'
  syncSound()
  frame()
}
function damage(d,dir,fall=false,source=null,kind='melee'){
  const p=hero
  if(debug?.invincible||!fall&&(p.inv>0||mode!=='play'))return false
  let saved=false
  if(!fall){
    d=Hex.taken(d,kind)
    if(sword())d=blade.defend(d)
    const hurt=Hex.hurt(p,d,{inField:hexFieldActive(),kind})
    d=hurt.damage
    saved=hurt.saved
    if(hurt.crown)hexDamage(hexNearest(),hurt.crown,'荆棘 ×'+hurt.crown,'#ff9fb0')
    if(hurt.absorbed)label(p.x,p.y-150,'护盾 -'+hurt.absorbed,'#9fe8ff',24)
  }
  sfx('hit',.68)
  p.toothAgain=0
  p.canRestart=!fall&&d>0
  if(!fall&&kit.counter==='tooth')teeth={x:p.x,y:p.y,dir:-dir,life:Hex.toothWindow(2)}
  p.hp=max(0,p.hp-d);p.inv=1.12;p.stun=.24;p.knock=dir*420
  if(saved){
    p.hp=max(1,p.hp);p.inv=1.6
    label(p.x,p.y-176,'不屈！',yellow,32)
  }
  cancelFieldCharge();p.junmanLanding=false;p.vy=-230;p.ground=false;p.act=null;p.charge=p.chain=0
  if(sword()){
    engaged=true
    blade.interrupt()
    syncBlade()
    if(blade.provoke(fall?null:source))label(p.x,p.y-172,'发怒！F 捆绑',yellow)
  }
  shake=8;label(p.x,p.y-122,'−'+d,'#ff6971');burst(p.x,p.y-66,'#ff5335')
  if(!p.hp){mode='lost';syncSound()}
  return true
}
function connect(a,target){
  const before=hero.energy
  if(a.skill){
    if(a.type==='dragon'&&(target.x-hero.x)*a.skill.dir< -a.rear)return false
    if(a.target&&target!==a.target)return false
    // 同一类型在不同路段可以有不同身份。只有旧关卡未标注时才按类型推断。
    target.elite??=target===boss||[2,4,8,9].includes(target.type)
    if(!blade.connect(a.skill,target))return false
    a.damage=a.skill.attack.damage
    a.amount=a.skill.attack.amount
  }else if(!Combat.hit(hero,a,target,field))return false
  if(before<100&&hero.energy===100){
    sfx('spark')
    label(hero.x,hero.y-184,sword()?kit.ultimate.name:'力场就绪！',yellow)
  }
  return true
}
function defeated(){
  const p=hero
  const ev=Hex.kill(p,{inField:hexFieldActive()})
  if(ev.fieldPlus)field+=ev.fieldPlus
  if(ev.heal)label(p.x,p.y-158,'+'+ev.heal,mint,24)
  if(ev.bloom)label(p.x,p.y-224,'百花齐放 · 盛放！',yellow,32)
  if(Combat.reward(p,++kills))label(p.x,p.y-198,'升级！Lv.'+p.level,mint)
  Combat.sync(p,kills)
}
// Kills caused by hex effects still need the level's drop rolls.
function dropAfterHexKill(e){
  if(!e||e.hexRolled)return
  if(typeof maybeDropLoot==='function')maybeDropLoot(e)
  if(typeof maybeDropHex==='function')maybeDropHex(e)
  else e.hexRolled=true
}
function hexNearest(){
  const list=(typeof enemies!=='undefined'&&Array.isArray(enemies)?enemies:[]).filter(e=>e.hp>0)
  if(typeof boss!=='undefined'&&boss&&boss.hp>0)list.push(boss)
  return list.sort((a,b)=>Math.abs(a.x-hero.x)-Math.abs(b.x-hero.x))[0]||null
}
function hexDamage(target,amount,text,color='#fff'){
  if(!target||target.hp<=0||!(amount>0))return
  if(target===boss){target.hp=Math.max(1,target.hp-amount);return}
  target.hp=max(0,target.hp-amount)
  label(target.x,target.y-(target.h||110)*.6-20,text||String(amount),color,26)
  if(target.hp<=0){
    defeated();burst(target.x,target.y-56,'#ff7359',80)
    dropAfterHexKill(target)
    if(Array.isArray(enemies))enemies=enemies.filter(e=>e.hp>0)
  }
}
function hexStunAll(t){
  if(!(t>0))return
  shake=max(shake,12)
  burst(p.x,p.y-70,'#ffe047',150)
  if(typeof enemies!=='undefined'&&Array.isArray(enemies))
    for(const e of enemies)if(e.hp>0&&e!==boss)e.stun=max(e.stun||0,t)
  label(p.x,p.y-206,'全场硬直 '+t+'s',yellow,28)
}
function hexAuto(){
  const target=hexNearest()
  if(!target)return
  const p=hero
  label(p.x,p.y-176,'自动拳套！',mint,24)
  const a={type:'auto',pose:8,time:.2,left:.2,travel:0,range:9999,rear:9999,area:true,
    damage:14,lift:0,slot:null,hit:new Set(),dir:sign(target.x-p.x),heavy:true}
  if(target===boss){
    if(typeof hitBoss==='function')hitBoss(a)
    return
  }
  if(!connect(a,target))return
  let amount=Combat.damage(14,p.attack,0,1)
  amount=Hex.damage(p,amount,{type:'auto',target,heavy:true,inField:field>0})
  target.hp=max(0,target.hp-amount)
  target.flash=.12
  label(target.x,target.y-(target.h||110)*.6-26,'自动 '+amount,mint,24)
  const ev=Hex.hit(p,{type:'auto',target,heavy:true,inField:field>0,amount})
  if(ev.signature)side.hexSignature?.(ev.signature,target,a)
  if(ev.stunTarget&&target!==boss)target.stun=max(target.stun||0,ev.stunTarget)
  if(ev.stunAll)hexStunAll(ev.stunAll)
  Combat.sync(p,kills)
  if(target.hp<=0){
    defeated();burst(target.x,target.y-56,'#ff7359',80)
    dropAfterHexKill(target)
    if(Array.isArray(enemies))enemies=enemies.filter(e=>e.hp>0)
  }else target.stun=max(target.stun||0,.2)
}
function hexStep(dt){
  if(typeof Hex==='undefined')return
  const p=hero
  const hx=Hex.tick(p,dt,{inField:hexFieldActive(),canField:!hexFieldActive()&&p.energy>=100,
    standing:!!(p.ground&&!p.move&&!p.act&&!p.charge&&!p.stun&&!(held.has('attack')&&!sword()))})
  if(hx.openField&&!field&&p.energy>=100&&Combat.ultimate(p)){
    field=Combat.ultimateDuration(p,kit.ultimate.duration);p.fieldBurstUsed=false;shake=8
    Hex.cast(p,'field',{inField:true})
    Hex.fieldStart(p)
    label(p.x,p.y-230,'自动力场！',yellow,30)
  }
  if(hx.auto)hexAuto()
  if(hx.pops)for(const text of hx.pops)label(p.x,p.y-192,text,mint,24)
  if(hx.stunAll)hexStunAll(hx.stunAll)
  if(p.hexFieldPlus){field+=p.hexFieldPlus;p.hexFieldPlus=0}
  if(hx.echoes.length){
    const dead=new Set()
    const live=typeof enemies!=='undefined'&&Array.isArray(enemies)?enemies:null
    for(const echo of hx.echoes){
      const t=echo.target
      if(!t||(live&&!live.includes(t)))continue
      if(t.hp<=0&&t!==boss){
        if(dead.has(t))continue
        dead.add(t);burst(t.x,t.y-56,'#ff7359',80)
        dropAfterHexKill(t)
      }
      else if(t&&t.hp>0)label(t.x,t.y-(t.h||110)*.6-24,(echo.name||'残影')+' '+echo.amount,mint,22)
    }
    if(dead.size){
      for(let i=0;i<dead.size;i++)defeated()
      if(Array.isArray(enemies))enemies=enemies.filter(e=>e.hp>0)
    }
  }
}

// Adapt the arena's upward z axis to scrolling y. Targets retain their identity
// across projectiles, multi-hit thrusts and boss health bars.
const sword=()=>kit.style==='blade'
let blade,bladeView,deck,engaged
const canEquip=()=>preview&&sword()&&!engaged&&mode==='play'&&!boss
function deckKey(e){
  if(!deck?.book&&!(e.code==='KeyH'&&canEquip()))return false
  e.preventDefault()
  if(!e.repeat)deck.book?deck.bookKey(e.code):deck.toggleBook()
  frame()
  return true
}
function resetTooth(){
  teeth=null
  hero.toothAgain=0
  hero.toothFollowup=false
}
function resetSkills(){
  resetTooth()
  if(!sword())return
  if(!deck){
    engaged=false
    deck=createBladeDeck(canEquip,clearInput,()=>blade)
  }
  const p=hero
  const me={dx:0,
    get z(){return side.floor()-p.y},set z(v){p.y=side.floor()-v},
    get vz(){return -p.vy},set vz(v){p.vy=-v;if(v)p.ground=false},
    get immune(){return p.inv},set immune(v){p.inv=v}
  }
  for(const k of ['x','dir','stun','jumps'])Object.defineProperty(me,k,{get:()=>p[k],set:v=>p[k]=v})
  const targets=()=>boss?[boss,...(side.adds?.()||[])]:enemies
  const level={player:p,attack:(damage,skill)=>({damage,hit:new Set(),skill}),ultimate:()=>Combat.ultimate(p),
    hit(a,e,blocked){
      if(!Combat.hit(p,a,e,field||blocked))return false
      // Resolve damage before the shared on-kill effects, just like level.hit.
      a.amount=Combat.damage(a.damage,p.attack,e===boss?e.defense:0,Combat.skillScale(p,a.skill))
      const type=a.type||a.skill?.type||''
      const hint={power:a.power,index:a.index,count:a.count}
      a.amount=Hex.damage(p,a.amount,{type,target:e,inField:!!field||!!blocked,heavy:a.damage>=22,last:!!a.last,full:!!a.full,combo:a.combo,...hint})
      e.hp=max(0,e.hp-a.amount)
      const ev=Hex.hit(p,{type,target:e,inField:!!field||!!blocked,heavy:a.damage>=22,amount:a.amount,last:!!a.last,full:!!a.full,combo:a.combo,bossEcho:e===boss,...hint})
      Combat.sync(p,kills)
      if(ev.signature)side.hexSignature?.(ev.signature,e,a)
      if(ev.detonate)label(e.x,e.y-180,'万牙归宗 '+ev.detonate,yellow,30)
      if(ev.stunTarget&&e!==boss)e.stun=max(e.stun||0,ev.stunTarget)
      if(ev.stunAll)hexStunAll(ev.stunAll)
      return true
    }}
  const contact=a=>strike(sideAction(a))
  blade=Skills.realtime({
    level,me,has:deck.has,axis:walk,held:k=>held.has(k==='jab'?'attack':k),
    pickupBlocking:()=>!!pickupOrb(),
    get foes(){return targets()},get boss(){return boss},
    killConfirmed:e=>side.killConfirmed?.(e)??(e!==boss||(e.bar?e.bar===2&&e.phase==='dive':e.rage===true)),
    deferKill:(e,reward)=>side.deferKill?.(e,reward),
    eligible:e=>e!==boss||(!side.air()&&!['reveal','defeated'].includes(e.phase)),
    alive:()=>targets().filter(e=>e.hp>0),floor:0,width:side.width,
    jumpSpeed:850,walkSpeed:()=>Hex.speed(p.haste?460:365),
    lift(){},contact,hit:(e,a)=>contact(a),
    stagger(e,t){e.prep=e.push=e.vy=0;e.stun=t},
    pull(e,u){
      if(e===boss)return
      e.y+=(p.y-e.y)*u
      if(u===1&&e.floor!==undefined)e.floor=side.floor()
    },
    colors:{mint,gold:yellow,cream:white},
    events:{
      phase(event,a){
        if(event==='start'&&a.type==='dragon')label(p.x,p.y-175,kit.ultimate.name,yellow,36)
      },
      pop:(x,y,t,col)=>label(x,p.y-166,t,col),
      sound:hz=>sfx(hz>600?'swing':'dash',1.2),
      quake:n=>shake=max(shake,n),
      ripple:(x,y,col,r)=>burst(x,p.y-46,col,r),
      burst:(x,y,col)=>burst(x,p.y-75,col,66),
      effect:(kind,x,y,color,end,data)=>fx.push({kind,x,y:y+side.floor(),color,age:0,end,...data})
    }
  })
  bladeView=createBladeView({ctx,art,me,skills:blade,deck,
    get floor(){return side.floor()},get grounded(){return p.ground},get camera(){return cam},get time(){return clock},
    get boss(){return boss},get started(){return started}
  })
  blade.clearLinks()
  syncBlade()
}
function sideAction(a){
  const pose={thrust:11,draw:a.cut?12:8,dragon:a.landed?12:3,flash:a.released?13:8,lasso:11}
  return {skill:a,type:a.type,pose:a.pose??pose[a.type],time:a.life,left:a.life-a.t,
    range:a.type==='lasso'?Infinity:a.reach,rear:blade.rearReach(a,0),area:a.type==='draw'||a.type==='lasso',
    target:a.target,charged:a.type==='draw'&&a.power>=.35,damage:a.attack?.damage||0,hit:a.attack?.hit}
}
function syncBlade(){
  hero.act=blade.move?sideAction(blade.move):null
  hero.charge=blade.charge?max(.001,blade.charge.time/blade.charge.duration):0
  hero.edge=Number(blade.chargedSword)
  hero.steps=blade.steps
  hero.combo=blade.combo
  hero.move=blade.running
}
function bladeInput(key){
  if(key==='jump'&&hero.y<=162)return
  blade.press(key)
  syncBlade()
}
function stepBlade(dt){
  if(hero.stun)hero.x+=hero.knock*dt
  blade.tick(dt)
  syncBlade()
  if(hero.act?.type==='flash'&&clock-(ghosts.at(-1)?.t||0)>.032)
    ghosts.push({x:hero.x,y:hero.y,t:clock,pose:hero.act.pose,dir:hero.dir})
}
function junmanSlam(target){
  const p=hero
  p.cd.kick=cooldown.kick;p.vy=target?230:520;if(target)p.dir=sign(target.x-p.x||p.dir)
  action('air',...kit.scroll.air)
  Object.assign(p.act,{junmanImpact:'slam',junmanTarget:target});p.junmanLanding=true
  label(p.x,p.y-130,'下砸！',yellow)
}
function junmanHeroLand(p){
  JunmanImpact.heroLanded(p,()=>{JunmanImpact.queueSlam(fx,p.x,p.y-5,false);shake=max(shake,7)})
}
function cancelFieldCharge(){
  if(hero?.fieldCharge){JunmanImpact.releasePull(hero.fieldCharge);hero.fieldCharge=null}
}
function releaseFieldCharge(){
  const p=hero,c=p.fieldCharge
  if(!c)return false
  if(p.stun||mode!=='play'||hexPaused||Training.paused()){cancelFieldCharge();return false}
  const power=JunmanImpact.fieldPower(c.time);p.dir=c.dir
  cancelFieldCharge()
  const edge=p.dir>0?cam+1280-52:cam+52
  action('fieldblast',13,.42,0,Math.max(0,(edge-p.x)*p.dir),power.damage)
  Object.assign(p.act,JunmanImpact.fieldSpec(p.x,p.dir,edge),{fieldStun:power.stun,fieldPower:power.power,fieldFull:power.power===1});p.act.range=p.act.reach
  label(p.x,p.y-165,'爆拳！',yellow,36);sfx('heavy',.8)
  return true
}
function stepFieldCharge(dt){
  const p=hero,c=p.fieldCharge
  if(!c)return false
  if(p.stun||mode!=='play'){cancelFieldCharge();return false}
  c.time=Math.min(JunmanImpact.FIELD_CHARGE,c.time+dt*(Hex.fieldChargeSpeed?.()||1))
  if(!boss&&p.ground)JunmanImpact.gather(c,enemies,p.x,c.dir,dt,false,
    e=>fieldPullEligible(e,p), (e,x)=>fieldEdge(e,{fieldEdge:x}),
    e=>{e.prep=e.swing=0;e.delay=Math.max(e.delay||0,.24);e.stun=Math.max(e.stun||0,.20);if(e.lovePhase){e.lovePhase='rest';e.loveTime=e.rest;e.rushFrom=null}})
  if(c.time>=JunmanImpact.FIELD_CHARGE){releaseFieldCharge();return false}
  return true
}
function cancelCharge(){
  cancelFieldCharge()
  if(sword()&&blade)blade.charge=null
  if(hero){hero.charge=0;hero.junmanUpperReady=false;if(hero.act)delete hero.act.slamQueued}
}
function stunSurvivor(a,e){
  if(a.type!=='dragon'||e.hp<=0)return
  e.prep=e.push=e.vy=0
  e.stun=kit.ultimate.stun
}
function bladeStatus(){
  if(!sword())return
  const s=blade.sword
  const hint=blade.anger?'F 牛仔捆绑':s.ou?'U 回身追刺':s.ui?'I 借势拔刀':hero.charge?'O 穿身斩':hero.edge?'剑心 +'+(deck.has('edge')?8:kit.edge):''
  if(hint)text(hint,190,159,20,yellow,5)
  if(s.boost)text('攻防 +30% '+s.boost.toFixed(1)+'s',190,183,20,mint,5)
}

function recoverAttack(p){
  if(p.stun>0&&p.canRestart&&Hex.canRecover(p))p.stun=p.knock=0
}
function stepSkills(dt){
  const p=hero
  if(p.ground)p.junmanUpperReady=false
  if(sword()){stepBlade(dt);hexStep(dt);return}
  if(teeth&&(teeth.life-=dt)<=0)teeth=null
  for(const k in p.cd)p.cd[k]=max(0,p.cd[k]-dt)
  if(!p.cd.step)p.steps=Hex.stepCharges(2)
  else p.steps=Math.min(p.steps,Hex.stepCharges(2))
  p.stun=max(0,p.stun-dt);p.inv=max(0,p.inv-dt);p.chain-=dt
  const dir=walk(),speed=field?(run.hero==='lengmian-junman'?1.5:2):1
  p.move=false
  if(p.fieldCharge&&stepFieldCharge(dt)){hexStep(dt);return}
  if(held.has('attack'))recoverAttack(p)
  if(p.stun)p.x+=p.knock*dt
  else{
    if(!p.act&&!p.charge&&held.has('attack')&&!pickupOrb())attack()
    if(p.act){
      const a=p.act,delta=min(a.left,dt*speed)
      if(a.type==='hit'&&dir)p.x+=dir*dt*105*speed
      if(a.travel>100&&clock-(ghosts.at(-1)?.t||0)>.032)ghosts.push({x:p.x,y:p.y,t:clock,pose:a.pose,dir:p.dir})
      p.x+=p.dir*a.travel*delta/a.time
      a.left-=delta
      if(a.junmanFieldBurst?a.left<a.time-JunmanImpact.FIELD_WIND:a.left<a.time*.87){
        if(a.junmanFieldBurst&&!a.fieldLocked){
          const edge=a.dir>0?cam+1280-52:cam+52
          Object.assign(a,JunmanImpact.fieldSpec(p.x,a.dir,edge),{fieldLocked:true});a.range=a.reach
        }
        strike(a)
        if(a.slamQueued&&p.act===a&&!p.stun&&!p.cd.kick){
          const target=[...a.hit].find(e=>enemies.includes(e)&&JunmanImpact.upperTarget(e))
          if(target||a.hit.size||a.time-a.left>=.12){junmanSlam(target||null);hexStep(dt);return}
        }
      }
      if(a.left<=0&&p.act===a)p.act=null
    }else{
      if(dir)p.dir=dir
      if(p.charge){
        p.charge=min(1,p.charge+dt*Hex.chargeSpeed('kick'))
        p.x+=p.dir*(80+350*p.charge)*dt*speed;p.move=true
        if(!held.has('kick'))finishCharge(false)
      }else{
        p.x+=dir*Hex.speed(p.haste?460:365)*dt*speed;p.move=!!dir
      }
    }
  }
  hexStep(dt)
}
