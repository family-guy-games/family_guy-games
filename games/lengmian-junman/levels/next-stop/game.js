// 热量城 · 夜市码头
const W=1280, H=720, floor=514
const canvas=document.createElement('canvas')
canvas.width=W
canvas.height=H
canvas.setAttribute('aria-label','热量城。A D 移动，空格跳跃，J 连击，U I O 技能，K 大招，P 暂停查看招式。')
const ctx=canvas.getContext('2d')
level.root.replaceChildren(canvas)
const style=document.createElement('style')
style.textContent='body{overflow:hidden;background:#090f24;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}'+
  '#game{padding:0}canvas{position:fixed;left:50%;top:50%;width:min(100vw,177.77778dvh);transform:translate(-50%,-50%);touch-action:none}'+
  '@media(orientation:portrait){canvas{width:min(100dvh,177.77778vw);transform:translate(-50%,-50%) rotate(90deg)}}'
document.head.append(style)

const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const rand=(a,b)=>a+Math.random()*(b-a)
const sign=n=>n<0?-1:1
const {player:p,character,run:{hero}}=level
const knight=kit.style==='blade', counter=kit.counter==='tooth'
const fieldDuration=kit.ultimate.arena
const face=({maigei:'maigei','lengmian-junman':'hero','qiao-bu-re':'qiao','xiao-cheng-xu':'xiao'})[hero]
const art={}
let stepsDone=0,loadTotal=0
function reportLoading(label){
  stepsDone++
  if(parent!==window)parent.postMessage({type:'progress',value:stepsDone/loadTotal,label},'*')
}
function loadArt(id){
  const img=art[id]=new Image()
  img.src=skillArt[id]??level.assets[id+'.webp']
  return img.decode().then(()=>reportLoading('加载美术资源 '+(stepsDone+1)+' / '+loadTotal))
}

const ink='#0c1025', cream='#fff6df', gold='#ffdb58', yellow='#ffe047', mint='#63f7cc', red='#ff5758', pink='#ff87bb'
const tea={color:'#ffc479',wind:.95,speed:420,cd:3.25,damage:5,slow:.30,duration:2}
let sticky=0,walkPenalty=0
const food={
  boba:{name:'珍珠奶茶',hp:68,h:153,speed:96,range:565,color:tea.color},
  chicken:{name:'拳击鸡腿',hp:82,h:138,speed:128,range:103,color:gold,
    frames:[[80,4,340,510],[6,520,494,488]]},
  soda:{name:'续杯汽水',hp:68,h:134,speed:108,range:466,color:mint,
    frames:[[589,10,355,507],[518,602,497,406]]},
  donut:{name:'爆浆甜甜圈',hp:74,h:113,speed:124,range:432,color:pink,
    frames:[[1046,65,437,446],[1079,593,403,412]]},
  snail:{name:'螺蛳粉',hp:335,h:192,speed:112,range:458,color:'#a6ffe0',elite:true,
    frames:[[44,24,535,575],[0,678,633,521]]},
  pot:{name:'火锅超人',hp:415,h:204,speed:134,range:469,color:gold,elite:true,
    frames:[[4,10,519,604],[530,42,720,574]]},
  stew:{name:'冒菜',hp:385,h:197,speed:110,range:605,color:'#ffab66',elite:true,
    frames:[[625,20,591,580],[636,642,605,580]]}
}
const waves=[
  {tip:'奶茶命中会减速，等珍珠飞近再跳起或闪避',group:[['boba',728],['chicken',1025]]},
  {tip:'打断汽水回血，甜甜圈倒下时躲开爆炸',group:[['donut',525],['chicken',779],['soda',1050]]},
  {tip:'跳过螺蛳粉的米粉鞭，趁它收招时反打',group:[['snail',601],['donut',965]]},
  {tip:'躲开冒菜的落点，再跳过两侧的辣浪',group:[['donut',484],['stew',742],['soda',1085]]}
]
const totalFoes=waves.reduce((n,w)=>n+w.group.length,0)
let wave=0, foes=[], shots=[], hazards=[], effects=[], elapsed=0, time=0, scene=0
let ready=false, started=false, paused=false, ended=false, between=0, oilIn=0, playable=false, running=false
let shake=0,flash=0,stop=0,muted=SceneMusic.sfxMuted,audio
let hexOrbs=[],hexPaused=!!Hex.pending()
let pickups=[]
const fallen=new WeakSet()
const me={x:208,z:0,vz:0,dx:0,dir:1,stun:0,immune:0,jumps:0}
const bindings={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'crouch',KeyS:'crouch',ArrowUp:'jump',KeyW:'jump',Space:'jump',
  KeyN:'music',KeyJ:'jab',KeyU:'punch',KeyI:'kick',KeyO:'step',KeyF:knight?'lasso':'tooth',KeyK:'field',Escape:'pause',KeyP:'pause',KeyM:'mute',KeyL:'exit'}
const inputs=new Map()
const held=name=>[...inputs.values()].includes(name)
const axis=()=>Number(held('right'))-Number(held('left'))
// 站在发球旁长按普攻是在拾取海克斯：这段时间普攻键不再出招，到 1.5 秒确认拾取。
// 走动中或普攻范围内还有活着的敌人时以战斗为先，不会被身边的发球禁止攻击。
function clearOrbHold(){
  for(const orb of hexOrbs)orb.hold=0
}
function foeInReach(){
  const basic=skills.normalInfo(),dir=skills.aimDir()
  return foes.some(e=>{
    if(!e||!(e.hp>0)||e.eaten||e.caught)return false
    const extra=e===boss&&boss.bar===2?99:e.elite?32:0
    const d=(e.x-me.x)*dir
    const back=Math.max(0,(basic.rear+extra)-(basic.backLoss||0))
    if(d>basic.reach+extra+(basic.advance||0)||d<-back)return false
    return me.z<e.z+e.h+12&&e.z<me.z+155
  })
}
function pickupOrb(){
  if(paused||ended||hexPaused||Training.paused()||(between&&boss&&boss.hp>0)||film)return null
  if(axis()||me.z>0||me.vz>0||me.stun>0||Math.abs(me.dx)>=1)return null
  if(skills.move||skills.charge||skills.fieldCharge||foeInReach())return null
  for(const orb of hexOrbs)if(!orb.used&&Math.abs(orb.x-me.x)<52)return orb
  return null
}
const quickPickupReady=()=>between>0&&!foes.length&&!hazards.length&&(!boss||boss.hp<=0)
function quickPickupOrb(){return quickPickupReady()?pickupOrb():null}
function pickupFeedback(){return Hex.pickupUi(pickupOrb(),quickPickupReady())}
const alive=()=>foes.filter(e=>e.hp>0)

function createFoe(kind,x,i){
  const hp=Difficulty.health(food[kind].hp,!!food[kind].elite)
  return {
    ...food[kind],kind,x,hp,max:hp,dir:-1,dx:0,z:0,vz:0,blink:0,
    state:'walk',left:0,cd:food[kind].elite ? .32 : .45+i*.35,healCD:0,phase:i*2,previous:''
  }
}
const slash=kit.ultimate
const deck=createBladeDeck(()=>preview&&knight&&!started&&!paused&&!ended&&ready,resetInputs,()=>skills)
const {selectedCards,has,bookKey,bookClick,toggleBook}=deck
const skills=level.skills.realtime({
  level,me,axis,held,has,lift,hit,stagger,alive,floor,width:W,pickupBlocking:()=>!!pickupOrb(),
  walkSpeed:()=>Hex.speed(walkPenalty?368*(1-walkPenalty):368),
  get foes(){return foes},get boss(){return boss},get interrupted(){return film||boss?.hp===0},
  maxHealth:e=>e===boss?bossHealth[e.bar-1]:e.max,
  releaseCaught(){releaseFood();state(boss,'recover',.39)},
  events:{pop,burst,effect,sound,ripple,quake,field:()=>flash=.38},
  colors:{mint,gold,cream}
})
const {sword,clearLinks,flashCooldown}=skills
const {drawBook,drawHero,bladeEffect}=createBladeView({
  ctx,art,me,skills,deck,floor,fighterFrame,
  get time(){return time},get started(){return started},get boss(){return boss}
})

function spawn(index){
  Hex.clearExitGuide()
  skills.cancelFieldCharge()
  clearOrbHold()
  sticky=0
  wave=index
  if(knight)clearLinks()
  oilIn=rand(3.5,5)
  foes=waves[wave].group.map(([kind,x],i)=>createFoe(kind,x,i))
  if(index){
    Object.assign(me,{x:165,z:0,vz:0,dx:0,dir:1,jumps:0,stun:0,immune:.45})
    p.toothAgain=0
    skills.tooth=skills.charge=skills.move=null
    skills.chain=0
    const bonus=Math.min(12,p.maxHp-p.hp)
    p.hp+=bonus
    if(bonus)pop(me.x,floor-175,'+'+bonus,mint)
    burst(me.x,floor-62,mint,10)
  }
}

