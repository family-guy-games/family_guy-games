// 黄金海岸俱乐部 · 角色、出招及操作采用倒悬街区的横版约定。
document.documentElement.lang='zh-CN'
const canvas=document.createElement('canvas')
canvas.width=1280;canvas.height=720
canvas.setAttribute('aria-label','黄金海岸俱乐部，A / D 移动，空格跳跃，J 攻击，Esc 暂停')
const style=document.createElement('style')
style.textContent=`
body{overflow:hidden;background:#17112a;font:initial}
#game{padding:0;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
canvas{display:block;position:absolute;left:50%;top:50%;width:min(100vw,177.7778dvh);aspect-ratio:16/9;transform:translate(-50%,-50%);outline:none}
@media(orientation:portrait){canvas{width:min(100dvh,177.7778vw);transform:translate(-50%,-50%) rotate(90deg)}}
`
document.head.append(style)
level.root.append(canvas)
const ctx=canvas.getContext('2d'),art={}
const appearance={'lengmian-junman':'hero','qiao-bu-re':'qiao','xiao-cheng-xu':'xiao'}[run.hero]
const sheets=['gilded','deck','pool','champion','run','dive','crew','supplies','jackpot','loot','spikes']
if(appearance)sheets.push(appearance)
const sources=Object.entries({
  portrait:fighter.image,...skillArt,
  ...Object.fromEntries(sheets.map(id=>[id,level.assets[id+'.webp']]))
})
let stepsDone=0
function reportLoading(label){
  stepsDone++
  if(parent!==window)parent.postMessage({type:'progress',value:stepsDone/(sources.length+1),label},'*')
}
function finishLoading(){
  if(parent!==window)parent.postMessage({type:'ready'},'*')
}
if(parent!==window)parent.postMessage({type:'progress',value:0,label:'加载美术资源'},'*')
const assets=sources.map(async ([k,src])=>{
  const im=art[k]=new Image()
  im.src=src
  await im.decode()
  reportLoading('加载美术资源 '+(stepsDone+1)+' / '+sources.length)
})

// 乒乓发球和击打用短促的音效，静音、暂停由横版输入层管理。
let audio,muted=SceneMusic.sfxMuted
function unlockSound(){
  if(!window.AudioContext||muted)return
  audio??=new AudioContext()
  if(audio.state==='suspended')audio.resume()
}
function syncSound(){
  if(!audio)return
  if(muted||mode==='pause')audio.suspend()
  else if(started)unlockSound()
}
const cues={
  swing:[295,79,.12],dash:[620,85,.15],hit:[292,43,.13],heavy:[177,38,.19],spark:[422,1100,.23],
  charge:[180,690,.48],boom:[140,34,.32],pop:[630,1260,.12],serve:[949,470,.075],return:[530,1450,.1],whistle:[860,1330,.19],
  smash:[1450,81,.21],splash:[323,55,.41],bubble:[231,910,.19],coins:[663,1718,.21],clink:[1428,518,.22]
}
function sfx(name,rate=1,volume=1){
  if(!audio||muted||audio.state!=='running')return
  const cue=cues[name]
  if(!Array.isArray(cue))return
  const [from,to,duration]=cue
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
  o.type=name==='serve'||name==='pop'?'sine':'triangle'
  o.frequency.setValueAtTime(from*rate,t)
  o.frequency.exponentialRampToValueAtTime(to*rate,t+duration)
  g.gain.setValueAtTime(.102*volume,t)
  g.gain.exponentialRampToValueAtTime(.0001,t+duration)
  o.connect(g).connect(audio.destination)
  o.start(t);o.stop(t+duration)
}

const {abs,min,max,cos,sin,PI}=Math
const clamp=(x,a=0,b=1)=>max(a,min(x,b))
const sign=x=>x<0?-1:1
const chapter=4
// 左界、右界、地面、悬台 [x, y, 宽]、对手 [类型, x, 可选落脚点]。
const roads=[
  [0,1180,554,[[866,391,242]],[[1,744],[0,1055],[0,542]]],
  [1360,2530,535,[[1460,369,222],[2040,381,249]],[[2,1970],[1,2302],[0,1735]]],
  [2710,3920,550,[[2900,390,248],[3450,381,270]],[[0,3205],[1,3590,381],[1,3030],[2,3750]]],
  [4100,5500,535,[[4240,370,244],[4880,363,218]],[[2,4825],[0,5165],[0,4520],[1,5330]]]
]
const districts=['金冠球场','飞金跑道','云端擂台','冠军码头']
const floors=roads.flatMap(([a,b,y,ledges],i)=>[[a,y,b-a,i],...ledges.map(l=>[...l,i])])
// 主路内部的暗板，未触发时整张路面照常绘制。段与段之间仍是原有的明坑。
const panels=[560,1868,3190].map(x=>({x,end:x+148}))
function overPanel(panel,x){
  return panel&&x>=panel.x&&x<panel.end
}
const hazards=[
  [['drop',822]],
  [['spike',2220]],
  [['spike',2960],['drop',3400]],
  []
]
let traps
const stats=[
  {name:'金币拳手',hp:76,h:122,reach:114,wind:.48,rest:1.08,power:8,speed:139},
  {name:'钞票球童',hp:56,h:114,reach:655,wind:.61,rest:1.94,power:7,speed:132},
  {name:'金条飞人',hp:92,h:116,reach:428,wind:.74,rest:1.27,power:12,speed:192}
]
const arenaLeft=roads[3][1]-1280,arenaY=roads[3][2]
const [mainHP,poolHP]=Difficulty.bars([1320,1452]),segments=10,limit=3.6
// Historical mixed previews may use the pre-#49 shared compiler.
const bossPower=base=>typeof Difficulty.bossHit==='function'?Difficulty.bossHit(base):Math.round(base*1.5)
const side={floor:()=>roads[stage][2],width:roads[3][1],air:airborne,
  // 站在这个范围内长按普攻才是拾取海克斯，而不是出拳；「外卖送到」同样扩大这里。
  nearOrb:(orb,p)=>abs(orb.x-p.x)<Hex.pickupRadius(56)&&abs(orb.y-p.y+66)<Hex.pickupRadius(92),
  foeInReach(p,basic){
    if(boss){
      if(boss.hp<=0||boss.spawn>0||airborne())return false
      return basicHits(p,basic,boss,53,73)
    }
    return enemies.some(e=>basicHits(p,basic,e))
  },
  hexSignature(signature,target,a,bonds){
    const dir=sign(target.x-hero.x||1)
    showHexSignature(signature,target.x-dir*29,target.y-target.h*.53,a.damage>=22,bonds)
  }}
let hero,boss,enemies,shots,fruit,fx,ghosts,deaths,stage,mode,clock,elapsed,cam,shake,freeze,field,teeth,started,cleared,kills
let cooldown,checkpoint=0,hexOrbs,hexPaused,bossEscaped
const held=new Set()
/* side-scroller */

function applyHex(event){
  if(event.cancelled){hexPaused=false;frame();return}
  Object.assign(hero,Adventure.stats(run,kills))
  cooldown=Combat.cooldown(hero)
  hero.hp=min(hero.maxHp,hero.hp+(event.card?.heal||0))
  hexPaused=false
  clearInput()
  if(event.card)showHexSignature(Hex.signatureProfile(event.card),hero.x,hero.y-105,true)
  label(hero.x,hero.y-176,event.card?.name||'海克斯生效',mint,32)
  frame()
}
Hex.onChange(applyHex)
Training.onChange(event=>{
  clearHexHold()
  if(event.cancelled){frame();return}
  Object.assign(hero,Adventure.stats(run,kills))
  cooldown=Combat.cooldown(hero)
  label(hero.x,hero.y-176,'技能升级',mint,32)
  frame()
})

function enter(n){
  cancelFieldCharge()
  Hex.clearExitGuide()
  clearHexHold()
  if(n&&sword())blade?.startWave()
  stage=n;cleared=false
  const [a,,y,,team]=roads[n]
  traps=hazards[n].map(([kind,x])=>({kind,x,y,t:0,hit:false}))
  enemies=team.map(([type,x,floor=y],i)=>({
    ...stats[type],type,x,y:floor,floor,
    hp:Difficulty.health(stats[type].hp,type===2||n===2&&type===0),
    max:Difficulty.health(stats[type].hp,type===2||n===2&&type===0),
    power:Difficulty.hit(stats[type].power),rest:Difficulty.recovery(stats[type].rest,type===2||n===2&&type===0),dir:-1,vy:0,push:0,flash:0,
    elite:type===2||n===2&&type===0, // 金条飞人和云端擂台的金币拳手
    delay:.55,prep:0,swing:0,stun:0,spawn:SPAWN_TIME+i*.09
  }))
  deaths=[];shots=[];resetTooth()
  if(n)label(a+220,y-206,districts[n],yellow)
}
function reset(duel=false){
  Hex.clearExitGuide()
  cancelFieldCharge()
  boss=null;bossEscaped=undefined;mode='play';started=false
  clock=elapsed=cam=freeze=shake=field=0
  held.clear();fx=[];ghosts=[];deaths=[];hexOrbs=[];hexPaused=!!Hex.pending()
  if(!duel)checkpoint=0
  for(const panel of panels)panel.gone=false
  kills=checkpoint
  hero=Object.assign(level.player,Combat.player(),{
    x:210,y:roads[0][2],dir:1,vy:0,ground:true,jumps:0,move:false,act:null,junmanLanding:false,knock:0,
    inv:0,stun:0,combo:0,chain:0,steps:2,charge:0,haste:0,edge:0,
    bondCounts:{},fistProgress:0,hexFieldPlus:0
  })
  if(duel){
    Object.assign(hero,Adventure.stats(run,kills))
    hero.hp=hero.maxHp
    if(!debug?.infinite)hero.energy=0
  }
  cooldown=Combat.cooldown(hero)
  fruit=[[978,340,'speed'],[2160,328,'heal'],[3014,337,'heal'],[4365,318,'speed']]
    .map(([x,y,kind])=>({x,y,kind}))
  deck=null
  if(duel)startBoss()
  else{enter(0);resetSkills()}
}
function label(x,y,text,color,size=28){
  // Step through a short stack of floating labels when hits overlap.
  const width=size*text.length
  for(let i=0;i<5;i++){
    const overlap=fx.some(f=>f.text&&f.age<.59&&
      abs(f.x-x)<(width+f.size*f.text.length)*.58+8&&abs(f.y-67*f.age/f.end-y)<(size+f.size)*.6+10)
    if(!overlap)break
    y-=size+15
  }
  fx.push({x,y,text,color,size,age:0,end:.78})
}
function burst(x,y,color,r=42){
  fx.push({x,y,color,r,age:0,end:.24})
}
function showHexSignature(signature,x,y,power=false,bonds=[]){
  if(!signature)return
  fx.push({x,y,signature,power,age:0,end:.44+signature.tier*.05})
  if(signature.lead)label(x,y-74,signature.name,signature.accent,26)
  for(const bond of bonds){
    fx.push({x,y,bond,power,age:0,end:.86})
    label(x,y-110,bond.name+' · 羁绊',bond.accent||'#ffe36d',30)
  }
}

