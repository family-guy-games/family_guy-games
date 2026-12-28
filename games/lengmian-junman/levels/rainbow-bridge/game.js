// 彩虹桥：蛋白粉、锻炼值、腹肌弱点和红桥联姻。数值按第三章与公共首领接口。
const canvas=document.createElement('canvas')
canvas.width=1280;canvas.height=720
const canvasStyle=document.createElement('style')
canvasStyle.textContent='canvas{display:block;position:absolute;left:50%;top:50%;width:min(100vw,177.7778dvh);aspect-ratio:16/9;transform:translate(-50%,-50%);outline:none}@media(orientation:portrait){canvas{width:min(100dvh,177.7778vw);transform:translate(-50%,-50%) rotate(90deg)}}'
document.head.append(canvasStyle)
document.body.style.cssText='margin:0;overflow:hidden;background:#17112a;touch-action:none;user-select:none'
document.body.append(canvas)
const ctx=canvas.getContext('2d')

const {abs,min,max,cos,sin,PI,hypot,round}=Math
const clamp=(x,a,b)=>max(a,min(x,b))
const sign=x=>x<0?-1:1
const W=1280,H=720,FLOOR=560
const CHAPTER=3
const HP_SCALE=1.45
const ATK_BONUS=CHAPTER-1
const MINION_HP=round(54*HP_SCALE)
const MINION_ATK=9+ATK_BONUS
const MINION_SPEED=116
const HEAVY_ATK=18+ATK_BONUS
const DASH_ATK=16+ATK_BONUS
const SHOT_ATK=8+ATK_BONUS
const PROTEIN_HEAL=25
const MARRY_HEAL=5
const BARS=[480,600,600]
const FORM_NAME=['蓝桥','红桥','紫桥']
const FORM_COLOR=['#3d7dff','#e23b4a','#9b4dff']
const FORM_DARK=['#1d3f99','#8d1d2c','#5a2499']

const art={}
const knight=kit.style==='blade'
const slash=kit.ultimate
const fieldDuration=kit.ultimate.arena
const artSources={...Object.fromEntries(Object.entries(level.assets).map(([name,src])=>[name.replace(/\.(png|webp|jpg)$/,''),src])),portrait:fighter.image,...(knight?skillArt:{})}
let loadDone=0
const loadTotal=Object.keys(artSources).length
function reportLoading(){
  if(parent!==window)parent.postMessage({type:'progress',value:loadDone/Math.max(1,loadTotal),label:'加载美术资源 '+loadDone+' / '+loadTotal},'*')
}
if(parent!==window)parent.postMessage({type:'progress',value:0,label:'加载美术资源'},'*')
const assets=Object.entries(artSources).map(async([name,src])=>{
  const im=art[name]=new Image()
  im.src=src
  await im.decode()
  loadDone++
  reportLoading()
})
const heroFrames=[
  [94,7,155,306],[370,20,205,293],[667,80,226,233],[988,6,212,300],
  [21,325,270,290],[378,330,196,285],[652,332,261,283],[1016,329,189,286],
  [43,639,256,291],[370,642,224,288],[647,636,269,294],[997,622,185,308],
  [34,946,263,249],[318,955,305,243],[650,950,273,295],[987,941,218,304]
]
const touch=navigator.maxTouchPoints>0
const keys={ArrowLeft:'left',ArrowRight:'right',KeyA:'left',KeyD:'right',Space:'jump',KeyW:'jump',ArrowUp:'jump',KeyJ:'jab',KeyU:'punch',KeyI:'kick',KeyO:'step',KeyK:'field',Escape:'pause',KeyP:'pause',Enter:'accept'}
if(kit.counter)keys.KeyF=kit.counter
const heldKeys=new Set(),pointers=new Map(),down=new Map()
let buttons=[]

let me,boss,foes,cans,shots,waves,bits,fx,labels,effects
let mode,paused,clock,shake,banner,bannerT,intro,flash
let skills,marriage,train,strong,poseT,openT,spawned,bride,crackT
let deck,bladeView,engaged=false,audio
let hexOrbs=[],pickups=[],hexPaused=!!Hex.pending()
let playable=false,running=false,assetsReady=false
const canEquip=()=>preview&&knight&&!engaged&&mode==='play'&&!paused&&playable&&!hexPaused
function resetInputs(){
  heldKeys.clear();pointers.clear();down.clear();cancelCharge()
}
deck=createBladeDeck(canEquip,resetInputs,()=>skills)
const has=id=>deck.has(id)

function gaps(){
  const cracks=boss?boss.bar-1:0
  const list=[]
  if(cracks>=1)list.push([430,530])
  if(cracks>=2)list.push([760,870])
  return list
}
function solid(x){
  if(x<70||x>1210)return false
  return !gaps().some(([a,b])=>x>a&&x<b)
}
function gapAt(x){
  return gaps().find(([a,b])=>x>a&&x<b)
}
function deckSpans(){
  const spans=[]
  let x=70
  for(const [a,b] of gaps()){
    spans.push([x,a])
    x=b
  }
  spans.push([x,1210])
  return spans
}
function nearestSolid(x){
  if(solid(x))return x
  for(let d=8;d<700;d+=8){
    if(solid(x-d))return x-d
    if(solid(x+d))return x+d
  }
  return 200
}
function advance(body,dx,lo,hi,dt){
  if(body.hopTo){
    const dir=sign(body.hopTo-body.x)||body.dir||1
    body.x=clamp(body.x+dir*280*(dt||1/120),lo,hi)
    if(solid(body.x)&&((dir>0&&body.x>=body.hopTo)||(dir<0&&body.x<=body.hopTo)))body.hopTo=0
    return
  }
  const nx=clamp(body.x+dx,lo,hi)
  if(solid(nx)||(body.z||0)>8){
    body.x=nx
    return
  }
  const hole=gapAt(nx)||gapAt(body.x)
  if((body.z||0)<=0){
    body.vz=760
    body.z=1
    if(hole)body.hopTo=dx>=0?hole[1]+14:hole[0]-14
  }
  body.x=nx
}
function say(who,text,life=1.6){
  who.line=text;who.lineT=life
}
function pop(x,y,text,color='#fff9e8'){
  labels.push({x,y,text,color,life:.8})
}
function burst(x,y,color,n=18){
  for(let i=0;i<n;i++)fx.push({x,y,vx:(Math.random()-.5)*280,vy:-Math.random()*220,life:.35+Math.random()*.25,color})
}
function note(text,life=2.2){
  banner=text;bannerT=life
}
function unlockAudio(){
  if(audio)return
  const AC=window.AudioContext||window.webkitAudioContext
  if(!AC)return
  audio=new AC()
}
function sound(hz,end,len=.1,shape='sine',gain=.055){
  if(!audio||audio.state!=='running')return
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
  o.type=shape
  o.frequency.setValueAtTime(hz,t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+len)
  g.gain.setValueAtTime(gain,t)
  g.gain.exponentialRampToValueAtTime(.0001,t+len)
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t+len)
}
function effect(kind,x,y,color,life,extras={}){
  effects.push({kind,x,y,color,life,t:life,vx:0,vy:0,...extras})
}
function ripple(x,y,color,radius){
  effect('ring',x,y,color,.34,{radius})
}