// Short synthesised effects start only after an input gesture.
function sound(hz,end,len=.1,shape='sine',gain=.055){
  if(!audio||muted||audio.state!=='running')return
  const o=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime
  o.type=shape
  o.frequency.setValueAtTime(hz,t)
  o.frequency.exponentialRampToValueAtTime(end,t+len)
  g.gain.setValueAtTime(gain,t)
  g.gain.exponentialRampToValueAtTime(.0001,t+len)
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t+len)
}
function effect(kind,x,y,color,life,extras={}){
  effects.push({kind,x,y,color,life,t:life,vx:0,vy:0,...extras})
}
function pop(x,y,text,color=cream){
  effect('text',clamp(x,76,W-76),Math.max(145,y),color,.78,{text,vy:-65})
}
function burst(x,y,color,count=8){
  for(let i=0;i<count;i++){
    const a=rand(0,Math.PI*2),v=rand(85,335)
    effect('spark',x,y,i%3?color:cream,rand(.15,.4),{vx:v*Math.cos(a),vy:v*Math.sin(a)-70})
  }
}
function showHexSignature(signature,x,y,power=false){
  if(!signature)return
  effect('signature',x,y,signature.color,.44+signature.tier*.05,{signature,power})
  if(signature.lead)pop(x,y-74,signature.name,signature.accent)
  if(signature.pops)signature.pops.forEach((text,i)=>pop(x,y-104-i*24,text,signature.accent))
}
level.onHexHit?.((event,target,action)=>{
  if(!event||!target)return
  const heavy=action?.heavy??action?.damage>=22
  showHexSignature(event.signature,target.x-(action?.dir||1)*24,
    floor-target.z-(target.h||110)*.55,!!heavy)
  if(event.detonate)pop(target.x,floor-target.z-(target.h||110)*.55-70,'万牙归宗 '+event.detonate,gold)
  if(event.stunTarget&&target.hp>0)stagger(target,event.stunTarget)
  if(event.stunAll)hexStunAll(event.stunAll)
})
function ripple(x,y,color,radius){
  effect('ring',x,y,color,.34,{radius})
}
function quake(n){shake=Math.max(n,shake)}
function updateEffects(dt){
  for(const f of effects){
    f.x+=f.vx*dt
    f.y+=f.vy*dt
    if(f.kind==='spark')f.vy+=800*dt
    f.t-=dt
  }
  effects=effects.filter(f=>f.t>0)
  shake=Math.max(0,shake-38*dt)
  flash=Math.max(0,flash-2.4*dt)
}
function lift(a,dt){
  if(a.z>0||a.vz>0){
    a.vz-=1840*dt
    a.z=Math.max(0,a.z+a.vz*dt)
    if(!a.z){a.vz=0;a.jumps=0;JunmanImpact.landed(a,(kind,amount)=>{const slam=kind==='slam';burst(a.x,floor-6,'#fff1c7',slam?24:12);ripple(a.x,floor-6,'#fff1c7',slam?118:54);if(slam){quake(9);pop(a.x,floor-46,'地裂！',gold);JunmanImpact.queueSlam(effects,a.x,floor-6,true,true);slamSplash(a,amount)}})}
  }
  if(a===me&&!a.z)JunmanImpact.heroLanded(a,()=>{JunmanImpact.queueSlam(effects,a.x,floor-6,false,true);quake(7)})
  a.x=clamp(a.x+a.dx*dt,53,W-53)
  a.dx*=Math.exp(-8*dt)
}
function slamSplash(origin,amount){
  if(ended||paused||film||between||p.hp<=0||Training.paused()||hexPaused)return
  JunmanImpact.splash(origin,amount,foes,true,t=>!film&&!ended&&foes.includes(t)&&!['discard','leap'].includes(t.state),(t,n)=>{
    const before=t.hp,oldBar=t.bar
    if(!level.secondaryHit(t,n,hexFieldActive()))return
    pop(t.x,floor-t.z-t.h-20,String(oldBar!==t.bar?before:before-t.hp),gold)
    if(t===boss){onBossHit(oldBar,0);return}
    if(!t.hp)knockOut(t);else t.blink=.12
  })
}
function hexFieldActive(){return skills.field>0||!!(knight&&(skills.sword.boost>0||skills.move?.type==='dragon'))}
function hurt(damage,dir,source,pullTo,kind='melee'){
  if(me.immune>0||debug?.invincible||p.hp<=0)return false
  skills.remember(dir)
  damage=Hex.taken(skills.defend(damage),kind)
  const hurt=Hex.hurt(p,damage,{inField:hexFieldActive(),kind})
  damage=hurt.damage
  if(hurt.crown)hexDamageNearest(hurt.crown)
  if(hurt.absorbed)pop(me.x,floor-me.z-150,'护盾 -'+hurt.absorbed,'#9fe8ff')
  p.hp=Math.max(0,p.hp-damage)
  if(skills.provoke(source)){
    pop(me.x,floor-me.z-220,'发怒！',red)
  }
  me.dx=dir*445
  if(pullTo!==undefined)me.dx=clamp((pullTo-me.x)*8,-2900,2900)
  me.immune=.78
  if(hurt.saved){p.hp=Math.max(1,p.hp);me.immune=1.6}
  me.canRestart=damage>0
  me.stun=.24
  skills.interrupt()
  flash=.29
  quake(6)
  burst(me.x,floor-me.z-93,red)
  pop(me.x,floor-me.z-175,'−'+damage,'#ff856e')
  if(hurt.saved)pop(me.x,floor-me.z-205,'不屈！',yellow)
  sound(146,36,.23,'sawtooth')
  return true
}
function hexDamageNearest(amount){
  if(!(amount>0))return
  const target=alive().slice().sort((a,b)=>Math.abs(a.x-me.x)-Math.abs(b.x-me.x))[0]
  if(!target)return
  if(target===boss){target.hp=Math.max(1,target.hp-amount);return}
  target.hp=Math.max(0,target.hp-amount)
  pop(target.x,floor-target.z-target.h-20,'荆棘 ×'+amount,'#ff9fb0')
  if(!target.hp)knockOut(target)
  foes=foes.filter(e=>e.hp>0)
}
function state(e,name,duration){
  e.state=name
  e.left=e.duration=duration
}
function stagger(e,duration){
  if(!e.hp||(e.state==='dizzy'&&e.left>=duration))return
  if(e.state==='heal'){
    pop(e.x,floor-e.h-48,'治疗中断',gold)
    e.healCD=3
    e.target=null
  }
  state(e,'dizzy',duration)
  e.cd=.32
}
function knockOut(e){
  if(!e||fallen.has(e))return
  fallen.add(e)
  level.defeat(e,skills.field>0)
  maybeDropHex(e)
  maybeDropLoot(e)
  const beforeMax=p.maxHp
  const ev=Hex.kill(p,{inField:hexFieldActive()})
  if(ev.fieldPlus)skills.field+=ev.fieldPlus
  if(ev.heal)pop(me.x,floor-me.z-160,'+'+ev.heal,mint)
  if(ev.bloom)pop(me.x,floor-me.z-200,'百花齐放 · 盛放！',yellow)
  if(ev.fieldPlus)pop(me.x,floor-me.z-215,'力场延长',mint)
  Object.assign(p,Adventure.stats(run,level.kills))
  if(p.maxHp>beforeMax)p.hp=Math.min(p.maxHp,p.hp+(p.maxHp-beforeMax))
  if(e.kind==='pot'){
    const gain=Math.min(36,p.maxHp-p.hp)
    p.hp+=gain
    if(gain)pop(me.x,288,'火锅回血 +'+gain,mint)
    ripple(me.x,411,mint,106)
  }
  burst(e.x,floor-e.z-e.h/2,e.color,20)
  if(e.kind==='donut'){
    hazards.push({kind:'bomb',x:e.x,r:164,t:1.18,total:1.18})
    sound(410,1040,.43,'triangle')
  }else{
    ripple(e.x,floor-e.z-e.h*.5,e.color,95)
  }
}
function hexAuto(){
  const target=alive().slice().sort((a,b)=>Math.abs(a.x-me.x)-Math.abs(b.x-me.x))[0]
  if(!target)return
  const strength=Math.max(1,Math.round(14/(p.attack||1)))
  const a={type:'auto',dir:sign(target.x-me.x),reach:9999,radial:true,life:.12,t:0,heavy:true,speed:0,
    attack:level.attack(strength,0)}
  a.attack.type='auto';a.attack.heavy=true
  pop(me.x,floor-me.z-170,'自动拳套！',mint)
  hit(target,a)
}
function hexStunAll(t){
  if(!(t>0))return
  quake(12);ripple(me.x,floor-8,'#ffe047',140)
  for(const e of foes)if(e.hp>0&&e!==boss)stagger(e,t)
}
function hexTick(dt){
  const standing=me.z===0&&axis()===0&&me.stun<=0&&!skills.move&&!skills.charge&&!skills.running
  const hx=Hex.tick(p,dt,{inField:hexFieldActive(),canField:!hexFieldActive()&&p.energy>=100,standing})
  if(hx.pops)for(const text of hx.pops)pop(me.x,floor-me.z-190,text,mint)
  if(hx.stunAll)hexStunAll(hx.stunAll)
  if(hx.openField&&!skills.field&&p.energy>=100)skills.press('field')
  if(hx.auto)hexAuto()
  if(hx.echoes.length){
    const dead=new Set()
    for(const echo of hx.echoes){
      const t=echo.target
      if(!t||!foes.includes(t)||t.eaten)continue
      if(t.hp<=0&&t!==boss){
        if(!dead.has(t)){dead.add(t);knockOut(t)}
      }
      else if(t.hp>0)pop(t.x,floor-t.z-t.h*.6-20,(echo.name||'残影')+' '+echo.amount,mint)
    }
    if(dead.size)foes=foes.filter(e=>e.hp>0)
  }
}
function maybeDropHex(e){
  if(e.hexRolled)return
  e.hexRolled=true
  if(!Hex.shouldDrop(!!e.elite))return
  hexOrbs.push({x:clamp(e.x,72,W-72),z:55,phase:e.x*.013,hold:0})
  Hex.notifyDrop()
}
function maybeDropLoot(e){
  const x=clamp(e.x,72,W-72)
  if((e.kind==='boba'||e.kind==='soda')&&Hex.rollsDrop('energy'))
    pickups.push({kind:'energy',x,z:46,phase:e.x*.013})
  if(e.elite&&Hex.rollsDrop('dice'))
    pickups.push({kind:'dice',x,z:46,phase:e.x*.013+.9})
}
function applyHex(event){
  if(event.cancelled){hexPaused=false;render();return}
  Object.assign(p,Adventure.stats(run,level.kills))
  p.hp=Math.min(p.maxHp,p.hp+(event.card?.heal||0))
  hexPaused=false
  resetInputs()
  if(event.card)showHexSignature(Hex.signatureProfile(event.card),me.x,floor-me.z-95,true)
  pop(me.x,floor-me.z-185,event.card?.name||'海克斯生效',mint)
  render()
}
Hex.onChange(applyHex)
Training.onChange(event=>{
  clearOrbHold()
  if(event.cancelled){render();return}
  Object.assign(p,Adventure.stats(run,level.kills))
  pop(me.x,floor-me.z-176,'技能升级',mint)
  render()
})
function hit(e,a){
  if(a.junmanImpact==='slam'&&a.junmanTarget!==e||a.junmanFieldBurst&&!JunmanImpact.fieldFront(a,e))return
  const before=e.hp, oldBar=e.bar, oldLevel=p.level, hp=p.hp
  if(!skills.connect(a,e))return
  if(p.hexFieldPlus){
    skills.field+=p.hexFieldPlus;p.hexFieldPlus=0
    pop(me.x,floor-me.z-215,'力场延长',mint)
  }
  if(p.hexBloom){p.hexBloom=false;pop(me.x,floor-me.z-200,'百花齐放 · 盛放！',yellow)}
  const x=e.x-a.dir*24, y=floor-e.z-e.h*.55
  pop(x,y-46,oldBar!==e.bar?before:before-e.hp,a.heavy?gold:cream)
  burst(x,y,a.heavy?gold:mint,a.heavy?14:7)
  sound(a.heavy?198:265,44,.145,'triangle',.16)
  if(p.level>oldLevel)pop(me.x,floor-me.z-190,'升级  Lv.'+p.level,gold)
  else if(p.hp>hp)pop(me.x,floor-me.z-175,'+'+(p.hp-hp),mint)
  if(a.heavy){
    quake(5)
    stop=.041
    ripple(x,y,gold,74)
  }
  if(e===boss)return onBossHit(oldBar,a.type==='dragon'?slash.stun:0)
  if(!e.hp)return knockOut(e)
  e.blink=.12
  // The dragon interrupts elite attacks too, including a leap or a charge in progress.
  if(a.type==='dragon'){
    stagger(e,slash.stun)
    e.dx=0
    return
  }
  if(!e.elite&&!e.caught&&!e.eaten&&!['roll','leap'].includes(e.state)&&a.junmanFieldBurst&&JunmanImpact.launchField(e,a,clamp(a.fieldEdge,61,W-61),true)){
    stagger(e,.42);quake(11);burst(x,y,'#a8faff',28);ripple(x,y,'#8ef4ff',140);return
  }
  if(!e.elite&&!e.caught&&!e.eaten&&!['roll','leap'].includes(e.state)&&JunmanImpact.active(a)){
    stagger(e,.82)
    if(JunmanImpact.launch(e,a,a.dir,true,before-e.hp)){
      quake(8);burst(x,y,'#ffe88c',20);ripple(x,y,'#fff1c7',108);pop(x,y-62,a.junmanImpact==='upper'?'挑飞！':a.junmanImpact==='slam'?'下劈！':'击飞！',gold)
    }
    return
  }
  if(!e.elite&&e.state!=='roll'){
    if(e.state==='heal'||a.heavy)stagger(e,a.heavy ? .39 : .25)
    if(a.launch)e.vz=529
    e.dx=a.dir*(a.heavy?450:78)
  }else if(e.state==='walk'||e.state==='dizzy'){
    e.dx=a.dir*(a.heavy?184:38)
  }
}