// 横版执行器唯一的碰撞入口。原地反击、普通连招和回球都只在确实接触时结算。
// 普攻击回乒乓球，也能戳破泡泡。带金币的泡泡被打破后，金币会反弹给首领。
function returnShot(a,p,s){
  const d=(s.x-p.x)*p.dir
  if(s.used||s.bird||s.returned||(s.kind&&s.kind!=='bubble')||!s.source.hp||
    d< -22||d>a.range||abs(s.y-p.y+71)>72)return
  const bubble=s.kind==='bubble'
  if(bubble){
    popBubble(s)
    if(!s.gold)return
    s.kind='refund';s.used=false
  }
  s.returned=level.attack(bubble?26:36)
  s.vx=sign(s.source.x-s.x)*938
  s.age=0
  sfx('return');burst(s.x,s.y,mint,38)
  label(s.x,s.y-34,bubble?'返现！':'回击！',mint)
}
function fieldPullEligible(e,p){return [0,1].includes(e.type)&&!e.leap&&abs(e.floor-p.y)<=28&&abs(e.y-e.floor)<=28}
function fieldEdge(e,a){
  const road=roads[stage]
  let left=road[0]+68,right=road[1]-68
  if(abs(e.floor-road[2])>2){const ledge=road[3].find(l=>abs(l[1]-e.floor)<2);if(ledge){left=ledge[0]+47;right=ledge[0]+ledge[2]-47}}
  let edge=clamp(a.fieldEdge,left,right)
  const panel=panels[stage]
  if(panel?.gone&&e.floor===road[2]){if(e.x<panel.x&&edge>=panel.x)edge=panel.x-57;if(e.x>panel.end&&edge<=panel.end)edge=panel.end+57}
  return edge
}
function strike(a){
  const p=hero
  if(a.type==='hit'||a.type==='jab')for(const s of shots)returnShot(a,p,s)
  const targets=boss?[boss]:enemies
  for(const e of (a.junmanFieldBurst?targets.slice().sort((x,y)=>(y.x-x.x)*a.dir):targets)){
    if(e.spawn>0||e===boss&&airborne())continue
    const d=(e.x-p.x)*p.dir,reach=a.range+(e===boss?53:0)
    const rear=a.area?reach:a.rear||(e===boss?73:32)
    if(d>reach||d< -rear||e.y<p.y-161||e.y-e.h>p.y+8)continue
    contact(a,e)
  }
  clearWave()
}
function contact(a,e){
  if(e.hp<=0||a.hit.has(e)||a.junmanImpact==='slam'&&a.junmanTarget!==e||a.junmanFieldBurst&&!JunmanImpact.fieldFront(a,e))return
  // 回球是独立弹丸，不经过剑技执行器。麦给大招的起手和强化期同样禁止回能。
  const before=e.hp
  const boostedReturn=!a.skill&&sword()&&(blade.sword.boost>0||blade.move?.type==='dragon')
  if(!(boostedReturn?Combat.hit(hero,a,e,true):connect(a,e)))return
  // 麦给的连刺、拔刀和大招已由公共 connect 逐段扣血。
  let amount=a.amount??Combat.damage(a.damage,hero.attack,0,Combat.skillScale(hero,a.slot))
  if(!a.skill){
    const ctx={type:a.type,target:e,inField:field>0||boostedReturn,heavy:a.damage>=22,last:!!a.last,full:!!a.full,fieldFull:a.junmanFieldBurst===true&&a.fieldFull===true,combo:a.combo,bossEcho:e===boss}
    amount=Hex.damage(hero,amount,ctx)
    e.hp=max(0,e.hp-amount)
    const hx=Hex.hit(hero,{...ctx,amount})
    Combat.sync(hero,kills)
    showHexSignature(hx.signature,e.x-sign(e.x-hero.x)*29,e.y-e.h*.53,a.damage>=22,hx.bondHexes)
    if(hx.detonate)label(e.x,e.y-e.h-78,'万牙归宗 '+hx.detonate,yellow,32)
  }
  const hard=a.damage>=22,dir=sign(e.x-hero.x)
  e.flash=.115
  if(a.hit.size===1)sfx(hard?'heavy':'hit',1+hero.combo*.045)
  shake=hard?7:3;freeze=hard?.048:.019
  burst(e.x-dir*29,e.y-e.h*.53,hard?yellow:white,hard?62:38)
  // 以当前这条血的上限和 HUD 分格计算，跨线的一击最多打到最后两格。
  const reserve=e===boss&&e.bar===2&&e.phase!=='dive'?Math.floor(e.max*2/segments):0
  label(e.x,e.y-e.h-24,String(min(amount,before-reserve)),hard?yellow:white,hard?35:27)
  if(e===boss){
    if(e.bar===1&&!e.hp)changeSuit()
    else if(reserve>0&&e.hp<=reserve)prepareDive(reserve)
    else if(!e.hp)settle(false)
    else if(e.phase!=='dive')stunSurvivor(a,e)
    return
  }
  if(e.hp>0){
    e.push=dir*(hard?248:66)
    if(a.lift)e.vy=-a.lift
    if(e.type!==2||hard||!e.prep&&!e.swing){
      e.prep=e.swing=0
      e.stun=max(e.stun,hard?.27:.105)
    }
    stunSurvivor(a,e)
    if([0,1].includes(e.type)&&!e.leap&&a.junmanFieldBurst&&JunmanImpact.launchField(e,a,fieldEdge(e,a))){shake=max(shake,11);burst(e.x,e.y-e.h*.5,'#9afaff',125);label(e.x,e.y-e.h-60,'冲飞！',mint,34)}
    if([0,1].includes(e.type)&&!e.leap&&JunmanImpact.launch(e,a,hero.dir,false,amount)){
      shake=max(shake,10);burst(e.x,e.y-e.h*.5,'#fff0a4',94)
      label(e.x,e.y-e.h-60,a.junmanImpact==='upper'?'挑飞！':a.junmanImpact==='slam'?'下劈！':'击飞！',yellow,32)
    }
    return
  }
  settleJunmanEnemy(e,dir,hard)
}
function settleJunmanEnemy(e,dir,hard){
  defeated()
  deaths.push({type:e.type,idx:e.type+(e.swing>0?3:0),x:e.x,y:e.y,floor:e.floor,h:e.h,dir,hard,age:0,end:DEATH_TIME})
  // 暗板尚未打开时也把奖励放到实地，避免走近拾取才连人带球一起掉下。
  const panel=panels[stage]
  let x=e.x
  if(e.floor===side.floor()&&panel&&x>panel.x-42&&x<panel.end+42)
    x=x<(panel.x+panel.end)/2?panel.x-54:panel.end+54
  // contact 在死亡后拒绝后续命中。满四张时也能拾取第五个发球进行替换。
  if(Hex.shouldDrop(e.elite)){
    let orb=safeHexOrb(e,roads[stage],x)
    // A foe pushed off an elevated ledge can fall back to the main floor.
    // Apply the existing dark-panel safety to the final orb landing as well.
    if(panel&&orb.floor===side.floor()-43&&orb.x>panel.x-42&&orb.x<panel.end+42)
      orb=safeHexOrb(e,roads[stage],orb.x<(panel.x+panel.end)/2?panel.x-54:panel.end+54)
    hexOrbs.push(orb)
    Hex.notifyDrop()
  }
  if(e.elite){
    fruit.push({x,y:e.floor-49,kind:'heal'})
    if(Hex.rollsDrop('dice'))fruit.push({x:x+22,y:e.floor-49,kind:'dice'})
  }else if(e.type===1&&Hex.rollsDrop('energy')){
    fruit.push({x,y:e.floor-49,kind:'energy'})
  }
}
function clearWave(){
  if(boss||cleared)return
  enemies=enemies.filter(e=>e.hp>0)
  if(!enemies.length){
    cleared=true;shots=[];traps=[]
    label(hero.x,hero.y-190,'清场！',mint,36)
  }
}
function serve(e){
  const senior=e===boss
  // 飞行起点跟随球拍。贴身时也能挡回，避免从玩家身后出球。
  const gap=abs(e.x-hero.x)
  const distance=min(senior?111:60,gap*.64,max(0,gap-67))
  const y=e.y-(senior?119:53)
  shots.push({source:e,x:e.x+e.dir*distance,y,startY:y,age:0,
    vx:e.dir*(senior?568:407),power:senior?bossPower(10):e.power})
  sfx('serve',1+shots.length*.06)
}
// 大撒币每波覆盖整张场地，留两列连续的空位。第二波只移动两列，步行也能赶到。
const column=90,rainInterval=1.62,fallTime=.73
function scatter(b){
  const last=b.bar===1?9:7
  const near=clamp(Math.floor((hero.x-cam)/column),0,last)
  const gap=b.rain?b.rain.gap+(b.rain.gap<(last-1)/2?2:-2):near<last/2?near+1:near-2
  const wave=b.rain={gap,hit:false}
  b.volley++
  sfx('coins',1+b.volley*.14)
  for(let i=0;i<14;i++){
    if(i===gap||i===gap+1)continue
    for(let row=0;row<2;row++){
      shots.push({kind:'coin',age:0,source:b,wave,x:cam+column*(i+.5),y:-30,
        delay:.48+.052*(i%3)+row*.23})
    }
  }
}
function fallCoin(s){
  const t=clamp((s.age-s.delay)/fallTime)
  if(!t)return
  s.y=-30+(arenaY+30)*t*(.58+.42*t)
  if(!s.wave.hit&&abs(hero.x-s.x)<=column/2&&hero.y>s.y-14&&hero.y<s.y+137)
    s.wave.hit=damage(bossPower(13),sign(hero.x-s.x),false,s.source,'ranged')
  if(t===1){
    s.used=true
    fx.push({loot:5,x:s.x,y:arenaY-14,r:54,age:0,end:.24})
    if(!s.wave.landed){s.wave.landed=true;sfx('clink',1,.8);shake=4}
  }
}
function blow(b){
  const gold=b.volley%2===1
  const x=b.x-88,y=b.y-118
  shots.push({kind:'bubble',source:b,x,y,gold,age:0,base:y,
    speed:gold?332:286,drift:b.volley%3})
  sfx('bubble',gold?1.4:1)
  b.volley++
}
function popBubble(s){
  s.used=true
  fx.push({loot:2,x:s.x,y:s.y,r:s.gold?92:72,age:0,end:.23})
  sfx('pop',s.gold?1.3:.91,.75)
}
function floatBubble(s,dt){
  // 先在吹嘴旁成形，再沿着起伏的轨迹飞出，贴身也能用普攻戳破。
  const t=s.age-.28
  if(t<0)return
  s.x-=dt*s.speed
  s.y=s.base+clamp(t*4)*(38+34*sin(t*5.7+s.drift*2))
  if(abs(s.x-hero.x)<49&&abs(s.y-hero.y+66)<78){
    popBubble(s)
    damage(bossPower(s.gold?12:9),-1,false,s.source,'ranged')
  }
}
function throwFan(b){
  const from=b.x+b.dir*40,to=b.dir===1?shore:cam+44
  shots.push({kind:'fan',source:b,age:0,x:from,y:arenaY-104,from,to,
    flight:max(.8,abs(to-from)/715),back:false,hit:false})
  b.volley++
  sfx('dash')
}
function spinFan(s){
  // 飞出、停顿、贴地折返。每一程只可命中一次。
  const turn=s.flight+.29
  if(!s.back&&s.age>=turn){
    s.back=true;s.hit=false
    sfx('dash',1.28)
  }
  const progress=clamp((s.age-(s.back?turn:0))/s.flight)
  const x=s.back?1-progress:progress
  s.x=s.from+(s.to-s.from)*x
  s.y=arenaY-104+67*clamp((s.age-s.flight)/.29)
  if(!s.hit&&abs(s.x-hero.x)<52&&abs(s.y-hero.y+62)<79)
    s.hit=damage(bossPower(12),(s.back?-1:1)*sign(s.to-s.from),false,s.source,'ranged')
  if(s.back&&progress===1)s.used=true
}
function projectiles(dt){
  const active=shots
  for(const s of active){
    if(s.used)continue
    s.age+=dt
    if(s.vx)s.x+=s.vx*dt
    const e=s.source
    if(s.kind==='coin')fallCoin(s)
    else if(s.kind==='bubble')floatBubble(s,dt)
    else if(s.kind==='fan')spinFan(s)
    else if(s.bird){
      s.y+=s.vy*dt
      if(s.y>=arenaY){
        s.used=true;shake=7;sfx('smash')
        burst(s.x,arenaY-14,yellow,93)
        if(abs(hero.x-s.x)<104&&hero.y>arenaY-86)damage(bossPower(17),sign(hero.x-s.x),false,e,'ranged')
      }
    }else if(s.returned){
      s.y+=(e.y-e.h*.52-s.y)*clamp(dt*14)
      if(!e.hp)s.used=true
      else if(abs(s.x-e.x)<52&&abs(s.y-e.y+e.h*.5)<e.h*.55){
        s.used=true
        if(e!==boss||!airborne())contact(s.returned,e)
      }
    }else{
      const low=roads[stage][2]-29
      const u=clamp(s.age/.46)
      const amplitude=e===boss?89:63
      const bounce=low-amplitude*abs(cos(s.age*6.5))
      s.y=s.startY+(bounce-s.startY)*u
      if(abs(s.x-hero.x)<37&&abs(s.y-hero.y+64)<68){
        damage(s.power,sign(s.vx),false,e,'ranged');s.used=true
      }
    }
    // 转阶段会替换整批弹丸，当前帧也不能让旧弹丸继续伤人。
    if(mode!=='play'||Training.paused()||shots!==active)break
  }
  shots=shots.filter(s=>!s.used&&s.age<4&&abs(s.x-cam-640)<810)
  clearWave()
}
function enemyTick(dt){
  const [left,right,floor,platforms]=roads[stage]
  const panel=panels[stage]
  for(const e of enemies){
    if(e.junmanPull)continue
    if(e.spawn>0||e.hp<=0&&!e.dying)continue
    e.flash=max(0,e.flash-dt);e.stun=max(0,e.stun-dt);e.delay-=dt
    if(e.leap){
      const jump=e.leap,u=clamp(jump.t+=dt/.48)
      e.x=jump.from+(jump.to-jump.from)*u
      e.y=floor-384*u*(1-u)
      if(u===1)e.leap=null
      continue
    }
    if(JunmanImpact.tickField(e,dt,stun=>{shake=max(shake,8);burst(e.x,e.y-13,'#c8ffff',75);label(e.x,e.y-e.h-30,'眩晕 '+stun.toFixed(1)+'s',yellow,29)}))continue
    e.x+=e.push*dt;e.push*=Math.exp(-10*dt)
    e.vy+=1850*dt;e.y=min(e.floor,e.y+e.vy*dt)
    if(e.y===e.floor){
      e.vy=0
      JunmanImpact.landed(e,(kind,amount)=>{
          const slam=kind==='slam';burst(e.x,e.y-7,'#fff1c7',slam?100:42);sfx(slam?'heavy':'pop',.85)
          fx.push({x:e.x,y:e.y-5,junmanRing:slam?1:.55,age:0,end:.36})
          if(slam){
            shake=max(shake,10);label(e.x,e.y-46,'地裂！',yellow,36)
            JunmanImpact.queueSlam(fx,e.x,e.y-5,true)
            if(!boss&&mode==='play')JunmanImpact.splash(e,amount,enemies,false,t=>!t.flight&&!t.leap,t=>{
              t.hp=max(0,t.hp-amount);t.flash=.12
              label(t.x,t.y-t.h-25,String(amount),yellow,30)
              if(!t.hp)settleJunmanEnemy(t,sign(t.x-e.x),true)
            })
          }
        })
    }
    if(Training.paused()||mode!=='play'){clearWave();return}
    const runner=e.type===2,server=e.type===1
    const dx=hero.x-e.x,dist=abs(dx)
    if(e.swing>0){
      if(runner){
        e.x+=e.dir*795*dt
        if(!e.ramHit&&abs(hero.x-e.x)<80&&hero.y>e.y-101&&hero.y<e.y+60)
          e.ramHit=damage(e.power,e.dir,false,e)
      }
      e.swing=max(0,e.swing-dt)
    }else if(e.prep>0){
      e.prep=max(0,e.prep-dt)
      if(!e.prep){
        e.swing=runner?.58:.29;e.delay=e.rest
        if(server)serve(e)
        else if(runner){e.ramHit=false;sfx('dash')}
        else if(dx*e.dir>=-27&&dist<e.reach+6&&hero.y>e.y-105&&hero.y<e.y+73)damage(e.power,e.dir,false,e)
      }
    }else if(!e.stun){
      e.dir=sign(dx)
      if(dist<e.reach&&e.delay<=0)e.prep=e.wind
      else if(dist>e.reach*.68&&dist<850)e.x+=e.speed*e.dir*dt
    }
    if(e.floor!==floor){
      const [x,,w]=platforms.at(-1)
      e.x=clamp(e.x,x+48,x+w-48)
    }else{
      e.x=clamp(e.x,left+57,right-57)
      if(panel?.gone&&overPanel(panel,e.x)&&e.y===floor){
        // 地面小怪跨越缺口，不悬空，也不靠跌落白送击杀。
        e.leap={from:e.x,to:hero.x<e.x?panel.x-36:panel.end+36,t:0}
        e.prep=e.swing=e.push=0
      }
    }
  }
  if(enemies.some(e=>e.hp<=0))clearWave()
}