function makeMinion(x,female){
  return {kind:'minion',x,z:0,vz:0,h:103,hp:MINION_HP,max:MINION_HP,dir:-1,stun:0,flash:0,female:!!female,carry:true,cool:.4,wind:0,line:'',lineT:0,elite:false}
}
function makeCan(x,z=0,fall=false){
  return {kind:'can',x,z,h:36,hp:1,vy:fall?-40:0,fall,held:false}
}
function resetFight(){
  me={x:180,z:0,dir:1,vz:0,dx:0,jumps:0,immune:0,stun:0}
  boss=level.boss(...BARS)
  Object.assign(boss,{kind:'boss',x:980,z:0,vz:0,h:220,max:BARS[0],dir:-1,stun:0,flash:0,phase:'intro',t:0,speed:72,rate:1,elite:true,line:'protein',lineT:2,pose:false,open:false,drink:0,scale:1.08,combo:0,cycle:0})
  foes=[]
  cans=[]
  shots=[]
  waves=[]
  bits=[]
  fx=[]
  labels=[]
  effects=[]
  hexOrbs=[]
  pickups=[]
  hexPaused=!!Hex.pending()
  marriage=null
  bride=null
  crackT=0
  train=0
  strong=false
  poseT=3.2
  openT=0
  spawned=0
  clock=0
  shake=0
  flash=0
  intro=2.4
  paused=false
  engaged=false
  mode='play'
  banner='彩虹桥 · 蓝桥'
  bannerT=2.4
  spawnOpening()
  bindSkills()
}
function spawnOpening(){
  foes.push(makeMinion(420,false),makeMinion(560,true),makeMinion(700,false))
  spawned=3
  cans.push(makeCan(500),makeCan(640))
}
function spawnHelpers(){
  if(spawned>=8)return
  const female=boss.bar===2||spawned%2===1
  foes.push(makeMinion(boss.x-140,female))
  spawned++
  if(spawned<8&&boss.bar>=2){
    foes.push(makeMinion(boss.x-220,boss.bar===2))
    spawned++
  }
}
function bindSkills(){
  skills=level.skills.realtime({
    level,me,has,
    walkSpeed:()=>Hex.speed(368),
    axis:()=>+heldKeys.has('right')-+heldKeys.has('left'),
    held:key=>heldKeys.has(key),
    lift,hit:onHit,stagger:(e,t)=>{e.stun=max(e.stun||0,t)},
    alive:()=>living(),
    floor:FLOOR,width:W,
    get foes(){return living()},
    get boss(){return boss},
    maxHealth:e=>e===boss?BARS[e.bar-1]:e.max,
    eligible:e=>e.hp>0,
    events:{
      pop,burst,effect,sound,ripple,quake:n=>{shake=max(shake,n)},
      field(){flash=.38;note(kit.ultimate.name)},
      phase(event,move){
        if(event==='start'&&move?.type==='dragon')note(kit.ultimate.name,1.2)
      }
    },
    colors:{mint:'#63ffcb',gold:'#ffe047',cream:'#fff9e8'}
  })
  bladeView=createBladeView({
    ctx,art,me,skills,deck,floor:FLOOR,fighterFrame,
    get time(){return clock},
    get started(){return true},
    get boss(){return boss}
  })
}
function living(){
  const list=foes.filter(e=>e.hp>0)
  if(boss&&boss.hp>0&&boss.phase!=='intro'&&boss.phase!=='defeated'&&boss.phase!=='transform')list.push(boss)
  if(bride&&bride.hp>0)list.push(bride)
  for(const can of cans)if(can.hp>0&&!can.held)list.push(can)
  return list
}
function lift(body,dt){
  body.vz=(body.vz||0)-2200*dt
  body.z=(body.z||0)+body.vz*dt
  if(body.z<=0&&solid(body.x)){
    body.z=0;body.vz=0;body.jumps=0
    body.hopTo=0
  }
  if(body.z<-220){
    if(body===me){
      body.x=nearestSolid(body.x)
      body.z=0;body.vz=0;body.jumps=0
      hurt(MINION_ATK,1,null)
      me.immune=max(me.immune,1.25)
      me.stun=0
      note('掉下桥了 · 跳过缺口',1.8)
    }else if(body===boss){
      body.x=nearestSolid(body.x)
      body.z=0;body.vz=0
    }else{
      body.hp=0
      body.z=0;body.vz=0
    }
  }
  body.x=clamp(body.x,80,1200)
}
function onHit(enemy,move){
  if(!enemy||enemy.hp<=0)return
  if(enemy.kind==='can'){
    smashCan(enemy)
    return
  }
  if(enemy===boss){
    hitBoss(move)
    return
  }
  if(!skills.connect(move,enemy))return
  enemy.flash=.12
  if(enemy.hp<=0){
    burst(enemy.x,FLOOR-40,'#f2c14e',22)
    pop(enemy.x,FLOOR-150,'击破','#ffe047')
    maybeDropHex(enemy)
    if(enemy===bride)endMarriage(false)
    foes=foes.filter(e=>e.hp>0)
  }
}
function hitBoss(move){
  if(marriage&&bride&&bride.hp>0){
    if(!skills.connect(move,bride))return
    bride.flash=.12
    pop(bride.x,FLOOR-150,'挡住了','#ffd0dc')
    if(bride.hp<=0){
      maybeDropHex(bride)
      endMarriage(false)
    }
    return
  }
  const nearAbs=me.z<150&&abs(me.x-boss.x)<150
  const weak=(boss.pose||boss.open)&&nearAbs
  if(!weak){
    if(move.attack.hit.has(boss))return
    move.attack.hit.add(boss)
    train=min(100,train+12)
    boss.flash=.1
    say(boss,'yeah',1.1)
    pop(boss.x,FLOOR-boss.h-20,'锻炼 +12','#ffd36a')
    if(train>=100)earlyForm()
    return
  }
  if(!skills.connect(move,boss))return
  boss.flash=.16
  boss.stun=max(boss.stun,move.heavy?.28:.12)
  say(boss,'yeah',1.2)
  pop(boss.x,FLOOR-boss.h-36,boss.pose?'破绽!':'打中了',boss.pose?'#ffe047':'#fff9e8')
  shake=max(shake,move.heavy?9:5)
  if(boss.hp<=0){
    boss.phase='defeated';boss.t=0;boss.pose=false
    note('紫桥崩解')
    return
  }
  if(boss.bar>1&&boss.hp===BARS[boss.bar-1]&&boss.phase!=='transform')beginForm(false)
}
function earlyForm(){
  train=0
  strong=true
  if(boss.bar>=BARS.length){
    boss.rate=1.35;boss.speed=150
    note('锻炼值涨满 · 紫桥狂暴')
    say(boss,'yeah',1.6)
    return
  }
  boss.hp=0
  const bars=BARS
  boss.hp=bars[boss.bar]
  boss.bar++
  beginForm(true)
}
function beginForm(early){
  const i=boss.bar-1
  boss.max=BARS[i]
  boss.phase='transform';boss.t=0
  boss.pose=false;boss.open=false
  boss.scale=i===0?1.08:i===1?1.12:1.28
  boss.h=i===2?250:220
  boss.cycle=0
  boss.speed=(i===0?72:i===1?148:120)*(strong?1.2:1)
  boss.rate=(i===0?1:i===1?1.25:1.15)*(strong?1.2:1)
  train=0
  marriage=null
  if(bride){bride.hp=0;bride=null}
  note((early?'锻炼值涨满 · ':'')+FORM_NAME[i]+(strong?' · 强化':''))
  say(boss,'yeah',1.5)
  burst(boss.x,FLOOR-80,FORM_COLOR[i],40)
  if(i>=1){
    crackT=1.8
    note('桥面裂开 · 跳过缺口',2.4)
    if(!solid(me.x)&&me.z<=12){
      me.x=nearestSolid(me.x)
      me.immune=max(me.immune,.9)
    }
  }
  if(boss.bar===2&&!boss.bigDropped){
    boss.bigDropped=true
    pickups.push({kind:'big',x:clamp(boss.x,90,W-90),z:46,phase:boss.x*.013})
  }
  spawnHelpers()
  if(i===1){
    if(!foes.some(e=>e.hp>0&&e.female)){
      foes.push(makeMinion(boss.x-160,true))
      spawned=min(8,spawned+1)
    }
    marriage={wait:2.4,active:false,tried:false}
  }
}
function smashCan(can){
  if(can.hp<=0)return
  can.hp=0
  burst(can.x,FLOOR-can.z-20,FORM_COLOR[0],16)
  pop(can.x,FLOOR-70,'打碎','#9ad0ff')
  if(boss)boss.stun=max(boss.stun,.35)
  missProtein()
}
function stealCan(can){
  if(can.hp<=0||can.held)return
  can.hp=0;can.held=true
  pop(me.x,FLOOR-150,'抢走蛋白粉','#9ad0ff')
  missProtein()
}
function maybeDropHex(e){
  if(!e||e.hexRolled||e.kind==='can'||e===boss)return
  e.hexRolled=true
  if(!Hex.shouldDrop(!!e.elite))return
  hexOrbs.push({x:clamp(e.x,72,W-72),z:55,phase:e.x*.013})
}
function applyHex(event){
  if(event.cancelled){hexPaused=false;frame();return}
  Object.assign(level.player,Adventure.stats(level.run,level.kills))
  level.player.hp=Math.min(level.player.maxHp,level.player.hp+(event.card?.heal||0))
  hexPaused=false
  resetInputs()
  pop(me.x,FLOOR-185,event.card?.name||'海克斯生效',mint)
  frame()
}
Hex.onChange(applyHex)
function missProtein(){
  if(!boss||boss.phase==='defeated')return
  boss.open=true
  openT=2.4
  boss.speed=max(40,boss.speed*.55)
  say(boss,'protein',1.4)
  note('没喝到蛋白粉 · 破绽')
}
function drinkCan(can){
  can.hp=0
  boss.hp=min(boss.max,boss.hp+PROTEIN_HEAL)
  boss.drink=4
  boss.speed=(boss.bar===1?72:boss.bar===2?148:120)*(strong?1.2:1)
  say(boss,'protein',1.3)
  pop(boss.x,FLOOR-boss.h-10,'+'+PROTEIN_HEAL,'#63ffcb')
}
function hurt(amount,dir,source,kind='melee'){
  if(mode!=='play'||!playable||hexPaused||me.immune>0||debug?.invincible)return
  const dealt=Hex.taken(skills.defend(amount),kind)
  level.player.hp=max(0,level.player.hp-dealt)
  me.stun=.28;me.immune=.7
  let nx=clamp(me.x-dir*36,80,1200)
  const hole=gapAt(nx)
  if(hole&&me.z<=8)nx=dir>0?hole[0]-10:hole[1]+10
  me.x=clamp(nx,80,1200)
  skills.remember(dir)
  if(source)skills.provoke(source)
  pop(me.x,FLOOR-160,'-'+dealt,'#ff4265')
  if(level.player.hp<=0){
    mode='lost'
    level.lose()
  }
}
function startMarriage(){
  if(!marriage||marriage.tried)return
  marriage.tried=true
  const girl=foes.find(e=>e.hp>0&&e.female)
  if(!girl){
    boss.open=true;openT=2.2
    note('联姻失败 · 破绽')
    say(boss,'protein',1.2)
    return
  }
  bride=girl
  foes=foes.filter(e=>e!==girl)
  bride.kind='bride'
  bride.carry=false
  marriage.active=true
  marriage.heal=1.2
  say(bride,'夫君，身体要紧',4.2)
  note('联姻 · 先打倒挡在前面的小兵')
}
function endMarriage(silent){
  if(bride)bride=null
  if(marriage)marriage.active=false
  if(!silent)note('婚约解除')
}

