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
const gain=[8,8,10,12,25]
const swordGain=[14,16,26]
function sword(){return run.hero==='maigei'}
function edgeBonus(){
  const p=hero
  if(!p.edge)return 0
  p.edge=0
  label(p.x,p.y-168,'剑心',mint)
  return 6
}
let hero,enemies,shots,fruit,fx,ghosts,stage,mode,clock,elapsed,cam,shake,freeze,field,teeth,started,cleared,kills
const held=new Set()
function enter(n){
  stage=n
  cleared=false
  const [a,b,y,,team]=roads[n]
  enemies=team.map(([type,x,level=y])=>{
    return {type,x,y:level,floor:level,...enemyStats(type,chapter),
      dir:-1,vy:0,push:0,flash:0,delay:.45+type*.18,prep:0,swing:0,stun:0,buff:false,
      dying:0,tile:type===berryType?Math.floor(Math.random()*mahjongTiles):-1,
      form:type===berryType?+(Math.random()<.5):0}
  })
  shots=[]
  teeth=null
  if(n)label(a+190,y-200,'第 '+(n+1)+' 区',yellow)
}
function reset(duel=false){
  boss=null
  mode='play';clock=elapsed=cam=freeze=shake=field=kills=0;started=false
  held.clear();fx=[];ghosts=[]
  if(!duel)checkpoint=0
  kills=checkpoint
  hero={...Combat.player(),x:210,y:554,dir:1,vy:0,ground:true,jumps:0,move:false,
    act:null,inv:0,stun:0,combo:0,chain:0,steps:2,charge:0,haste:0,edge:0,cd:{punch:0,kick:0,step:0}}
  if(duel){
    Object.assign(hero,Adventure.stats(run,kills))
    hero.hp=hero.maxHp
  }
  cooldown=Combat.cooldown(hero)
  fruit=[[1600,305,1],[2310,300,0],[3040,330,0],[4270,320,0]].map(([x,y,t])=>({x,y,t}))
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
function strike(a){
  if(boss)return hitBoss(a)
  const p=hero
  for(const e of enemies){
    const d=(e.x-p.x)*p.dir
    if(a.hit.has(e)||e.dying||d>a.range||d<-(a.area?a.range:32)||e.y<p.y-161||e.y-e.h>p.y+8)continue
    if(!connect(a,e))continue
    const amount=Math.round(a.damage*p.attack)
    e.hp-=amount;e.flash=.12
    const hard=a.damage>=22
    if(a.hit.size===1)sfx(hard?'heavy':'hit',1+p.combo*.045)
    const dir=sign(e.x-p.x)
    e.push=dir*(hard?250:69)
    if(a.lift)e.vy=-a.lift*(e.type===4?.4:1)
    if(!e.prep||e.type<2||hard&&e.type!==4){
      e.prep=0;e.stun=hard?.27:.105
    }
    shake=hard?7:3;freeze=hard?.055:.022
    burst(e.x-dir*18,e.y-e.h*.56,hard?yellow:'#fff',hard?65:38)
    label(e.x+Math.random()*36-18,e.y-e.h-26,String(amount),hard?yellow:'#fff',hard?38:27)
    if(a.type==='hit'&&a.damage===25)label(e.x+dir*60,e.y-87,'砰！','#ffac38',51)
    if(e.hp<=0&&e.type===berryType){
      // The kill only counts when the berry bursts at the end of enemyTick's countdown.
      Object.assign(e,{hp:0,dying:berryDying,prep:0,swing:0,stun:0,push:0,vy:max(0,e.vy)})
    }else if(e.hp<=0){
      defeated();burst(e.x,e.y-56,'#ff7359',86)
      if(e.type===2||e.type===4)fruit.push({x:e.x,y:e.floor-49,t:0})
      if(e.type===3)label(e.x,e.y-157,'鼓舞解除！','#81ffd9')
    }
  }
  sweep()
}
function sweep(){
  enemies=enemies.filter(e=>e.hp>0||e.dying>0)
  if(!enemies.length&&!cleared){
    cleared=true;shots=[]
    label(hero.x,hero.y-190,'清场！','#75ffcf',36)
  }
}
function burstBerry(e){
  e.dying=0;defeated()
  shake=9;sfx('heavy',.8)
  burst(e.x,e.y-44,'#4251d6',e.radius);burst(e.x,e.y-44,'#a9b6ff',e.radius*.55)
  label(e.x,e.y-150,'爆浆！','#8fa2ff',40)
  const p=hero
  if(Math.hypot(p.x-e.x,p.y-62-(e.y-44))>=e.radius)return
  if(e.form){
    p.poison=berryPoison;p.slime=berryPoison;p.poisonTick=berryPoisonTick;p.poisonLeft=berryPoisonTicks
    p.poisonDamage=Math.round(berryPoisonDamage*(e.buff?1.5:1))
    label(p.x,p.y-190,'中毒！','#9be15d',34)
  }else{
    p.slime=berrySlime
    damage(Math.round(e.blast*(e.buff?1.5:1)),sign(p.x-e.x))
  }
}
function poison(p,dt){
  if(!p.poison)return
  p.poisonTick-=dt
  if(p.poisonTick<=0){
    p.poisonTick+=berryPoisonTick
    p.poisonLeft--
    p.hp=max(0,p.hp-p.poisonDamage)
    label(p.x,p.y-136,'−'+p.poisonDamage,'#9be15d',23)
    burst(p.x,p.y-70,'#65b941',22)
    sfx('hit',.35)
    if(p.poisonLeft<=0||!p.hp){
      p.poison=p.slime=p.poisonTick=p.poisonLeft=0
    }
    if(!p.hp){mode='lost';syncSound()}
  }
  if(p.poison){p.poison=max(0,p.poison-dt);p.slime=max(p.slime-dt,0)}
}
function enemyTick(dt){
  const p=hero,road=roads[stage]
  const flag=enemies.find(e=>e.type===3)
  let popped=false
  for(const e of enemies){
    e.buff=!!flag&&e!==flag&&Math.hypot(e.x-flag.x,e.y-flag.y)<480
    e.flash=max(0,e.flash-dt);e.stun=max(0,e.stun-dt)
    e.delay-=dt;e.swing=max(0,e.swing-dt)
    e.x+=e.push*dt;e.push*=Math.exp(-10*dt)
    e.vy+=1850*dt;e.y=min(e.floor,e.y+e.vy*dt)
    if(e.y===e.floor)e.vy=0
    const dx=p.x-e.x,dist=abs(dx)
    if(e.dying){
      // Rush the player, then stand still under the warning ring until the burst.
      e.dying=max(0,e.dying-dt)
      if(!e.dying){burstBerry(e);popped=true}
      else if(e.dying>berryWarn){
        e.dir=sign(dx)
        if(dist>36)e.x+=e.speed*berryRush*e.dir*dt
      }
    }else if(e.prep>0){
      e.prep=max(0,e.prep-dt)
      if(!e.prep){
        e.swing=.3;e.delay=e.rest
        const d=Math.round(e.power*(e.buff?1.5:1))
        if(e.type===1){
          const angle=Math.atan2(p.y-61-(e.y-50),dx)
          shots.push({x:e.x,y:e.y-50,vx:cos(angle)*375,vy:sin(angle)*375,d})
        }else if(e.type===berryType)lob(e,d)
        else{
          if(e.type===4)e.x=clamp(e.x+e.dir*min(dist,148),road[0]+50,road[1]-50)
          const range=e.type===4?115:e.reach
          if((p.x-e.x)*e.dir>=-32&&abs(p.x-e.x)<range&&p.y>e.y-(e.type===2?64:110)&&p.y<e.y+106)damage(d,e.dir)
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
  if(popped)sweep()
  for(const s of shots){
    const top=s.y
    s.x+=s.vx*dt;s.y+=s.vy*dt
    if(abs(s.x-p.x)<36&&abs(s.y-p.y+62)<58){damage(s.d,sign(s.vx));s.used=true}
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
  shots.push({x,y,vx:(tx-x)/t,vy:(ty-y)/t-g*t/2,g,d,spin:0})
}
function step(dt){
  if(mode!=='play')return
  clock+=dt
  if(!started)return
  if(freeze>0){freeze-=dt;return}
  elapsed+=dt
  const p=hero
  field=max(0,field-dt);shake=max(0,shake-42*dt)
  for(const f of fx)f.age+=dt
  fx=fx.filter(f=>f.age<f.end)
  ghosts=ghosts.filter(g=>clock-g.t<.17)
  if(teeth&&(teeth.life-=dt)<=0)teeth=null
  for(const k in p.cd)p.cd[k]=max(0,p.cd[k]-dt)
  if(!p.cd.step)p.steps=2
  p.stun=max(0,p.stun-dt);p.inv=max(0,p.inv-dt);p.chain-=dt
  const dir=walk(),speed=field?2:1,pace=p.poison?berrySlow:1,prevY=p.y
  p.move=false
  if(p.stun)p.x+=p.knock*dt
  else{
    if(!p.act&&!p.charge&&held.has('attack'))attack()
    if(p.act){
      const a=p.act,delta=min(a.left,dt*speed)
      if(a.type==='hit'&&dir)p.x+=dir*dt*105*speed*pace
      if(a.travel>100&&clock-(ghosts.at(-1)?.t||0)>.032)ghosts.push({x:p.x,y:p.y,t:clock,pose:a.pose,dir:p.dir})
      p.x+=p.dir*a.travel*delta/a.time
      a.left-=delta
      if(a.left<a.time*.87)strike(a)
      if(a.left<=0)p.act=null
    }else{
      if(dir)p.dir=dir
      if(p.charge){
        p.charge=min(1,p.charge+dt)
        p.x+=p.dir*(80+350*p.charge)*dt*speed*pace;p.move=true
        if(!held.has('kick'))finishCharge(false)
      }else{
        p.x+=dir*(p.haste?460:365)*dt*speed*pace;p.move=!!dir
      }
    }
  }
  const [a,b,y]=roads[stage]
  p.x=clamp(p.x,boss?arenaLeft+45:a+32,cleared?5550:b-44)
  p.vy+=1860*dt;p.y+=p.vy*dt;p.ground=false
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
  if(p.slime&&!p.poison)p.slime=max(0,p.slime-dt)
  poison(p,dt)
  for(const f of fruit){
    if(!f.used&&abs(f.x-p.x)<56&&abs(f.y-p.y+63)<85){
      f.used=true
      sfx('pop',1.25)
      if(f.t)p.haste=6
      else p.hp=min(p.maxHp,p.hp+25)
      label(p.x,p.y-146,f.t?'加速！':'生命 +25','#87ffb0')
    }
  }
  if(boss){
    tickBoss(dt*(field&&boss.phase!=='reveal'&&boss.phase!=='defeated'?.2:1))
    return
  }
  enemyTick(dt*(field?.2:1))
  cam+=(clamp(p.x-450,0,4270)-cam)*(1-Math.exp(-dt*8))
}