// 泳池的金色扶梯位于场地右侧。换装、倒地和入水时沿用同一个首领对象。
const lip=arenaLeft+806,water=arenaLeft+1103,shore=arenaLeft+873
const laneLeft=arenaLeft+151,laneRight=arenaLeft+765
function phase(name){
  boss.phase=name;boss.t=0
}
function airborne(){
  return ['intro','smash','reveal','defeated','escape'].includes(boss.phase)
}
function startBoss(){
  Hex.clearExitGuide()
  cancelFieldCharge()
  checkpoint=kills
  stage=3;cam=arenaLeft;cleared=false;bossEscaped=undefined
  enemies=[];fruit=[];fx=[];deaths=[];shots=[];ghosts=[];teeth=null;hexOrbs=[]
  field=shake=freeze=0
  Object.assign(hero,{x:cam+180,y:arenaY,dir:1,vy:0,move:false,ground:true,jumps:0,
    act:null,charge:0,stun:0,inv:0,chain:0,steps:2,cd:{punch:0,kick:0,step:0}})
  boss={x:laneRight,y:arenaY,dir:-1,hp:mainHP,max:mainHP,bar:1,h:206,stun:0,
    defense:0,phase:'intro',t:0,index:0,flash:0,volley:0,closeIndex:0}
  resetSkills()
}
function changeSuit(){
  const b=boss
  // 同一个首领对象、同一个命中集合。第一条血的溢出伤害不进入第二条。
  b.bar=2;b.hp=b.max=poolHP;b.stun=0;b.from=b.x;b.index=0;b.rain=null
  fruit.push({x:clamp(b.x,cam+100,lip-98),y:arenaY-49,kind:'big'})
  shots=[];freeze=0;phase('reveal')
  sfx('spark');shake=8
  burst(b.x,b.y-94,yellow,112)
}
function prepareDive(reserve){
  const b=boss
  b.hp=reserve;b.stun=0;b.rain=null;b.dir=1
  shots=[];freeze=0;phase('dive')
  fx.push({loot:2,x:b.x,y:b.y-125,r:190,age:0,end:.34})
  sfx('whistle',1.21)
}
function unscaledPhase(){
  return boss&&['intro','reveal','dive','escape','defeated'].includes(boss.phase)
}
function settle(escaped){
  if(bossEscaped!==undefined)return
  bossEscaped=escaped
  if(!escaped)defeated()
  shots=[];fruit=[];freeze=0;shake=escaped?0:11;field=0
  clearInput()
  if(sword())blade.interrupt()
  hero.act=null;hero.move=false;resetTooth()
  boss.finishX=hero.x
  phase(escaped?'escape':'defeated')
  if(!escaped){burst(boss.x,boss.y-94,yellow,126);sfx('boom')}
}
// 运动装与潜水服各自有一组招式。连招内部不掷喘气概率，每一击重新瞄准。
const rallies=['volley','smash','sprint','rain','fan','smash','rain','sprint','fan']
const poolPlays=['bubble','rain']
const windup=.5,closeMoves=['sweep','doubleTap']
const racketReach={sweep:186,doubleTap:164}
function beginMove(name){
  const b=boss
  b.volley=0;b.from=b.x;b.target=hero.x;b.dir=sign(hero.x-b.x)
  b.endX=b.x>(laneLeft+laneRight)/2?laneLeft:laneRight
  if(name==='sprint'){
    b.dir=sign(b.endX-b.x)
    b.ramHit=false
  }else if(name==='doubleTap'&&b.chain===2){
    // 第一拍会击退，第二拍向锁定位置垫步，起手后不再追踪。
    b.endX=clamp(b.x+b.dir*clamp(abs(b.target-b.x)-100,0,108),cam+60,shore-12)
  }
  phase(name)
  if(name==='rain'){
    // 没有喘气就接撒币时，清掉仍在场上的气泡，保留玩家已经打回的金币。
    for(const s of shots)if(s.kind==='bubble'&&!s.used)popBubble(s)
    scatter(b)
  }else sfx('whistle',b.chain===1?1:1.2)
}
function nextPlay(){
  const b=boss,list=b.bar===1?rallies:poolPlays
  // 贴身时交替插入两种拍击，至少隔一组常规招式，不挤掉原有轮转。
  const close=b.bar===1&&!b.lastClose&&abs(hero.x-b.x)<=racketReach.doubleTap
  const next=close?closeMoves[b.closeIndex++%closeMoves.length]:list[b.index++%list.length]
  b.lastClose=close
  b.rain=null;b.chain=1
  b.count=next==='doubleTap'?2:next==='sprint'||next==='smash'?(b.hp<mainHP*.6&&Math.random()<.35?3:2):1
  beginMove(next)
}
function finishMove(){
  const b=boss
  if(b.chain<b.count){
    b.chain++
    beginMove(b.phase)
    return
  }
  b.dir=sign(hero.x-b.x)
  b.rain=null
  phase(Math.random()<.5?'rest':'rally')
}
function tickBoss(dt){
  const b=boss
  b.flash=max(0,b.flash-dt)
  if(b.stun>0&&!unscaledPhase()){b.stun=max(0,b.stun-dt);return}
  b.t+=dt
  const t=b.t
  switch(b.phase){
    case 'intro':
      if(t>=1.27)phase('rally')
      break
    case 'rally':
      b.dir=sign(hero.x-b.x)
      if(b.bar===1&&abs(hero.x-b.x)>245)b.x+=b.dir*dt*176
      if(t>(b.index===0?.57:.32))nextPlay()
      break
    case 'sweep':
    case 'doubleTap': {
      const low=b.phase==='sweep'
      if(!low&&b.chain===2)b.x=b.from+(b.endX-b.from)*easeOutCubic(t/windup)
      if(!b.volley&&t>=windup){
        b.volley=1
        sfx(low?'smash':'swing')
        const ahead=(hero.x-b.x)*b.dir
        if(ahead>=0&&ahead<=racketReach[b.phase]&&hero.y>=arenaY-(low?78:153))
          damage(bossPower(13),b.dir,false,b)
      }
      // 两拍相隔 1.2 秒，保留公共受击保护和第二次闪避窗口。
      if(t>=(b.chain<b.count?1.2:.91)&&mode==='play')finishMove()
      break
    }
    case 'volley':
      if(b.volley<3&&t>=.68+.36*b.volley){serve(b);b.volley++}
      if(t>=1.71&&(!shots.length||t>=2.72))finishMove()
      break
    case 'smash':
      b.y=arenaY-139*sin(PI*min(1,t/1.48))
      b.x=b.from+(b.endX-b.from)*(.5-.5*cos(PI*clamp(t/.95)))
      if(t<.64){
        b.target=clamp(hero.x,cam+54,shore)
        b.dir=sign(b.target-b.endX)
      }
      if(t>=.96&&!b.volley){
        const x=b.x+b.dir*109,y=b.y-50
        shots.push({bird:true,source:b,x,y,vx:(b.target-x)/.32,vy:(arenaY-y)/.32,age:0})
        b.volley++;sfx('smash')
      }
      if(t>=1.48){b.y=arenaY;finishMove()}
      break
    case 'sprint':
      if(t>.73){
        const u=clamp((t-.73)/.58)
        b.x=b.from+(b.endX-b.from)*u
        if(!b.ramHit&&abs(hero.x-b.x)<85&&hero.y>arenaY-133)
          b.ramHit=damage(bossPower(14),b.dir,false,b)
        if(u===1&&mode==='play')finishMove()
      }
      break
    case 'rain':
      if(b.volley===1&&t>=rainInterval)scatter(b)
      if(t>=2*rainInterval)finishMove()
      break
    case 'fan':
      if(!b.volley&&t>=.72)throwFan(b)
      if(b.volley&&!shots.some(s=>s.kind==='fan'))finishMove()
      break
    case 'bubble':
      if(b.volley<4&&t>=.53+.51*b.volley)blow(b)
      if(t>=2.67)finishMove()
      break
    case 'rest':
      if(t>=1.06)phase('rally')
      break
    case 'reveal':
      b.x=b.from+(lip-b.from)*clamp((t-.12)/.74)
      if(t>=.86&&!b.suited){
        b.suited=true
        sfx('pop')
        burst(lip,arenaY-130,mint,110)
      }
      if(t>=1.3){b.x=lip;b.dir=-1;nextPlay()}
      break
    case 'dive':
      b.x=lip
      if(t>=limit)settle(true)
      break
    case 'escape':
    case 'defeated':
      if(!bossEscaped){
        const retreat=max(0,b.finishX-(lip-254))
        hero.x=b.finishX-retreat*easeOutCubic(t/.43)
        // 翘不惹和萧承煦使用各自图集中的跃起举拳动作，落地后回到站姿。
        if(t>.43&&!b.cheered&&hero.ground&&(appearance==='qiao'||appearance==='xiao')){
          b.cheered=true;hero.vy=-475;hero.ground=false
        }
      }
      if(bossEscaped&&t>=.54&&!b.splash){
        b.splash=true;sfx('splash')
      }
      if(t>=2.3){
        mode='won';syncSound()
        if(!practice)send('win',kills,hero.hp,bossEscaped)
      }
      break
  }
}