function tickMinion(e,dt){
  e.stun=max(0,e.stun-dt)
  e.flash=max(0,e.flash-dt)
  e.lineT=max(0,e.lineT-dt)
  if(e.stun>0||e.hp<=0)return
  const slow=skills.field>0?.2:1
  if(e.wind>0){
    e.wind-=dt
    if(e.wind<=0&&abs(e.x-me.x)<56&&abs(me.z-e.z)<50)hurt(MINION_ATK,e.dir,e)
    return
  }
  if(e.carry&&boss&&boss.phase!=='defeated'){
    e.dir=sign(boss.x-e.x)
    advance(e,e.dir*MINION_SPEED*dt*slow,90,1190,dt)
    if(abs(e.x-boss.x)<70&&solid(e.x)){
      e.carry=false
      cans.push(makeCan(e.x))
    }
  }else{
    e.dir=sign(me.x-e.x)
    advance(e,e.dir*MINION_SPEED*dt*slow,90,1190,dt)
    e.cool-=dt
    if(e.cool<=0&&abs(e.x-me.x)<52&&abs(me.z-e.z)<50){
      e.wind=.42
      e.cool=1.15
      e.dir=sign(me.x-e.x)||e.dir
    }
  }
}
function tickBride(dt){
  if(!bride||bride.hp<=0)return
  bride.flash=max(0,bride.flash-dt)
  bride.lineT=max(0,bride.lineT-dt)
  const stand=boss.x+boss.dir*110
  bride.dir=sign(me.x-boss.x)||boss.dir
  advance(bride,(stand-bride.x)*min(1,dt*6),90,1190,dt)
  if(marriage){
    marriage.heal-=dt
    if(marriage.heal<=0){
      boss.hp=min(boss.max,boss.hp+MARRY_HEAL)
      marriage.heal=2.4
      pop(boss.x,FLOOR-boss.h,'+'+MARRY_HEAL,'#ffd0dc')
    }
  }
}
function tickBoss(dt){
  const b=boss
  if(!b||b.phase==='defeated'){
    if(b&&b.phase==='defeated'){
      b.t+=dt
      if(b.t>.9&&mode==='play'){
        mode='won'
        level.win()
      }
    }
    return
  }
  b.flash=max(0,b.flash-dt)
  b.lineT=max(0,b.lineT-dt)
  b.stun=max(0,b.stun-dt)
  if(b.lineT<=0&&b.phase!=='pose')say(b,'protein',1.5)
  if(b.phase==='intro'){
    b.t+=dt
    if(b.t>1.1){b.phase='stalk';b.t=0}
    return
  }
  if(b.phase==='transform'){
    b.t+=dt
    if(b.t>1){b.phase='stalk';b.t=0;poseT=2.6}
    return
  }
  if(b.stun>0)return
  const slow=skills.field>0?.2:1
  const step=dt*slow
  b.t+=step*b.rate
  if(openT>0){
    openT-=step
    if(openT<=0){
      b.open=false
      b.speed=(b.bar===1?72:b.bar===2?148:120)*(strong?1.2:1)
    }
  }
  poseT-=step
  if(marriage&&!marriage.tried){
    marriage.wait-=step
    if(marriage.wait<=0)startMarriage()
  }
  if(b.phase==='pose'){
    b.pose=true
    if(b.t>2.1){b.pose=false;b.phase='stalk';b.t=0;poseT=3.2}
    return
  }
  if(b.phase==='recover'){
    if(b.t>(b.bar===1?.48:.34)){b.phase='stalk';b.t=0}
    return
  }
  if(poseT<=0&&b.phase==='stalk'){
    b.phase='pose';b.t=0;b.pose=true
    say(b,'yeah',1.7)
    return
  }
  const can=cans.find(c=>c.hp>0&&!c.held)
  if(can&&b.phase==='stalk'&&b.drink<=0){
    b.dir=sign(can.x-b.x)
    advance(b,b.dir*b.speed*step,140,1140,dt)
    if(abs(b.x-can.x)<46&&solid(b.x))drinkCan(can)
    return
  }
  b.drink=max(0,b.drink-step)
  if(b.phase==='stalk'){
    b.dir=sign(me.x-b.x)||-1
    advance(b,b.dir*b.speed*step,140,1140,dt)
    if(b.t>1.15/b.rate){
      b.t=0
      chooseAttack()
    }
    return
  }
  if(b.phase==='wind'){
    if(b.t>(b.bar===1?.62:b.bar===2?.48:.42)){
      b.phase=b.next
      b.t=0
      b.struck=false
    }
    return
  }
  if(b.phase==='punch'){
    if(b.t>.28&&!b.struck){
      b.struck=true
      if(abs(me.x-b.x)<130&&me.z<90)hurt(HEAVY_ATK,b.dir,b)
      shake=8
    }
    if(b.t>.7){b.phase='recover';b.t=0;b.struck=false}
    return
  }
  if(b.phase==='slam'){
    if(b.t>.32&&!b.struck){
      b.struck=true
      waves.push({x:b.x,dir:1,life:.7,hit:false},{x:b.x,dir:-1,life:.7,hit:false})
      shake=10
    }
    if(b.t>.86){b.phase='recover';b.t=0;b.struck=false}
    return
  }
  if(b.phase==='dash'){
    advance(b,b.dir*(b.bar===3?420:380)*step,140,1140,dt)
    if(!b.struck&&abs(me.x-b.x)<70&&me.z<80){
      b.struck=true
      hurt(DASH_ATK,b.dir,b)
    }
    if(b.t>.42){b.phase=b.bar>=2&&b.combo<2?'combo':'recover';b.t=0;b.struck=false}
    return
  }
  if(b.phase==='combo'){
    if(b.t>.18&&!b.struck){
      b.struck=true
      b.combo++
      if(abs(me.x-b.x)<110&&me.z<80)hurt(DASH_ATK,b.dir,b)
    }
    if(b.t>.32){
      b.struck=false;b.t=0
      b.phase=b.combo>=3?'recover':'combo'
      if(b.phase==='recover')b.combo=0
    }
    return
  }
  if(b.phase==='throw'){
    if(b.t>.35&&!b.struck){
      b.struck=true
      shots.push({x:b.x,z:90,vx:b.dir*340,vz:80,life:2})
    }
    if(b.t>.7){b.phase='recover';b.t=0;b.struck=false}
    return
  }
}
function chooseAttack(){
  const b=boss
  b.struck=false
  b.combo=0
  b.cycle=(b.cycle||0)+1
  if(b.bar===1)b.next=b.cycle%2?'slam':'punch'
  else if(b.bar===2)b.next=['dash','combo','throw'][b.cycle%3]
  else b.next=['slam','dash','throw'][b.cycle%3]
  b.phase='wind'
  if(b.bar===3&&Math.random()<.55)cans.push(makeCan(160+Math.random()*960,280,true))
  b.dir=sign(me.x-b.x)||-1
}
function tickWorld(dt){
  if(!playable||mode!=='play'||paused||hexPaused)return
  clock+=dt
  intro=max(0,intro-dt)
  bannerT=max(0,bannerT-dt)
  crackT=max(0,crackT-dt)
  shake=max(0,shake-dt*18)
  flash=max(0,flash-2.4*dt)
  skills.field=skills.field>dt+1e-9?skills.field-dt:0
  skills.tick(dt)
  if(!solid(me.x)&&me.z<=0)me.vz=min(me.vz,-40)
  for(const can of cans){
    if(can.hp<=0)continue
    if(can.fall){
      can.vy-=900*dt
      can.z+=can.vy*dt
      if(can.z<=0){
        can.z=0;can.fall=false
        if(!solid(can.x)){
          can.hp=0
          burst(can.x,FLOOR+20,'#9ad0ff',10)
        }else{
          if(abs(can.x-me.x)<Hex.pickupRadius(40)&&me.z<40)hurt(SHOT_ATK,sign(me.x-can.x)||1,boss,'ranged')
          burst(can.x,FLOOR-8,'#9ad0ff',10)
        }
      }
    }
    if(!can.fall&&abs(can.x-me.x)<Hex.pickupRadius(34)&&me.z<30)stealCan(can)
  }
  cans=cans.filter(c=>c.hp>0)
  for(const orb of hexOrbs){
    if(abs(orb.x-me.x)<Hex.pickupRadius(52)&&me.z<125){
      if(Hex.open()){
        orb.used=true;hexPaused=true;resetInputs()
        break
      }
    }
  }
  hexOrbs=hexOrbs.filter(orb=>!orb.used)
  for(const item of pickups){
    if(item.used||abs(item.x-me.x)>=Hex.pickupRadius(52)||me.z>=Hex.pickupRadius(125))continue
    item.used=true
    const heal=40+Hex.fruitHeal()
    level.player.hp=Math.min(level.player.maxHp,level.player.hp+heal)
    pop(me.x,FLOOR-170,'生命 +'+heal,gold)
  }
  pickups=pickups.filter(item=>!item.used)
  for(const e of foes){
    tickMinion(e,dt)
    lift(e,dt)
  }
  for(const e of foes)if(e.hp<=0)maybeDropHex(e)
  if(bride&&bride.hp<=0)maybeDropHex(bride)
  foes=foes.filter(e=>e.hp>0)
  tickBride(dt)
  if(bride&&bride.hp>0)lift(bride,dt)
  tickBoss(dt)
  if(boss&&boss.hp>0)lift(boss,dt)
  for(const s of shots){
    s.life-=dt
    s.vz-=600*dt
    s.x+=s.vx*dt
    s.z+=s.vz*dt
    if(s.life>0&&s.z<36&&abs(s.x-me.x)<36&&me.z<50){
      hurt(SHOT_ATK,sign(s.vx),boss,'ranged')
      s.life=0
    }else if(s.z<=0)s.life=0
  }
  shots=shots.filter(s=>s.life>0)
  for(const w of waves){
    w.life-=dt
    w.x+=w.dir*420*dt
    if(!solid(w.x))w.life=0
    else if(!w.hit&&abs(w.x-me.x)<40&&me.z<36){
      w.hit=true
      hurt(HEAVY_ATK,w.dir,boss,'ranged')
    }
  }
  waves=waves.filter(w=>w.life>0)
  for(const p of fx){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=500*dt}
  fx=fx.filter(p=>p.life>0)
  for(const p of labels){p.life-=dt;p.y-=28*dt}
  labels=labels.filter(p=>p.life>0)
  for(const f of effects){
    f.x+=f.vx*dt
    f.y+=f.vy*dt
    if(f.kind==='spark')f.vy+=800*dt
    f.t-=dt
  }
  effects=effects.filter(f=>f.t>0)
}

