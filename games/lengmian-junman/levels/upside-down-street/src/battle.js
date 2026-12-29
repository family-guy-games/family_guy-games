const {abs,min,max,cos,sin,PI}=Math
const clamp=(x,a,b)=>max(a,min(x,b))
const sign=x=>x<0?-1:1
const roads=[
// left, right, floor, elevated platforms (x,y,width), enemies (type,x,optional floor)
  [0,1180,554,[[894,391,242]],[[0,720],[1,1020,391]]],
  [1370,2500,530,[[1435,366,260],[2170,359,226]],[[0,1770],[0,2020],[3,2220]]],
  [2690,3890,555,[[2910,390,235],[3420,368,253]],[[2,3210],[1,3540,368],[3,3680]]],
  [4080,5550,535,[[4120,380,220],[4800,349,232]],[[0,4530],[4,4780],[3,5140],[1,4940,349]]]
]
const floors=roads.flatMap(([a,b,y,ledges],i)=>[[a,y,b-a,i],...ledges.map(l=>[...l,i])])
let cooldown,checkpoint=0
const side={floor:()=>roads[stage][2],width:5550,air:airborne,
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
  hexOrbs.push({x:e.x,y:e.y-e.h*.55,vy:-250,floor:e.floor-43,phase:e.x*.013,hold:0})
  Hex.notifyDrop()
}
function maybeDropLoot(e){
  if(e.type===3)fruit.push({x:e.x,y:e.floor-49,kind:'speed'})
  else if(e.type===1&&Hex.rollsDrop('energy'))fruit.push({x:e.x,y:e.floor-49,kind:'energy'})
  else if((e.type===2||e.type===4)&&Hex.rollsDrop('dice'))fruit.push({x:e.x+22,y:e.floor-49,kind:'dice'})
}
function enter(n){
  clearHexHold()
  if(n&&sword())blade?.startWave()
  stage=n
  cleared=false
  const [a,b,y,,team]=roads[n]
  enemies=team.map(([type,x,level=y],i)=>{
    return {type,x,y:level,floor:level,...enemyStats(type,chapter),
      dir:-1,vy:0,push:0,flash:0,delay:.45+type*.18,prep:0,swing:0,stun:0,buff:false,
      spawn:SPAWN_TIME+i*.09}
  })
  deaths=[]
  shots=[]
  resetTooth()
  if(n)label(a+190,y-200,'第 '+(n+1)+' 区',yellow)
}
function reset(duel=false){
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
function strike(a){
  if(boss)return hitBoss(a)
  const p=hero
  for(const e of enemies){
    if(e.spawn>0)continue
    const d=(e.x-p.x)*p.dir
    if(a.hit.has(e)||d>a.range||d<-(a.area?a.range:a.rear||32)||e.y<p.y-161||e.y-e.h>p.y+8)continue
    if(!connect(a,e))continue
    let amount=a.amount??Combat.damage(a.damage,p.attack,0,Combat.skillScale(p,a.slot))
    if(!a.skill){
      amount=Hex.damage(p,amount,{type:a.type,target:e,inField:field>0,heavy:a.damage>=22,last:!!a.last,full:!!a.full,combo:a.combo})
      e.hp-=amount
    }
    e.flash=.12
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
    burst(e.x-dir*18,e.y-e.h*.56,hard?yellow:'#fff',hard?65:38)
    label(e.x+Math.random()*36-18,e.y-e.h-26,String(amount),hard?yellow:'#fff',hard?38:27)
    const hx=!a.skill&&Hex.hit(p,{type:a.type,target:e,inField:field>0,heavy:hard,amount,last:!!a.last,full:!!a.full,combo:a.combo})
    Combat.sync(p,kills)
    if(hx?.signature)showHexSignature(hx.signature,e.x-dir*18,e.y-e.h*.56,hard,hx.bondHexes)
    if(hx?.detonate)label(e.x,e.y-e.h-78,'万牙归宗 '+hx.detonate,yellow,32)
    if(a.type==='hit'&&a.damage===25)label(e.x+dir*60,e.y-87,'砰！','#ffac38',51)
    if(e.hp<=0){
      defeated();burst(e.x,e.y-56,'#ff7359',86)
      deaths.push({type:e.type,idx:e.type+(e.swing>0||e.type===3&&sin(clock*5)>0?5:0),x:e.x,y:e.y,floor:e.floor,h:e.h,dir,hard,age:0,end:hard?DEATH_TIME:DEATH_TIME-.08})
      if(e.type===2||e.type===4)fruit.push({x:e.x,y:e.floor-49,kind:'heal'})
      maybeDropLoot(e)
      maybeDropHex(e)
      if(e.type===3)label(e.x,e.y-157,'鼓舞解除！','#81ffd9')
    }
  }
  enemies=enemies.filter(e=>e.hp>0)
  if(!enemies.length&&!cleared){
    cleared=true;shots=[]
    label(p.x,p.y-190,'清场！','#75ffcf',36)
  }
}
function enemyTick(dt){
  const p=hero,road=roads[stage]
  const flag=enemies.find(e=>e.type===3)
  for(const e of enemies){
    e.buff=!!flag&&e!==flag&&Math.hypot(e.x-flag.x,e.y-flag.y)<480
    if(e.spawn>0)continue
    e.flash=max(0,e.flash-dt);e.stun=max(0,e.stun-dt)
    e.delay-=dt;e.swing=max(0,e.swing-dt)
    e.x+=e.push*dt;e.push*=Math.exp(-10*dt)
    e.vy+=1850*dt;e.y=min(e.floor,e.y+e.vy*dt)
    if(e.y===e.floor)e.vy=0
    const dx=p.x-e.x,dist=abs(dx)
    if(e.prep>0){
      e.prep=max(0,e.prep-dt)
      if(!e.prep){
        e.swing=.3;e.delay=e.rest
        const d=Math.round(e.power*(e.buff?1.5:1))
        if(e.type===1){
          const angle=Math.atan2(p.y-61-(e.y-50),dx)
          shots.push({source:e,x:e.x,y:e.y-50,vx:cos(angle)*375,vy:sin(angle)*375,d})
        }else{
          if(e.type===4)e.x=clamp(e.x+e.dir*min(dist,148),road[0]+50,road[1]-50)
          const range=e.type===4?115:e.reach
          if((p.x-e.x)*e.dir>=-32&&abs(p.x-e.x)<range&&p.y>e.y-(e.type===2?64:110)&&p.y<e.y+106)damage(d,e.dir,false,e)
          if(e.type===2){shake=6;burst(e.x+e.dir*100,e.y-9,'#ff8b35',72)}
        }
      }
    }else if(e.type!==3&&!e.stun&&!e.swing){
      e.dir=sign(dx)
      if(dist<e.reach-9&&e.delay<=0)e.prep=e.wind
      else if(dist>e.reach*.66)e.x+=e.speed*e.dir*dt
    }
    const pad=e.type===1?68:44
    e.x=clamp(e.x,road[0]+pad,road[1]-pad)
    if(e.type===1)e.x=clamp(e.x,road[3].at(-1)[0]+42,road[3].at(-1)[0]+road[3].at(-1)[2]-42)
  }
  for(const s of shots){
    s.x+=s.vx*dt;s.y+=s.vy*dt
    if(abs(s.x-p.x)<36&&abs(s.y-p.y+62)<58){damage(s.d,sign(s.vx),false,s.source,'ranged');s.used=true}
  }
  shots=shots.filter(s=>!s.used&&s.y<740&&abs(s.x-p.x)<1050)
}
function step(dt){
  if(mode!=='play'||hexPaused||Training.paused())return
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
  const prevY=p.y
  stepSkills(dt)
  const [a,b,y]=roads[stage]
  p.x=clamp(p.x,boss?arenaLeft+45:a+32,cleared?5550:b-44)
  if(p.act?.type!=='dragon'){p.vy+=1860*dt;p.y+=p.vy*dt}
  p.ground=false
  for(const [x,top,w] of floors){
    if(boss&&top!==arenaY)continue
    if(p.x>=x-6&&p.x<=x+w+6&&prevY<=top&&p.y>=top&&p.vy>=0){
      p.y=top;p.vy=0;p.ground=true;p.jumps=0
    }
  }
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
    // 发球落地后，只有站立且普攻范围内没有敌人时，按住普攻才累计拾取进度。
    const near=pickupOrb()===orb
    if(near&&held.has('attack'))orb.hold=(orb.hold||0)+dt
    else orb.hold=0
    if(near&&orb.hold>=Hex.HOLD_TIME&&Hex.open()){
      orb.used=true;hexPaused=true;clearInput();syncSound()
    }
  }
  hexOrbs=hexOrbs.filter(orb=>!orb.used)
  if(hexPaused)return
  if(boss){
    tickBoss(dt*(field&&boss.phase!=='reveal'&&boss.phase!=='defeated'?.2:1))
    return
  }
  enemyTick(dt*(field?.2:1))
  cam+=(clamp(p.x-450,0,4270)-cam)*(1-Math.exp(-dt*8))
}