function arenaBounds(p,dt){
  const b=boss
  // 普攻会往前踏步，贴身时保留出拳及拨球的空间。跳跃、顺身和穿身斩可以换边。
  // 撒币时允许从他身前跑过，避免玩家被卡在场边，无法走进下一波的空隙。
  if(b.bar===1&&p.y>arenaY-120&&b.phase!=='rain'&&b.phase!=='smash'&&!(b.phase==='sprint'&&b.t>.73)&&
    !p.charge&&!p.stun&&(!p.act||p.act.type==='hit'||p.act.type==='jab')){
    const dx=p.x-b.x
    if(abs(dx)<98)p.x+=sign(dx||b.dir)*min(98-abs(dx),1050*dt)
  }
  const retreat=b.bar===1?0:b.phase==='reveal'?clamp(b.t/.86):1
  p.x=clamp(p.x,cam+48,shore-(shore-lip+98)*retreat)
}
const dropWarn=.64,dropEnd=1.12,spikeWarn=.48,spikeEnd=1.44
function shuttleY({t,y}){
  return -36+(y+12)*clamp((t-dropWarn)/(dropEnd-dropWarn))**1.5
}
function spikeHeight(t){
  return 38*clamp(min(t-spikeWarn,spikeEnd-t)/.09)
}
function trapTick(dt){
  for(const trap of traps){
    const dx=hero.x-trap.x
    if(!trap.t&&abs(dx)>220)continue
    const prev=trap.t
    trap.t+=dt
    if(trap.t>=3.6){trap.t=0;trap.hit=false;continue}
    if(trap.hit)continue
    if(trap.kind==='spike'){
      const height=spikeHeight(trap.t)
      if(height>0&&abs(dx)<57&&hero.y>trap.y-height)
        trap.hit=damage(10,sign(dx))
    }else if(prev<dropEnd&&trap.t>=dropWarn){
      const y=shuttleY(trap)
      if(abs(dx)<49&&y+24>=hero.y-128&&y-24<=hero.y)
        trap.hit=damage(12,sign(dx),false,null,'ranged')
      if(trap.hit||trap.t>=dropEnd){
        sfx('smash');burst(trap.x,y,yellow,58)
      }
    }
    if(mode!=='play'||Training.paused())return
  }
}
function step(dt){
  if(mode!=='play'||hexPaused||Training.paused()||deck?.book)return
  clock+=dt
  for(const e of enemies)if(e.spawn>0&&e.x<cam+1360)e.spawn=max(0,e.spawn-dt)
  if(!started)return
  // 最后两格的倒计时只受暂停影响，不随力场减速、眩晕或命中停顿延长。
  if(freeze>0&&!unscaledPhase()){freeze-=dt;return}
  elapsed+=dt
  const p=hero
  field=max(0,field-dt);shake=max(0,shake-42*dt)
  for(const f of fx)f.age+=dt
  fx=fx.filter(f=>f.age<f.end)
  for(const d of deaths)d.age+=dt
  deaths=deaths.filter(d=>d.age<d.end)
  ghosts=ghosts.filter(g=>clock-g.t<.17)
  const prevY=p.y,prevX=p.x
  if(bossEscaped===undefined)stepSkills(dt)
  if(!boss&&!cleared&&!enemies.length)clearWave()
  if(mode!=='play'||hexPaused||Training.paused())return
  const [a,b,y]=roads[stage]
  if(boss)arenaBounds(p,dt)
  else p.x=clamp(p.x,a+32,cleared?side.width:b-46)
  if(cleared&&!boss)blockHexExit(p,stage===3?b-184:b-38,hexOrbs)
  const panel=panels[stage]
  if(panel&&max(prevX,p.x)>=panel.x&&min(prevX,p.x)<panel.end){
    if(!overPanel(panel,prevX))panel.fromRight=prevX>=panel.end
    if(!panel.gone){
      panel.gone=true
      sfx('clink',.72)
      for(let x=panel.x+24;x<panel.end;x+=50)burst(x,y,mint,28)
    }
    // 掉进暗坑后不能沿地板下方穿行，仍可二段跳自救。
    if(prevY>y&&overPanel(panel,prevX))p.x=clamp(p.x,panel.x,panel.end-1)
  }
  if(p.act?.type!=='dragon'){p.vy+=1860*dt;p.y+=p.vy*dt}
  p.ground=false
  for(const [x,top,w,i] of floors){
    if(boss&&(i!==3||top!==arenaY))continue
    if(top===roads[i][2]&&panels[i]?.gone&&overPanel(panels[i],p.x))continue
    if(p.x>=x-6&&p.x<=x+w+6&&prevY<=top&&p.y>=top&&p.vy>=0){
      p.y=top;p.vy=0;p.ground=true;p.jumps=0
    }
  }
  if(p.ground)junmanHeroLand(p)
  if(p.y<106){p.y=106;p.vy=max(0,p.vy)}
  if(p.y>800){
    damage(12,1,true);teeth=null
    // 原路返回入坑一侧。只有原本的关间断桥才回到路段末端。
    p.x=overPanel(panel,p.x)?(panel.fromRight?panel.end+112:panel.x-112):b-136
    p.y=y;p.stun=0;p.vy=0;p.jumps=0
    if(mode==='lost')return
  }
  if(cleared){
    if(stage===3&&p.x>=b-168){startBoss();return}
    if(stage<3&&p.ground&&p.x>=roads[stage+1][0]-6)enter(stage+1)
  }
  p.haste=max(0,p.haste-dt)
  for(const f of fruit){
    if(f.used||abs(f.x-p.x)>=Hex.pickupRadius(56)||abs(f.y-p.y+63)>=Hex.pickupRadius(85))continue
    if(f.kind==='energy'&&(field>0||p.energy>=100))continue
    if(f.kind==='dice'&&Hex.dice()>=Hex.MAX_DICE)continue
    f.used=true
    sfx('pop',1.25)
    if(f.kind==='speed'){
      p.haste=6+Hex.speedFruit()
      label(p.x,p.y-146,'加速！','#87ffb0')
    }else if(f.kind==='energy'){
      p.energy=min(100,p.energy+20)
      label(p.x,p.y-146,p.energy===100?'力场就绪！':'能量 +20','#9fe8ff')
    }else if(f.kind==='dice'){
      parent.postMessage({type:'hex-pickup',item:'dice'},'*')
      label(p.x,p.y-146,'重抽骰 +1',mint)
    }else{
      const big=f.kind==='big',h=(big?40:25)+Hex.fruitHeal()
      p.hp=min(p.maxHp,p.hp+h)
      label(p.x,p.y-146,'生命 +'+h,big?yellow:'#87ffb0')
    }
  }
  for(const orb of hexOrbs){
    if(orb.used)continue
    orb.vy+=1350*dt;orb.y=min(orb.floor,orb.y+orb.vy*dt)
    // 发球落地后，只有站立且普攻范围内没有敌人时，按住普攻才累计拾取进度。
    const near=pickupOrb()===orb
    if(near&&!quickPickupReady()&&held.has('attack'))orb.hold=(orb.hold||0)+dt
    else orb.hold=0
    if(near&&orb.hold>=Hex.HOLD_TIME&&Hex.open()){
      orb.used=true;hexPaused=true;clearInput();syncSound()
    }
  }
  hexOrbs=hexOrbs.filter(orb=>!orb.used)
  if(hexPaused||Training.paused())return
  const pace=field&&run.hero!=='lengmian-junman'?.2:1
  if(boss)tickBoss(dt*(unscaledPhase()?1:pace))
  else{
    trapTick(dt*pace)
    if(mode!=='play'||Training.paused())return
    enemyTick(dt*pace)
    cam+=(clamp(p.x-450,0,arenaLeft)-cam)*(1-Math.exp(-dt*8))
  }
  if(mode==='play'&&!Training.paused()&&shots.length)projectiles(dt*pace)
}