const ink='#18132b',cream='#fff9e8',gold='#ffe047',mint='#63ffcb'
function paint(fill,stroke,w=3){
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke()}
}
function oval(x,y,a,b,f,s,w){ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,PI*2);paint(f,s,w)}
function rect(x,y,w,h,f,r=0,border='',width=2){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);paint(f,border,width)
}
function text(v,x,y,size,f='#fff9e8',align='center'){
  ctx.font='700 '+size+'px "WenQuanYi Micro Hei","PingFang SC","Microsoft YaHei",sans-serif'
  ctx.textAlign=align;ctx.textBaseline='middle'
  ctx.lineWidth=3;ctx.strokeStyle='#18132b';ctx.strokeText(v,x,y)
  ctx.fillStyle=f;ctx.fillText(v,x,y)
}
function label(v,x,y,size,f=cream,align='center',outline=0){
  ctx.font='900 '+size+'px "WenQuanYi Micro Hei","PingFang SC","Microsoft YaHei",sans-serif'
  ctx.textAlign=align;ctx.textBaseline='middle'
  if(outline){ctx.strokeStyle=ink;ctx.lineWidth=outline;ctx.strokeText(v,x,y)}
  ctx.fillStyle=f;ctx.fillText(v,x,y)
}
function arc(x,y,r,ratio,color,width=4){
  ctx.beginPath();ctx.arc(x,y,r,-PI/2,PI*2*clamp(ratio,0,1)-PI/2);paint('',color,width)
}
function shadow(x,z,w){oval(x,FLOOR-z-2,w,8,'#00000066')}
function poly(pts,f,s,w,closed=true){
  ctx.beginPath();ctx.moveTo(pts[0],pts[1])
  for(let i=2;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1])
  if(closed)ctx.closePath()
  paint(f,s,w)
}
function hit(x,y,w,h,key){buttons.push({x,y,w,h,key})}
function bubble(who,x,y){
  if(!who||!who.line||who.lineT<=0)return
  ctx.save()
  ctx.font='700 22px "WenQuanYi Micro Hei","PingFang SC","Microsoft YaHei",sans-serif'
  const w=max(78,ctx.measureText(who.line).width+28)
  const h=38
  const bx=clamp(x,w/2+10,W-w/2-10)
  const by=clamp(y,h/2+118,H-h/2-8)
  ctx.fillStyle='#fff9e8'
  ctx.strokeStyle='#18132b'
  ctx.lineWidth=3
  ctx.beginPath()
  ctx.roundRect(bx-w/2,by-h/2,w,h,10)
  ctx.fill();ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(bx-8,by+h/2-1);ctx.lineTo(bx,by+h/2+10);ctx.lineTo(bx+8,by+h/2-1)
  ctx.closePath();ctx.fill();ctx.stroke()
  ctx.fillStyle='#18132b'
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(who.line,bx,by)
  ctx.restore()
}
function drawSprite(img,x,y,h,dir=1,flip=false){
  if(!img||!img.width)return
  const w=img.width*h/img.height
  ctx.save()
  ctx.translate(x,y)
  ctx.scale((flip?-dir:dir),1)
  ctx.drawImage(img,-w/2,-h,w,h)
  ctx.restore()
}
function strokeLine(points,color,width){
  ctx.beginPath();ctx.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.stroke()
}
function drawBoss(){
  const b=boss
  if(!b)return
  const img=art[['boss-blue','boss-red','boss-purple'][b.bar-1]]
  const x=b.x,y=FLOOR-b.z
  const h=(b.bar===3?392:348)*b.scale*(b.phase==='transform'?1.04:1)
  ctx.save()
  if(b.flash>0)ctx.globalAlpha=.72
  drawSprite(img,x,y,h,b.dir)
  ctx.restore()
  if(b.pose){
    const top=y-h*0.72
    ctx.strokeStyle='#ffe047';ctx.lineWidth=4
    ctx.strokeRect(x-46,top,92,h*0.22)
    text('腹肌弱点',x,top-16,16,'#ffe047')
  }
  if(b.stun>0||b.open){
    for(let i=0;i<3;i++)text('✦',x-70+cos(clock*7+i*2.1)*28,y-h*0.62+sin(clock*7+i*2.1)*8,22,'#ffe047')
    label(b.stun>0?'眩晕':'破绽',x-70,y-h*0.62-28,20,'#ffe047','center',5)
  }else if(b.phase==='recover'){
    label('反击',x-70,y-h*0.55,22,'#ffe047','center',5)
  }
}
function fighterFrame(pose,x,y,dir,bob){
  const n=clamp(pose|0,0,15)
  if(run.hero==='lengmian-junman'&&art.hero){
    const [u,v,w,h]=heroFrames[n]
    const s=.546
    ctx.save();ctx.translate(x,y);ctx.scale(dir*s,s)
    ctx.drawImage(art.hero,u,v,w,h,-w/2,-h+7+bob,w,h)
    ctx.restore()
    return
  }
  const flower=run.hero==='qiao-bu-re',coat=flower?'#30283b':'#576fdc'
  const stride=n>=4&&n<=7?sin(n*PI/2)*46:n===3?32:12
  const kick=n===12?118:0,reach=[8,9,10,11,13].includes(n)?94:0
  const s=.546
  ctx.save();ctx.translate(x,y);ctx.scale(dir*s,s)
  for(const side of [-1,1]){
    const foot=side*(stride+18)+(side>0?kick:0),top=side>0?-kick*.7:0
    strokeLine([side*18,-106,foot,top-12],'#18132b',39)
    strokeLine([side*18,-106,foot,top-12],flower?'#657991':'#38304b',31)
    oval(foot+6,top-10,26,12,'#fff9e8','#18132b',4)
  }
  oval(0,-139,51,61,coat,'#18132b',5)
  for(const side of [-1,1]){
    const dx=side>0?58+reach:-48,dy=n===11?-254:-128-reach*.45
    strokeLine([side*34,-164,dx,dy],'#18132b',34)
    strokeLine([side*34,-164,dx,dy],coat,25)
    oval(dx,dy,18,18,'#ffdaa6','#18132b',4)
  }
  const [cx,cy,size]=fighter.crop
  ctx.save();oval(0,-229,62,62,'#fff9e8','#18132b',7);ctx.clip()
  if(art.portrait)ctx.drawImage(art.portrait,cx,cy,size,size,-62,-291,124,124)
  ctx.restore();ctx.restore()
}
function drawHero(){
  if(bladeView)bladeView.drawHero()
}
function drawFx(){
  for(const f of effects){
    const ratio=f.t/f.life
    ctx.globalAlpha=min(1,ratio*2.6)
    if((f.kind==='stab'||f.kind==='circle')&&bladeView)bladeView.bladeEffect(f,ratio)
    if(f.kind==='ring')oval(f.x,f.y,f.radius*(1-ratio),f.radius*(1-ratio),'',f.color,8*ratio)
    ctx.globalAlpha=1
  }
}
function drawMinion(e){
  const y=FLOOR-e.z
  const h=e.kind==='bride'?172:156
  ctx.save()
  if(e.flash>0)ctx.globalAlpha=.65
  if(e.kind==='bride'&&art.bride&&art.bride.width){
    drawSprite(art.bride,e.x,y,h,e.dir)
  }else if(art.minions&&art.minions.width){
    const half=art.minions.width/2
    const sx=e.female?half:0
    const w=half*h/art.minions.height
    ctx.translate(e.x,y)
    ctx.scale(e.dir,1)
    ctx.drawImage(art.minions,sx,0,half,art.minions.height,-w/2,-h,w,h)
  }
  ctx.restore()
  if(e.wind>0){
    const u=1-e.wind/.42
    oval(e.x+e.dir*28,FLOOR-e.z-78,16+u*10,10,'#ff5a4a88','#ffe047',3)
    text('!',e.x+e.dir*28,FLOOR-e.z-78,18,'#fff4c8')
  }
}
function drawCan(can){
  const y=FLOOR-can.z
  if(art['protein-can'])drawSprite(art['protein-can'],can.x,y+4,58,1)
  else{
    ctx.fillStyle=FORM_COLOR[boss?boss.bar-1:0]
    ctx.fillRect(can.x-18,y-52,36,52)
  }
  if(can.fall){
    const u=clamp(1-can.z/280,0,1)
    oval(can.x,FLOOR-4,28+u*16,10,'#ffcf4a55','#ffe047',3)
    text('落下的蛋白粉',can.x,y-78,13,'#fff4c8')
  }
}
function drawHexOrbs(){
  for(const orb of hexOrbs){
    const x=orb.x,y=FLOOR-orb.z-sin(clock*4+orb.phase)*7
    ctx.save()
    ctx.shadowColor=mint;ctx.shadowBlur=24
    oval(x,y,43,43,'#63ffcb33',mint,3)
    ctx.shadowBlur=0
    poly([x,y-29,x+25,y-15,x+25,y+15,x,y+29,x-25,y+15,x-25,y-15],cream,ink,4)
    poly([x,y-19,x+16,y-10,x+16,y+10,x,y+19,x-16,y+10,x-16,y-10],mint,ink,2)
    label('?',x,y+1,24,ink)
    ctx.restore()
  }
}
function drawPickups(){
  for(const item of pickups){
    const x=item.x,y=FLOOR-item.z-sin(clock*4+item.phase)*7
    ctx.save()
    ctx.shadowColor=gold;ctx.shadowBlur=26
    oval(x,y,46,46,'#ffe36a33',gold,3)
    ctx.shadowBlur=0
    oval(x-8,y+2,17,21,'#ff4265',ink,3)
    oval(x+8,y+2,17,21,'#ff4265',ink,3)
    rect(x-11,y-2,22,32,'#ff4265',8)
    label('+',x,y+8,26,cream)
    ctx.restore()
  }
}
function drawDumbbell(s){
  const y=FLOOR-s.z
  ctx.save()
  ctx.translate(s.x,y-22)
  ctx.rotate(clock*10*sign(s.vx||1))
  rect(-28,-6,56,12,'#e7edf7',4,'#18132b',4)
  oval(-30,0,11,20,'#5d6780','#18132b',4)
  oval(30,0,11,20,'#5d6780','#18132b',4)
  oval(-30,0,5,11,'#d5deee')
  oval(30,0,5,11,'#d5deee')
  ctx.restore()
}
function drawBubbles(){
  if(boss)bubble(boss,boss.x,FLOOR-boss.z-(boss.bar===3?418:372)*boss.scale)
  for(const e of foes)bubble(e,e.x,FLOOR-e.z-178)
  if(bride&&bride.hp>0)bubble(bride,bride.x,FLOOR-bride.z-198)
}
function drawGap(a,b){
  const mid=(a+b)/2
  const pulse=.55+.45*sin(clock*7)
  ctx.fillStyle='#1a0d12'
  ctx.fillRect(a-8,FLOOR-28,b-a+16,46)
  const abyss=ctx.createLinearGradient(0,FLOOR-8,0,H)
  abyss.addColorStop(0,'#4a1830')
  abyss.addColorStop(.28,'#1a0a22')
  abyss.addColorStop(1,'#05030a')
  ctx.fillStyle=abyss
  ctx.beginPath()
  ctx.moveTo(a-4,FLOOR-16)
  ctx.lineTo(a+14,FLOOR+36)
  ctx.lineTo(a+28,H)
  ctx.lineTo(b-28,H)
  ctx.lineTo(b-14,FLOOR+36)
  ctx.lineTo(b+4,FLOOR-16)
  ctx.closePath();ctx.fill()
  ctx.strokeStyle='#ffe047'
  ctx.lineWidth=6
  ctx.beginPath()
  ctx.moveTo(a,FLOOR-18)
  ctx.lineTo(a+12,FLOOR+10)
  ctx.lineTo(a+4,FLOOR+34)
  ctx.moveTo(b,FLOOR-18)
  ctx.lineTo(b-12,FLOOR+10)
  ctx.lineTo(b-4,FLOOR+34)
  ctx.stroke()
  ctx.fillStyle='#e0a04a'
  ctx.strokeStyle=ink
  ctx.lineWidth=4
  ctx.beginPath()
  ctx.moveTo(a-22,FLOOR-14)
  ctx.lineTo(a+8,FLOOR+2)
  ctx.lineTo(a-6,FLOOR+22)
  ctx.closePath();ctx.fill();ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(b+22,FLOOR-14)
  ctx.lineTo(b-8,FLOOR+2)
  ctx.lineTo(b+6,FLOOR+22)
  ctx.closePath();ctx.fill();ctx.stroke()
  ctx.globalAlpha=.6+.4*pulse
  label('跳过缺口',mid,FLOOR-58,24,'#ffe047','center',6)
  ctx.globalAlpha=1
  ctx.strokeStyle='#ff5a4a'
  ctx.lineWidth=4
  ctx.setLineDash([10,7])
  ctx.beginPath();ctx.moveTo(a+6,FLOOR+40);ctx.lineTo(b-6,FLOOR+40);ctx.stroke()
  ctx.setLineDash([])
}
function drawTell(){
  const b=boss
  if(!b||b.phase!=='wind')return
  const u=clamp(b.t/(b.bar===1?.62:b.bar===2?.48:.42),0,1)
  const color=u>.72?'#ff5a4a':'#ffe047'
  if(b.next==='punch'||b.next==='combo'){
    ctx.save()
    ctx.setLineDash([10,8])
    ctx.strokeStyle=color
    ctx.lineWidth=4
    ctx.beginPath();ctx.arc(b.x+b.dir*70,FLOOR-70,46+u*18,-.8,.8);ctx.stroke()
    ctx.restore()
    label(b.next==='combo'?'连拳':'重拳',b.x+b.dir*70,FLOOR-128,18,color,'center',4)
  }else if(b.next==='slam'){
    oval(b.x,FLOOR-4,70+u*90,16,'#ffcf4a44',color,4)
    label('砸地',b.x,FLOOR-42,18,color,'center',4)
  }else if(b.next==='dash'){
    ctx.save()
    ctx.setLineDash([12,8])
    ctx.strokeStyle=color
    ctx.lineWidth=5
    ctx.beginPath();ctx.moveTo(b.x,FLOOR-18);ctx.lineTo(b.x+b.dir*(120+u*80),FLOOR-18);ctx.stroke()
    ctx.restore()
    label('冲刺',b.x+b.dir*90,FLOOR-48,18,color,'center',4)
  }else if(b.next==='throw'){
    ctx.save()
    ctx.setLineDash([10,8])
    ctx.strokeStyle=color
    ctx.lineWidth=4
    ctx.beginPath();ctx.moveTo(b.x,FLOOR-110);ctx.quadraticCurveTo(b.x+b.dir*140,FLOOR-210,b.x+b.dir*260,FLOOR-20);ctx.stroke()
    ctx.restore()
    label('哑铃',b.x+b.dir*80,FLOOR-150,18,color,'center',4)
  }
}
function drawBridge(){
  const i=(boss?.bar||1)-1
  if(art.bg&&art.bg.width)ctx.drawImage(art.bg,0,0,W,H)
  else rect(0,0,W,H,'#1a2744')
  for(const [a,b] of gaps())drawGap(a,b)
  ctx.strokeStyle=FORM_COLOR[i]
  ctx.lineWidth=6
  for(const [a,b] of deckSpans()){
    ctx.beginPath();ctx.moveTo(a,FLOOR-2);ctx.lineTo(b,FLOOR-2);ctx.stroke()
  }
  if(crackT>0){
    ctx.globalAlpha=min(1,crackT)
    label('桥面裂开了',640,470,28,'#ffe047','center',6)
    ctx.globalAlpha=1
  }
}
function drawHud(){
  const p=level.player
  rect(46,17,332,86,'#0c122bee',23,'#3b4160',3)
  oval(65,60,47,47,fighter.color||'#ff9a33',ink,6)
  ctx.save()
  oval(65,60,40,40,ink)
  ctx.clip()
  if(art.portrait&&fighter.crop){
    const [x,y,w]=fighter.crop
    ctx.drawImage(art.portrait,x,y,w,w,25,20,80,80)
  }
  ctx.restore()
  label(level.character.name,124,38,23,cream,'left')
  label('Lv.'+p.level,353,38,18,gold,'right')
  rect(124,54,231,20,'#54283e',6)
  if(p.hp)rect(124,54,231*p.hp/p.maxHp,20,p.hp<30?'#ff4265':mint,6)
  label(p.hp+' / '+p.maxHp,239,64,15,cream,'center',3)
  rect(124,81,231,10,'#3c3850',5)
  const boost=skills?.sword?.boost||0
  if(skills?.field||boost||p.energy)rect(124,81,231*(skills?.field?skills.field/fieldDuration:boost?boost/skills.sword.maxBoost:p.energy/100),10,skills?.field?'#bc93ff':boost?mint:gold,5)
  if(boost>0){
    rect(34,111,300,40,'#091f32f0',10,mint)
    label('攻击 +30%  防御 +30%   '+boost.toFixed(1)+' 秒',184,129,19,mint)
    rect(43,144,282*boost/skills.sword.maxBoost,4,mint,2)
  }
  if(p.cd.lasso){
    const y=boost?159:111
    rect(211,y,167,33,'#161836f0',10)
    label('捆绑冷却 '+p.cd.lasso.toFixed(1)+'s',294,y+16,18,cream)
  }
  if(skills?.field||skills?.chargedSword||skills?.tooth||skills?.anger){
    const effectText=skills.anger?'发怒！  F 捆绑':skills.field?kit.ultimate.name+'  '+skills.field.toFixed(1)+' s':skills.chargedSword?'情感隔离  +'+(has('edge')?8:kit.edge||6):'回牙  '+skills.tooth.life.toFixed(1)+' s'
    const top=boost?159:111
    const chip=skills.chargedSword&&!skills.anger&&!skills.field?228:173
    rect(34,top,chip,33,'#161836f0',10)
    label(effectText,34+chip/2,top+16,18,skills.anger?'#ff856e':skills.field?'#daaaff':gold)
  }
  if(boss){
    const x=411,y=17,w=500
    rect(x,y,w,82,'#0b1028ef',19,FORM_COLOR[boss.bar-1],3)
    label('第'+boss.bar+'形态',x+20,y+23,18,gold,'left')
    label(FORM_NAME[boss.bar-1],x+w/2,y+23,23,cream)
    label(boss.hp+' / '+boss.max,x+w-20,y+23,18,cream,'right')
    rect(x+19,y+43,w-38,18,'#43223a',6)
    if(boss.hp)rect(x+19,y+43,(w-38)*boss.hp/boss.max,18,FORM_COLOR[boss.bar-1],6)
    label('锻炼值',x+20,y+72,14,'#ffd36a','left')
    rect(x+78,y+66,250,10,'#3c3850',5)
    if(train)rect(x+78,y+66,250*train/100,10,'#ff9a33',5)
    if(marriage?.active)label('联姻中',x+w-20,y+72,14,'#ffd0dc','right')
  }
  label('海克斯 '+Hex.activeCount()+
    (Hex.keptCount()?'　永久 '+Hex.keptCount():'')+
    (Hex.luck()?'　幸运 '+Hex.luck():'')+
    (Hex.dice()?'　重抽 '+Hex.dice():''),640,103,17,mint)
  oval(1230,51,29,29,'#0e142eee','#827894',2)
  for(const x of [1221,1235])rect(x,40,6,22,cream,2)
  hit(1194,16,72,72,'pause')
  if(bannerT>0){
    ctx.font='900 26px "WenQuanYi Micro Hei","PingFang SC","Microsoft YaHei",sans-serif'
    const bw=max(220,ctx.measureText(banner).width+48)
    rect(640-bw/2,112,bw,42,'#0c1025ee',18,'#52435d',2)
    label(banner,640,133,26,cream)
  }
  for(const item of labels)text(item.text,item.x,item.y,18,item.color)
}
function circleButton(key,x,cy,r,letter,name,color,box){
  const p=level.player
  const on=heldKeys.has(key)
  const y=cy+(on?5:0)
  const wait=key==='field'?(skills.field||skills.sword.boost):key==='step'&&skills.steps?0:p.cd[key]||0
  const counterOff=(key==='tooth'||key==='lasso')&&!(key==='lasso'?skills.anger:skills.tooth)
  const disabled=wait>0||key==='field'&&(skills.field||skills.sword.boost||p.energy<100||skills.move?.type==='dragon')||key==='step'&&!skills.steps||counterOff
  const fill=disabled?'#33364d':color
  if(!on)oval(x,y+5,r+2,r+2,ink,ink,4)
  oval(x,y,r,r,fill,ink,4)
  oval(x,y,r-6,r-6,on?'#fff7de':disabled?'#191f3a':'#ffffff20',disabled?'#565875':'#fff7e1ab',2)
  const tone=disabled?'#9c9dbc':ink
  if(key==='left'||key==='right'){
    const d=key==='left'?-1:1
    const s=r>54?1.16:1
    poly([x+17*d*s,y-9*s,x-9*d*s,y-27*s,x-9*d*s,y+9*s],tone)
    if(letter)label(letter,x,y+23,18,tone)
  }else{
    const show=key==='field'&&(skills.field||skills.sword.boost)?Math.ceil(skills.field||skills.sword.boost)+'s':wait&&(key!=='step'||!skills.steps)?wait.toFixed(1):name
    label(show,x,y-(letter?10:0),show.length>=5?15:r>60?28:r<50?20:show.length===3?20:22,tone)
    if(letter){
      const keyWidth=letter.length>1?48:31
      rect(x-keyWidth/2,y+8,keyWidth,24,disabled?'#323953':ink,6)
      label(letter,x,y+20,16,disabled?'#b9bed5':cream)
    }
    if(key==='field'&&skills.sword.boost)arc(x,y,r-4,skills.sword.boost/skills.sword.maxBoost,mint)
    else if(key==='field'&&p.energy>0&&!skills.field)arc(x,y,r-4,p.energy/100,gold)
    if(key==='step')for(let i=0;i<2;i++)oval(x+31+i*14,y-40,7,7,i<skills.steps?mint:'#393557',ink,3)
  }
  if(box)hit(box[0],box[1],box[2],box[3],key)
  else hit(x-r-10,y-r-10,(r+10)*2,(r+10)*2,key)
}
function counterSlot(){
  if(kit.counter==='lasso')return 'lasso'
  if(kit.counter==='tooth')return 'tooth'
  return null
}
function counterReady(){
  return kit.counter==='lasso'?!!skills.anger:kit.counter==='tooth'?!!skills.tooth:false
}
function controls(){
  const counter=counterSlot()
  const counterName=counter==='lasso'?(kit.lasso?.name||'捆绑'):(kit.trait||'回牙')
  const ultName=kit.ultimate.name
  const pads=[]
  if(touch){
    const skillHit=(x,w)=>[x-w/2,574,w,128]
    pads.push(
      ['left',86,626,58,'','左','#8caaff',[18,538,136,182]],
      ['right',222,626,58,'','右','#8caaff',[154,538,136,182]]
    )
    if(counter&&counterReady())pads.push([counter,400,638,54,'',counter==='lasso'?'捆绑':counterName,cream,skillHit(400,127)])
    pads.push(
      ['field',530,638,54,'',ultName,'#c49bff',skillHit(530,127)],
      ['punch',660,638,54,'',kit.punch.name,'#83d9ff',skillHit(660,127)],
      ['kick',790,638,54,'',kit.kick.name,'#ffa061',skillHit(790,127)],
      ['step',920,638,54,'',kit.step.name,mint,skillHit(920,127)],
      ['jab',1059,638,62,'','普攻',gold,skillHit(1059,147)],
      ['jump',1197,638,54,'','跳跃','#7bddd9',skillHit(1197,127)]
    )
  }else{
    const row=[
      ['left','A','左','#8caaff'],
      ['right','D','右','#8caaff'],
      ['jump','空格','跳跃','#7bddd9'],
      ['jab','J','普攻',gold],
      ['punch','U',kit.punch.name,'#83d9ff'],
      ['kick','I',kit.kick.name,'#ffa061'],
      ['step','O',kit.step.name,mint]
    ]
    if(counter)row.push([counter,'F',counter==='lasso'?'捆绑':counterName,cream])
    row.push(['field','K',ultName,'#c49bff'])
    const gap=counter?124:140,start=counter?144:160
    row.forEach(([key,letter,name,color],i)=>{
      pads.push([key,start+i*gap,641,key==='jab'?58:53,letter,name,color])
    })
  }
  for(const [key,x,cy,r,letter,name,color,box] of pads)circleButton(key,x,cy,r,letter,name,color,box)
  const hint=knight&&preview&&!engaged?(touch?'点海克斯试装  ':'H 海克斯试装  ')+deck.selectedCards.size+'/2　·　开打后关闭试装':intro>0?'打碎或抢走蛋白粉，等他喊 yeah 秀腹肌再打':touch?'左侧移动，点跳跃，按住普攻连击':'按 A / D 或点方向键开打　·　按住 J 连击　·　P 暂停查看招式'
  ctx.font='900 19px "WenQuanYi Micro Hei","PingFang SC","Microsoft YaHei",sans-serif'
  const width=ctx.measureText(hint).width+62
  const hintY=touch?500:536
  rect(640-width/2,hintY,width,38,'#0c1025ee',18,'#52435d',2)
  label(hint,640,hintY+19,19,intro>0?gold:cream)
}
function modal(){
  rect(0,0,W,H,'#060a20c9')
  rect(295,114,690,486,'#161932',30,gold,4)
  label(paused?'彩虹桥  ·  已暂停':mode==='won'?'彩虹桥突破！':'这次没守住桥',640,169,35,gold)
  if(paused){
    const list=knight?[
      ['F','受击发怒，牛仔捆绑拉回攻击者，冷却 5 秒'],
      ['U → I',kit.punch.name+'每刺首次命中回 '+kit.punch.healPerThrust+' 血，末刺接'+kit.kick.name],
      ['I → O','蓄力按 O 穿身斩，消耗两招冷却'],
      ['O → U',kit.step.name+'穿过敌人后，按 U 回身追刺'],
      ['K',slash.name+'眩晕 '+slash.stun+' 秒，攻防 +30% 持续 '+(has('kTime')?'5.4':'5')+' 秒'],
      ['情感隔离','一闪后下一剑伤害 +'+(has('edge')?8:6)+'，大招增益期间不攒能'],
      ['缺口','红桥和紫桥会裂开，看见断口就跳过去'],
      ['蛋白粉','打碎或抢走蛋白粉，等 yeah 腹肌再打']
    ]:[
      ['A / D',touch?'左侧移动，点跳跃，按住普攻连击':'左右移动，空格或 W 跳跃'],
      ['J / O','按住连续攻击，'+kit.step.name+'可穿过敌人'],
      ['U / I',kit.punch.name+' 与 '+kit.kick.name],
      ['K','能量满时开启 '+kit.ultimate.name+'，持续 '+fieldDuration+' 秒'],
      [level.character.trait,level.character.desc],
      ['弱点','等 yeah 腹肌弱点再打，乱打会涨锻炼值'],
      ['缺口','红桥和紫桥会裂开，看见断口就跳过去'],
      ['蛋白粉','打碎或抢走蛋白粉，红桥先处理联姻小兵']
    ]
    list.forEach(([key,desc],i)=>{
      label(key,355,214+i*30,18,mint,'left')
      label(desc,455,214+i*30,17,cream,'left')
    })
  }else label('击败 '+level.kills+' 个敌人',640,320,24,cream)
  rect(360,482,260,64,'#343958',16)
  rect(660,482,260,64,gold,16)
  label('从头开始',490,514,23,cream)
  label(paused?'继续战斗':'返回',790,514,23,ink)
  hit(360,482,260,64,'reset')
  hit(660,482,260,64,'accept')
}
function frame(){
  ctx.setTransform(canvas.width/1280,0,0,canvas.height/720,0,0)
  buttons=[]
  ctx.lineJoin=ctx.lineCap='round'
  if(deck?.book){bladeView.drawBook();return}
  ctx.save()
  if(shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake)
  drawBridge()
  if(skills?.field)rect(0,0,W,H,'#2d146f55')
  if(skills?.move?.type==='dragon')rect(0,0,W,H,'#031b3755')
  for(const can of cans)shadow(can.x,can.z,22)
  for(const e of foes)shadow(e.x,e.z,e.kind==='bride'?46:40)
  if(boss)shadow(boss.x,boss.z,boss.bar===3?92:78)
  if(bride&&bride.hp>0)shadow(bride.x,bride.z,46)
  shadow(me.x,me.z,42)
  for(const can of cans)drawCan(can)
  drawHexOrbs()
  drawPickups()
  for(const e of foes)drawMinion(e)
  if(boss)drawBoss()
  drawTell()
  if(bride&&bride.hp>0)drawMinion(bride)
  if(skills?.anger){
    const x=skills.anger.x,y=FLOOR-skills.anger.z-(skills.anger.h||142)-56+sin(clock*8)*4
    poly([x-15,y,x+15,y,x,y+16],'#ff5758',cream,3)
  }
  drawHero()
  drawFx()
  drawBubbles()
  for(const s of shots)drawDumbbell(s)
  for(const w of waves){
    ctx.fillStyle=FORM_COLOR[boss.bar-1]
    ctx.strokeStyle=ink
    ctx.lineWidth=4
    ctx.beginPath();ctx.arc(w.x,FLOOR-8,28,PI,0);ctx.closePath();ctx.fill();ctx.stroke()
  }
  for(const p of fx){
    ctx.globalAlpha=max(0,p.life*2)
    ctx.fillStyle=p.color
    ctx.fillRect(p.x,p.y,6,6)
    ctx.globalAlpha=1
  }
  ctx.restore()
  if(flash)rect(0,0,W,H,'rgba('+(skills?.field?'165,111,255,':'255,70,65,')+flash+')')
  drawHud()
  if(mode==='play'&&!paused&&!hexPaused)controls()
  else if(!hexPaused)modal()
}
function point(e){
  const r=canvas.getBoundingClientRect()
  const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height
  const rotated=r.height>r.width
  return [1280*(rotated?v:u),720*(rotated?1-u:v)]
}
function target(e){
  const [x,y]=point(e)
  return buttons.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)?.key
}
function cancelCharge(){
  if(skills?.charge)skills.charge=null
  heldKeys.delete('kick')
}
function retryAttempt(){
  if(parent===window)return location.reload()
  if(level.restart)level.restart()
  else parent.postMessage({type:'restart'},'*')
}
function press(key){
  if(!playable||hexPaused)return
  unlockAudio()
  if(audio?.state==='suspended')audio.resume()
  if(key==='pause'&&mode==='play'){
    paused=!paused
    heldKeys.clear()
    pointers.clear()
    down.clear()
    if(paused)cancelCharge()
    frame()
    return
  }
  if(mode==='play'&&paused){
    if(key==='accept'||key==='pause')paused=false
    if(key==='reset')retryAttempt()
    return
  }
  if(mode!=='play'){
    if(key==='accept')level.exit()
    if(key==='reset')retryAttempt()
    return
  }
  engaged=true
  if(key==='kick'){heldKeys.add('kick');skills.press('kick');return}
  if(['jab','punch','step','field','tooth','lasso','jump'].includes(key))skills.press(key)
}
function release(key){
  heldKeys.delete(key)
  if(!playable||hexPaused)return
  if(key!=='kick'||mode!=='play')return
  if(paused){cancelCharge();return}
  skills.release()
}
canvas.onpointerdown=e=>{
  if(!playable||hexPaused)return
  unlockAudio()
  if(audio?.state==='suspended')audio.resume()
  if(deck?.book){
    const [x,y]=point(e)
    deck.bookClick(x,y)
    frame()
    return
  }
  if(canEquip()&&touch){
    const [x,y]=point(e)
    if(y>500&&y<538&&x>430&&x<850){deck.toggleBook();frame();return}
  }
  const k=target(e)
  if(!k)return
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,k)
  if(k==='left'||k==='right'||k==='jab')heldKeys.add(k)
  press(k)
}
canvas.onpointerup=canvas.onpointercancel=e=>{
  const k=pointers.get(e.pointerId)
  pointers.delete(e.pointerId)
  if(!k)return
  if(k==='left'||k==='right'||k==='jab')heldKeys.delete(k)
  release(k)
}
onkeydown=e=>{
  if(!playable||hexPaused)return
  if(deck?.book||e.code==='KeyH'&&knight){
    e.preventDefault()
    if(!e.repeat)deck.book?deck.bookKey(e.code):deck.toggleBook()
    frame()
    return
  }
  const k=keys[e.code]
  if(!k||e.repeat)return
  e.preventDefault()
  down.set(e.code,k)
  if(k==='left'||k==='right'||k==='jab')heldKeys.add(k)
  press(k)
}
onkeyup=e=>{
  const k=down.get(e.code)
  down.delete(e.code)
  if(!k)return
  if(k==='left'||k==='right'||k==='jab')heldKeys.delete(k)
  release(k)
}
onblur=()=>{if(playable&&!hexPaused&&mode==='play'){paused=true;cancelCharge()}heldKeys.clear();pointers.clear();down.clear()}
document.onvisibilitychange=()=>{if(document.hidden)onblur()}
function resize(){
  const z=clamp(max(innerWidth,innerHeight)*devicePixelRatio/1280,1,2)
  canvas.width=round(1280*z);canvas.height=round(720*z)
}
let previous
function loop(now){
  if(!running)return
  const dt=min(.067,(now-(previous||now))/1000);previous=now
  const count=Math.ceil(dt*120)
  for(let i=0;i<count;i++)tickWorld(dt/count)
  frame()
  requestAnimationFrame(loop)
}
function runGame(){
  if(running||!assetsReady)return
  running=playable=true
  onresize=resize;resize();frame();requestAnimationFrame(loop)
}
function failLoad(err){
  console.error(err)
  assetsReady=false
  playable=running=false
  onresize=resize;resize()
  rect(0,0,W,H,'#17112a')
  label('关卡加载失败',640,340,32,gold)
  label('请返回后重试本关',640,384,22,cream)
  if(parent!==window)parent.postMessage({type:'error'},'*')
}
addEventListener('message',e=>{if(e.data?.type==='go')runGame()})

resetFight()
for(const name of ['me','boss','foes','cans','shots','mode','paused','train','marriage','bride','skills','resetFight','tickWorld','tickBoss','tickMinion','hurt','frame','press','living','startMarriage','hitBoss','beginForm','makeMinion','makeCan','endMarriage','solid','deckSpans','crackT','clock','MINION_HP','MINION_ATK','BARS','art','kit','deck','playable','hexOrbs','hexPaused','pickups','maybeDropHex','applyHex']){
  Object.defineProperty(window,name,{configurable:true,get:()=>eval(name),set:value=>{eval(name+'=value')}})
}
Promise.all(assets).then(()=>{
  assetsReady=true
  onresize=resize;resize();frame()
  if(parent!==window)parent.postMessage({type:'ready'},'*')
  if(parent===window)runGame()
}).catch(failLoad)
