const fists=fighter.skills.classic
function walk(){return +held.has('right')-held.has('left')}
function action(type,pose,time,travel,range,damage,lift=0,area=false){
  const p=hero
  p.act={type,pose,time,left:time,travel,range,damage,lift,area,hit:new Set()}
  if(type==='hit')sfx('swing',damage>=22?1.15:1.65,.55)
  else if(type==='upper'||type==='step')sfx('dash',1.4)
  else sfx('swing',type==='kick'?.78:1.03)
}
function basic(){
  const p=hero
  if(walk())p.dir=walk()
  const n=p.chain>0?p.combo:0
  p.combo=(n+1)%5;p.chain=.62
  action('hit',[8,9,10,9,10][n],n===4?.32:.19,n===4?46:22,n===4?155:122,fighter.skills.jab[n],n===4?280:0)
}
function finishCharge(punch){
  const p=hero,q=p.charge
  p.charge=0;p.cd.kick=cooldown.kick
  if(punch){
    p.cd.punch=cooldown.punch
    action('blast',13,.34,62,140+q*120,fists.kick.blast+Math.round(q*fists.kick.blastBonus),400,true)
    hero.act.charged=true
    label(p.x,p.y-150,'蓄力冲击拳！',yellow)
  }else{
    action('kick',12,.34,145+125*q,123,fists.kick.damage+Math.round(q*fists.kick.chargeBonus),310)
    hero.act.charged=q>=.35
  }
}
function classicPress(k){
  const p=hero
  if(k==='tooth'&&teeth){
    p.x=teeth.x;p.y=teeth.y;p.dir=teeth.dir;p.stun=0;p.inv=.45
    p.charge=0;p.vy=-440;p.ground=false;teeth=null
    action('upper',11,fists.special.duration,32,fists.special.reach,fists.special.damage,685,true);label(p.x,p.y-140,'回牙！',yellow)
    return
  }
  if(p.stun>0)return
  if(p.charge){
    if(k==='punch'&&!p.cd.punch)finishCharge(true)
    return
  }
  if(k==='field'){
    sfx('boom',.72);sfx('spark',.78)
    if(!Combat.ultimate(p))return
    field=fighter.skills.fieldSeconds;shake=8;label(p.x,p.y-235,'动漫力场！',yellow,37)
    return
  }
  if(k==='kick'&&p.act?.type==='punch'&&!p.cd.kick){
    p.cd.kick=cooldown.kick;p.vy=230
    action('air',12,.32,183,141,fists.kick.air,240);label(p.x,p.y-130,'凌空飞踢',yellow)
    return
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
  if(k==='jab')basic()
  if(k==='punch'&&!p.cd.punch){
    p.cd.punch=cooldown.punch
    p.vy=-515;p.ground=false;p.jumps=max(1,p.jumps)
    action('punch',13,fists.punch.duration,224,fists.punch.reach,fists.punch.damage,435)
  }
  if(k==='kick'&&!p.cd.kick&&p.ground)p.charge=.001
  if(k==='step'&&p.steps>0){
    if(walk())p.dir=walk()
    p.steps--;p.cd.step=cooldown.step;p.inv=.25
    action('step',13,fists.step.duration,252,fists.step.reach,fists.step.damage,0,true)
  }
}
function classicDamage(d,dir,source,fall=false){
  const p=hero
  if(debug?.invincible||!fall&&(p.inv>0||mode!=='play'))return false
  sfx('hit',.68)
  if(!fall&&fighter.skills.passive==='tooth')teeth={x:p.x,y:p.y,dir:-dir,life:2}
  p.hp=max(0,p.hp-d);p.inv=1.12;p.stun=.24;p.knock=dir*420
  p.vy=-230;p.ground=false;p.act=null;p.charge=p.chain=0
  shake=8;label(p.x,p.y-122,'−'+d,'#ff6971');burst(p.x,p.y-66,'#ff5335')
  if(!p.hp){mode='lost';syncSound()}
  return true
}
function connect(a,target){
  const before=hero.energy
  if(!Combat.hit(hero,a,target,field||a.suppress))return false
  if(before<100&&hero.energy===100){
    sfx('spark')
    label(hero.x,hero.y-184,fighter.skills.labels.field+'就绪！',yellow)
  }
  return true
}
function defeated(){
  if(Combat.reward(hero,++kills))label(hero.x,hero.y-198,'升级！Lv.'+hero.level,mint)
}
function classicTick(dt){
  const p=hero
  if(teeth&&(teeth.life-=dt)<=0)teeth=null
  for(const k in p.cd)p.cd[k]=max(0,p.cd[k]-dt)
  if(!p.cd.step)p.steps=2
  p.stun=max(0,p.stun-dt);p.inv=max(0,p.inv-dt);p.chain-=dt
  const dir=walk(),speed=field?2:1
  p.move=false
  if(p.stun)p.x+=p.knock*dt
  else if(!arena.tick?.(dt)){
    if(!p.act&&!p.charge&&held.has('attack'))basic()
    if(p.act){
      const a=p.act,delta=min(a.left,dt*speed)
      if(a.type==='hit'&&dir)p.x+=dir*dt*105*speed
      if(a.travel>100&&clock-(ghosts.at(-1)?.t||0)>.032)ghosts.push({x:p.x,y:p.y,t:clock,pose:a.pose,dir:p.dir})
      p.x+=p.dir*a.travel*delta/a.time
      a.left-=delta
      if(a.left<a.time*.87)strike(a)
      if(a.left<=0)p.act=null
    }else{
      if(dir)p.dir=dir
      if(p.charge){
        p.charge=min(1,p.charge+dt)
        p.x+=p.dir*(80+350*p.charge)*dt*speed;p.move=true
        if(!held.has('kick'))finishCharge(false)
      }else{
        p.x+=dir*(p.haste?460:365)*dt*speed;p.move=!!dir
      }
    }
  }
}

// Platform coordinates use downward y. Keep each target's identity across swings and phases.
const sword=()=>fighter.skills.style==='sword'
let skills,engaged
function startSkills(continuing=false){
  if(continuing&&sword()){
    skills.reset()
    syncPose()
    return
  }
  const keep=skills&&sword()?[...skills.selectedCards]:[]
  engaged=!!boss
  const body={
    get z(){return arena.bounds().floor-hero.y},set z(n){hero.y=arena.bounds().floor-n},
    get vz(){return -hero.vy},set vz(n){hero.vy=-n;if(n>0)hero.ground=false},
    get immune(){return hero.inv},set immune(n){hero.inv=n},dx:0
  }
  for(const key of ['x','dir','stun','jumps'])Object.defineProperty(body,key,{
    get:()=>hero[key],set:value=>hero[key]=value
  })
  function targets(){
    const list=arena.targets()
    for(const e of list){
      if(!('z' in e))Object.defineProperty(e,'z',{
        get:()=>arena.bounds().floor-e.y,set:z=>e.y=arena.bounds().floor-z
      })
      e.h??=e===boss?185:38
      e.max??=e.hp
      e.elite=e===boss||[2,4,8,9].includes(e.type)
    }
    return list
  }
  function restrain(e,duration){
    e.prep=e.swing=e.push=e.vy=0
    e.stun=max(e.stun||0,duration)
    if(e!==boss&&e.floor!=null){e.floor=arena.bounds().floor;e.pulled=true}
  }
  skills=createSkills({
    classic:{definition:fighter.skills,press:classicPress,tick:classicTick,hurt:classicDamage,
      release(key){if(key==='kick'&&hero.charge)finishCharge(false)},
      cancel(){hero.charge=0},draw:drawFighter,
      get move(){return hero.act},get charge(){return hero.charge},get steps(){return hero.steps},
      get tooth(){return teeth},get field(){return field},get enemySpeed(){return field ? .2:1}},
    player:hero,body,axis:walk,held:key=>held.has(key==='jab'?'attack':key),
    get left(){return arena.bounds().left},get right(){return arena.bounds().right},
    get floor(){return arena.bounds().floor},get camera(){return cam},get time(){return clock},
    get foes(){return targets()},get boss(){return boss},get haste(){return hero.haste},
    get started(){return engaged},get ready(){return mode==='play'},resetInputs:clearInput,
    ctx,art,restrain,bossHp:e=>e.max,
    lift(me,dt){me.x+=me.dx*dt;me.dx*=Math.exp(-8*dt)},
    hit(a,e,suppress){
      if(a.attack.hit.has(e))return false
      strike({...a.attack,only:e,suppress,charged:a.type==='draw'})
      return a.attack.hit.has(e)
    },
    react(e,a,oldBar,stun){
      if(stun&&e.hp>0&&e.bar===oldBar){
        e.prep=e.swing=e.push=0
        e.stun=max(e.stun||0,stun)
      }
    },
    effect(kind,x,y,color,end,extra){fx.push({kind,x,y,color,end,age:0,...extra})},
    sound:hz=>sfx(hz>400?'swing':'hit',1,.55),pop:(x,y,v,color)=>label(x,y,String(v),color),
    burst:(x,y,color)=>burst(x,y,color),quake:n=>shake=max(shake,n),
    ripple:(x,y,color,r)=>burst(x,y,color,r),stop:n=>freeze=n,flash:()=>sfx('hit',.68)
  })
  if(sword()){
    for(const card of keep)skills.selectedCards.add(card)
    skills.reset()
    syncPose()
  }
}
function syncPose(){
  if(!sword())return
  hero.act=skills.move
  hero.charge=skills.charge?skills.charge.time/skills.charge.duration:0
  hero.steps=skills.steps
  hero.edge=Number(skills.chargedSword)
}
function press(k){
  if(mode!=='play')return
  if(sword()&&k==='book'){skills.toggleBook();return}
  if(k==='field'&&(field||hero.energy<100))return
  if(arena.input?.(k))return
  if(sword()&&k==='back'&&!skills.anger)return
  started=engaged=true
  skills.press(k==='attack'?'jab':k==='back'?fighter.skills.passive:k)
  syncPose()
}
function attack(){if(sword())press('attack');else basic()}
function damage(d,dir,fall=false,source=boss){
  if(!sword())return skills.hurt(d,dir,source,fall)
  if(fall){
    skills.interrupt()
    return classicDamage(d,dir,source,fall)
  }
  if(mode!=='play')return false
  const hurt=skills.hurt(d,dir,source)
  syncPose()
  if(!hero.hp){mode='lost';syncSound()}
  return hurt
}
function tickPlayer(dt){
  field=max(0,field-dt)
  if(sword()&&arena.tick?.(dt))return
  skills.tick(dt)
  syncPose()
}
function drawPlayer(){
  skills.draw()
  if(sword()){
    for(const e of arena.targets()){
      if(e.stun>.4)text('眩晕 '+(Math.ceil(e.stun*10)/10).toFixed(1)+'s',e.x,e.y-e.h-25,18,mint,4)
    }
  }
  if(skills.anger){
    const e=skills.anger
    text('怒',e.x,e.y-e.h-26,24,red,5)
  }
}