// 碳水酵母 · Only the second health bar is a kill. Eaten summons do not grant XP.
const bossHealth=Difficulty.bars([820,1420])
const oilHealPerSecond=30
let boss=null, film=null, pool=null
const bossName=()=>boss.bar===1?'88斤神秘女人':'碳水教母'
function startBoss(){
  Hex.clearExitGuide()
  skills.cancelFieldCharge()
  clearOrbHold()
  sticky=0
  wave=waves.length
  if(knight)clearLinks()
  boss=Object.assign(level.boss(...bossHealth),{
    kind:'boss',x:926,h:205,z:0,dx:0,vz:0,dir:-1,elite:true,color:gold,
    blink:0,stun:0,cd:0,pressure:0,lastHit:-10,cryCD:0,callIn:.14,called:0,biteIn:3.65,
    memory:0,memoryIn:5.7,drinks:0,walking:false
  })
  state(boss,'walk',0)
  foes=[boss]
  hazards=[]
  shots=[]
  oilIn=rand(4,6)
  p.toothAgain=0
  skills.tooth=skills.charge=skills.move=null
  Object.assign(me,{x:185,z:0,vz:0,dx:0,dir:1,jumps:0,stun:0,immune:.5})
  const gain=Math.min(38,p.maxHp-p.hp)
  p.hp+=gain
  if(gain)pop(me.x,floor-180,'+'+gain,mint)
  skills.chain=0
}
function summon(kind,x){
  // Leave room for the boss in the host's 1000-kill ceiling, even in endless fights.
  if(level.kills+foes.length>=1000)return
  const e=createFoe(kind,x,0)
  e.cd=1.1
  e.vz=192
  foes.push(e)
  burst(x,floor-68,e.color,17)
  ripple(x,floor-53,e.color,115)
  sound(180,530,.3,'triangle')
}
function releaseFood(){
  if(boss.food){
    boss.food.caught=false
    boss.food=null
  }
}
function shockwave(){
  const b=boss
  quake(12)
  sound(820,164,.55,'sawtooth')
  ripple(b.x,385,'#aeefff',790)
  ripple(b.x,385,cream,395)
  for(const a of [me,...foes]){
    if(a===b||a.eaten)continue
    a.dx=sign(a.x-b.x)*2460
    a.vz=396
    if(a===me){
      if(skills.move?.type!=='dragon')skills.move=skills.charge=null
      me.canRestart=false
      me.stun=.24
    }else stagger(a,.67)
  }
}
function onBossHit(oldBar,stun){
  const b=boss
  if(b.bar!==oldBar){
    b.stun=0
    releaseFood()
    shockwave()
    film={t:0,pieces:Array.from({length:36},(_,i)=>({
      kind:['chicken','soda','donut'][i%3],angle:i*2.4,
      radius:rand(249,618),height:rand(65,118),delay:i/35
    }))}
    resetInputs()
    p.toothAgain=0
    skills.move=skills.tooth=skills.anger=null
    shots=[]
    hazards=[]
    pickups.push({kind:'big',x:clamp(b.x,90,W-90),z:46,phase:b.x*.013})
    return
  }
  if(!b.hp){
    burst(b.x,345,gold,45)
    ripple(b.x,345,cream,347)
    sound(105,491,.62,'triangle')
    for(const e of foes)if(e!==b)burst(e.x,421,e.color,13)
    foes=[]
    shots=[]
    hazards=[]
    pool=null
    return
  }
  b.blink=.11
  if(stun){
    b.stun=stun
    // Interrupt regular attacks. Pause scripted actions so they finish exactly once.
    if(['ladle','fist','rock'].includes(b.state))state(b,'walk',0)
  }
  if(b.bar===1&&b.cryCD<=0&&b.state!=='sob'){
    const gap=elapsed-b.lastHit
    b.pressure=gap<.68?b.pressure+gap:0
    b.lastHit=elapsed
    if(b.pressure>=1.5){
      releaseFood()
      b.pressure=0
      state(b,'sob',.86)
      pop(b.x,floor-b.h-40,'要哭了！','#8de5ff')
    }
  }
}
function updateFilm(dt){
  const prev=film.t
  film.t+=dt
  if(film.t<.9){
    lift(me,dt)
    for(const e of foes)if(e!==boss)lift(e,dt)
  }
  if(prev<.9&&film.t>=.9){
    foes=[boss]
    effects=[]
    sound(93,534,.54,'triangle')
  }
  if(prev<2.1&&film.t>=2.1)sound(91,812,1.84,'triangle',.15)
  if(prev<4.1&&film.t>=4.1){quake(13);sound(223,30,.5,'sawtooth')}
  if(film.t<4.94)return
  film=null
  Object.assign(boss,{h:330,x:931,dir:-1,blink:0,cd:0})
  Object.assign(me,{x:203,z:0,dx:0,vz:0,stun:0,immune:0,jumps:0,dir:1})
  oilIn=rand(2.1,2.65)
  state(boss,'discard',1.22)
  ripple(boss.x,377,gold,183)
}
function updateCook(b,dt){
  b.callIn-=dt
  b.biteIn-=dt
  b.cryCD-=dt
  if(elapsed-b.lastHit>=.68)b.pressure=0
  if(b.state==='sob'){
    if(b.left<=0){
      shockwave()
      b.cryCD=5.2
      b.cd=1.5
      state(b,'wail',.68)
    }
    return
  }
  if(b.state==='summon'){
    if(b.left<=0){
      const kinds=['chicken','soda','donut']
      const elite=b.called%2===1&&!foes.some(e=>e!==b&&e.elite&&!e.eaten)
      const kind=elite?(Math.random()<.5?'snail':'stew'):kinds[Math.floor(rand(0,3))]
      summon(kind,b.spawnX)
      b.called++
      b.callIn=rand(3.3,4.4)
      state(b,'recover',.34)
    }
    return
  }
  if(b.state==='bite'){
    const t=b.food
    if(!t.hp){
      releaseFood()
      state(b,'recover',.39)
      return
    }
    const u=1-b.left/b.duration
    t.x=b.grabX+(b.x+b.dir*42-b.grabX)*u
    t.z=(165-t.h*.45)*u+130*Math.sin(Math.PI*u)
    if(b.left<=0){
      const heal=Math.min(bossHealth[0]-b.hp,t.elite?82:49)
      t.eaten=true
      b.hp+=heal
      releaseFood()
      if(heal)pop(b.x,236,'+'+heal,mint)
      burst(b.x+b.dir*43,361,mint,18)
      sound(323,781,.26)
      state(b,'recover',.55)
    }
    return
  }
  if(b.state==='ladle'){
    if(b.left<=0){
      b.x=clamp(b.x+b.dir*55,92,W-92)
      melee(b,178,103,8)
      sound(540,92,.2,'triangle')
      state(b,'swipe',.28)
      b.cd=1.46
    }
    return
  }
  if(b.state!=='walk'){
    if(b.left<=0)state(b,'walk',0)
    return
  }
  const snacks=foes.filter(e=>e!==b&&e.hp&&!e.eaten)
  b.dir=sign(me.x-b.x)
  if(b.callIn<=0&&snacks.length<3){
    b.spawnX=clamp(b.x+(b.x>640?-1:1)*rand(178,324),94,W-94)
    state(b,'summon',.49)
  }else if(b.biteIn<=0&&b.hp<bossHealth[0]&&snacks.length&&skills.move?.type!=='lasso'){
    b.food=snacks[Math.floor(rand(0,snacks.length))]
    b.food.caught=true
    b.grabX=b.food.x
    b.dir=sign(b.grabX-b.x)
    b.biteIn=rand(6.5,8)
    state(b,'bite',1.09)
  }else if(Math.abs(me.x-b.x)>164){
    b.x+=b.dir*166*dt
    b.walking=true
  }else if(b.cd<=0)state(b,'ladle',.59)
}
function updateMother(b,dt){
  if(b.state==='discard'){
    if(b.left<=0){
      shots.push({kind:'ladle',source:b,x:b.x+b.dir*86,z:82,dir:b.dir,t:0,speed:648,damage:Difficulty.hit(12)})
      state(b,'recover',.45)
      sound(800,130,.28,'triangle')
    }
    return
  }
  if(b.memory>0){
    b.memory=Math.max(0,b.memory-dt)
    if(!b.memory)pop(b.x,159,'回过神了',cream)
  }else b.memoryIn-=dt
  if(b.state==='approach'){
    const goal=clamp(pool.x+(pool.x<640?118:-118),149,W-149)
    if(Math.abs(goal-b.x)<5){
      b.dir=sign(pool.x-b.x)
      b.sips=0
      b.oilTicks=0
      b.healText=0
      state(b,'sip',2.86)
    }else{
      b.dir=sign(goal-b.x)
      b.x+=b.dir*142*dt
      b.walking=true
    }
    return
  }
  if(b.state==='sip'){
    // Use the drink animation's clock so pausing or slowing time also affects healing.
    const ticks=Math.floor((b.duration-Math.max(0,b.left))*oilHealPerSecond+1e-8)
    const heal=Math.min(ticks-b.oilTicks,bossHealth[1]-b.hp)
    b.oilTicks=ticks
    b.hp+=heal
    b.healText+=heal
    if(b.healText>=15||(b.left<=0&&b.healText)){
      pop(b.x-b.dir*85,241,'+'+b.healText,mint)
      b.healText=0
    }
    if(b.sips<2&&b.left<=1.9-1.13*b.sips){
      b.sips++
      pop(b.x,218,b.sips===1?'咕噜！':'咕噜！！','#ffb959')
      burst(pool.x,496,'#ff7530',12)
      sound(136,470,.26,'triangle',.15)
    }
    if(b.left<=0){
      b.drinks++
      summon('pot',b.x>640?b.x-308:b.x+308)
      pool=null
      oilIn=rand(6.5,9.6)
      b.cd=1.4
      state(b,'recover',.52)
    }
    return
  }
  if(b.state==='rock'){
    if(b.left<=0){
      const from=b.x+b.dir*53
      shots.push({kind:'rock',source:b,x:from,from,to:b.aimX,z:279,t:0,duration:.96,damage:Difficulty.hit(15)})
      b.cd=2.96
      state(b,'smash',.52)
      sound(134,43,.28,'sawtooth')
    }
    return
  }
  if(b.state==='fist'){
    if(b.left<=0){
      melee(b,249,124,14)
      b.cd=2.39
      state(b,'smash',.52)
      quake(7)
      sound(143,34,.26,'triangle',.19)
    }
    return
  }
  if(b.state!=='walk'){
    if(b.left<=0)state(b,'walk',0)
    return
  }
  if(b.memoryIn<=0&&!b.memory){
    b.memory=4.8
    b.memoryIn=rand(9,13)
    b.cd=0
    pop(b.x,158,'我才 88 斤！',pink)
    ripple(b.x,302,pink,231)
    sound(275,718,.32,'triangle')
  }
  if(pool&&!b.memory){
    state(b,'approach',0)
    return
  }
  b.dir=sign(me.x-b.x)
  const dist=Math.abs(me.x-b.x)
  if(dist>318&&b.cd<=0&&!b.memory){
    b.aimX=me.x
    state(b,'rock',1.29)
  }else if(dist>186){
    b.walking=true
    b.x+=b.dir*(b.memory?226:64)*dt
  }else if(b.cd<=0)state(b,'fist',1.03)
}
function updateBoss(dt){
  const b=boss
  b.walking=false
  b.blink=Math.max(0,b.blink-dt)
  if(b.stun>0){
    b.stun=b.stun>dt+1e-9?b.stun-dt:0
    return
  }
  const pace=b.memory?2.3:1
  b.left-=dt*pace
  b.cd-=dt*pace
  if(b.bar===1)updateCook(b,dt)
  else updateMother(b,dt)
  const edge=b.bar===1?92:151
  b.x=clamp(b.x,edge,W-edge)
}
function updateRock(a){
  const u=Math.min(1,a.t/a.duration)
  a.x=a.from+(a.to-a.from)*u
  a.z=279*(1-u)+560*u*(1-u)
  if(!a.hit&&Math.abs(me.x-a.x)<68&&a.z<me.z+Crouch.height(173,me,held,!me.z&&me.vz<=0)&&a.z+56>me.z){
    a.hit=hurt(a.damage,sign(a.to-a.from),a.source,undefined,'ranged')
  }
  if(u===1){
    if(!a.hit&&Math.abs(me.x-a.to)<100&&me.z<75)hurt(a.damage,sign(me.x-a.x),a.source,undefined,'ranged')
    a.spent=true
    quake(9)
    burst(a.x,floor-21,'#aebcd1',22)
    ripple(a.x,floor-19,cream,94)
    sound(135,32,.23,'sawtooth')
  }
}

// Attacks lock their facing or their landing point as soon as the tell starts.
function fire(e,kind,dir,speed,damage){
  shots.push({kind,source:e,x:e.x,dir,speed,damage:Difficulty.hit(damage),z:kind==='bubble'?79:22,t:0})
}
function walk(e,dt){
  const dist=Math.abs(me.x-e.x)
  e.dir=sign(me.x-e.x)
  if(e.kind==='soda'&&e.healCD<=0){
    const wounded=alive().filter(t=>!t.caught&&!t.eaten&&t!==boss&&t.hp<t.max-9).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0]
    if(wounded){
      e.target=wounded
      state(e,'heal',1.1)
      sound(545,845,.22)
      return
    }
  }
  if(dist>e.range||e.cd>0){
    const retreat=(e.kind==='soda'||e.kind==='boba')&&dist<271
    const dir=retreat?-e.dir:dist>e.range?e.dir:0
    e.x+=dir*e.speed*dt
    if(dir)e.phase+=dt*9
    return
  }
  if(e.kind==='boba'){
    // Commit to the visible line for the whole windup. No homing after release.
    const distance=Math.max(90,dist-53)
    e.slope=clamp((me.z+71-119)/distance,-.42,.5)
    state(e,'brew',tea.wind)
    sound(235,620,.4,'triangle',.04)
  }else if(e.kind==='pot'){
    state(e,'launch',.83)
  }else if(e.kind==='snail'&&e.previous!=='whip'){
    state(e,'whip',.86)
  }else if(e.kind==='stew'&&e.previous!=='slam'){
    e.from=e.x
    e.to=clamp(me.x,91,W-91)
    state(e,'aim',.67)
  }else if(e.kind==='soda')state(e,'shoot',.63)
  else if(e.kind==='donut')state(e,'spin',.78)
  else if(dist<127)state(e,'wind',e.elite ? .52 : .47)
  else e.x+=e.dir*e.speed*dt
  if(e.elite&&e.state==='walk'&&e.cd<=-1.5)e.previous=''
}
function melee(e,reach,height,damage,pull=false){
  const delta=(me.x-e.x)*e.dir
  if(delta>=-42&&delta<=reach&&me.z<height)
    hurt(Difficulty.hit(damage),e.dir,e,pull?e.x+e.dir*78:undefined)
}
function updateFoe(e,dt){
  if(!e.hp)return
  if(e===boss)return updateBoss(dt)
  if(e.caught||e.eaten||e.junmanPull)return
  if(JunmanImpact.tickField(e,dt,stun=>{stagger(e,stun);quake(8);ripple(e.x,floor-8,'#a8faff',86);pop(e.x,floor-e.h-30,'眩晕 '+stun.toFixed(1)+'s',gold)}))return
  e.blink=Math.max(0,e.blink-dt)
  e.left-=dt
  e.healCD-=dt
  e.cd-=dt
  if(e.state!=='leap')lift(e,dt)
  if(e.z>0&&e.state!=='leap')return
  switch(e.state){
    case 'walk':walk(e,dt);break
    case 'heal':
      if(!e.target.hp||e.target.eaten||e.left<=0){
        const t=e.target
        if(t.hp&&!t.eaten){
          const gain=Math.min(t.max-t.hp,t.elite?30:22)
          t.hp+=gain
          pop(t.x,floor-t.z-t.h-45,'+'+gain,mint)
          burst(t.x,floor-t.z-t.h*.6,mint)
          sound(502,1020,.29)
        }
        e.target=null
        e.healCD=4.7
        e.cd=.7
        state(e,'recover',.29)
      }
      break
    case 'brew':
      if(e.left<=0){
        const speed=tea.speed/Math.hypot(1,e.slope)
        shots.push({kind:'tea',source:e,x:e.x+e.dir*53,z:119,dir:e.dir,
          speed,vz:speed*e.slope,t:0,damage:Difficulty.hit(tea.damage)})
        e.cd=tea.cd
        state(e,'recover',.42)
        burst(e.x+e.dir*53,floor-119,tea.color,7)
        sound(660,95,.19,'triangle')
      }
      break
    case 'shoot':
      if(e.left<=0){
        fire(e,'bubble',e.dir,323,6)
        e.cd=2.55
        state(e,'recover',.3)
        sound(640,232,.13)
      }
      break
    case 'spin':
      if(e.left<=0){
        e.connected=false
        state(e,'roll',.81)
      }
      break
    case 'roll':
      e.x+=e.dir*584*dt
      e.phase+=dt*11*e.dir
      if(!e.connected&&Math.abs(e.x-me.x)<64&&me.z<83)e.connected=hurt(Difficulty.hit(8),e.dir,e)
      if(e.left<=0||e.x<65||e.x>W-65){
        e.cd=1.8
        state(e,'recover',.72)
      }
      break
    case 'whip':
      if(e.left<=0){
        melee(e,462,112,10,true)
        sound(614,93,.24,'triangle')
        e.previous='whip'
        e.cd=1.36
        state(e,'lash',.36)
      }
      break
    case 'aim':
      if(e.left<=0)state(e,'leap',.72)
      break
    case 'leap':{
      const u=clamp(1-e.left/e.duration,0,1)
      e.x=e.from+(e.to-e.from)*u
      e.z=197*4*u*(1-u)
      if(e.left<=0){
        if(Math.abs(me.x-e.x)<141&&me.z<130)hurt(Difficulty.hit(14),sign(me.x-e.x),e)
        for(const d of [-1,1])fire(e,'pepper',d,381,9)
        e.previous='slam'
        e.cd=2.05
        state(e,'land',.85)
        burst(e.x,floor,'#ff8026',25)
        quake(11)
        sound(167,27,.32,'sawtooth')
      }
      break
    }
    case 'launch':
      if(e.left<=0){
        e.connected=false
        state(e,'rocket',.61)
      }
      break
    case 'rocket':
      e.x+=e.dir*836*dt
      if(!e.connected&&Math.abs(me.x-e.x)<103&&me.z<120)e.connected=hurt(Difficulty.hit(13),e.dir,e)
      if(e.left<=0||e.x<83||e.x>W-83){
        for(const d of [-1,1])fire(e,'pepper',d,332,7)
        quake(5)
        e.cd=2.34
        state(e,'recover',.89)
      }
      break
    case 'wind':
      if(e.left<=0){
        melee(e,154,115,e.elite?10:6)
        e.previous='punch'
        e.cd=e.elite?2.16:1.48
        state(e,'punch',.34)
      }
      break
    case 'punch':
      if(e.left<=0){
        if(!e.elite)melee(e,166,105,7)
        state(e,'recover',.36)
      }
      break
    default:if(e.left<=1e-9)state(e,'walk',0)
  }
  e.x=clamp(e.x,e.elite?87:56,W-(e.elite?87:56))
}
function updateShots(dt){
  for(const a of shots){
    a.t+=dt
    if(a.kind==='rock'){updateRock(a);continue}
    a.x+=a.dir*dt*a.speed
    if(a.kind==='tea'){
      // One collision for the whole splash, including its decorative pearl trail.
      a.z+=a.vz*dt
      if(a.z<0||a.z>floor||a.t>2.4){a.spent=true;continue}
      if(Math.abs(a.x-me.x)<46&&a.z>=me.z-12&&a.z<=me.z+140&&Crouch.overlaps(a.z-me.z-18,me,held,!me.z&&me.vz<=0)){
        a.spent=true
        if(hurt(a.damage,a.dir,a.source,undefined,'ranged')&&p.hp>0){
          sticky=tea.duration
          pop(me.x,floor-me.z-141,'黏住了！',tea.color)
        }
        burst(a.x,floor-a.z,tea.color,14)
      }
      continue
    }
    if(Math.abs(a.x-me.x)<50&&me.z<a.z+22&&Crouch.overlaps(a.z-me.z-20,me,held,!me.z&&me.vz<=0)){
      hurt(a.damage,a.dir,a.source,undefined,'ranged')
      burst(a.x,floor-a.z,a.kind==='pepper'?red:mint)
      a.spent=true
    }
  }
  shots=shots.filter(a=>a.x>-33&&a.x<W+33&&!a.spent)
}

