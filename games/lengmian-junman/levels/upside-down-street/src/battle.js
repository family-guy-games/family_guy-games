const {abs,min,max,cos,sin,PI}=Math
const clamp=(x,a,b)=>max(a,min(x,b))
const sign=x=>x<0?-1:1
const roads=[
// left, right, floor, elevated platforms (x,y,width), enemies (type,x,optional floor)
  [0,1180,554,[[894,391,242]],[[0,720],[1,1020,391]]],
  [1370,2500,530,[[1435,366,260],[2170,359,226]],[[0,1770],[0,2020],[3,2220],[berryType,2420]]],
  [2690,3890,555,[[2910,390,235],[3420,368,253]],[[2,3210],[1,3540,368],[3,3680],[berryType,3800]]],
  [4080,5550,535,[[4120,380,220],[4800,349,232]],[[0,4530],[4,4780],[3,5140],[1,4940,349]]]
]
const floors=roads.flatMap(([a,b,y,ledges],i)=>[[a,y,b-a,i],...ledges.map(l=>[...l,i])])
let cooldown,checkpoint=0
const side={floor:()=>roads[stage][2],width:5550,air:airborne,
  killConfirmed:e=>e!==boss,
  deferKill(e,reward){
    // The first bar only changes phase. Keep a final-bar skill bonus with this
    // encounter, so a death or a replacement boss can never receive it later.
    if(e!==boss||!e.rage||e.death)return
    e.killReward=()=>{
      if(e===boss&&e.killSettled&&!e.death&&mode==='play'&&hero.hp>0)reward()
    }
  },
  // Mini-game revive restarts the whole rooster fight: both combatants start full.
  revive:()=>{
    if(!boss)return false
    reset(true);started=true
    return true
  },

  // 站在这个范围内长按普攻才是拾取海克斯，而不是出拳。
  nearOrb:(orb,p)=>abs(orb.x-p.x)<56&&abs(orb.y-p.y+66)<92,
  foeInReach(p,basic){
    if(boss){
      if(boss.hp<=0||airborne()||p.y<arenaY-212)return false
      const d=(boss.x-p.x)*basic.dir
      const back=Math.max(0,(basic.rear||78)-(basic.backLoss||0))
      return d<=basic.range+70+(basic.advance||0)&&d>=-back
    }
    return enemies.some(e=>basicHits(p,basic,e))
  },
  hexSignature(signature,target,a,bonds){
    const dir=sign(target.x-hero.x||1)
    showHexSignature(signature,target.x-dir*18,target.y-(target.h||110)*.56,a.damage>=22,bonds)
  }}