const c=ctx,ink='#18132b',white='#fff9e8',yellow='#ffe047',mint='#63ffcb',red='#ff4265'
const SPAWN_TIME=.46,DEATH_TIME=.62
function easeOutCubic(t){t=clamp(t,0,1);return 1-(1-t)**3}
function easeOutBack(t){t=clamp(t,0,1);const k=2.70158;return 1+(k+1)*(t-1)**3+k*(t-1)**2}
function spawnPose(spawn){
  const t=clamp(1-spawn/SPAWN_TIME,0,1)
  const fall=clamp((t-.14)/.54,0,1),drop=fall*fall
  const land=clamp((t-.68)/.32,0,1),q=sin(clamp(land/.55,0,1)*PI)
  const st=fall*(1-clamp(land/.25,0,1))
  return {t,drop,land,q,st,sx:1+.13*q-.05*st,sy:1-.12*q+.07*st,sh:.35+.65*drop}
}
function spawnBurst(x,floor,sp,tint){
  if(sp.t>=1)return
  if(sp.land<=0){
    c.save();c.globalAlpha=.35+.65*sp.drop
    oval(x,floor,58-24*sp.drop,10-4*sp.drop,null,tint,3)
    c.restore()
    return
  }
  const d=sp.land,k=easeOutCubic(d)
  c.save();c.globalAlpha=(1-d)*(1-d)
  oval(x,floor,34+52*k,7+10*k,null,tint,3)
  for(const s of [-1,1]){
    oval(x+s*(26+58*d),floor-4-d*4,11-d*5,7-d*3,'#fff3d6')
    oval(x+s*(10+40*d),floor-10-d*5,7-d*3,5-d*2,'#fff3d6')
  }
  c.restore()
}
function move(x,y,r=0,s=1,v=s){c.save();c.translate(x,y);c.rotate(r);c.scale(s,v)}
function end(){c.restore()}
function paint(fill,stroke,w=3){
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function poly(pts,f,s,w,closed=true){
  c.beginPath();c.moveTo(pts[0],pts[1])
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  if(closed)c.closePath()
  paint(f,s,w)
}
function line(pts,s,w){poly(pts,null,s,w,false)}
function oval(x,y,a,b,f,s,w){c.beginPath();c.ellipse(x,y,a,b,0,0,PI*2);paint(f,s,w)}
function rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
function text(v,x,y,size,f=white,w=0,limit=900,align='center',stroke=ink){
  c.font='1000 '+size+'px "PingFang SC","Microsoft YaHei",system-ui,sans-serif'
  c.textAlign=align;c.textBaseline='middle'
  if(w){c.lineWidth=w;c.strokeStyle=stroke;c.strokeText(v,x,y,limit)}
  c.fillStyle=f;c.fillText(v,x,y,limit)
  c.strokeStyle=f;c.lineWidth=size*.021;c.strokeText(v,x,y,limit)
}
function star(x,y,r,n,f,s,w=2){
  const v=[]
  for(let i=0;i<n*2;i++){
    const a=i*PI/n,l=i%2?r*.37:r
    v.push(x+sin(a)*l,y-cos(a)*l)
  }
  poly(v,f,s,w)
}
function chevron(x,y,color,scale=1){
  move(x,y,0,scale)
  poly([-11,-17,0,-17,14,0,0,17,-11,17,2,0],color,ink,3);end()
}
// 冷面俊男直接使用第一关 16 帧图集和同一套落脚点。
const frames=[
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

function boy(x,y,n,dir=1){
  const [u,v,w,h]=frames[n],s=.546
  if(sword()&&mode==='play'){
    // 场上的一闪残影与胜利姿势沿用角色库 fighterFrame 的 185 像素高度。
    move(x,y,0,-dir,1)
    c.drawImage(art.maigei,n%4*256,Math.floor(n/4)*256,256,256,-92.5,-185,185,185)
    end()
    return
  }
  // 麦给图集默认朝左，左右移动时要按 facing 再翻一次。
  move(x,y,0,(run.hero==='maigei'?-dir:dir)*s,s)
  if(run.hero==='lengmian-junman')c.drawImage(art.hero,u,v,w,h,-w/2,-h+7,w,h)
  else if(run.hero==='maigei'){
    const pose=Math.max(0,Math.min(15,n|0))
    c.drawImage(art.maigei,(pose%4)*256,Math.floor(pose/4)*256,256,256,-88,-170,176,176)
  }else{
    const i=[0,0,0,3,1,2,1,2,4,6,5,3,5,6,7,3][n]
    const [a,b,width,height]=guestFrames[appearance][i]
    c.scale(.71,.71)
    c.drawImage(art[appearance],a,b,width,height,-width*(i===4?.36:.5),-height+7,width,height)
  }
  end()
}
const props=[[127,136,263,270],[528,76,434,383],[1075,75,397,401],
  [47,610,476,353],[539,546,459,436],[1011,589,498,372]]
function prop(n,x,y,w,r=0){
  const [a,b,l,h]=props[n]
  move(x,y,r,w/l)
  c.imageSmoothingQuality='medium'
  c.drawImage(art.supplies,a,b,l,h,-l/2,-h/2,l,h)
  end()
}
function city(){
  c.drawImage(art.gilded,-cam*880/arenaLeft,0,2160,720)
  if(boss)rect(0,0,1280,720,boss.bar===2?'#3415664a':'#25105e29')
  if(field&&run.hero!=='lengmian-junman'){
    const g=c.createRadialGradient(hero.x-cam,hero.y-83,25,hero.x-cam,hero.y-83,894)
    g.addColorStop(0,'#8935e751');g.addColorStop(1,'#111142ec')
    rect(0,0,1280,720,g)
    for(let i=0;i<58;i++){
      move(hero.x-cam,hero.y-83,i*2.4)
      poly([248+120*sin(clock*5+i),0,1400,-14,1400,7],i%2?'#4cfaff6b':'#fff6bd5e')
      end()
    }
  }
  // 纸钞与金币在景深不同的两层飘动。
  for(let i=0;i<21;i++){
    const x=((i*281-cam*(i%2?.47:.31)-clock*(12+i%4*9))%1430+1430)%1430-70
    const y=56+(i*157)%410+21*sin(i+clock)
    move(x,y,clock*.34+i)
    if(i%4===1){
      c.globalAlpha=.77
      prop(3,0,0,32+cos(i+clock)*5)
    }else if(i%4===2){
      c.globalAlpha=.86
      c.scale(.2+.8*abs(sin(clock*2+i)),1)
      prop(2,0,0,15+i%7)
    }else star(0,0,3+i%6,4,white)
    end()
  }
}
function landscape(){
  if(boss){
    c.drawImage(art.pool,0,564,1774,323,arenaLeft,arenaY-72,1280,232)
    return
  }
  for(const [x,y,w,i] of floors){
    if(x>cam+1290||x+w<cam-10)continue
    if(y===roads[i][2]){
      const road=i%2?art.pool:art.deck,panel=panels[i]
      if(panel?.gone){
        // 只裁去塌陷的部分，其余纹理、边缘及安全标志不移位。
        const left=panel.x-x,right=x+w-panel.end
        c.drawImage(road,0,150,1774*left/w,315,x,y-28,left,194)
        c.drawImage(road,1774*(1-right/w),150,1774*right/w,315,panel.end,y-28,right,194)
      }else c.drawImage(road,0,150,1774,315,x,y-28,w,194)
      // High contrast safety sign at each broken edge.
      if(i<3){
        const X=x+w-56
        rect(X-4,y-109,8,101,ink)
        move(X,y-93,-.07)
        poly([-40,-22,16,-22,42,0,16,22,-40,22],i<stage||cleared&&stage===i?mint:yellow,ink,4)
        chevron(-16,0,ink,.7);chevron(3,0,ink,.7);end()
      }
    }else{
      c.drawImage(art.deck,0,650,1774,232,x,y-9,w,51)
    }
  }
  if(cam>3960&&!boss){
    move(5400,413)
    for(let i=0;i<5;i++){
      c.shadowBlur=20;c.shadowColor=mint
      oval(0,0,73-i*8,115-i*10,'#211441',i%2?ink:cleared?mint:'#907587',5)
    }
    c.shadowBlur=0
    text(cleared?'首领':'封印',0,0,25,white,4)
    end()
  }
}

// 和倒悬街区使用同一套道具标识。泳池边换装时也要画出大生命果。
function drawFruit(){
  for(const f of fruit){
    if(f.used||f.x>cam+1360||f.x<cam-80)continue
    move(f.x,f.y+sin(clock*4)*6)
    if(f.kind==='energy'){
      c.shadowColor='#7ad9ff';c.shadowBlur=22
      star(0,0,32+3*sin(clock*7),8,'#8fe0ff77')
      c.shadowBlur=0
      oval(0,0,23,23,'#0d2b4e',ink,3)
      poly([4,-18,-10,2,-1,2,-5,18,10,-1,1,-1],'#9fe8ff',ink,2)
    }else if(f.kind==='dice'){
      c.shadowColor=mint;c.shadowBlur=20
      star(0,0,36+2*sin(clock*5),4,'#63ffcb66')
      c.shadowBlur=0
      rect(-21,-21,42,42,white)
      c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(-21,-21,42,42)
      for(const [px,py] of [[-10,-10],[10,-10],[0,0],[-10,10],[10,10]])oval(px,py,4,4,ink)
    }else{
      const big=f.kind==='big',fill=f.kind==='speed'?yellow:red
      star(0,0,(big?47:37)+3*sin(clock*5),big?12:9,big?'#ffe36ac0':'#fff8a7b5')
      oval(-6,1,big?17:14,big?21:18,fill,ink,3);oval(7,1,big?17:14,big?21:18,fill,ink,3)
      rect(big?-10:-8,big?-15:-13,big?20:16,big?33:29,fill)
      line([-2,-10,4,-27],ink,4)
      oval(10,-22,big?11:10,big?6:5,mint,ink,2);oval(-9,-6,4,5,white)
      if(big)text('+',0,6,24,white,4)
      star(21,-16,7,4,white)
    }
    end()
  }
}

// 图集都是透明原画，锚点跟着腰部及落脚点，不以球拍的外沿定位。
const crewFrames=[
  [586,17,343,495,748],[75,21,431,491,279],[1070,108,442,403,1283],
  [519,539,459,470,785],[66,538,474,469,325],[1040,558,493,440,1262]
]
function crewPose(i,dir,height){
  const [x,y,w,h,ax]=crewFrames[i]
  const scale=height/crewFrames[i%3][3]
  move(0,0,0,-dir*scale,scale)
  c.translate(-ax,-y-h+9)
  // 下排拳套与球童的后脚共享少量横坐标。
  if(i===3||i===4){
    poly(i===3?[519,539,980,539,980,1020,565,1020,565,912,519,880]:
      [66,538,506,538,506,880,541,913,541,1018,66,1018],null)
    c.clip()
  }
  c.drawImage(art.crew,x,y,w,h,x,y,w,h)
  end()
}
function warnRun(x,y,dir,distance,progress){
  move(x,y-5,0,dir,1)
  poly([0,0,distance,0,distance-24,-18,0,-18],'#ff334b77',red,2)
  rect(0,-11,distance*progress,5,yellow)
  for(let i=31;i<distance-9;i+=64)chevron(i,-18,yellow,.65)
  end()
}
function monsters(){
  for(const e of enemies){
    JunmanImpact.drawPullMark(c,e,e.x,e.y,clock)
    if(e.prep&&e.type!==1)warnRun(e.x,e.y,e.dir,e.reach,1-e.prep/e.wind)
    const sp=spawnPose(e.spawn),dropped=sp.t>=.9
    oval(e.x,e.floor,48*sp.sh,7*sp.sh,'#100d316b')
    spawnBurst(e.x,e.floor,sp,e.elite?yellow:mint)
    const bob=sin(clock*(field&&run.hero!=='lengmian-junman'?1:6)+e.type)
    move(e.x-e.dir*90*(1-sp.drop),e.y-(1-sp.drop)*(e.y+e.h+30)-abs(bob)*3,
      e.dir*(.16*sp.st+(e.prep?-.08:0))+JunmanImpact.tilt(e),sp.sx,sp.sy)
    if(e.flash)c.filter='brightness(2.4)'
    crewPose(e.type+(e.swing>0?3:0),e.dir,e.h)
    end()
    if(!dropped)continue
    const bar=e.elite?110:82,top=e.y-e.h-21
    rect(e.x-bar/2-2,top-3,bar+4,11,ink)
    rect(e.x-bar/2,top,bar*e.hp/e.max,5,red)
    if(e.elite)text(e.name,e.x,top-19,17,white,5)
    if(e.prep)text('!',e.x,top-(e.elite?52:27),38,yellow,6)
  }
}
// 彩色的攻击道具与背景中飘过的普通金币分开绘制。火焰不计入碰撞体。
const lootFrames=[
  [66,65,380,382],[578,65,380,382],[1058,45,448,415],
  [101,519,309,483],[531,545,450,410],[1046,618,469,314]
]
function loot(n,x,y,w,r=0){
  const [a,b,l,h]=lootFrames[n]
  move(x,y,r,w/l)
  c.imageSmoothingQuality='medium'
  c.drawImage(art.loot,a,b,l,h,-l/2,n===3?-h*.75:-h/2,l,h)
  end()
}
function rainWarning(b){
  if(!b.rain||!shots.some(s=>s.kind==='coin'))return
  const x=cam+column*b.rain.gap,y=arenaY-1
  const pulse=.5+.5*sin(clock*13)
  rect(cam,y-12,x-cam,13,'#f5174c91')
  rect(x+column*2,y-12,cam+1280-x-column*2,13,'#f5174c91')
  for(let i=0;i<14;i++){
    if(i===b.rain.gap||i===b.rain.gap+1)continue
    const cx=cam+(i+.5)*column
    move(cx,y-25+5*pulse,PI/2)
    chevron(0,0,red,.77);end()
  }
  const width=2*column
  const g=c.createLinearGradient(0,y-120,0,y)
  g.addColorStop(0,'#21fdb300');g.addColorStop(1,'#21fdb398')
  c.fillStyle=g;c.fillRect(x,y-120,width,120)
  rect(x,y-9,width,10,ink);rect(x+2,y-7,width-4,6,mint)
  for(const d of [-1,1]){
    move(x+width/2-d*(width/2-15-6*pulse),y-31,0,d,1)
    chevron(0,0,mint,1);end()
  }
}
function drawShots(){
  for(const s of shots){
    if(s.used)continue
    if(s.kind==='coin'){
      if(s.age>=s.delay)loot(3,s.x,s.y,54)
      continue
    }
    if(s.kind==='bubble'){
      loot(s.gold?0:1,s.x,s.y,(s.gold?69:55)*(.24+.76*easeOutBack(s.age/.28)))
      continue
    }
    if(s.kind==='fan'){
      loot(4,s.x,s.y,94,s.age*(s.back?-16:16))
      continue
    }
    const a=Math.atan2(s.bird?s.vy:0,s.vx)
    move(s.x,s.y,a)
    poly([-83,0,-2,-15,-2,15],s.returned?'#63ffcbcc':s.bird?'#ff254999':'#ffad44bc')
    if(s.returned)oval(0,0,18,18,null,mint,4)
    prop(s.bird?1:s.kind==='refund'?2:0,0,0,s.bird?57:31)
    end()
  }
}
function deathPose(d){
  const t=clamp(d.age/d.end,0,1)
  const fly=clamp(t/.52,0,1),hop=sin(fly*PI)
  const ground=clamp((t-.52)/.3,0,1),bounce=sin(ground*PI)
  const land=sin(clamp((t-.52)/.18,0,1)*PI)
  return {t,fly,hop,ground,bounce,land,poof:clamp((t-.68)/.32,0,1)}
}
let puffArt
function deathCloud(x,y,r,m){
  if(m<=0)return
  if(!puffArt){
    puffArt=document.createElement('canvas');puffArt.width=puffArt.height=240
    const g=puffArt.getContext('2d'),lobes=[[0,0,1],[-.78,-.12,.6],[.78,-.12,.6],[-.46,.4,.52],[.46,.4,.52],[0,-.52,.6]]
    for(const [fill,s] of [[ink,1],['#fff9e8',.82]]){
      g.fillStyle=fill
      for(const l of lobes){g.beginPath();g.arc(120+l[0]*72,120+l[1]*72,72*l[2]*s,0,PI*2);g.fill()}
    }
  }
  const grow=m<.5?easeOutBack(clamp(m/.5,0,1)):1,k=clamp((m-.5)/.5,0,1),s=r/72*(grow+k*k*.35)
  c.save();c.globalAlpha=1-k
  c.drawImage(puffArt,x-120*s,y-120*s-14*k,240*s,240*s)
  c.restore()
}
function drawDeaths(){
  for(const d of deaths){
    const p=deathPose(d)
    const x0=d.x+d.dir*(easeOutCubic(p.fly)*(d.hard?104:64)+(d.hard?18:10)*easeOutCubic(p.ground))
    const y=d.y-p.hop*(d.hard?64:42)-p.bounce*(d.hard?15:9)
    const rot=d.dir*(p.fly*(d.hard?1.6:1)+p.ground*(d.hard?.35:.2))
    const sx=1+.1*p.land-.04*p.hop,sy=1-.1*p.land+.05*p.hop
    if(p.ground>0&&p.ground<1){
      c.save();c.globalAlpha=(1-p.ground)*(1-p.ground)*.9
      for(const s of [-1,1])for(let i=0;i<2;i++)oval(x0+s*(20+i*18+42*p.ground),d.floor-4-6*p.ground-i*3,(9-i*2)*(1-p.ground*.5),(7-i)*(1-p.ground*.5),'#fff3d6',ink,2)
      oval(x0,d.floor,30+46*easeOutCubic(p.ground),6+8*easeOutCubic(p.ground),null,d.hard?yellow:white,3)
      c.restore()
    }
    deathCloud(x0,d.y-d.h*.5-10*p.poof,d.h*.34+10,p.poof)
    if(p.t>=.82)continue
    oval(x0,d.floor,48*(1-p.hop*.5-p.bounce*.3),7*(1-p.hop*.4),'#100d316b')
    move(x0,y-d.h*.5,rot,sx,sy)
    c.translate(0,d.h*.5)
    if(d.age<.075)c.filter='brightness(2.7)'
    crewPose(d.idx,-d.dir,d.h)
    end()
  }
}

function targetRing(x,r,f,y=arenaY){
  oval(x,y-2,r,16,'#ff184b60',ink,6)
  oval(x,y-2,r,16,null,'#ff365c',4)
  oval(x,y-2,r*(1-f),16*(1-f),null,white,3)
  for(const i of [-1,1])line([x+i*r,y-6,x+i*r,y-31],red,5)
}
function drawTraps(){
  for(const trap of traps){
    const {kind,x,y,t,hit}=trap
    if(kind==='spike'){
      if(t>0&&t<spikeWarn)targetRing(x,57,t/spikeWarn,y)
      const h=spikeHeight(t)
      // 只露出底座和已伸出的部分，尖端的高度与伤害范围一致。
      const height=h+8,src=art.spikes.height*height/46
      c.drawImage(art.spikes,0,art.spikes.height-src,art.spikes.width,src,x-60,y-h,120,height)
    }else if(!hit&&t>0&&t<dropEnd){
      targetRing(x,49,t/dropEnd,y)
      if(t<dropWarn){
        move(x,y-180+sin(t*15)*7,PI/2)
        chevron(0,0,red,1.3);end()
      }else{
        move(x,shuttleY(trap),PI/2)
        poly([-112,0,-2,-18,-2,18],'#ff2549cd',ink,2)
        prop(1,0,0,64)
        end()
      }
    }
  }
}

// [图集左、上、宽、高、支点 x、支点 y]。在同一动画里，人物按统一比例显示。
const championFrames={
  jackpot:[
    [104,47,326,449,271,477],[527,15,419,481,759,478],[1008,80,518,417,1279,471],
    [78,579,399,425,258,985],[527,524,430,484,761,986],[1070,570,398,437,1265,987]
  ],
  champion:[
    [126,0,267,509,258,498],[551,50,394,455,758,490],[1030,21,464,485,1320,494],
    [43,511,434,513,254,1009],[487,558,507,465,781,1010],[1074,642,390,380,1270,1004]
  ],
  run:[
    [42,36,462,427,272,452],[610,40,311,418,763,446],[1029,42,486,420,1264,452],
    [65,554,430,443,273,985],[576,553,363,451,770,991],[1085,521,418,483,1265,989]
  ],
  dive:[
    [101,0,300,510,253,496],[586,58,316,443,743,487],[1084,121,413,380,1199,481],
    [3,549,507,396,246,735],[520,530,436,457,751,750],[1006,687,528,304,1296,976]
  ]
}
function champion(sheet,i,x,y,dir=-1,angle=0,scale=.518){
  const [a,b,w,h,ax,ay]=championFrames[sheet][i]
  move(x,y,angle,-dir*scale,scale)
  c.drawImage(art[sheet],a,b,w,h,a-ax,b-ay,w,h)
  end()
}
function drawBoss(){
  const b=boss,{t,x,y,dir,phase:q}=b
  const sprint=q==='sprint',running=sprint&&t>.73||q==='rally'&&abs(hero.x-x)>245
  const runFrame=Math.floor(t*(sprint?17:12))%4
  if(q==='rain')rainWarning(b)
  if(racketReach[q]&&t<windup)warnRun(x,y,dir,racketReach[q],t/windup)
  if(q==='smash'&&t<1.29)targetRing(b.target,104,clamp(t/1.29))
  if(sprint&&t<.73)warnRun(x,y,dir,abs(b.endX-x),t/.73)
  if(q!=='escape')oval(x,arenaY,74,9,'#170c3255')
  if(q==='escape'){
    // 先迈出，再前扑、头朝下入水；水面遮掉已经潜入的身体。
    const u=clamp(t/.83),cx=x+54+u*(water-x-54),cy=y-63-100*sin(PI*u)+u**3*216
    if(t<.91){
      c.save()
      c.beginPath();c.rect(cam,0,1280,arenaY+12);c.clip()
      champion('dive',u<.46?3:4,cx,cy,-1,u<.46?u*.72:(u-.46)*.92,.49)
      c.restore()
    }
    if(b.splash){
      const v=clamp((t-.54)/.87)
      c.save();c.globalAlpha=1-v**3
      prop(5,water,y-38*sin(v*PI),111+109*sin(v*PI))
      c.restore()
      for(let i=0;i<12;i++){
        const r=(t*1.24+i/12)%1
        oval(water+sin(i*31+r*2)*72,y+80-100*r,3+r*4,3+r*4,'#ffffff55',white,1.5)
      }
    }
    return
  }
  if(q==='defeated'){
    champion('dive',5,x-42,y-43*sin(PI*clamp(t/.48)),-1,0,.46)
    if(t>.28)prop(4,x-110,y-182+sin(6*t)*5,77*easeOutBack((t-.28)/.32))
    return
  }
  c.save()
  if(b.flash>0)c.filter='brightness(2.15)'
  if(q==='dive'){
    const remaining=limit-t
    const i=remaining>2.12?0:remaining>.75?1:2
    champion('dive',i,x,y-abs(sin(clock*7))*2,i===2?-1:1)
  }else if(q==='reveal'&&b.suited)champion('dive',0,x,y)
  else if(q==='reveal'&&t>=.12&&lip-b.from>48){
    champion('run',Math.floor(t*17)%4,x,y-abs(sin(t*26))*5,1)
  }else if(q==='reveal')champion('run',5,x,y,dir)
  else if(b.stun>0)champion(b.bar===2?'jackpot':'run',5,x,y,dir)
  else if(q==='rain'){
    const wind=t%rainInterval<.48
    if(b.bar===2&&wind)champion('dive',1,x,y,-1)
    else champion('jackpot',b.bar===2?4:wind?0:1,x,y,dir,0,.55)
    if(!wind&&t%rainInterval<.79){
      const u=(t%rainInterval-.48)/.31
      for(let i=0;i<7;i++)prop(2,x+dir*(94+(i-3)*u*87),y-228-u*(151+13*i),22+i%3*4,u*4+i)
    }
  }else if(q==='bubble'){
    if(t<.28)champion('dive',1,x,y)
    else champion('jackpot',3,x,y,-1,.021*sin((t-.53)*12.32),.55)
  }else if(b.bar===2){
    if(q==='rest')champion('jackpot',5,x,y,-1,sin(clock*10)*.024,.55)
    else champion('dive',0,x,y)
  }else if(racketReach[q]){
    const low=q==='sweep',swing=t>=windup&&t<windup+.26
    if(t>=windup+.26)champion('champion',0,x,y,dir)
    else{
      champion('champion',(low?3:1)+(swing?1:0),x,y,dir)
      if(swing){
        const u=(t-windup)/.26
        move(x,y,0,dir,1)
        c.globalAlpha=1-u
        const tip=racketReach[q],h=low?-40:-107
        poly([50,h-(low?170:18),tip-36,h-54,tip,h,tip-47,h-28],yellow,white,3)
        end()
      }
    }
  }else if(q==='fan'){
    if(!b.volley)champion('jackpot',2,x,y,dir,.045*sin(t*7),.51)
    else champion('champion',5,x,y,dir)
  }else if(running){
    if(sprint)for(let j=3;j>0;j--){
      c.globalAlpha=.1*(4-j)
      champion('run',runFrame,x-dir*34*j,y,dir)
    }
    c.globalAlpha=1
    champion('run',runFrame,x,y-abs(sin(t*26))*5,dir)
  }else if(sprint)champion('champion',5,x,y,dir)
  else if(q==='rest')champion('run',4,x,y,dir,sin(clock*10)*.02)
  else if(q==='volley'){
    const swing=b.volley>0&&t<.68+(b.volley-1)*.36+.17
    champion('champion',swing?2:1,x,y,dir)
  }else if(q==='smash'){
    const swing=t>=.96
    champion('champion',swing?4:3,x,y,dir,0,.475)
    if(!swing)prop(1,x+78*dir,y-177-73*sin(t*PI/.96),44,PI/2)
  }else champion('champion',0,x,y,dir,.012*sin(clock*5))
  end()
  if(b.stun>0)for(let i=0;i<3;i++){
    const angle=clock*5+i*2*PI/3
    star(x+cos(angle)*44,y-242+sin(angle)*11,12,5,yellow,ink)
  }
}
function drawFighter(){
  const p=hero,a=p.act
  for(const g of ghosts){
    c.globalAlpha=.4*(1-(clock-g.t)/.17);boy(g.x,g.y,g.pose,g.dir)
  }
  c.globalAlpha=1
  if(teeth){
    move(teeth.x,teeth.y-114+sin(clock*9)*5)
    star(0,0,43,9,yellow,ink)
    c.beginPath();c.moveTo(-26,-7);c.quadraticCurveTo(0,6,26,-7);c.bezierCurveTo(21,28,-21,28,-26,-7)
    paint(white,ink,4)
    text(touch?'回牙':'F',0,-50,20,white,5);end()
  }
  const pose=p.stun?14:a?a.pose:!p.ground?3:p.move?4+Math.floor(clock*(field?(run.hero==='lengmian-junman'?21:28):14))%4:!started?0:1
  if(p.ground)oval(p.x,p.y,57,8,'#190d2685')
  if(bossEscaped===false&&boss.t>.42&&p.ground&&(sword()||appearance==='hero'))return boy(p.x,p.y,15)
  if(sword())return bladeView.drawHero()
  if(field&&run.hero==='lengmian-junman')JunmanImpact.drawFieldAura(c,p.x,p.y,clock,!p.fieldBurstUsed)
  c.save()
  if(p.charge===1||field){c.shadowColor=field?mint:yellow;c.shadowBlur=22}
  if(p.charge===1&&run.hero!=='lengmian-junman')c.filter='sepia(1) saturate(4) brightness(1.4)'
  if(p.inv&&sin(clock*37)>0)c.globalAlpha=.57
  const enhanced=run.hero==='lengmian-junman'&&JunmanImpact.render(c,p.x,p.y,p.dir,p.charge,a,
    a?1-a.left/a.time:0,clock,(pose,x,y,dir)=>boy(x,y,pose,dir),art['junman-poses'],p.fieldCharge)
  if(!enhanced)boy(p.x,p.y,pose,p.dir)
  c.restore()
  if(field>5.72){
    move(p.x+26*p.dir,p.y-105)
    star(0,0,58*(field-5.72)/.28,4,white,mint,2);end()
  }
  if(p.charge){
    rect(p.x-47,p.y-183,94,13,ink);rect(p.x-44,p.y-180,p.charge*88,7,yellow)
  }
  if(a&&!enhanced){
    move(p.x,p.y-70,0,p.dir,1)
    const r=1-a.left/a.time
    if(a.type==='blast')oval(0,0,15+a.range*r,110*r,'#ffe16155',yellow,7)
    if(a.type!=='step'){
      c.beginPath();c.arc(9,1,79+30*r,-1.45+r,1.05+r)
      c.arc(9,1,72+26*r,1.05+r,-1.45+r,true)
      paint(field?mint:yellow,white,2)
    }
    end()
  }
}
function scene(){
  city()
  move(-cam+shake*sin(clock*177),shake*cos(clock*212))
  landscape()
  if(!boss)drawTraps()
  drawFruit()
  for(const orb of hexOrbs){
    move(orb.x,orb.y+sin(clock*5+orb.phase)*7)
    c.shadowColor=mint;c.shadowBlur=24
    poly([-29,-15,-8,-31,20,-23,30,5,8,29,-20,20],'#63ffcb55',mint,3)
    c.shadowBlur=0
    poly([-20,-10,-5,-22,14,-16,21,3,5,20,-14,14],'#fff6dc',ink,3)
    star(0,0,13,6,orb.x>hero.x?yellow:mint,ink,2)
    text('?',0,1,18,ink)
    // 拾取提示与进度改画在右下角普攻键上，球体旁只保留可拾取范围的淡圈，避免被人挡住。
    if(orb.y>=orb.floor&&side.nearOrb(orb,hero)){
      c.beginPath();c.arc(0,0,46,0,PI*2);paint(null,'#fff6df66',4)
    }
    end()
  }
  if(boss)drawBoss()
  else monsters()
  drawShots();drawDeaths()
  drawFighter()
  for(const f of fx){
    const v=f.age/f.end
    if(f.junmanCrack||f.junmanFoot){JunmanImpact.drawCrack(c,f.x,f.y,v,!!f.junmanCrack);continue}
    if(f.junmanRing){JunmanImpact.drawGroundRing(c,f.x,f.y,v,f.junmanRing);continue}
    if(f.loot!==undefined){
      c.save();c.globalAlpha=1-v*v
      loot(f.loot,f.x,f.y,f.r*(.55+.72*v))
      c.restore();continue
    }
    if(f.bond){Hex.drawBondHex(c,f.bond,v,f.x,f.y,f.power);continue}
    if(f.signature){Hex.drawSignature(c,f.signature,v,f.x,f.y,f.power);continue}
    if(f.kind){bladeView.bladeEffect(f,1-v);continue}
    move(f.x,f.y-(f.text?67*v:0),-.11)
    c.globalAlpha=min(1,(1-v)*3)
    if(f.text)text(f.text,0,0,f.size*(1+.21*sin(v*PI*2)),f.color,6)
    else{
      star(0,0,f.r*(.55+v),10,f.color,ink,2)
      star(0,0,f.r*.6,7,white)
    }
    end()
  }
  end()
}

// 与第一关相同的两段血条、提示位置和转阶段特写；换装时只替换台词和人物画面。
function bossStatus(){
  const b=boss
  move(470,19)
  ribbon(0,0,674,79,ink,white)
  ribbon(13,6,115,32,b.bar===2?red:yellow,null)
  text(b.bar===2?'BOSS 2/2':'BOSS 1/2',70,22,18,ink)
  text('金满贯',221,22,25)
  text(b.hp+' / '+b.max,586,23,20)
  if(b.bar===2){
    const s=b.phase==='dive'?'潜逃倒计时 '+(limit-b.t).toFixed(1)+'s':b.phase==='escape'?'已潜逃':b.phase==='defeated'?'已击败':b.phase==='reveal'?'换潜水服':'潜水形态'
    text(s,396,22,20,'#ff7996')
  }else text('第一形态',402,22,20,yellow)
  rect(24,46,621,18,'#52334a')
  rect(24,46,621*b.hp/b.max,18,b.bar===2?'#ff3454':'#ff943d')
  rect(24,46,621*b.hp/b.max,5,'#ffffff69')
  for(let i=1;i<segments;i++)rect(24+621*i/segments,46,2,18,ink)
  end()
  const chain=b.chain+' / '+b.count
  const hint={
    intro:'俱乐部主席登场！',rally:b.bar===1?'小心追击！':'小心下一招！',rest:'力竭  ·  反击！',
    volley:'乒乓三连发  ·  普攻把球打回去',smash:'连环扣杀 '+chain+'  ·  空中无敌，躲红圈',
    sprint:'折返冲刺 '+chain+'  ·  起跳躲开',reveal:'换上潜水服  ·  当心气泡！',
    sweep:'羽拍低扫  ·  跳过拍面',doubleTap:'快拍二连 '+chain+'  ·  拉开距离',
    rain:'大撒币 '+b.volley+' / 2  ·  躲进绿色空隙',fan:'回旋钞  ·  飞出和折返都要躲',
    bubble:'财富泡沫  ·  普攻戳破，金币反弹',
    dive:'他要逃跑！快阻止他',defeated:'击败金满贯！  ·  通关成功',escape:'金满贯潜逃！  ·  通关成功'
  }
  const safe=['rest','defeated','escape'].includes(b.phase)
  text(hint[b.phase],806,123,23,safe?mint:yellow,6)
  const fleeing=b.phase==='dive'
  const cutTime=fleeing?1:1.3
  if(b.phase==='reveal'||fleeing&&b.t<cutTime){
    const offset=1-min(1,b.t*9,(cutTime-b.t)*9)
    move(640-1280*offset*offset,235,-.045)
    poly([-568,-68,584,-89,537,72,-603,49],ink,white,7)
    c.clip()
    for(let j=0;j<28;j++){
      const y=j*6-85
      poly([-600,y,-70+sin(j*9+clock*14)*210,y+9,-600,y+18],j%2?red:'#8c1448')
    }
    if(fleeing)c.drawImage(art.dive,105,5,284,195,-525,-225,587,403)
    else c.drawImage(art.jackpot,91,620,350,200,-516,-210,651,372)
    text(fleeing?'先潜为敬！':'泡沫经济！',307,-9,47,yellow,9,417)
    end()
  }
}

// 沿用横版输入、血条、键盘与触屏布局、暂停及重战菜单。
const keys={ArrowLeft:'left',ArrowRight:'right',KeyA:'left',KeyD:'right',Space:'jump',KeyW:'jump',ArrowUp:'jump',KeyJ:'attack',KeyU:'punch',KeyI:'kick',KeyO:'step',KeyK:'field',KeyF:'back',Escape:'pause',KeyP:'pause',Enter:'accept'}
keys.KeyM='mute';keys.KeyN='music'
const touch=navigator.maxTouchPoints>0
const pointers=new Map(),down=new Map()
let buttons=[]
function clearInput(){
  cancelCharge()
  clearHexHold()
  pointers.clear();down.clear();held.clear()
}
function activate(k){
  if(bossEscaped!==undefined&&mode==='play'||hexPaused||Training.paused())return
  if(k==='book'){deck.toggleBook();frame();return}
  if(!k)return
  if(k==='mini'&&mode==='lost'&&canRevive()){
    clearInput()
    const duel=!!boss
    openMini(art.gilded,()=>{
      if(duel){
        // 保留小怪击杀和已获强化。
        reset(true)
        started=true
      }
      revive()
    },hero.hp)
    return
  }
  if(k==='levels'&&mode!=='play'&&!practice){
    clearInput();send('exit');return
  }
  if(k==='music'){SceneMusic.toggle();frame();return}
  if(k==='mute'){
    muted=!muted;SceneMusic.setSfx(!muted)
    if(!muted&&mode==='play')unlockSound()
  }else if(k==='reset'||k==='accept'&&(mode==='won'||mode==='lost')){
    clearInput()
    const duel=k==='accept'&&mode==='lost'&&!!boss&&(preview||practice)
    if(!duel&&!practice&&(!preview||Hex.activeCount())){
      // 公开预览使用 main 的关卡模板。没有封装接口时沿用前两关的重开消息。
      if(level.restart)level.restart()
      else send('restart')
      return
    }
    reset(duel)
  }else if(mode==='pause'&&(k==='pause'||k==='accept')){
    mode='play';clearInput()
  }else if(k==='pause'&&mode==='play'){
    mode='pause';clearInput()
  }else if(mode==='play'&&k!=='accept'&&!held.has(k)){
    held.add(k);press(k)
  }
  syncSound();frame()
}
function release(k){
  if(!k)return
  if([...pointers.values(),...down.values()].includes(k))return
  held.delete(k)
  if(k==='attack')clearHexHold()
  if(k==='kick'&&mode==='play'&&hero.charge)finishCharge(false)
  if(k==='field'&&hero.fieldCharge)releaseFieldCharge()
}
function point(e){
  const r=canvas.getBoundingClientRect()
  const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height
  const rotated=r.height>r.width
  const x=1280*(rotated?v:u),y=720*(rotated?1-u:v)
  return [x,y]
}
function target(e){
  const [x,y]=point(e)
  return buttons.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)?.key
}
canvas.onpointerdown=e=>{
  if(!playable)return
  if(deck?.book&&e.button===0){deck.bookClick(...point(e));frame();return}
  const k=target(e)
  if(!k||e.button!==0)return
  unlockSound()
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,k);activate(k)
}
canvas.onpointermove=e=>{
  const k=target(e),old=pointers.get(e.pointerId)
  canvas.style.cursor=k?'pointer':'default'
  if(['left','right'].includes(old)&&['left','right'].includes(k)&&old!==k){
    pointers.set(e.pointerId,k);release(old);activate(k)
  }
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  const k=pointers.get(e.pointerId)
  if((k==='kick'||k==='field')&&e.type!=='pointerup')cancelCharge()
  if(k){pointers.delete(e.pointerId);release(k)}
}
onkeydown=e=>{
  if(!playable)return
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&deckKey(e))return
  const k=e.code==='KeyG'&&mode==='lost'&&canRevive()?'mini':
    e.code==='KeyL'&&mode!=='play'&&!practice?'levels':keys[e.code]
  if(!k||e.metaKey||e.ctrlKey||e.altKey)return
  e.preventDefault()
  if(e.repeat)return
  unlockSound()
  down.set(e.code,k);activate(k)
}
onkeyup=e=>{const k=down.get(e.code);down.delete(e.code);release(k)}
onblur=()=>{if(playable&&!hexPaused&&!Training.paused()&&!deck?.book&&started&&mode==='play')activate('pause');clearInput()}
document.onvisibilitychange=()=>{if(document.hidden)onblur()}
function resize(){
  const z=clamp(max(innerWidth,innerHeight)*devicePixelRatio/1280,1,2)
  canvas.width=Math.round(1280*z);canvas.height=Math.round(720*z)
}
let previous
function loop(now){
  const dt=min(.067,(now-(previous||now))/1000);previous=now
  const count=Math.ceil(dt*120)
  for(let i=0;i<count;i++)step(dt/count)
  frame()
  requestAnimationFrame(loop)
}