// Oil runs on the map clock. It keeps falling even when the last enemy is stunned.
function updateHazards(dt){
  if(!pool)oilIn-=dt
  if(oilIn<=0&&foes.length){
    const firstPool=boss?.bar===2&&!boss.drinks
    const target=firstPool ? boss.x+rand(-164,164) : Math.random()<.64 ? me.x : rand(80,W-80)
    hazards.push({kind:'oil',x:clamp(target+rand(-69,69),69,W-69),r:92,total:1.52,t:1.52})
    oilIn=rand(4.1,6.5)-wave*.36
    sound(306,670,.25,'triangle')
  }
  for(const h of hazards){
    h.t-=dt
    if(h.t>0)continue
    const bomb=h.kind==='bomb', color=bomb?pink:'#ff902c'
    if(Math.abs(me.x-h.x)<h.r&&(bomb?me.z<112:true))hurt(Difficulty.hit(bomb?13:9),sign(me.x-h.x),null,undefined,'ranged')
    if(!bomb&&boss?.bar===2&&!pool)pool={x:h.x}
    for(const e of foes){
      if(e===boss||e.caught)continue
      if(Math.abs(e.x-h.x)>=h.r||(e.z>120&&bomb))continue
      const interrupted=['whip','aim','leap'].includes(e.state)
      stagger(e,bomb?1.86:1.08)
      if(interrupted)pop(e.x,floor-e.z-e.h-46,'打断！',gold)
    }
    effect('splash',h.x,floor,color,.43,{radius:h.r})
    burst(h.x,floor-38,color,bomb?34:25)
    quake(bomb?10:6)
    sound(131,24,.34,'sawtooth',.085)
  }
  hazards=hazards.filter(h=>h.t>0)
}
function updateOrbPickup(dt){
  const candidate=held('jab')&&!quickPickupReady()?pickupOrb():null
  for(const orb of hexOrbs){
    const near=candidate===orb
    if(near)orb.hold=(orb.hold||0)+dt
    else orb.hold=0
    if(near&&orb.hold>=Hex.HOLD_TIME&&Hex.open()){
      orb.used=true;hexPaused=true;resetInputs()
      break
    }
  }
  hexOrbs=hexOrbs.filter(orb=>!orb.used)
}
function update(dt){
  if(paused||ended||hexPaused||Training.paused())return
  Crouch.tick(me,dt,held,!me.z&&me.vz<=0&&!film,skills)
  time+=dt
  if(!started)return
  updateEffects(dt)
  if(film){updateFilm(dt);return}
  if(stop>0){stop-=dt;return}
  if(between>0){
    if(!boss||Hex.exitGate(hexOrbs,false)){
      me.stun=Math.max(0,me.stun-dt)
      const dir=axis()
      skills.running=!!dir&&!me.stun
      if(skills.running){me.dir=dir;me.x+=dir*Hex.speed(368)*dt}
      lift(me,dt)
      updateOrbPickup(dt)
      if(hexPaused||Hex.exitGate(hexOrbs))return
    }
    between=Math.max(0,between-dt)
    if(!between){
      if(boss){ended=true;level.win()}
      else if(wave===waves.length-1)startBoss()
      else spawn(wave+1)
    }
    return
  }
  elapsed+=dt
  updateOrbPickup(dt)
  if(hexPaused)return
  for(const item of pickups){
    if(item.used||Math.abs(item.x-me.x)>=Hex.pickupRadius(52)||me.z>=Hex.pickupRadius(125))continue
    if(item.kind==='energy'&&(skills.field>0||p.energy>=100))continue
    item.used=true
    if(item.kind==='energy'){
      p.energy=Math.min(100,p.energy+20)
      pop(me.x,floor-me.z-170,p.energy===100?'力场就绪！':'能量 +20','#9fe8ff')
      sound(620,1100,.16,'triangle')
    }else if(item.kind==='dice'){
      parent.postMessage({type:'hex-pickup',item:'dice'},'*')
      pop(me.x,floor-me.z-170,'重抽骰 +1',mint)
      sound(720,1180,.18,'triangle')
    }else{
      const big=item.kind==='big',h=(big?40:25)+Hex.fruitHeal()
      p.hp=Math.min(p.maxHp,p.hp+h)
      pop(me.x,floor-me.z-170,'生命 +'+h,big?gold:mint)
      sound(520,900,.15,'triangle')
    }
  }
  pickups=pickups.filter(item=>!item.used)
  skills.field=skills.field>dt+1e-9?skills.field-dt:0
  const slow=skills.field&&run.hero!=='lengmian-junman' ? .2 : 1
  // Only walking is sticky. Keep skill timing, field speed and knockback intact.
  // Weight only the last partial frame, without splitting the skill simulation.
  walkPenalty=sticky>0&&dt>0?tea.slow*Math.min(1,sticky/dt):0
  skills.tick(dt*(skills.field&&run.hero!=='lengmian-junman'?2:1))
  // 本帧升级会立刻锁定训练弹层；剩余模拟等玩家选完技能再做，避免同帧把致命伤和 lose 发出去。
  if(Training.paused())return
  hexTick(dt)
  if(Training.paused())return
  sticky=sticky>dt+1e-9?sticky-dt:0
  if(film)return
  if(foes.some(e=>!e.hp))foes=alive()
  for(const e of foes){updateFoe(e,dt*(e===boss&&e.state==='discard'?1:slow));if(Training.paused()||film||ended)break}
  if(Training.paused())return
  if(foes.some(e=>e.eaten))foes=foes.filter(e=>!e.eaten)
  if(skills.anger&&!foes.includes(skills.anger))skills.anger=null
  // Keep silhouettes readable, even when several enemies close in on the same side.
  for(let i=0;i<foes.length;i++)for(let j=i+1;j<foes.length;j++){
    const a=foes[i],b=foes[j]
    if(a.z||b.z||a.caught||b.caught||a.state==='roll'||b.state==='roll')continue
    const gap=(a.h+b.h)*.39-Math.abs(a.x-b.x)
    if(gap>0){
      const push=sign(a.x-b.x)*gap*dt*slow*6
      if(a!==boss&&a.state==='walk')a.x=clamp(a.x+push,61,W-61)
      if(b!==boss&&b.state==='walk')b.x=clamp(b.x-push,61,W-61)
    }
  }
  updateShots(dt*slow)
  if(Training.paused())return
  updateHazards(dt)
  if(Training.paused())return
  if(p.hp<=0){
    ended=true
    resetInputs()
    level.lose(()=>{
      if(run.hero==='lengmian-junman'){JunmanImpact.cancelPending(foes);if(skills.move?.junmanImpact||skills.move?.junmanFieldBurst)skills.move=null;skills.charge=null;skills.field=0}
      Object.assign(me,{dx:0,vz:0,stun:0,immune:2})
      ended=false
      last=performance.now()
      requestAnimationFrame(frame)
    })
    return
  }
  if(!foes.length&&!hazards.length){
    clearOrbHold()
    sticky=0
    shots=[]
    between=1.65
    skills.charge=skills.move=null
    sound(352,881,.32,'triangle')
  }
}