let hero,enemies,shots,fruit,fx,ghosts,deaths,stage,mode,clock,elapsed,cam,shake,freeze,field,teeth,started,cleared,kills
let droppedHex=false,hexOrbs=[],hexPaused=!!Hex.pending()
const held=new Set()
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
  label(hero.x,hero.y-176,'技能升级',mint,30)
  frame()
})
function maybeDropHex(e){
  if(e.hexRolled)return
  e.hexRolled=true
  const guaranteed=!droppedHex&&stage===1&&enemies.every(enemy=>enemy.hp<=0)
  if(!guaranteed&&!Hex.shouldDrop(e.type===2||e.type===4))return
  droppedHex=true
  hexOrbs.push(safeHexOrb(e,roads[stage]))
  Hex.notifyDrop()
}
function maybeDropLoot(e){
  if(e.hp<=0&&e.type!==berryType)recordDefeat(e,sign(e.x-hero.x))
  if(e.type===3)fruit.push({x:e.x,y:e.floor-49,kind:'speed'})
  else if(e.type===1&&Hex.rollsDrop('energy'))fruit.push({x:e.x,y:e.floor-49,kind:'energy'})
  else if((e.type===2||e.type===4)&&Hex.rollsDrop('dice'))fruit.push({x:e.x+22,y:e.floor-49,kind:'dice'})
}
function enter(n){
  cancelFieldCharge()
  Hex.clearExitGuide()
  clearHexHold()
  if(n&&sword())blade?.startWave()
  stage=n
  cleared=false
  const [a,b,y,,team]=roads[n]
  enemies=team.map(([type,x,level=y],i)=>{
    return {type,x,y:level,floor:level,...enemyStats(type,chapter),
      dir:-1,vy:0,push:0,flash:0,delay:.45+type*.18,prep:0,swing:0,stun:0,buff:false,
      dying:0,weak:false,flight:null,flightDelay:1.2,tile:type===berryType?Math.floor(Math.random()*mahjongTiles):-1,
      throwTile:type===berryType?Math.floor(Math.random()*mahjongTiles):-1,
      form:type===berryType?+(Math.random()<.5):0,spawn:SPAWN_TIME+i*.09}
  })
  deaths=[]
  shots=[]
  resetTooth()
  if(n)label(a+190,y-200,'第 '+(n+1)+' 区',yellow)
}
function reset(duel=false){
  Hex.clearExitGuide()
  cancelFieldCharge()
  boss=null
  mode='play';clock=elapsed=cam=freeze=shake=field=kills=0;started=false
  held.clear();fx=[];ghosts=[];deaths=[];hexOrbs=[];droppedHex=false;hexPaused=!!Hex.pending()
  if(!duel)checkpoint=0
  kills=checkpoint
  hero={...Combat.player(),x:210,y:554,dir:1,vy:0,ground:true,jumps:0,move:false,
    act:null,inv:0,stun:0,combo:0,chain:0,steps:Hex.stepCharges(2),charge:0,haste:0,edge:0,cd:{punch:0,kick:0,step:0}}
  if(duel){
    Object.assign(hero,Adventure.stats(run,kills))
    hero.hp=hero.maxHp
  }
  cooldown=Combat.cooldown(hero)
  fruit=[[1600,305,1],[2310,300,0],[3040,330,0],[4270,320,0]].map(([x,y,t])=>({x,y,kind:t?'speed':'heal'}))
  deck=null
  resetSkills()
  if(duel)startBoss()
  else enter(0)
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
function fieldPullEligible(e,p){return ([0,1,berryType].includes(e.type)||e.type===3&&e.lovePhase!=='rush')&&!e.flight&&abs(e.floor-p.y)<=28&&abs(e.y-e.floor)<=28}
function fieldEdge(e,a){
  const road=roads[stage]
  let left=road[0]+68,right=road[1]-68
  if(abs(e.floor-road[2])>2){const ledge=road[3].find(l=>abs(l[1]-e.floor)<2);if(ledge){left=ledge[0]+47;right=ledge[0]+ledge[2]-47}}
  let edge=clamp(a.fieldEdge,left,right)
  return edge
}
function strike(a){
  if(boss&&a.junmanImpact==='slam')return
  if(boss)return hitBoss(a)
  const p=hero
  for(const e of (a.junmanFieldBurst?enemies.slice().sort((x,y)=>(y.x-x.x)*a.dir):enemies)){
    if(a.junmanImpact==='slam'&&a.junmanTarget!==e||a.junmanFieldBurst&&!JunmanImpact.fieldFront(a,e))continue
    if(e.spawn>0)continue
    const d=(e.x-p.x)*p.dir
    if(a.hit.has(e)||e.dying||d>a.range||d<-(a.area?a.range:a.rear||32)||e.y<p.y-161||e.y-e.h>p.y+8)continue
    if(!connect(a,e))continue
    let amount=a.amount??Combat.damage(a.damage,p.attack,0,Combat.skillScale(p,a.slot))
    if(!a.skill){
      amount=Hex.damage(p,amount,{type:a.type,target:e,inField:field>0,heavy:a.damage>=22,last:!!a.last,full:!!a.full,fieldFull:a.junmanFieldBurst===true&&a.fieldFull===true,combo:a.combo})
      e.hp-=amount
    }
    e.flash=.12
    if(gunnerWeak(e)&&!e.weak&&e.hp>0){
      e.weak=true;label(e.x,e.y-e.h-54,'虚弱！','#b7e36b',28)
    }
    const hard=a.damage>=22
    if(a.hit.size===1)sfx(hard?'heavy':'hit',1+p.combo*.045)
    const dir=sign(e.x-p.x)
    e.push=dir*(hard?250:69)
    if(a.lift)e.vy=-a.lift*(e.type===4?.4:1)
    if(!e.prep||e.type<2||hard&&e.type!==4){
      e.prep=0;e.stun=max(e.stun,hard?.27:.105)
    }
    stunSurvivor(a,e)
    shake=hard?7:3;freeze=hard?.055:.022
    if(([0,1,berryType].includes(e.type)||e.type===3&&e.lovePhase!=='rush')&&!e.dying&&!e.flight&&a.junmanFieldBurst&&JunmanImpact.launchField(e,a,fieldEdge(e,a))){shake=max(shake,11);burst(e.x,e.y-e.h*.5,'#9afaff',125);label(e.x,e.y-e.h-60,'冲飞！',mint,34)}
    if([0,1,berryType].includes(e.type)&&!e.dying&&!e.flight&&JunmanImpact.launch(e,a,p.dir,false,amount)){
      shake=max(shake,10);burst(e.x,e.y-e.h*.5,'#fff0a4',94)
      label(e.x,e.y-e.h-60,a.junmanImpact==='upper'?'挑飞！':a.junmanImpact==='slam'?'下劈！':'击飞！',yellow,32)
    }
    burst(e.x-dir*18,e.y-e.h*.56,hard?yellow:'#fff',hard?65:38)
    label(e.x+Math.random()*36-18,e.y-e.h-26,String(amount),hard?yellow:'#fff',hard?38:27)
    const hx=!a.skill&&Hex.hit(p,{type:a.type,target:e,inField:field>0,heavy:hard,amount,last:!!a.last,full:!!a.full,fieldFull:a.junmanFieldBurst===true&&a.fieldFull===true,combo:a.combo})
    Combat.sync(p,kills)
    if(hx?.signature)showHexSignature(hx.signature,e.x-dir*18,e.y-e.h*.56,hard,hx.bondHexes)
    if(hx?.detonate)label(e.x,e.y-e.h-78,'万牙归宗 '+hx.detonate,yellow,32)
    if(a.type==='hit'&&a.damage===25)label(e.x+dir*60,e.y-87,'砰！','#ffac38',51)
    settleJunmanEnemy(e,dir,hard)
  }
  for(const e of enemies)if(e.type===3&&e.stun>0)restLoveChick(e)
  sweep()
}
function settleJunmanEnemy(e,dir,hard){
    if(e.hp<=0&&e.type===berryType){
      // The kill only counts when the berry bursts at the end of enemyTick's countdown.
      Object.assign(e,{hp:0,dying:berryDying,prep:0,swing:0,stun:0,push:0,vy:max(0,e.vy)})
    }else if(e.hp<=0){
      defeated();burst(e.x,e.y-56,'#ff7359',86)
      recordDefeat(e,dir,hard)
      if(e.type===2||e.type===4)fruit.push({x:e.x,y:e.floor-49,kind:'heal'})
      maybeDropLoot(e)
      maybeDropHex(e)
      if(e.type===3)label(e.x,e.y-157,'纯爱雏鸡倒下！','#81ffd9')
    }
}
function sweep(){
  enemies=enemies.filter(e=>e.hp>0||e.dying>0)
  refreshLoveBuffs()
  if(!enemies.length&&!cleared){
    cleared=true;shots=[]
    label(hero.x,hero.y-190,'清场！','#75ffcf',36)
  }
}
function recordDefeat(e,dir,hard=false){
  if(e.defeatShown)return
  e.defeatShown=true;e.flight=null
  deaths.push({type:e.type,form:e.form,idx:e.type+(e.swing>0?5:0),
    x:e.x,y:e.y,floor:e.floor,h:e.h,dir,hard,age:0,end:hard?DEATH_TIME:DEATH_TIME-.08})
}
function burstBerry(e){
  e.dying=0;defeated()
  deaths.push({type:berryType,form:e.form,x:e.x,y:e.y,floor:e.floor,h:e.h,dir:e.dir,age:0,end:.7})
  shake=9;sfx('heavy',.8)
  burst(e.x,e.y-44,'#4251d6',e.radius);burst(e.x,e.y-44,'#a9b6ff',e.radius*.55)
  label(e.x,e.y-150,'爆浆！','#8fa2ff',40)
  const p=hero
  if(Math.hypot(p.x-e.x,p.y-62-(e.y-44))>=e.radius)return
  if(e.form){
    p.poison=berryPoison;p.poisonTick=berryPoisonTick;p.poisonLeft=berryPoisonTicks
    // The seven poison ticks add up to the same damage as the regular blast at this chapter.
    p.poisonTotal=Math.round(e.blast*(e.buff?1.5:1))
    label(p.x,p.y-190,'中毒！','#9be15d',34)
  }else damage(Math.round(e.blast*(e.buff?1.5:1)),sign(p.x-e.x))
}
function poisonShare(total,done){
  // Split the total exactly: each tick is the difference of two rounded cumulative shares.
  return Math.round(total*(done+1)/berryPoisonTicks)-Math.round(total*done/berryPoisonTicks)
}
function poisonHit(p,amount){
  // Poison keeps the shared invulnerability and damage-reduction rules, but adds
  // no hit stun, knockback or post-hit invulnerability.
  if(debug?.invincible||p.inv>0||mode!=='play')return 0
  let d=Hex.taken(amount,'poison')
  if(sword())d=blade.defend(d)
  p.hp=max(0,p.hp-d)
  return d
}
function poison(p,dt){
  if(!p.poison||!p.poisonLeft)return
  p.poisonTick-=dt
  while(p.poisonLeft>0&&p.poisonTick<=0){
    p.poisonTick+=berryPoisonTick
    const done=berryPoisonTicks-p.poisonLeft
    p.poisonLeft--
    const d=poisonHit(p,poisonShare(p.poisonTotal??Difficulty.hit(berryPoisonTicks*berryPoisonDamage),done))
    if(d){
      label(p.x,p.y-136,'−'+d,'#9be15d',23)
      burst(p.x,p.y-70,'#65b941',22)
      sfx('hit',.35)
    }
    if(!p.hp){
      p.poison=p.poisonTick=p.poisonLeft=0
      if(mode==='play'){mode='lost';syncSound()}
      break
    }
  }
  // One clock drives both the ticks and the display, so the last tick cannot be skipped.
  p.poison=p.poisonLeft?min(berryPoison,max(0,(p.poisonLeft-1)*berryPoisonTick+p.poisonTick)):0
  if(!p.poisonLeft)p.poisonTick=0
}
function stinkEggHit(){
  const p=hero
  if(mode!=='play'||p.inv>0||debug?.invincible)return
  // Count pending ticks, not two drifting clocks; repeat hits extend the duration.
  if(!p.eggPoisonLeft)p.eggPoisonTick=stinkTick
  p.eggPoisonLeft=(p.eggPoisonLeft||0)+stinkDuration/stinkTick
  p.eggPoison=(p.eggPoisonLeft-1)*stinkTick+p.eggPoisonTick
  label(p.x,p.y-190,'臭鸡蛋中毒 +4s','#b7e36b',26)
  burst(p.x,p.y-70,'#8bb844',35)
}
function tickStink(p,dt){
  if(!p.eggPoisonLeft||mode!=='play')return
  p.eggPoisonTick-=dt
  while(p.eggPoisonLeft>0&&p.eggPoisonTick<=1e-9){
    p.eggPoisonTick+=stinkTick;p.eggPoisonLeft--
    const amount=poisonHit(p,Difficulty.hit(stinkDamage))
    if(amount)label(p.x,p.y-136,'−'+amount,'#b7e36b',23)
    if(!p.hp){
      p.eggPoison=p.eggPoisonLeft=p.eggPoisonTick=0
      mode='lost';syncSound();break
    }
  }
  p.eggPoison=p.eggPoisonLeft?max(0,(p.eggPoisonLeft-1)*stinkTick+p.eggPoisonTick):0
  if(!p.eggPoisonLeft)p.eggPoisonTick=0
}
// Only surfaces in this district participate; a platform supports the feet,
// not the wings or hammer. Ascending through a platform is allowed.
function roachSurface(x,y){
  return floors.filter(([left,top,w,i])=>i===stage&&x>=left&&x<=left+w&&top>=y-1)
    .sort((a,b)=>a[1]-b[1])[0]
}
function roachGravity(e,dt){
  const f=e.flight
  if(f?.phase==='air'){
    if(e.stun)f.cancelled=true
    if(!f.cancelled)e.x+=clamp(f.x-e.x,-abs(f.vx)*dt,abs(f.vx)*dt)
  }
  const prev=e.y
  // A deliberate move to a lower surface can pass through the current one-way
  // platform, including when the player is directly underneath. Hits cancel it.
  const supportY=f?.phase==='air'&&f.kind==='move'&&!f.cancelled?max(prev,f.y):prev
  e.floor=roachSurface(e.x,supportY)?.[1]??roads[stage][2]
  e.y+=e.vy*dt+925*dt*dt;e.vy+=1850*dt
  if(e.vy>=0&&prev<=e.floor&&e.y>=e.floor){e.y=e.floor;e.vy=0}
}
function startRoachFlight(e,p){
  if(e.flightDelay||e.y!==e.floor||e.vy)return false
  const surface=roachSurface(p.x,p.y),dist=abs(p.x-e.x)
  if(!surface||dist>=520)return false
  const [left,top,w]=surface,rise=e.floor-top
  const move=abs(rise)>1
  // Platform travel is also possible directly underneath the player. Offensive
  // leaps require space and the normal attack cooldown; both lock their target.
  if(rise>210||!move&&(dist<=e.reach||e.delay>0))return false
  const x=clamp(p.x-(move?0:e.dir*70),left+44,left+w-44)
  const jump=move?roachJumpSpeed:roachSlamJump
  const duration=(jump+Math.sqrt(jump**2-3700*rise))/1850
  e.flight={phase:'takeoff',kind:move?'move':'slam',t:move?roachTakeoff:roachSlamWind,
    dir:e.dir,x,y:top,jump,impactX:x+e.dir*70,vx:(x-e.x)/duration,cancelled:false}
  return true
}
function tickRoachFlight(e,dt){
  const flight=e.flight
  if(!flight)return false
  // A hit cancels the offensive leap, even if the stun expires before landing.
  if(e.stun&&flight.phase==='takeoff'){e.flight=null;e.flightDelay=roachFlightRest;return false}
  if(flight.phase==='takeoff'){
    flight.t-=dt
    if(flight.t<=0){flight.phase='air';e.vy=-flight.jump;e.y-=1}
  }else if(flight.phase==='air'){
    if(e.y>=e.floor&&e.vy>=0){
      const slam=flight.kind==='slam'&&!flight.cancelled&&
        abs(e.floor-flight.y)<1&&abs(e.x-flight.x)<20
      flight.phase='land';flight.t=slam?roachSlamLanding:roachLanding;e.y=e.floor;e.vy=0
      if(slam){
        // This transition runs exactly once. Same-surface height checks prevent
        // hitting a player on a platform above/below the marked landing area.
        const x=e.x+flight.dir*70,p=hero
        e.swing=roachSlamLanding;e.delay=e.rest
        shake=10;sfx('heavy',.8);burst(x,e.floor-9,'#ff8b35',roachSlamRadius)
        label(x,e.floor-140,'飞跃砸地！','#ffad48',30)
        if(abs(p.x-x)<roachSlamRadius&&p.y>e.floor-64&&p.y<e.floor+32)
          damage(Math.round(e.power*roachSlamPower*(e.buff?1.5:1)),flight.dir,false,e)
      }
    }
  }else{
    flight.t-=dt
    if(flight.t<=0){e.flight=null;e.flightDelay=roachFlightRest}
  }
  return true
}
function enemyTick(dt){
  const p=hero,road=roads[stage]
  let popped=false
  for(const e of enemies){
    if(e.junmanPull)continue
    if(e.spawn>0||e.hp<=0&&!e.dying)continue
    e.flash=max(0,e.flash-dt);e.stun=max(0,e.stun-dt)
    e.flightDelay=max(0,(e.flightDelay||0)-dt)
    if(gunnerWeak(e))e.weak=true
    e.delay-=dt;e.swing=max(0,e.swing-dt)
    if(JunmanImpact.tickField(e,dt,stun=>{shake=max(shake,8);burst(e.x,e.y-13,'#c8ffff',75);label(e.x,e.y-e.h-30,'眩晕 '+stun.toFixed(1)+'s',yellow,29)}))continue
    e.x+=e.push*dt;e.push*=Math.exp(-10*dt)
    if(e.type===2)roachGravity(e,dt)
    else{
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
              if(!t.hp){settleJunmanEnemy(t,sign(t.x-e.x),true);popped=true}
            })
          }
        })
      }
    }
    if(e.type===3)tickLoveChick(e,dt,road)
  }
  if(Training.paused()||mode!=='play'){if(popped)sweep();return}
  refreshLoveBuffs()
  for(const e of enemies){
    if(e.spawn>0||e.hp<=0&&!e.dying)continue
    if(e.junmanFieldFlight||e.junmanPull)continue
    if(e.type===3){hitLoveRush(e);continue}
    const dx=p.x-e.x,dist=abs(dx)
    if(e.dying){
      // Rush the player, then stand still under the warning ring until the burst.
      e.dying=max(0,e.dying-dt)
      if(!e.dying){burstBerry(e);popped=true}
      else if(e.dying>berryWarn){
        e.dir=sign(dx)
        if(dist>36)e.x+=e.speed*berryRush*e.dir*dt
      }
    }else if(e.type===2&&tickRoachFlight(e,dt)){
      // Navigation leaps are harmless; offensive leaps resolve once on landing.
    }else if(e.prep>0){
      e.prep=max(0,e.prep-dt)
      if(!e.prep){
        e.swing=.3;e.delay=e.rest
        const d=Math.round(e.power*(e.buff?1.5:1))
        if(e.type===1){
          const angle=Math.atan2(p.y-61-(e.y-50),dx)
          shots.push({source:e,kind:e.weak?'stinkEgg':'egg',x:e.x,y:e.y-50,vx:cos(angle)*375,vy:sin(angle)*375,d:e.weak?0:e.power})
        }else if(e.type===berryType)lob(e,e.power)
        else{
          if(e.type===4)e.x=clamp(e.x+e.dir*min(dist,148),road[0]+50,road[1]-50)
          const range=e.type===4?115:e.reach
          if((p.x-e.x)*e.dir>=-32&&abs(p.x-e.x)<range&&p.y>e.y-(e.type===2?64:110)&&p.y<e.y+106)damage(d,e.dir,false,e)
          if(e.type===2){shake=6;burst(e.x+e.dir*100,e.y-9,'#ff8b35',72)}
        }
      }
    }else if(e.type!==3&&!e.stun&&!e.swing){
      e.dir=sign(dx)
      const level=e.type!==2||p.y>e.y-64&&p.y<e.y+106
      if(e.type===2&&startRoachFlight(e,p)){
        // Target and intent were locked by startRoachFlight.
      }else if(level&&dist<e.reach-9&&e.delay<=0){
        e.prep=e.wind
        if(e.type===berryType)e.throwTile=Math.floor(Math.random()*mahjongTiles)
      }
      else if(dist>(level?e.reach*.66:8))e.x+=e.speed*e.dir*dt
    }
    const pad=e.type===1?68:44
    e.x=clamp(e.x,road[0]+pad,road[1]-pad)
    if(e.type===1)e.x=clamp(e.x,road[3].at(-1)[0]+42,road[3].at(-1)[0]+road[3].at(-1)[2]-42)
  }
  if(popped)sweep()
  for(const s of shots){
    if(s.source&&!enemies.includes(s.source))s.source.buff=false
    const top=s.y
    s.x+=s.vx*dt;s.y+=s.vy*dt
    if(abs(s.x-p.x)<36&&abs(s.y-p.y+62)<58){
      if(s.kind==='stinkEgg')stinkEggHit()
      else damage(Math.round(s.d*(s.source?.buff?1.5:1)),sign(s.vx),false,s.source,'ranged')
      s.used=true
    }
    else if(s.g){
      s.vy+=s.g*dt;s.spin+=dt*11
      if(s.vy>0&&floors.some(([x,y,w,i])=>i===stage&&s.x>=x&&s.x<=x+w&&top<=y&&s.y>=y)){
        s.used=true;burst(s.x,s.y-8,'#59e37f',24)
      }
    }
  }
  shots=shots.filter(s=>!s.used&&s.y<740&&abs(s.x-p.x)<1050)
}
function lob(e,d){
  // Aim at where the player stands on release. Walking or jumping away makes it miss.
  const p=hero,x=e.x+e.dir*24,y=e.y-78,tx=p.x,ty=p.y-50
  const t=clamp(abs(tx-x)/480,.55,1.1),g=1500
  shots.push({source:e,tile:e.throwTile,x,y,vx:(tx-x)/t,vy:(ty-y)/t-g*t/2,g,d,spin:0})
}
function step(dt){
  if((mode!=='play'&&mode!=='dying')||hexPaused||Training.paused())return
  clock+=dt
  for(const e of enemies)if(e.spawn>0&&e.x<cam+1360)e.spawn=max(0,e.spawn-dt)
  if(!started)return
  if(freeze>0){freeze-=dt;return}
  elapsed+=dt
  const p=hero
  field=max(0,field-dt);shake=max(0,shake-42*dt)
  for(const f of fx)f.age+=dt
  fx=fx.filter(f=>f.age<f.end)
  for(const d of deaths)d.age+=dt
  deaths=deaths.filter(d=>d.age<d.end)
  ghosts=ghosts.filter(g=>clock-g.t<.17)
  // Poison slows all horizontal movement without touching the shared skill engine.
  const prevY=p.y,px=p.x
  stepSkills(dt)
  if(p.poison)p.x=px+(p.x-px)*berrySlow
  const [a,b,y]=roads[stage]
  p.x=clamp(p.x,boss?arenaLeft+45:a+32,cleared?5550:b-44)
  if(cleared&&!boss)blockHexExit(p,stage===3?5332:b-38,hexOrbs)
  if(p.act?.type!=='dragon'){p.vy+=1860*dt;p.y+=p.vy*dt}
  p.ground=false
  for(const [x,top,w] of floors){
    if(boss&&top!==arenaY)continue
    if(p.x>=x-6&&p.x<=x+w+6&&prevY<=top&&p.y>=top&&p.vy>=0){
      p.y=top;p.vy=0;p.ground=true;p.jumps=0
    }
  }
  if(p.ground)junmanHeroLand(p)
  if(p.y<106){p.y=106;p.vy=max(0,p.vy)}
  if(p.y>800){
    damage(12,1,true);teeth=null
    p.x=b-136;p.y=y;p.stun=0;p.vy=0;p.ground=true;p.jumps=0
  }
  if(cleared){
    if(stage===3&&p.x>=5350)startBoss()
    else if(stage<3&&p.ground&&p.x>=roads[stage+1][0])enter(stage+1)
  }
  p.haste=max(0,p.haste-dt)
  // During the lethal-hit death sequence nothing else may heal, poison or open a hex.
  if(mode==='play'){
    poison(p,dt)
    tickStink(p,dt)
    if(mode==='lost')return // A lethal poison tick cannot claim loot or advance the encounter.
    for(const f of fruit){
      if(f.used||abs(f.x-p.x)>=Hex.pickupRadius(56)||abs(f.y-p.y+63)>=Hex.pickupRadius(85))continue
      if(f.kind==='energy'&&(field>0||p.energy>=100))continue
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
      // Landed, standing, no foe in basic-attack range; never pick up during death.
      const near=pickupOrb()===orb
      if(near&&!quickPickupReady()&&held.has('attack'))orb.hold=(orb.hold||0)+dt
      else orb.hold=0
      if(near&&orb.hold>=Hex.HOLD_TIME&&Hex.open()){
        orb.used=true;hexPaused=true;clearInput();syncSound()
      }
    }
    hexOrbs=hexOrbs.filter(orb=>!orb.used)
  }
  if(hexPaused)return
  if(boss){
    tickBoss(dt*(field&&run.hero!=='lengmian-junman'&&boss.phase!=='escape'?.2:1),dt)
    return
  }
  enemyTick(dt*(field&&run.hero!=='lengmian-junman'?.2:1))
  cam+=(clamp(p.x-450,0,4270)-cam)*(1-Math.exp(-dt*8))
}