function hit(x,y,w,h,key){
  buttons.push({x,y,w,h,key})
}
function ribbon(x,y,w,h,bg,edge=ink){
  poly([x+10,y,x+w,y,x+w-10,y+h,x,y+h],bg,edge,4)
}
function status(){
  bladeStatus()
  const p=hero
  move(25,22)
  ribbon(45,4,298,84,ink)
  ribbon(61,39,267,22,'#4e3253')
  if(p.hp)ribbon(61,39,267*p.hp/p.maxHp,22,p.hp<30?red:mint,null)
  ribbon(62,67,242,12,'#4b3852')
  if(field||p.energy)ribbon(62,67,242*(field?field/6:p.energy/100),12,field?'#73eaff':yellow,null)
  // Keep the name and level in separate top-row slots; HP belongs on its bar.
  text(fighter.name,110,21,20,white,0,112,'left')
  text('Lv.'+p.level,309,21,18,yellow,0,77,'right')
  text(p.hp+' / '+p.maxHp,211,50,16,white,3,160,'center')
  star(56,47,66,13,yellow,ink,4)
  oval(56,47,50,50,'#ff9a33',ink,5);c.clip()
  const [x,y,w]=fighter.crop
  c.drawImage(art.portrait,x,y,w,w,5,-3,102,102);end()
  if(field||p.haste)text(field?(run.hero==='lengmian-junman'&&hero.fieldCharge?'蓄拳 '+hero.fieldCharge.time.toFixed(1)+' / 1.1s':(run.hero==='lengmian-junman'&&!hero.fieldBurstUsed?'按住K聚力 ':'力场 ')+field.toFixed(1)+'s'):'加速  '+hero.haste.toFixed(1)+'s',234,127,22,field?mint:yellow,6)
  if(boss)bossStatus()
  else{
    move(928,24)
    ribbon(0,0,244,61,ink,white)
    text(String(chapter).padStart(2,'0'),38,25,32,yellow)
    text('黄金海岸',145,23,25,white)
    for(let i=0;i<4;i++)ribbon(19+i*52,44,50,9,i<stage||i===stage&&cleared?mint:i===stage?yellow:'#685672',null)
    end()
  }
  oval(416,55,28,28,ink,white,3)
  poly([398,49,405,49,414,41,414,69,405,61,398,61],white)
  if(muted){
    line([421,49,432,61],red,4);line([432,49,421,61],red,4)
  }else{
    line([421,49,424,55,421,61],mint,3)
    line([427,44,433,55,427,66],mint,3)
  }
  hit(377,16,78,78,'mute')
  oval(1220,55,30,30,ink,white,3)
  for(const x of [1209,1223])rect(x,44,7,22,white)
  hit(1179,16,82,82,'pause')
  if(started&&!boss){
    const msg=cleared?(stage===3?'挑战首领  ›':'跳过断桥  ›'):'清除小怪  '+(roads[stage][4].length-enemies.length)+' / '+roads[stage][4].length
    text(msg,1045,111,20,cleared?mint:yellow,6)
  }
  if(started)text('海克斯 '+Hex.activeCount()+
    (Hex.keptCount()?'　永久 '+Hex.keptCount():'')+
    (Hex.luck()?'　幸运 '+Hex.luck():'')+
    (Hex.dice()?'　重抽 '+Hex.dice():''),632,91,18,mint,5)
}
function skill(key,x,y,w,binding,name,col){
  if(key==='back'&&canEquip()){key='book';binding='H';name='海克斯'}
  const pressed=held.has(key),cd=hero.cd[key==='back'&&sword()?'lasso':key]
  const off=key==='step'?!hero.steps:cd>0||key==='back'&&!(sword()?blade.anger:Hex.canTooth(hero,teeth))||key==='field'&&!(run.hero==='lengmian-junman'&&field&&!hero.fieldBurstUsed)&&(field||hero.energy<100||sword()&&blade.sword.boost)
  // 靠近发球并按住普攻 0.8 秒后，普攻键显示「拾取」和到 1.5 秒确认的进度条。
  const pick=key==='attack'?pickupFeedback():null
  hit(x-w/2,y-(touch?64:46),w,touch?128:92,key)
  const t=key==='field'?(sword()?blade.sword.boost:field):cd
  if(key==='field')name=sword()?kit.ultimate.name:hero.fieldCharge?'蓄拳':run.hero==='lengmian-junman'&&field&&!hero.fieldBurstUsed?'爆拳':hero.energy===100?'力场就绪':'力场 '+hero.energy+'%'
  const desc=pick?'拾取':key==='field'&&hero.fieldCharge?'蓄拳':off&&t?t.toFixed(1):name
  // Match the arena levels' comic-disc desktop controls. Leave the existing
  // input rectangles and mobile ribbons unchanged.
  if(!touch){
    const r=39,edge='#0c1025',labelColor=off&&!pick?'#9c9dbc':edge
    const colors={left:'#8caaff',right:'#8caaff',jump:'#7bddd9',attack:'#ffdb58',punch:'#83d9ff',kick:'#ffa061',step:mint,back:sword()?mint:'#fff6df',book:'#dac6ff',field:sword()?mint:'#c49bff'}
    move(x,y+(pressed?4:0))
    if(!pressed)oval(0,5,r+1,r+1,edge,edge,3)
    oval(0,0,r,r,off?'#33364d':colors[key]||col,edge,4)
    oval(0,0,r-5,r-5,pressed?'#fff7de':off?'#191f3a':'#ffffff20',off?'#565875':'#fff7e1ab',2)
    if(key==='left'||key==='right'){
      const d=key==='left'?-1:1
      poly([13*d,-9,-8*d,-24,-8*d,7],labelColor)
      text(binding,0,20,17,labelColor)
    }else{
      text(desc,0,pick&&!pick.instant?-11:-10,String(desc).length>=5?15:String(desc).length>=3?17:22,labelColor,0,69)
      if(pick&&!pick.instant){
        rect(-27,9,54,8,edge);rect(-27,9,54*pick.progress,8,yellow)
      }else{
        const letter=key==='back'&&!sword()&&run.hero!=='lengmian-junman'?'被动':binding
        const kw=letter.length>1?46:28
        c.beginPath();if(c.roundRect)c.roundRect(-kw/2,6,kw,20,5);else c.rect(-kw/2,6,kw,20);c.fillStyle=off?'#323953':edge;c.fill()
        text(letter,0,16,14,off?'#b9bed5':'#fff6df')
      }
      const maxCd=Combat.cooldown(hero)[key]
      const progress=key==='field'&&!field&&!blade?.sword?.boost&&hero.energy>0?hero.energy/100:cd>0&&maxCd?1-cd/maxCd:0
      if(progress>0){
        c.beginPath();c.arc(0,0,r-4,-PI/2,-PI/2+PI*2*Math.min(1,progress))
        c.strokeStyle=key==='field'?'#ffdb58':'#fff6df';c.lineWidth=3;c.stroke()
      }
      if(key==='step')for(let i=0;i<2;i++)oval(18+i*10,-27,4,4,i<hero.steps?mint:'#393557',edge,2)
      if((key==='field'||key==='back')&&!off)oval(0,0,r+3,r+3,null,'#ffdb58',2)
    }
    end()
    return
  }
  move(x,y+(pressed?4:0),0,1,touch?1.32:1)
  ribbon(-w/2+3,-29,w-7,70,ink)
  ribbon(-w/2+3,-36,w-7,70,off?'#5b536c':col)
  text(desc,0,pick&&!pick.instant?-9:0,pick?22:23,off&&!pick?white:ink,0,w-26)
  if(pick&&!pick.instant){
    rect(-w/2+20,9,w-40,10,ink)
    rect(-w/2+23,11,(w-46)*pick.progress,6,yellow)
  }
  if(key==='step')for(let i=0;i<2;i++)oval(28+i*13,-25,5,5,i<hero.steps?mint:'#5b536c',ink,2)
  end()
}
function controls(){
  const g=c.createLinearGradient(0,575,0,720)
  g.addColorStop(0,'#0b092000');g.addColorStop(1,'#100822ef')
  rect(0,575,1280,145,g)
  if(touch){
    for(const [x,key,dir] of [[86,'left',-1],[222,'right',1]]){
      move(x,626,0,dir,1)
      oval(0,0,58,58,held.has(key)?mint:'#171329db',white,4)
      chevron(0,0,white,1.45);end();hit(x-68,538,136,182,key)
    }
    skill('jump',1197,638,127,'','跳跃',mint)
    skill('attack',1059,638,147,'','普攻',yellow)
    skill('step',920,638,127,'',kit.step.name,'#79e9ff')
    skill('kick',790,638,127,'',kit.kick.name,'#ffc06a')
    skill('punch',660,638,127,'',kit.punch.name,'#ffe191')
    skill('field',530,638,127,'','力场','#ff86b4')
    if(sword()?canEquip()||blade.anger:Hex.canTooth(hero,teeth))skill('back',400,638,127,'',sword()?'捆绑':'回牙',mint)
  }else{
    const opts=[['left','A','←',white],['right','D','→',white],['jump','空格','跳跃',white],['attack','J','普攻',yellow],['punch','U',kit.punch.name,'#ffdd90'],['kick','I',kit.kick.name,'#ffbf69'],['step','O',kit.step.name,'#85edff']]
    if(kit.counter)opts.push(['back','F',sword()?'捆绑':'回牙',mint])
    opts.push(['field','K','力场','#ff89ad'])
    const gap=kit.counter?124:140,start=kit.counter?144:160
    opts.forEach(([key,binding,name,col],i)=>skill(key,start+i*gap,657,123,binding,name,col))
  }
  if(boss)return
  if(!started){
    move(454,424,-.06)
    ribbon(-127,-25,241,48,white)
    text(touch?'向右走，按住普攻':'D 前进  ·  按住 J 连击',-9,0,21,ink,0,197)
    for(let i=0;i<2;i++)chevron(134+22*i+sin(clock*6)*4,0,yellow)
    end()
  }else if(cleared&&stage<3&&hero.x>roads[stage][1]-355&&hero.ground){
    text(touch?'跳过断桥  ›':'空格跳过断桥  ›',roads[stage][1]-cam+80,roads[stage][2]-105,22,mint,6)
  }else if(!cleared&&hero.x>roads[stage][1]-125){
    text('消灭剩余小怪',1050,160,23,white,6)
  }
}
function modal(){
  const pause=mode==='pause',won=mode==='won'
  rect(0,0,1280,720,'#150c2dae')
  ribbon(293,115,694,474,white)
  move(640,126,-.03)
  ribbon(-242,-38,484,86,yellow)
  text(pause?'战斗暂停':won?'海岸突破！':'这次没笑到最后',0,4,45,ink)
  end()
  if(pause){
    const lines=[
      touch?'左侧移动，点两次跳跃可二段跳，按住普攻连击':'A / D 移动　空格二段跳　按住 J 连击　F 回牙',
      touch?'被击退时点回牙，瞬移回原地打出上勾拳':(run.hero==='lengmian-junman'?'U 上勾拳　I 蓄踢　O 顺身两段　K 加速 / 爆拳':'U 冲拳　I 蓄踢　O 顺身两段　K 动漫力场'),
      (run.hero==='lengmian-junman'?'U 上勾拳后按 I 直接下砸，不用蓄力':'冲拳起跳 → 接蓄踢，打出凌空飞踢'),
      (run.hero==='lengmian-junman'?'独立长按 I 满蓄击飞，蓄力按 U 冲击波':'按住蓄踢加速 → 按冲拳，打出范围冲击波'),
      run.hero==='lengmian-junman'?'K 满能攻移速+50%，再长按 K 吸怪，松手/满蓄爆拳':'命中攒能，轻击 +5，重击 +10，满 100 可开力场',
      boss?'金币雨进绿区，普攻戳气泡，最后两格全力打':'迎着橙色乒乓球普攻，就能把球打回去'
    ]
    if(sword()){
      lines[0]=touch?'左侧移动，点两次跳跃可二段跳，按住普攻连斩':'A / D 移动　空格二段跳　按住 J 三段剑斩'
      lines[1]='U 连刺每刺首次命中回 '+kit.punch.healPerThrust+' 血，末刺接 I 拔刀预蓄 35%'
      lines[2]='I 蓄力接 O 穿身斩，一闪穿敌接 U 回身追刺'
      lines[3]='一闪后下一剑 +6，受击发怒按 F 牛仔捆绑'
      lines[4]='K 侬撒宁啊！眩晕 1.5 秒，攻防 +30% 持续 5 秒'
    }else if(run.hero!=='lengmian-junman'){
      lines[0]=lines[0].split('　F')[0]
      lines[1]=touch?fighter.desc:'U 冲拳　I 蓄踢　O 顺身　K 力场'
      lines[2]=fighter.trait+' · '+fighter.desc
    }
    if(run.hero==='xiao-cheng-xu')lines[4]='命中攒能，轻击 +5，重击 +15，满 100 可开力场'
    lines.forEach((s,i)=>text(s,640,223+i*43,23,ink,0,621))
  }else{
    boy(640,373,won?15:2)
    text('黄金海岸　 /　击败 '+kills+' 个敌人　 /　用时 '+Math.floor(elapsed)+' 秒',640,422,24,ink)
  }
  function choice(x,key,title,color){
    const y=key==='levels'||key==='mini'?640:526
    ribbon(x-120,y-33,240,65,color)
    text(title,x,y,26,ink)
    hit(x-120,y-35,240,70,key)
  }
  if(mode==='lost'&&canPlayMini)text(Adventure.reviveText(run),640,463,22,ink)
  const bonus=mode==='lost'&&canRevive()
  if(bonus)choice(496,'mini',touch?'玩小游戏变强':'玩小游戏变强 [G]',mint)
  if(!practice)choice(bonus?775:640,'levels',preview?'返回调试 [L]':'返回菜单 [L]',yellow)
  const retry=boss&&!won&&(preview||practice)
  if(pause||retry)choice(496,'reset','从头开始','#ddd5f0')
  choice(pause||retry?775:640,'accept',pause?'继续战斗':retry?'重战金满贯':won?'再来一局':'重试本关',mint)
}
function frame(){
  SceneMusic.sync(mode!=='play'||hexPaused||Training.paused()||!!deck?.book,!!boss)
  c.setTransform(canvas.width/1280,0,0,canvas.height/720,0,0)
  c.lineJoin=c.lineCap='round'
  buttons=[]
  if(deck?.book)return bladeView.drawBook()
  scene();status()
  if(mode==='play'){controls();Hex.drawExitGuide(c,hexOrbs,hero.x,cam,o=>o.y,clock)}
  else {buttons=[];modal()}
  SceneMusic.draw(c);hit(377,92,78,66,'music')
}
reset(practice==='boss')
let playable=false,running=false
function runGame(){
  if(running)return
  running=playable=true
  onresize=resize;resize();frame();requestAnimationFrame(loop)
}
addEventListener('message',e=>{if(e.data?.type==='go')runGame()})
Promise.all(assets).then(()=>{
  onresize=resize;resize();frame()
  reportLoading('黄金海岸就绪')
  finishLoading()
  if(parent===window)runGame()
})