const touch=phonePad||navigator.maxTouchPoints>0
// 手机原触控位置与宽度保持不变；桌面沿用第一关斜边长条顺序。
const pads=touch?[
  Disc.pad('field',knight?slash.name:'力场','#ff86b4'),
  Disc.pad('punch',kit.punch.name,'#ffe191'),
  Disc.pad('kick',kit.kick.name,'#ffc06a'),
  Disc.pad('step',kit.step.name,'#79e9ff'),
  Disc.pad('jab','普攻',gold),
  Disc.pad('jump','跳跃',mint),
  Disc.pad(knight?'book':'tooth',knight?'捆绑':'回牙',cream)
]:(()=>{
  const opts=[['left','A','←','#fff9e8'],['right','D','→','#fff9e8'],['jump','空格','跳跃','#fff9e8'],['jab','J','普攻','#ffe047'],['punch','U',kit.punch.name,'#ffdd90'],['kick','I',kit.kick.name,'#ffbf69'],['step','O',kit.step.name,'#85edff']]
  if(knight||counter)opts.push([knight?'book':'tooth','F',knight?'捆绑':'回牙','#63ffcb'])
  opts.push(['field','K','力场','#ff89ad'])
  const gap=knight||counter?124:140,start=knight||counter?144:160
  return opts.map(([key,letter,name,color],i)=>[key,start+i*gap,657,123,letter,name,color])
})()
const topKeys=touch?[['mute',416,55,39],['pause',1220,55,41],['music',416,125,34]]:[['mute',1153,51,30],['pause',1230,51,30],['music',416,125,34]]
function resetInputs(){
  clearOrbHold()
  inputs.clear();Crouch.reset(me)
  skills.charge=null
  me.junmanUpperReady=false
  if(skills.move)delete skills.move.slamQueued
  skills.cancelFieldCharge()
  skills.running=false
}
function pause(on){
  paused=on
  resetInputs()
}
function press(id,key){
  if(!ready||ended||hexPaused||Training.paused()||!key||inputs.has(id))return
  if(!audio&&window.AudioContext)audio=new AudioContext()
  if(audio?.state==='suspended')audio.resume().catch(()=>{})
  if(key==='book'){toggleBook();return}
  if(key==='music'){SceneMusic.toggle();return}
  if(key==='mute'){muted=!muted;SceneMusic.setSfx(!muted);return}
  if(key==='pause'){pause(!paused);return}
  if(paused){
    if(key==='exit'){ended=true;level.exit()}
    return
  }
  if(key==='exit')return
  if(key==='jab'&&!held('jab')){
    const orb=quickPickupOrb()
    if(orb){if(Hex.open()){orb.used=true;hexOrbs=hexOrbs.filter(o=>!o.used);hexPaused=true;resetInputs()}return}
  }
  if(between||film){
    if(['left','right','jab'].includes(key)||(!film&&['neutral','crouch'].includes(key)))inputs.set(id,key)
    return
  }
  if((key==='lasso'&&!skills.anger)||(key==='tooth'&&!Hex.canTooth(p,skills.tooth))||(key==='field'&&p.energy<100&&!(run.hero==='lengmian-junman'&&skills.field&&!skills.fieldSpent)))return
  if(held(key)){inputs.set(id,key);return}
  inputs.set(id,key)
  if(['neutral','crouch'].includes(key))return
  started=true
  if(key==='jab'){
    if(pickupOrb())return
    clearOrbHold()
  }
  if(!['neutral','crouch'].includes(key))skills.press(key)
}
function release(id,cancel=false){
  const key=inputs.get(id)
  inputs.delete(id);if(key==='crouch'&&!held('crouch'))Crouch.reset(me)
  if(key==='jab')clearOrbHold()
  if(key==='field'&&!held('field')&&skills.fieldCharge){if(cancel)skills.cancelFieldCharge();else skills.releaseField()}
  if(key==='kick'&&cancel&&!held('kick')&&skills.move)delete skills.move.slamQueued
  if(key==='kick'&&!held('kick')&&skills.charge){
    if(cancel)skills.charge=null
    else skills.release()
  }
}
function point(ev){
  const rect=canvas.getBoundingClientRect()
  const u=(ev.clientX-rect.left)/rect.width,v=(ev.clientY-rect.top)/rect.height
  return rect.width<rect.height?[v*W,(1-u)*H]:[u*W,v*H]
}
// The follow-up prompt uses the same inputs as the skill buttons, including hold/release for I.
function comboPrompt(){
  if(!knight||!started||film||between)return
  if(skills.anger)return ['lasso','F 牛仔捆绑',1]
  if(me.stun)return
  if(skills.charge&&skills.steps)return ['step','O 穿身斩',Math.min(1,skills.charge.time/skills.charge.duration)]
  if(skills.move&&skills.move.type!=='jab'&&skills.move.type!=='thrust'&&!(skills.move.type==='flash'&&skills.move.crossed))return
  if(sword.ou&&!p.cd.punch&&skills.move?.type!=='thrust')
    return ['punch','U 回身追刺',sword.ou/(has('ouTime')?1.68:1.18)]
  if(sword.ui&&!p.cd.kick&&skills.move?.type!=='flash')
    return ['kick','I 借势拔刀',sword.ui/(has('uiTime')?1.55:1.05)]
}
function padAt(ev){
  const [x,y]=point(ev)
  if(paused&&y>474&&y<558&&Math.abs(x-640)<280)return x>640?'pause':'exit'
  for(const [key,cx,cy,r] of topKeys){
    if(touch){
      const top=key==='music'?cy-r:16
      if(x>=cx-r&&x<cx+r&&y>=top&&y<top+2*r)return key
    }else if(Math.hypot(x-cx,y-cy)<r+8)return key
  }
  if(paused)return
  if(touch&&Disc.wheel(x,y))return Disc.direction(x,y)
  for(const [key,cx,cy,size] of pads){
    const dx=x-cx,dy=y-cy
    if(touch){
      if(!Disc.inside(key,x,y))continue
    }else if(dx< -size/2||dx>=size/2||dy< -46||dy>=46)continue
    return key==='book'&&(started||!preview)?comboPrompt()?.[0]:key
  }
}
canvas.addEventListener('pointerdown',ev=>{
  if(!playable)return
  ev.preventDefault()
  canvas.setPointerCapture(ev.pointerId)
  if(deck.book){bookClick(...point(ev));return}
  press(ev.pointerId,padAt(ev))
})
canvas.addEventListener('pointermove',ev=>{
  const key=inputs.get(ev.pointerId)
  if(!['left','right','neutral','crouch'].includes(key))return
  const next=touch?Disc.direction(...point(ev)):padAt(ev)
  if(next!==key&&['left','right','neutral','crouch'].includes(next)){release(ev.pointerId,true);press(ev.pointerId,next)}
})
canvas.addEventListener('pointerup',ev=>release(ev.pointerId))
for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,ev=>release(ev.pointerId,true))
canvas.addEventListener('contextmenu',ev=>ev.preventDefault())
addEventListener('keydown',ev=>{
  if(!playable)return
  if(ev.ctrlKey||ev.metaKey||ev.altKey)return
  if(deck.book||ev.code==='KeyH'&&knight){
    ev.preventDefault()
    if(!ev.repeat)deck.book?bookKey(ev.code):toggleBook()
    return
  }
  if(!bindings[ev.code])return
  ev.preventDefault()
  if(!ev.repeat)press(ev.code,bindings[ev.code])
})
addEventListener('keyup',ev=>release(ev.code))
function suspend(){
  if(hexPaused||Training.paused())return
  if(started&&!ended)pause(true)
  else resetInputs()
}
addEventListener('blur',suspend)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
addEventListener('orientationchange',resetInputs)

// Canvas drawing in fixed 1280 × 720 coordinates.
const TAU=Math.PI*2
function rect(x,y,w,h,color,r=0,border='',width=2){
  ctx.beginPath()
  ctx.roundRect(x,y,w,h,r)
  paint(color,border,width)
}
function paint(fill,line,width){
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke()}
}
function oval(x,y,rx,ry,color,border='',width=2){
  ctx.beginPath()
  ctx.ellipse(x,y,rx,ry,0,0,TAU)
  paint(color,border,width)
}
function path(points,color,line='',width=2){
  ctx.beginPath()
  for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
  if(color)ctx.closePath()
  paint(color,line,width)
}
function label(text,x,y,size,color=cream,align='center',outline=0){
  ctx.font='900 '+size+'px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
  ctx.textAlign=align
  ctx.textBaseline='middle'
  if(outline){ctx.strokeStyle=ink;ctx.lineWidth=outline;ctx.strokeText(text,x,y)}
  ctx.fillStyle=color
  ctx.fillText(text,x,y)
}
function arc(x,y,r,ratio,color,width=4){
  ctx.beginPath()
  ctx.arc(x,y,r,-Math.PI/2,TAU*clamp(ratio,0,1)-Math.PI/2)
  paint('',color,width)
}
function gradient(y,h,colors){
  const fill=ctx.createLinearGradient(0,y,0,y+h)
  colors.forEach(([stop,color])=>fill.addColorStop(stop,color))
  return fill
}
function back(){
  const height=art.city.height*1486/art.city.width
  ctx.drawImage(art.city,-scene,0,1486,height)
  rect(-12,-12,W+24,546,gradient(0,510,[[0,'#070f38bc'],[.26,'#12123318'],[.61,'#16114216'],[.84,'#10133193'],[1,'#071731ba']]))
  if(skills.field&&run.hero!=='lengmian-junman')rect(-12,-12,W+24,547,'#2d146f77')
  if(skills.move?.type==='dragon')rect(-12,-12,W+24,547,'#031b37ab')
  // Slow wisps of embers along the river.
  for(let i=0;i<30;i++){
    const phase=i*275.66+time
    const x=(i*213.4+time*8)%1332-20,y=485-((i*123.45+time*25)%346)
    oval(x+9*Math.sin(phase),y,1.9,1.9,i%3?'#ffd583be':'#ff8062be')
  }
  // Tiled promenade and the brass edging of the quay.
  const dock=gradient(466,253,[[0,'#68456a'],[.18,'#423357'],[.54,'#211f40'],[1,'#11172e']])
  rect(-20,462,W+40,280,dock)
  rect(-20,458,W+40,12,ink)
  rect(-20,460,W+40,4,'#fb9b65')
  rect(-20,470,W+40,2,'#c37972')
  for(let j=-8;j<=9;j++){
    const x=640+j*110-(scene%110)
    path([x,472,640+(x-640)*1.62,737],'','#201833aa',3)
    rect(x+5,462,42,3,'#ffedac')
  }
  for(const y of [487,513,552,610,699]){
    rect(-15,y,W+30,3,'#191534a8')
    rect(-15,y+3,W+30,1,'#c37d9d59')
  }
  rect(-15,545,W+30,205,gradient(545,175,[[0,'#10142d11'],[.73,'#080e2499'],[1,'#060c20da']]))
}
function shadow(x,z,w){
  oval(x,floor,w*(1-z/500),11,'#090c218c')
  oval(x,floor,w*.73,6,'#080c2599')
}
function sprite(sheet,frame,x,y,height,dir,anchor=.5){
  const [sx,sy,sw,sh]=frame
  const width=sw*height/sh
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(dir,1)
  ctx.drawImage(art[sheet],sx,sy,sw,sh,-width*anchor,-height,width,height)
  ctx.restore()
}

const greenFrames=[
  [94,7,155,306],[370,20,205,293],[667,80,226,233],[988,6,212,300],
  [21,325,270,290],[378,330,196,285],[652,332,261,283],[1016,329,189,286],
  [43,639,256,291],[370,642,224,288],[647,636,269,294],[997,622,185,308],
  [34,946,263,249],[318,955,305,243],[650,950,273,295],[987,941,218,304]
]
const guestFrames={
  qiao:[[77,6,281,436],[493,10,319,430],[938,10,340,430],[1450,0,252,444],
        [59,456,345,423],[494,451,354,429],[899,456,416,424],[1406,449,309,433]],
  xiao:[[66,10,295,430],[492,12,345,428],[946,12,336,430],[1433,4,277,437],
        [36,469,373,409],[497,466,350,411],[897,469,429,410],[1386,468,359,409]]
}
function fighterFrame(pose,x,y,dir,bob){
  if(face==='hero'){
    const frame=greenFrames[pose]
    sprite(face,frame,x,y,frame[3]*.566+bob,dir,pose===8 ? .34 : pose===10 ? .4 : .5)
  }else{
    const i=[0,0,0,3,1,2,1,2,4,6,5,3,5,6,7,3][pose]
    const frame=guestFrames[face][i]
    sprite(face,frame,x,y,frame[3]*.399+bob,dir,i===4 ? .36 : .5)
  }
}

// Separate poses keep the ladle, grabbing hand, mouth and feet aligned with each action.
const beanFrames=[
  [17,0,463,512],[505,16,503,481],[1071,23,450,489],
  [0,531,516,489],[524,512,479,512],[1018,515,515,505]
]
const globeFrames=[
  [0,4,490,505],[510,5,507,506],[1031,2,501,510],
  [0,526,512,498],[512,530,512,494],[1024,525,512,499]
]
function prop(kind,x,y,h,angle=0){
  const coords=kind==='rock'?[15,669,557,564]:[635,651,601,585]
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  sprite('hotpot',coords,0,h/2,h,1)
  ctx.restore()
}
function drawPool(){
  const x=pool.x
  oval(x,511,104,18,'#691b2b','#ffdb65',3)
  oval(x,508,97,15,'#ed4420','#ff8722',3)
  for(let i=0;i<10;i++){
    const a=time*1.5+i*2.4
    oval(x+Math.cos(a)*79,508+Math.sin(a)*9,9,3,i%2?gold:'#9a1421')
    const y=497-(time*63+i*13)%51
    oval(x+Math.sin(6*i+time*.7)*63,y,3,4,'#ffae487d')
  }
}
function bossTell(){
  const b=boss,x=b.x,d=b.dir,s=b.state
  const u=b.duration?1-clamp(b.left/b.duration,0,1):0
  if(s==='summon')warning(b.spawnX,108,mint,u)
  if(s==='sob'){
    oval(x,412,108+63*u,96+60*u,'#80dcff30','#90eaff',4)
    arc(x,392,127,u,cream,7)
    for(let i=0;i<6;i++){
      const a=i*1.047+time*3
      oval(x+127*Math.cos(a),392+127*Math.sin(a),6,11,'#8edfff')
    }
  }
  if(s==='ladle'||s==='fist'){
    const reach=s==='fist'?249:233
    warning(x+d*reach/2,reach/2,red,u)
  }
  if(s==='rock')warning(b.aimX,100,'#ff8343',u*.48)
  if(s==='discard'){
    const tip=x+d*800
    ctx.save()
    ctx.setLineDash([12,9])
    path([x,432,tip,432],'','#ffcb66',5)
    ctx.restore()
    for(let i=0;i<3;i++){
      const xx=x+(248+i*38+190*u)*d
      path([xx-12*d,412,xx,431,xx-12*d,450],'',gold,6)
    }
  }
}
function drawBoss(){
  const b=boss,x=b.x,y=floor,d=b.dir,s=b.state
  const u=b.duration?1-clamp(b.left/b.duration,0,1):0
  const stride=b.walking?Math.sin(time*(b.memory?16:9)):0
  const bob=b.walking?Math.abs(stride)*7:Math.sin(time*4)*2
  const mini=b.bar===1||film&&film.t<4.1
  ctx.save()
  if(b.blink>0){ctx.shadowBlur=26;ctx.shadowColor=cream}
  if(mini){
    const i=film||s==='wail'?4:s==='bite'?5:s==='swipe'?3:
      ['summon','ladle','sob'].includes(s)?2:stride>0?1:0
    const jitter=s==='sob'?Math.sin(time*80)*5*u:0
    sprite('bean',beanFrames[i],x+jitter,y-bob,b.h,-d,i===3 ? .655:.5)
    if(s==='swipe'){
      ctx.beginPath()
      ctx.arc(x,403,156,d<0?2.48:-1.5,d<0?4.6:.67)
      paint('',cream,7*(1-u)+1)
    }
  }else{
    const i=s==='discard'||s==='fist'||s==='rock'&&u>.48?2:
      s==='smash'?3:s==='rock'?4:s==='sip'?5:stride>0?1:0
    const height=i===5?b.h*.79:b.h
    if(b.memory>0){
      ctx.save()
      ctx.globalAlpha=.5
      ctx.shadowColor=pink
      ctx.shadowBlur=23
      sprite('bean',beanFrames[1],x-d*142,y-25,212,-d)
      ctx.restore()
      for(let k=0;k<6;k++)label('✦',x+Math.cos(k*2.1+time)*156,y-183+Math.sin(k*2.1+time)*137,19,pink,'center',4)
    }
    sprite('globe',globeFrames[i],x,y-bob,height,-d,i===3 ? .6:.5)
    if(s==='discard'){
      const wind=u**4
      prop('ladle',x+d*(113-27*wind),214+214*wind,134-21*wind,1.53+wind*(TAU-1.53))
    }
    if(s==='rock'){
      const lift=clamp((u-.19)*2.65,0,1)
      prop('rock',x+d*78,479-lift*304,104+lift*53,-lift*.27)
    }
    if(s==='sip'&&pool&&!b.stun){
      const t=(b.duration-b.left)-.2-b.sips*1.13
      if(t>=0&&t<.78){
        for(let j=0;j<9;j++){
          const progress=(t*1.87+j/9)%1
          const tx=pool.x+(x+65*d-pool.x)*progress+7*Math.sin(7*progress)
          oval(tx,506-174*progress,9,12,j%2?'#ff982d':'#fc4217',gold,1)
        }
      }
      for(let j=0;j<2;j++)oval(x-15+j*30,y-height-16,10,10,j<b.sips?gold:ink,cream,2)
    }
  }
  ctx.restore()
  if(film)return
  if(b.stun>0){
    const ty=y-(s==='sip'?b.h*.79:b.h)-17
    rect(x-68,ty-19,136,37,'#191832f5',13,gold,2)
    label('眩晕 '+(Math.ceil(b.stun*10)/10).toFixed(1)+' 秒',x,ty,19,gold)
    stunStars(x,ty-26)
    return
  }
  const calls={summon:'上菜！',bite:'开吃！',sob:'绷不住了…',wail:'哇啊啊！',ladle:'炒勺横扫',
    discard:'飞勺！',rock:'巨石投掷',fist:'重拳',approach:'好香啊…',sip:'狂吸两口'}
  if(calls[s]){
    const ty=s==='sip'?y-74:Math.max(132,y-b.h-32)
    const tx=clamp(x,87,W-87)
    const w=calls[s].length*21+34
    rect(tx-w/2,ty-19,w,37,'#13132fee',13,cream,2)
    label(calls[s],tx,ty,20,s==='sip'||s==='bite'?mint:gold)
  }
}
function bossHud(){
  const x=touch?467:411,y=17,w=458,ratio=boss.hp/bossHealth[boss.bar-1]
  rect(x,y,w,82,'#0b1028ef',19,'#f9994b',3)
  label('碳水酵母',x+20,y+23,19,gold,'left')
  label(bossName(),x+w/2+16,y+23,23,cream)
  label(boss.bar===1?'Ⅰ':'Ⅱ',x+w-35,y+23,24,'#ffaf79')
  rect(x+19,y+43,w-38,20,'#43223a',6)
  const healing=boss.state==='sip'&&!boss.stun&&boss.hp<bossHealth[1]
  if(ratio)rect(x+19,y+43,(w-38)*ratio,20,healing?mint:boss.memory?pink:'#fb5b45',6)
  label(boss.hp+' / '+bossHealth[boss.bar-1],x+w/2,y+53,15,cream,'center',3)
  const power=boss.bar===1?boss.pressure/1.5:boss.memory/4.8
  if(power>0)rect(x+19,y+67,(w-38)*power,6,boss.bar===1?'#85ddff':pink,3)
  if(boss.memory>0&&!boss.stun){
    rect(512,108,256,37,'#641945df',13,pink)
    label('陷入回忆  ·  '+boss.memory.toFixed(1)+' 秒',640,126,20,cream)
  }
}
function bossHint(){
  const b=boss
  if(b.stun>0)return '首领眩晕中，趁机追击！'
  if(!started)return '按方向键开战　·　持续攻击会让她爆哭，震开全场'
  if(b.state==='discard'||shots.some(a=>a.kind==='ladle'))return '现在能动了！跳起或按 O 躲开飞勺'
  if(b.state==='bite')return '她在偷吃！抢先打掉食物，阻止回血'
  if(b.state==='sob')return '要爆哭了！她会把全场震开'
  if(b.state==='sip')return '吸油时每秒回血 '+oilHealPerSecond+' 点，趁她坐下全力攻击！'
  if(b.memory)return '她觉得自己只有 88 斤！小心快速连拳'
  if(b.state==='rock'||shots.some(a=>a.kind==='rock'))return '巨石已锁定落点，离开地面的橙圈'
  if(b.state==='approach')return '辣油引走了碳水教母，跟上去抢攻'
  if(foes.some(e=>e.kind==='pot'))return '击败火锅超人可回复 36 点生命'
  return b.bar===1?'持续攻击会引发爆哭，小心她抓食物回血':'躲过重拳，等她坐下喝辣油时反击'
}
function drawFilm(){
  const t=film.t
  if(t<.9){
    rect(0,0,W,73,ink)
    rect(0,620,W,100,ink)
    label('哇啊啊啊啊！',640,663,40,'#b8eaff')
    return
  }
  const u=clamp((t-2.1)/2,0,1)
  ctx.save()
  rect(0,0,W,H,'#190d30f2')
  const cx=640, cy=395
  for(let i=0;i<68;i++){
    const a=i*TAU/68, r=268+83*Math.sin(time*6+i*29)
    path([cx+r*Math.cos(a),cy+r*Math.sin(a),cx+895*Math.cos(a-.044),cy+895*Math.sin(a-.044),
      cx+895*Math.cos(a+.044),cy+895*Math.sin(a+.044)],i%2?'#aa2a52':'#f66836')
  }
  if(t<4.1){
    if(t<2.1){
      const h=320+Math.min(1,(t-.9)*3)*104
      sprite('bean',beanFrames[4],640,592,h,1)
    }else{
      const size=538+u*120
      ctx.drawImage(art.gulp,cx-size/2,cy-size*.64,size,size)
    }
    for(const piece of film.pieces){
      const enter=clamp((t-.9-piece.delay*.68)*3.7,0,1)
      const q=clamp((u-piece.delay*.44)/.56,0,1)
      if(!enter||q>=1)continue
      const angle=piece.angle+(t-.9)*1.55+q*2.4
      const radius=piece.radius*(1-q*q)
      const x=cx+Math.cos(angle)*radius,y=cy+Math.sin(angle)*radius*.54
      const h=piece.height*enter*(1-q**3)
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(angle*1.51)
      sprite('mobs',food[piece.kind].frames[0],0,h/2,h,1)
      ctx.restore()
    }
  }else{
    const f=clamp((t-4.1)/.47,0,1)
    const height=156+345*(1-(1-f)**3)+Math.sin(f*Math.PI)*42
    sprite('globe',globeFrames[2],640,606,height,1)
    prop('ladle',471,171,149,.3)
    if(f<1)rect(0,0,W,H,'rgba(255,244,197,'+(1-f)+')')
  }
  rect(0,0,W,70,ink)
  rect(0,615,W,105,ink)
  label('碳 水 酵 母',640,34,25,gold)
  label(t<2.1?'再来三十六份！':t<4.1?'一  口  闷  ！':'碳 水 教 母',640,667,43,t<4.1?cream:gold)
  ctx.restore()
}

function pearl(x,y,r){
  oval(x,y,r,r,'#321932',ink,1.8)
  oval(x-r*.26,y-r*.37,r*.36,r*.21,'#a67c99')
}
function drawBoba(e,by,ht){
  const brewing=e.state==='brew',u=brewing?1-e.left/e.duration:0
  const pulse=brewing?Math.sin(u*38)*u:0
  ctx.save()
  ctx.translate(e.x,by)
  ctx.scale(e.dir,ht/e.h)
  // Boots, swinging fists and a broad, sealed cup with a bent striped straw.
  for(const d of [-1,1]){
    const hop=e.state==='walk'?Math.sin(e.phase)*d*4:0
    oval(18*d+4,-8+hop,16,9,'#713352',ink,4)
    oval(18*d+8,-11+hop,7,2.5,'#fba3a9')
    const fy=-55+10*d-18*u
    path([29*d,-65,49*d,fy],'',ink,11)
    oval(49*d,fy,11,13,'#ffd994',ink,4)
    oval(49*d+2,fy-5,5,3,cream)
  }
  const bend=brewing?1:0
  const tube=[8,-104,17,-144,30,-144,53,-119-19*(1-bend)]
  path(tube,'',ink,18)
  path(tube,'','#ef3767',11)
  path([12,-119,14,-127],'',cream,11)
  path([35,-144+5*bend,40,-143+11*bend],'',cream,9)
  oval(53,-119-19*(1-bend),5,7,ink,'#ff8595',2)
  ctx.save()
  ctx.translate(0,-65)
  ctx.scale(1+u*.13+pulse*.025,1-u*.05)
  ctx.translate(0,65)
  const cup=[-42,-111,42,-111,31,-20,23,-13,-23,-13,-31,-20]
  path(cup,gradient(-111,99,[[0,'#fff3cf'],[.32,'#ffc679'],[.78,'#d6803b'],[1,'#813653']]),ink,5)
  ctx.save()
  ctx.clip()
  path([-42,-95,-8,-89,13,-98,44,-91,43,-112,-42,-112],'#fff4d1')
  for(let i=0;i<6;i++)oval(-35+14*i,-93+Math.sin(i+time*4)*3,9,5,'#fff4d1')
  for(const [x,y,r] of [[-25,-38,8],[-10,-42,7],[6,-38,9],[23,-42,8],[-19,-24,9],[-2,-24,8],[16,-24,9]])
    pearl(x,y+Math.sin(time*5+x)*(1+4*u),r)
  path([-34,-89,-28,-35],'','#fffae793',5)
  ctx.restore()
  rect(-47,-119,94,15,'#ff5375',7,ink,4)
  rect(-41,-116,79,4,'#ffdabd',2)
  for(const d of [-1,1]){
    const x=5+17*d
    oval(x,-74,10,12,cream,ink,3)
    oval(x+3,-73,5,8,ink)
    oval(x+4,-77,2,2,cream)
    path([x-11*d,-80,x+10*d,-90-3*u],'',ink,5)
    oval(5+24*d,-60,5+4*u,3+3*u,'#f16c55')
  }
  if(brewing)oval(5,-56,5+u*3,5+u*3,ink,cream,2)
  else path([-5,-58,3,-52,16,-60],'',ink,4)
  ctx.restore()
  if(brewing){
    arc(53,-119,20,u,tea.color,5)
    oval(53,-119,4+u*9,4+u*9,tea.color,cream,2)
    pearl(53,-119,3+u*4)
  }
  ctx.restore()
}
function drawTea(a){
  ctx.save()
  ctx.translate(a.x,floor-a.z)
  ctx.scale(a.dir,1)
  ctx.rotate(-Math.atan2(a.vz,a.speed))
  const tail=Math.min(1,a.t*6)
  for(let i=4;i>=1;i--){
    const r=12-i*1.6,x=-i*19*tail,y=Math.sin(a.t*22+i*5)*8*tail
    oval(x,y,r*1.55,r,tea.color,ink,2)
    if(i%2===0)pearl(x,y,r*.69)
    else oval(x,y-4,r*.7,2,cream)
  }
  oval(0,0,23,16,tea.color,ink,3)
  oval(2,-7,12,4,cream)
  pearl(5,2,10)
  ctx.restore()
}
function drawFoe(e){
  if(e===boss)return drawBoss()
  const {state:s,kind:k,x,h,color}=e
  const active=['rocket','roll','spin','heal','shoot','lash','punch','land'].includes(s)
  const frame=e.frames?.[Number(active)]
  const by=floor-e.z
  const ht=e.caught ? h*clamp(boss.left/boss.duration+.25,.25,1) : h+(s==='walk'?Math.sin(time*4+e.phase)*2.6:0)
  const y=by-ht
  ctx.save();JunmanImpact.tumble(ctx,e,x,by,true)
  if(e.blink>0||s==='heal'){
    ctx.shadowBlur=19
    ctx.shadowColor=s==='heal'?mint:cream
  }
  if(k==='boba')drawBoba(e,by,ht)
  else if(k==='donut'&&active){
    ctx.translate(x,by-h/2)
    ctx.rotate(s==='roll'?e.phase:time*e.dir*8)
    sprite('mobs',frame,0,h/2,h,-e.dir)
  }else{
    const whip=k==='snail'&&active
    const height=ht*(whip ? .9 : active&&k==='soda' ? .83 : 1)
    sprite(k==='pot'?'hotpot':e.elite?'bowls':'mobs',frame,x,by,height,-e.dir,k==='pot'&&active ? .65 : whip ? .65 : k==='chicken'&&active ? .61 : .5)
  }
  ctx.restore()
  if(e.caught)return
  const width=e.elite?172:99, tx=clamp(x,width*.55,W-width*.55)
  const signals={brew:'蓄力喷射',launch:'冲拳',wind:'出拳',spin:'滚动',whip:'米粉鞭',aim:'跳砸',leap:'跳砸',heal:'回血中',dizzy:'眩晕',shoot:'气泡'}
  const signal=signals[s]
  const tip=e.elite&&k!=='pot' ? (signal?e.name+' · '+signal:'精英 · '+e.name) : signal||e.name
  const col=s==='heal'?mint:s==='dizzy'?gold:signal?'#ff956b':color
  const ty=Math.max(126,y-26)
  rect(tx-width/2,ty-16,width,34,'#0b1028e8',9,e.elite?gold:ink,2)
  label(tip,tx,ty-3,e.elite?19:17,col)
  rect(tx-width/2+6,ty+8,width-12,6,'#55263b',3)
  rect(tx-width/2+6,ty+8,(width-12)*e.hp/e.max,6,e.elite?'#ff7151':color,3)
  if(s==='dizzy')stunStars(x,ty-26)
}
function stunStars(x,y){
  for(let i=0;i<3;i++)label('✦',x+Math.cos(time*7+i*2.1)*36,y+Math.sin(time*7+i*2.1)*6,22,gold,'center',3)
}
function warning(x,r,color,ratio){
  oval(x,floor,r,19,color+'45',ink,6)
  oval(x,floor,r,19,'',color,3)
  oval(x,floor,r*ratio,18*ratio,color+'74',cream,1.6)
}
function tell(e){
  if(e===boss)return bossTell()
  if(e.caught)return
  const {state:s,x,dir:d}=e, u=e.duration?1-e.left/e.duration:0
  if(s==='brew'){
    const px=x+53*d,py=floor-e.z-119
    const reach=Math.min(640,e.slope<0?(floor-py)/-e.slope:Infinity)
    ctx.save()
    ctx.setLineDash([12,10])
    ctx.lineDashOffset=-time*42
    const ray=[px,py,px+d*reach,py-reach*e.slope]
    path(ray,'',ink,7)
    path(ray,'',u>.74?'#ff725a':tea.color,4)
    ctx.restore()
    for(const t of [.28,.58,.88]){
      const dx=reach*t
      const ax=px+d*dx,ay=py-e.slope*dx
      path([ax-9*d,ay-7,ax,ay,ax-9*d,ay+7],'',cream,3)
    }
  }
  if(s==='aim'||s==='leap')warning(e.to,141,'#ff5539',s==='aim'?u*.47:.47+.53*u)
  if(['wind','whip','spin','launch'].includes(s)){
    const range=s==='whip'?462:s==='spin'||s==='launch'?490:164
    const color=s==='whip'?'#fff09a':s==='spin'?pink:'#ff684b'
    rect(x+(d<0?-range:0),floor-12,range,14,color+'60',6)
    rect(x+(d<0?-range*u:0),floor-5,range*u,5,color,3)
    for(let i=1;i<=3;i++){
      const px=x+d*(range-27*i+10*u)
      path([px-d*9,481,px,491,px-d*9,501],'',color,5)
    }
  }
  if(s==='heal'){
    const other=e.target
    const x2=other.x,y2=floor-other.z-other.h*.61
    ctx.save()
    ctx.setLineDash([13,8])
    ctx.lineDashOffset=-time*56
    path([x,floor-82,x2,y2],'',mint,5)
    ctx.restore()
    arc(x,floor-78,63,u,mint,5)
    for(let i=0;i<4;i++){
      const a=time*3+i*Math.PI/2
      label('+',x2+64*Math.cos(a),y2+64*Math.sin(a),33,mint,'center',4)
    }
  }
}
function drawWhip(e){
  const distance=462*Math.min(1,e.left/.26)
  for(let i=-1;i<=1;i++)for(const line of [true,false]){
    ctx.beginPath()
    for(let n=0;n<=44;n++){
      const u=n/44
      ctx.lineTo(e.x+e.dir*distance*u,431+i*8+Math.sin(u*13+time*16+i)*11)
    }
    paint('',line?ink:cream,line?9:5)
  }
}
function drawShot(a){
  if(a.kind==='tea')return drawTea(a)
  const x=a.x,y=floor-a.z
  if(a.kind==='rock'){
    warning(a.to,100,'#ff8343',.48+.52*a.t/a.duration)
    prop('rock',x,y,126,a.t*4)
  }else if(a.kind==='ladle'){
    prop('ladle',x,y,113,a.t*14*a.dir)
  }else if(a.kind==='pepper'){
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(a.dir,1)
    path([-59,19,-8,5,-18,-23,4,-16,1,-51,28,-10,31,17],'#ff5128',ink,3)
    path([-43,18,6,9,5,-12,20,4,24,15],gold)
    ctx.restore()
  }else{
    oval(x,y,20,20,'#27eec197',cream,3)
    oval(x-6,y-7,5,5,cream)
    oval(x-29*a.dir,y+9,6,6,'#78f9db9c',mint,2)
  }
}
function drawHazard(h){
  const u=1-h.t/h.total, bomb=h.kind==='bomb',color=bomb?pink:'#ffa332'
  warning(h.x,h.r,color,u)
  if(bomb){
    const y=floor-33-Math.abs(Math.sin(time*10))*9
    ctx.save()
    ctx.globalAlpha=.72+.28*Math.sin(22*time)
    sprite('mobs',food.donut.frames[1],h.x,y+29,67,1)
    ctx.restore()
    arc(h.x,y-4,39,u,cream,5)
    label('快爆了！',h.x,y-61,22,pink,'center',6)
  }else{
    const y=108+383*Math.max(0,1-h.t/.6)**2
    const x=clamp(h.x,74,W-74)
    ctx.save()
    ctx.setLineDash([9,9])
    path([x,y,x,floor-15],'','#ffbd57c0',3)
    ctx.restore()
    if(h.t>.6){
      rect(x-58,148,116,35,'#b7351a',12,gold,2)
      label('火锅热油',x,166,20,cream)
    }
    ctx.save()
    ctx.translate(x,y)
    ctx.beginPath()
    ctx.moveTo(0,-40)
    ctx.bezierCurveTo(7,-13,26,-13,22,7)
    ctx.bezierCurveTo(17,32,-22,29,-22,4)
    ctx.quadraticCurveTo(-21,-9,0,-40)
    paint('#fa5518','#ffda58',4)
    oval(-8,6,5,9,'#ffe689')
    oval(18,-26,5,8,'#ffb52b')
    ctx.restore()
  }
}
function drawFx(){
  for(const f of effects){
    const ratio=f.t/f.life
    ctx.globalAlpha=Math.min(1,ratio*2.6)
    if(f.kind==='junman-crack'||f.kind==='junman-foot')JunmanImpact.drawCrack(ctx,f.x,f.y,1-ratio,f.kind==='junman-crack')
    if(f.kind==='signature'){
      Hex.drawSignature(ctx,f.signature,1-ratio,f.x,f.y,f.power)
      ctx.globalAlpha=1
      continue
    }
    if(f.kind==='stab'||f.kind==='circle')bladeEffect(f,ratio)
    if(f.kind==='text')label(f.text,f.x,f.y,23+Math.max(0,ratio-.8)*22,f.color,'center',5)
    if(f.kind==='spark')path([f.x,f.y,f.x-f.vx*.042,f.y-f.vy*.042],'',f.color,4)
    if(f.kind==='ring')oval(f.x,f.y,f.radius*(1-ratio),f.radius*(1-ratio),'',f.color,8*ratio)
    if(f.kind==='splash'){
      const r=f.radius
      oval(f.x,f.y,r,18,f.color+'87',cream,3)
      for(let i=-4;i<=4;i++){
        const x=f.x+i*r/5
        const y=f.y-(1-Math.abs(i)/6)*(130+Math.cos(i*16)*47)*Math.sin(Math.PI*ratio)
        path([x-r/5,f.y,x+i*6,y,x+r/5,f.y],f.color)
        path([x-13,f.y,x+i*4,y*.68+f.y*.32,x+13,f.y],cream)
      }
    }
  }
  ctx.globalAlpha=1
}

function drawHexOrbs(){
  for(const orb of hexOrbs){
    const x=orb.x,y=floor-orb.z-Math.sin(time*4+orb.phase)*7
    ctx.save()
    ctx.shadowColor=mint;ctx.shadowBlur=24
    oval(x,y,43,43,'#63ffcb33',mint,3)
    ctx.shadowBlur=0
    path([x,y-29,x+25,y-15,x+25,y+15,x,y+29,x-25,y+15,x-25,y-15],cream,ink,4)
    path([x,y-19,x+16,y-10,x+16,y+10,x,y+19,x-16,y+10,x-16,y-10],mint,ink,2)
    label('?',x,y+1,24,ink)
    // 拾取进度显示在右下角普攻键上，球体旁只保留可拾取范围的淡圈，避免提示被人物遮挡。
    if(Math.abs(orb.x-me.x)<52&&me.z<125)oval(x,y,54,54,'',cream+'66',4)
    ctx.restore()
  }
}

function drawPickups(){
  for(const item of pickups){
    const x=item.x,y=floor-item.z-Math.sin(time*4+item.phase)*7
    ctx.save()
    if(item.kind==='energy'){
      ctx.shadowColor='#7ad9ff';ctx.shadowBlur=22
      oval(x,y,41,41,'#8fe0ff22','#8fe0ff',3)
      ctx.shadowBlur=0
      oval(x,y,25,25,'#0d2b4e',ink,4)
      path([x+5,y-20,x-11,y+2,x-1,y+2,x-6,y+20,x+11,y-1,x+1,y-1],'#9fe8ff',ink,2)
    }else if(item.kind==='dice'){
      ctx.shadowColor=mint;ctx.shadowBlur=22
      oval(x,y,41,41,'#63ffcb22',mint,3)
      ctx.shadowBlur=0
      rect(x-24,y-24,48,48,cream,10,ink,4)
      for(const [px,py] of [[-11,-11],[11,-11],[0,0],[-11,11],[11,11]])oval(x+px,y+py,4.5,4.5,ink)
    }else{
      const big=item.kind==='big',col=big?gold:red
      if(big){ctx.shadowColor=gold;ctx.shadowBlur=26}
      oval(x,y,big?46:38,big?46:38,big?'#ffe36a33':'#ffffff18',big?gold:'',big?3:0)
      ctx.shadowBlur=0
      oval(x-8,y+2,big?17:14,big?21:18,col,ink,3)
      oval(x+8,y+2,big?17:14,big?21:18,col,ink,3)
      rect(x-11,y-2,22,big?32:26,col,8)
      path([x-3,y-12,x+5,y-30],'',ink,4)
      oval(x+12,y-24,11,6,mint,ink,2)
      if(big)label('+',x,y+8,26,cream,'center',4)
    }
    ctx.restore()
  }
}

function hud(){
  // Portrait, health and energy share the native character and campaign stats.
  rect(46,17,332,86,'#0c122bee',23,'#3b4160',3)
  const [sx,sy,w]={
    hero:[105,9,122],maigei:[62,0,142],qiao:[100,10,225],xiao:[122,15,220]
  }[face]
  oval(65,60,47,47,character.color,ink,6)
  ctx.save()
  oval(65,60,40,40,ink)
  ctx.clip()
  ctx.drawImage(art[face],sx,sy,w,w,25,20,80,80)
  ctx.restore()
  label(character.name,124,38,23,cream,'left')
  label('Lv.'+p.level,353,38,18,gold,'right')
  rect(124,54,231,20,'#54283e',6)
  rect(124,54,231*p.hp/p.maxHp,20,mint,6)
  label(p.hp+' / '+p.maxHp,239,64,15,cream,'center',3)
  rect(124,81,231,10,'#3c3850',5)
  if(p.energy||skills.field)rect(124,81,231*(skills.field?skills.field/Combat.ultimateDuration(p,fieldDuration):p.energy/100),10,skills.field?'#bc93ff':gold,5)
  for(let i=1;i<5;i++)rect(124+231*i/5,81,2,10,ink)
  if(boss)bossHud()
  else{
    ctx.save()
    ctx.translate(640,0)
    path([-147,-8,147,-8,126,70,102,86,-102,86,-126,70],'#0c1026ef',ink,5)
    path([-140,-5,-120,66,-100,79,100,79,120,66,140,-5],'','#ffac53',3)
    label('热 量 城',-41,30,28,gold)
    label((wave+1)+' / '+waves.length+' 波',62,31,18,cream)
    for(let i=0;i<waves.length;i++)rect(-90+i*46,56,41,7,i<=wave?i===wave?gold:mint:'#404263',3)
    ctx.restore()
  }
  label('海克斯 '+Hex.activeCount()+
    (Hex.keptCount()?'　永久 '+Hex.keptCount():'')+
    (Hex.luck()?'　幸运 '+Hex.luck():'')+
    (Hex.dice()?'　重抽 '+Hex.dice():'')+Hex.stackText(),640,103,17,mint)
  rect(938,23,164,56,'#0e142eee',18,'#595070',2)
  label('击倒',978,50,19,cream)
  label(boss?level.kills:level.kills+' / '+totalFoes,1047,50,23,gold)
  for(const [type,x,y] of topKeys){
    if(type==='music'){SceneMusic.draw(ctx,x,y);continue}
    if(touch)oval(x,y,28,28,ink,cream,3)
    else oval(x,y,29,29,'#0e142eee','#827894',2)
    if(type==='pause'){
      if(paused)path([x-8,y-11,x+11,y,x-8,y+11],cream)
      else for(const offset of [-9,3])rect(x+offset,y-11,6,22,cream,2)
    }else{
      path([x-16,y-5,x-10,y-5,x-2,y-12,x-2,y+12,x-10,y+5,x-16,y+5],cream)
      if(muted){
        path([x+5,y-6,x+15,y+6],'',red,3)
        path([x+15,y-6,x+5,y+6],'',red,3)
      }else for(let i=0;i<2;i++){
        ctx.beginPath()
        ctx.arc(x-1,y,9+i*7,-.8,.8)
        paint('',cream,3)
      }
    }
  }
  if(sticky>0){
    const y=(skills.field||Hex.canTooth(p,skills.tooth)||skills.anger||skills.chargedSword||p.cd.lasso?151:111)+(sword.boost?48:0)
    rect(34,y,215,40,'#27172aee',11,tea.color,2)
    pearl(52,y+17,9)
    label('移速 −'+Math.round(tea.slow*100)+'%   '+(Math.ceil(sticky*10-1e-9)/10).toFixed(1)+'s',151,y+17,20,tea.color)
    rect(44,y+32,195*sticky/tea.duration,4,tea.color,2)
  }
  if(sword.boost>0){
    rect(34,111,300,40,'#091f32f0',10,mint)
    label('攻击 +30%  防御 +30%   '+sword.boost.toFixed(1)+' 秒',184,129,19,mint)
    rect(43,144,282*sword.boost/sword.maxBoost,4,mint,2)
  }
  if(p.cd.lasso){
    const y=sword.boost?159:111
    rect(211,y,167,33,'#161836f0',10)
    label('捆绑冷却 '+p.cd.lasso.toFixed(1)+'s',294,y+16,18,cream)
  }
  if(skills.field||skills.chargedSword||Hex.canTooth(p,skills.tooth)||skills.anger){
    const effect=skills.anger?'发怒！  F 捆绑':skills.field?(skills.fieldCharge?'蓄拳 '+skills.fieldCharge.time.toFixed(1)+' / 1.1s':(run.hero==='lengmian-junman'&&!skills.fieldSpent?'按住K聚力 ':'动漫力场 ')+skills.field.toFixed(1)+' s'):skills.chargedSword?'剑心  +'+(has('edge')?8:6):'回牙  '+(skills.tooth?.life??p.toothAgain).toFixed(1)+' s'
    const top=sword.boost?159:111
    rect(34,top,173,33,'#161836f0',10)
    label(effect,121,top+16,18,skills.anger?'#ff856e':skills.field?'#daaaff':gold)
  }
}
function touchButton([key,x,y,w,,name,color]){
  const prompt=key==='book'&&(started||!preview)?comboPrompt():null
  const bookReady=key==='book'&&!started&&preview
  const pick=key==='jab'?pickupFeedback():null
  const wait=key==='field'?skills.field||sword.boost:key==='step'&&skills.steps?0:p.cd[key]
  const second=key==='field'&&run.hero==='lengmian-junman'&&skills.field&&!skills.fieldSpent
  const off=key==='book'?!bookReady&&!prompt:key==='tooth'?!Hex.canTooth(p,skills.tooth):key==='step'?!skills.steps:!second&&(wait>0||key==='field'&&(p.energy<100||skills.move?.type==='dragon'))
  const caption=pick?'拾取':prompt?prompt[1].slice(2):bookReady?'海克斯':key==='field'?skills.fieldCharge?'蓄拳':second?'爆拳':p.energy+'%':off&&wait?wait.toFixed(1):''
  Disc.button(ctx,key==='book'&&!bookReady?'lasso':key,{color,off,on:held(prompt?.[0]||key),caption,progress:pick&&!pick.instant?pick.progress:prompt?prompt[2]:null,blade:knight})
}
function controls(){
  if(touch){
    rect(0,575,W,145,gradient(575,145,[[0,'#0b092000'],[1,'#100822ef']]))
    Disc.disc(ctx,held)
    for(const pad of pads)touchButton(pad)
  }else desktopButtons()
  const bossAction=boss&&(!started||['discard','sip','bite','sob'].includes(boss.state))
  const tip=bossAction?bossHint():!started?'按 A / D 或点方向键开打　·　按住 J 连击　·　P 暂停查看招式':
    hazards.some(h=>h.kind==='oil')?'注意落油！离开橙圈，热油也能烫晕敌人':
    hazards.some(h=>h.kind==='bomb')?'甜甜圈要炸了！跳起或冲出粉圈':boss?bossHint():waves[wave].tip
  ctx.font='900 19px "Microsoft YaHei", system-ui'
  const hint=knight&&preview&&!started?(touch?'点海克斯试装  ':'H 海克斯试装  ')+selectedCards.size+
    (touch?'/2　·　方向键开战　·　暂停查看连招':'/2　·　方向键开战　·　P 查看连招'):tip
  const width=ctx.measureText(hint).width+62
  rect(631-width/2,536,width,38,'#0c1025ee',18,'#52435d',2)
  label(hint,631,555,19,started?cream:gold)
}
function desktopButtons(){
  // Same dimensions, baseline, shape, palette and key cap as level 1.
  // Book/F is the existing blade-deck or contextual combo input, not a
  // replacement key; its actionable prompt and progress remain visible.
  const edge='#18132b',white='#fff9e8',yellow='#ffe047'
  rect(0,575,W,145,gradient(575,145,[[0,'#0b092000'],[1,'#100822ef']]))
  for(const [key,x,cy,w,binding,name,color] of pads){
    const prompt=key==='book'&&(started||!preview)?comboPrompt():null
    const bookReady=key==='book'&&!started&&preview
    const disabled=key==='book'?!bookReady&&!prompt:key==='tooth'?!Hex.canTooth(p,skills.tooth):
      key==='field'?!(run.hero==='lengmian-junman'&&skills.field&&!skills.fieldSpent)&&(p.energy<100||!!skills.field||!!sword.boost||skills.move?.type==='dragon'):
      key==='step'?!skills.steps:p.cd[key]>0
    const wait=key==='field'?skills.field||sword.boost:p.cd[key]
    const pick=key==='jab'?pickupFeedback():null
    const show=pick?'拾取':prompt?prompt[1].slice(2):bookReady?'海克斯':
      key==='field'?(knight?slash.name:skills.fieldCharge?'蓄拳':run.hero==='lengmian-junman'&&skills.field&&!skills.fieldSpent?'爆拳':p.energy===100?'力场就绪':'力场 '+p.energy+'%'):
      disabled&&wait?wait.toFixed(1):name
    const desc=key==='field'&&!skills.fieldCharge&&disabled&&wait?(skills.field||sword.boost).toFixed(1):show
    const on=held(prompt?.[0]||key),left=-w/2+3
    ctx.save();ctx.translate(x,cy+(on?4:0))
    const ribbon=(l,y,width,height,fill)=>path([l+10,y,l+width,y,l+width-10,y+height,l,y+height],fill,edge,4)
    const drawText=(val,y,size,fill,maxWidth=900)=>{
      ctx.font='1000 '+size+'px "Heiti SC","STHeiti","PingFang SC","Microsoft YaHei",system-ui,sans-serif'
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fill
      ctx.fillText(val,0,y,maxWidth)
      ctx.strokeStyle=fill;ctx.lineWidth=size*.021;ctx.strokeText(val,0,y,maxWidth)
    }
    ribbon(left,-29,w-7,70,edge)
    ribbon(left,-36,w-7,70,disabled?'#5b536c':color)
    const progress=pick&&!pick.instant?pick.progress:prompt?prompt[2]:null
    drawText(desc,progress!==null?-2:8,pick?22:21,disabled&&!pick?white:edge,w-26)
    if(progress!==null){rect(-w/2+20,13,w-40,10,edge);rect(-w/2+23,15,(w-46)*progress,6,yellow)}
    ribbon(-26,-46,52,26,edge)
    drawText(bookReady?'H':prompt?prompt[1].split(' ')[0]:binding,-33,16,white)
    if(key==='step')for(let i=0;i<2;i++)oval(28+i*13,-25,5,5,i<skills.steps?'#63ffcb':'#5b536c',edge,2)
    ctx.restore()
  }
}
function overlay(){
  if(paused){
    rect(0,0,W,H,'#060a20c9')
    rect(295,114,690,486,'#161932',30,gold,4)
    label('热量城  ·  已暂停',640,169,35,gold)
    const list=knight?[
      ['F','受击发怒，牛仔捆绑拉回攻击者抽一鞭，冷却 5 秒'],
      ['U → I','连刺每刺首次命中回 '+kit.punch.healPerThrust+' 血，末刺接拔刀自带 '+(has('uiPower')?55:35)+'% 蓄力'],
      ['I → O','蓄力按 O 穿身斩，消耗两招冷却'],
      ['O → U','一闪穿过敌人后，按 U 回身追刺'],
      ['K',slash.name+'眩晕 '+slash.stun+' 秒，攻防 +30% 持续 '+(has('kTime')?'5.4':'5')+' 秒'],
      ['剑心','一闪后下一剑伤害 +'+(has('edge')?8:6)+'，大招增益期间不攒能']
    ]:[
      ['A / D','左右移动，空格或 W 二段跳'],
      ['J / O','按住连续攻击，顺身可穿过敌人'],
      ['U / I',run.hero==='lengmian-junman'?'上勾拳后按 I 直接下砸，不用蓄力':'冲拳命中后在空中按 I 接飞踢'],
      ['I → U',run.hero==='lengmian-junman'?'独立长按 I 满蓄击飞；蓄力按 U 冲击波':'按住 I 蓄力，松手出招，蓄力时按 U 震开敌群'],
      ['K',run.hero==='lengmian-junman'?'满能K攻移速+50%；再长按K吸怪，松手/满蓄爆拳':'能量满时开启 '+Combat.ultimateDuration(p,fieldDuration)+' 秒力场，减速敌人'],
      [character.trait,character.desc]
    ]
    list.forEach(([key,desc],i)=>{
      label(key,355,232+i*39,20,mint,'left')
      label(desc,465,232+i*39,20,cream,'left')
    })
    rect(360,482,260,64,'#343958',16)
    rect(660,482,260,64,gold,16)
    label('L  返回菜单',490,514,23)
    label('P  继续战斗',790,514,23,ink)
    label('M  音效开关',640,571,16,'#bfb8d9')
  }else if(between&&!Hex.exitGuideActive(hexOrbs)){
    rect(395,194,490,128,'#0c1025ea',25,gold,3)
    const last=!!boss, entering=wave===waves.length-1
    label(last?'热量城  ·  清场！':entering?'首领来袭  ·  碳水酵母':'第 '+(wave+1)+' 波清场',640,238,36,gold)
    label(last?'击倒 '+level.kills+'    /    用时 '+Math.ceil(elapsed)+' 秒':entering?'补充体力  ·  迎战 88斤神秘女人':'休整回血  ·  准备下一波',640,285,21)
  }
}
function render(){
  SceneMusic.sync(paused||ended||hexPaused||Training.paused()||!!deck.book,!!boss)
  ctx.lineJoin=ctx.lineCap='round'
  if(deck.book){drawBook();return}
  ctx.save()
  if(!paused&&shake>0)ctx.translate(rand(-shake,shake),rand(-shake,shake))
  back()
  if(pool)drawPool()
  for(const e of foes)shadow(e.x,e.z,e.h*.43)
  shadow(me.x,me.z,64)
  for(const e of foes)tell(e)
  for(const e of foes){JunmanImpact.drawPullMark(ctx,e,e.x,floor-e.z,time);drawFoe(e)}
  drawHexOrbs()
  drawPickups()
  if(skills.anger){
    const x=skills.anger.x,y=floor-skills.anger.z-skills.anger.h-56+Math.sin(time*8)*4
    path([x-15,y,x+15,y,x,y+16],red,cream,3)
  }
  if(sticky>0){
    oval(me.x,floor-me.z-4,48,8,'#fca54ea6',tea.color,2)
    for(let i=-1;i<=1;i++)pearl(me.x+i*32,floor-me.z-9-6*Math.sin(time*8+i),6)
  }
  drawPlayerPose()
  for(const e of foes)if(e.state==='lash')drawWhip(e)
  for(const a of shots)drawShot(a)
  for(const h of hazards)drawHazard(h)
  drawFx()
  ctx.restore()
  if(flash)rect(0,0,W,H,'rgba('+(skills.field?'165,111,255,':'255,70,65,')+flash+')')
  if(film){
    drawFilm()
    if(!paused){
      const [,x,y]=topKeys[1]
      oval(x,y,24,24,ink,'#aaa3b6')
      rect(x-7,y-9,5,18,cream,2)
      rect(x+2,y-9,5,18,cream,2)
    }
  }else{
    hud()
    controls()
    if(!paused&&!ended)Hex.drawExitGuide(ctx,hexOrbs,me.x,0,o=>floor-o.z,time)
  }
  overlay()
}

let last=0
Object.defineProperty(window,'playable',{configurable:true,get:()=>playable})
function runGame(){
  if(!ready||running)return
  running=playable=true
  requestAnimationFrame(frame)
}
addEventListener('message',ev=>{if(ev.source===parent&&ev.data?.type==='go')runGame()})
function frame(now){
  // rAF 的时间戳可能早于复活回调里的 performance.now()，负 dt 会让特效寿命倒着走。
  const dt=clamp((now-last)/1000,0,.075)
  last=now
  if(!paused){
    const n=Math.max(1,Math.ceil(dt*120))
    for(let i=0;i<n;i++)update(dt/n)
    scene+=(Math.min(206,wave*48+me.x*.044)-scene)*dt*2
  }
  if(ended||shouldRenderFrame(now))render()
  if(!ended)requestAnimationFrame(frame)
}
rect(0,0,W,H,ink)
label('热量城  ·  夜市开张中',640,360,30,gold)
const loadList=['city','mobs','bowls','bean','globe','gulp','hotpot',face,...(knight?['maigei-skills','maigei-slash','azure-dragon']:skillArt['junman-poses']?['junman-poses']:[])]
loadTotal=loadList.length
if(parent!==window)parent.postMessage({type:'progress',value:0,label:'加载美术资源'},'*')
Promise.all(loadList.map(loadArt)).then(()=>{
  // The host must not open the input gate until both assets and the first scene are ready.
  // A failure in spawn/render is reported by the shared session error handler, without a ready.
  spawn(0)
  render()
  ready=true
  if(parent!==window)parent.postMessage({type:'ready'},'*')
  else runGame()
})

function drawPlayerPose(){
  if(Disc.kneel(ctx,me,held,!me.z&&me.vz<=0,floor-me.z,time,skills.move,held('jab')&&pickupFeedback())){
    if(skills.field&&run.hero==='lengmian-junman')JunmanImpact.drawFieldAura(ctx,me.x,floor,time,!skills.fieldSpent)
    return
  }
  Disc.pose(ctx,held,me.x,floor-me.z,!me.z,drawHero)
}
