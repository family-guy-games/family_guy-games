const arenaLeft=roads[3][1]-1280,arenaY=roads[3][2]
const blastRadius=101,impactRadius=132
// 我们的羁绊在背后: first-use durations in seconds. The second use divides them by boss.dig.
const dig={burrow:.6,tunnel:1.4,lock:.75,burst:.35,land:.4,escape:1.15}
const digging=Object.keys(dig)
// The mound moves at 70% of the hero's 365 walk speed. The burst rises butt pixels for every
// behind pixels forward, so a hero standing behind px ahead of the mound is pecked at butt height.
// Only the beak counts, and only up to beakCap above the floor.
const digSpeed=255,butt=58,behind=48,beakCap=96,beakReach=42,burstTop=250
const digRadius=beakCap*behind/butt/2+beakReach,beakTip=143,dust='#c99a68'
const roosterBars=Difficulty.bars([520,520])
let boss

function startBoss(){
  Hex.clearExitGuide()
  cancelFieldCharge()
  checkpoint=kills
  stage=3;cam=arenaLeft;cleared=false
  enemies=[];fruit=[];fx=[];deaths=[];shots=[];ghosts=[];teeth=null;hexOrbs=[]
  field=shake=freeze=0
  Object.assign(hero,{x:cam+200,y:arenaY,dir:1,vy:0,move:false,ground:true,jumps:0,
    act:null,charge:0,stun:0,inv:0,chain:0,steps:Hex.stepCharges(2),cd:{punch:0,kick:0,step:0}})
  resetSkills()
  boss={x:cam+995,y:arenaY,dir:-1,hp:roosterBars[0],max:roosterBars[0],phase:'intro',t:0,lastSpecial:'',
    rage:false,regen:0,flash:0,bombs:[],speed:1,rate:1,defense:.2,
    finale:false,dig:1,cut:1,hole:0,lx:0,k:-1,sx:0,sy:0,tx:0,rumble:0,cracked:false,pecked:false,
    death:false,deathWait:0,killSettled:false,killReward:null}
}
function airborne(){
  // Immune in the air and for the whole burrow skill.
  return ['intro','fly','aim','dive',...digging].includes(boss.phase)
}
// Beak tip after rising h pixels along the locked burst line.
function beak(h){return [boss.lx+boss.k*h*behind/butt,arenaY-h]}
// The dive frame's beak tip sits 143px from its anchor, 42.2° below horizontal facing right, 137.8° facing left.
function beakTurn(angle,dir){return angle-(dir>0?.737:2.405)}
function burrowPose(f,dir){
  if(f<.45){
    const g=f/.45
    return [arenaY-110-130*sin(g*PI/2),g*(beakTurn(PI/2,dir)+dir*2*PI)]
  }
  const g=(f-.45)/.55
  return [arenaY-240+400*g*g,beakTurn(PI/2,dir)]
}
function peck(){
  const b=boss,p=hero,d=Difficulty.hit(18)
  if(b.pecked)return
  const before=p.hp
  damage(d,b.k)
  if(p.hp===before)return
  b.pecked=true;sfx('heavy',.9)
  label(p.x,p.y-178,'正中屁股！',yellow,34)
  // A lethal final peck means the player loses and the rooster survives with 1 HP. Do not show
  // the loss modal yet: the boss must land and the hero's hit reaction must finish first.
  if(b.finale&&p.hp===0){
    b.hp=1;b.death=true;b.killReward=null;mode='dying'
    clearInput();p.poison=0;syncSound()
  }
}
function hitBoss(a){
  const b=boss,p=hero
  if(airborne()||b.phase==='fallen'||b.hp<=0||a.hit.has(b)||a.junmanFieldBurst&&!JunmanImpact.fieldFront(a,b))return
  const d=(b.x-p.x)*p.dir
  if(d>a.range+70||d<-(a.area?a.range+70:a.rear||78)||p.y<arenaY-212)return
  if(!connect(a,b))return
  sfx(a.damage>=22?'heavy':'hit',1+p.combo*.045)
  let amount=a.amount??Combat.damage(a.damage,p.attack,b.defense,Combat.skillScale(p,a.slot))
  const heavy=a.damage>=22
  if(!a.skill){
    amount=Hex.damage(p,amount,{type:a.type,target:b,inField:field>0,heavy,last:!!a.last,full:!!a.full,fieldFull:a.junmanFieldBurst===true&&a.fieldFull===true,combo:a.combo})
    b.hp=max(0,b.hp-amount)
  }
  b.flash=.115
  shake=a.damage>=22?7:3;freeze=a.damage>=22?.048:.02
  burst(b.x-sign(b.x-p.x)*65,b.y-97,yellow,44)
  label(b.x,b.y-230,String(amount),b.rage?yellow:white,32)
  const hx=!a.skill&&Hex.hit(p,{type:a.type,target:b,inField:field>0,heavy,amount,last:!!a.last,full:!!a.full,fieldFull:a.junmanFieldBurst===true&&a.fieldFull===true,combo:a.combo,bossEcho:true})
  Combat.sync(p,kills)
  if(hx?.signature)showHexSignature(hx.signature,b.x-sign(b.x-p.x)*65,b.y-97,heavy,hx.bondHexes)
  if(hx?.detonate)label(b.x,b.y-270,'万牙归宗 '+hx.detonate,yellow,32)
  if(b.hp>0){
    stunSurvivor(a,b)
    if(!b.rage&&!b.finale&&!b.death&&['rest','recover'].includes(b.phase)&&
      JunmanImpact.bossLaunch(b,a,p.dir,arenaLeft+140,arenaLeft+1140)){
      shake=max(shake,10);burst(b.x,b.y-112,'#fff0a4',105);label(b.x,b.y-260,'击飞！',yellow,35)
    }
    return
  }
  JunmanImpact.cancelBoss(b)
  // Both empty bars start the burrow, which also ends any pending attack or stun. The first bar
  // refills underground and drops the big fruit. The second must finish its counter before any kill reward.
  b.finale=b.rage;b.dig=b.rate;b.bombs=[];b.stun=0
  b.hole=b.x;b.dir=sign(p.x-b.x);b.cracked=b.pecked=false
  b.phase='burrow';b.t=0
  if(b.finale){
    shake=14
    sfx('boom',.8);sfx('crow',.72,.7)
    burst(b.x,b.y-115,yellow,140)
  }else{
    shake=9;sfx('swing',.6)
    burst(b.x,b.y-70,red,88)
    fruit.push({x:clamp(b.x,cam+150,cam+1130),y:arenaY-49,kind:'big'})
  }
}
function tickBoss(dt,real=dt){
  const b=boss,p=hero
  if(JunmanImpact.tickBoss(b,dt,()=>{burst(b.x,b.y-8,'#fff1c7',85);sfx('heavy',.9)}))return
  if(b.stun>0){b.stun=max(0,b.stun-dt);return}
  const next=phase=>{
    b.phase=phase;b.t=0
    if(phase==='charge')sfx('charge',b.rate/1.22)
    if(phase==='beam')sfx('laser',.74)
    if(phase==='dive'||phase==='kick')sfx('swing',.77)
  }
  const target=()=>clamp(p.x,cam+119,cam+1161)
  b.t+=dt*(airborne()?1:b.rate)
  b.flash=max(0,b.flash-dt)
  // The rage cut-in keeps real time even for legacy non-Cold field slow effects.
  b.cut+=real
  if(!b.death&&b.rage&&b.hp>0&&b.hp<b.max){
    b.regen+=b.max*.005*dt
    const heal=Math.floor(b.regen)
    b.hp=min(b.max,b.hp+heal)
    b.regen-=heal
  }
  for(const egg of b.bombs){
    egg.age+=dt
    if(egg.age>=1){
      sfx('boom',1.5,.8)
      burst(egg.x,arenaY-25,'#fe9b35',blastRadius)
      shake=6
      if(abs(p.x-egg.x)<blastRadius&&p.y>arenaY-90)damage(Difficulty.hit(12),sign(p.x-egg.x),false,b,'ranged')
    }
  }
  b.bombs=b.bombs.filter(egg=>egg.age<1)
  const distance=abs(p.x-b.x)
  const face=()=>{b.dir=sign(p.x-b.x)}
  const front=()=>(p.x-b.x)*b.dir
  function special(){
    // A sweep punishes hugging the boss or hiding behind it. Never repeat a finisher.
    const sweep=b.lastSpecial==='charge'||(!b.lastSpecial&&(front()<0||distance<164))
    b.lastSpecial=sweep?'sweep':'charge'
    face();next(b.lastSpecial)
  }
  switch(b.phase){
    case 'intro':
      if(b.t>=1.05)next('fly')
      break
    case 'fly': {
      b.y=max(310,b.y-dt*540*b.speed)
      b.x+=b.dir*372*b.speed*dt
      if(b.x<=cam+128||b.x>=cam+1152)b.dir*=-1
      if(b.t>=.54&&b.t>=(b.dropAt||0)&&b.t<2.86/b.rate+.4){
        b.bombs.push({x:p.x,from:b.x,y:b.y-20,age:0})
        b.dropAt=b.t+.93/b.rate
      }
      if(b.t>=.54+2.8/b.rate&&!b.bombs.length){
        b.tx=target();b.sx=b.x;b.dir=sign(b.tx-b.x);b.dropAt=0
        next('aim')
      }
      break
    }
    case 'aim':
      if(b.t>=.82/b.rate)next('dive')
      break
    case 'dive': {
      const f=min(1,b.t*b.speed/.48)
      b.x=b.sx+(b.tx-b.sx)*f;b.y=310+(arenaY-310)*f*f
      if(abs(p.x-b.x)<78&&p.y>b.y-160&&p.y-124<b.y)damage(Difficulty.hit(17),b.dir,false,b)
      if(f>=1){
        sfx('heavy',.69)
        if(abs(p.x-b.x)<impactRadius&&p.y>arenaY-75)damage(Difficulty.hit(17),sign(p.x-b.x),false,b)
        shake=11;burst(b.x,b.y-16,yellow,105)
        next('rest')
      }
      break
    }
    case 'rest':
      if(b.t>1.46)next('stalk')
      break
    case 'stalk':
      face()
      if(distance<=174)next('peck')
      else if(b.t>.84)next('kick')
      else b.x+=b.dir*225*dt*b.speed
      break
    case 'peck': {
      // Wind up once, peck twice in the same direction. The recovery is punishable.
      const jab=pecking(b.t)
      if(jab){
        b.x=clamp(b.x+b.dir*220*dt*b.speed,cam+118,cam+1162)
        if(front()>=-24&&front()<178&&p.y>arenaY-83)damage(Difficulty.hit(9),b.dir,false,b)
      }
      if(b.t>=1.38){
        if(front()<0||distance<118)special()
        else{face();next('kick')}
      }
      break
    }
    case 'kick':
      if(b.t>=.74&&b.t<1.12){
        b.x=clamp(b.x+b.dir*1050*dt*b.speed,cam+118,cam+1162)
        if(front()>=-23&&front()<155&&p.y>arenaY-127)damage(Difficulty.hit(15),b.dir,false,b)
      }
      if(b.t>=1.55)special()
      break
    case 'sweep': {
      // Hair blades travel in both directions. The second set has its own tell.
      for(const wave of waves()){
        if(abs(distance-wave)<46&&p.y>arenaY-78)damage(Difficulty.hit(13),sign(p.x-b.x),false,b,'ranged')
      }
      if(b.t>(b.rage?3.95:2.55))next('recover')
      break
    }
    case 'burrow': {
      const f=b.t*b.dig/dig.burrow
      // burrowPose puts the beak tip on the floor at 72% of the dive.
      if(!b.cracked&&f>=.72){
        b.cracked=true;shake=8;sfx('heavy',.62)
        burst(b.hole,arenaY-12,dust,74)
      }
      if(f>=1){
        if(!b.finale){
          // Underground: the second bar fills and the rage cut-in plays during the chase.
          b.hp=b.max=roosterBars[1];b.rage=true;b.rate=1.4;b.speed=1.35;b.defense=0
          b.cut=0;shake=9;sfx('crow')
          burst(b.hole,arenaY-40,red,88)
        }
        b.x=b.hole;b.rumble=0;next('tunnel')
      }
      break
    }
    case 'tunnel': {
      const goal=clamp(p.x-p.dir*behind,cam+90,cam+1190),reach=digSpeed*dt
      b.x+=clamp(goal-b.x,-reach,reach)
      shake=max(shake,2)
      if((b.rumble-=dt)<=0){b.rumble=.3;sfx('boom',.5,.3)}
      if(b.t*b.dig>=dig.tunnel){
        b.lx=b.x;b.k=abs(p.x-b.x)>4?sign(p.x-b.x):p.dir
        sfx('charge',1.52*b.dig,.8);next('lock')
      }
      break
    }
    case 'lock':
      shake=max(shake,1.5+2.5*b.t*b.dig/dig.lock)
      if(b.t*b.dig>=dig.lock){
        sfx('dash',.8);sfx('boom',1.2,.7);shake=10
        burst(b.lx,arenaY-20,dust,95);next('burst')
      }
      break
    case 'burst': {
      const f=min(1,b.t*b.dig/dig.burst),h=f*burstTop,[x,y]=beak(h)
      b.x=x
      if(h<=beakCap&&abs(p.x-x)<beakReach&&y>p.y-130&&y<p.y+8)peck()
      if(f>=1){
        b.sx=x;b.sy=y;b.tx=clamp(b.lx+b.k*260,cam+150,cam+1130)
        if(b.finale&&!b.death){sfx('crow',.9);next('escape')}
        else next('land')
      }
      break
    }
    case 'land': {
      const f=min(1,b.t*b.dig/dig.land)
      b.x=b.sx+(b.tx-b.sx)*f
      if(f>=1){
        b.x=b.tx;b.y=arenaY;shake=9;sfx('heavy',.69)
        burst(b.x,arenaY-16,yellow,90)
        if(b.death){
          // No kill was earned. Stay landed while the hero's hit reaction finishes.
          next('fallen')
          break
        }
        // The needle volley still opens the second phase, then the usual loop resumes at stalk.
        face();b.lane=clamp(p.x,cam+62,cam+1218)
        next('needles')
      }
      break
    }
    case 'fallen':
      // Hold the scene after the landing: the hero's hit stun and knockback land first, then the
      // loss modal appears. The boss stays at 1 HP and no win is sent.
      if(b.death&&mode==='dying'&&p.stun<=0&&p.ground){
        b.deathWait+=real
        if(b.deathWait>=.55){mode='lost';syncSound()}
      }
      break
    case 'escape':
      // All counter damage and this frame's poison/fall damage have resolved.
      // Mark before issuing rewards; repeated ticks cannot pay or report twice.
      if(b.t>=dig.escape&&b.finale&&!b.death&&!b.killSettled&&mode==='play'&&p.hp>0){
        b.killSettled=true
        const reward=b.killReward;b.killReward=null
        reward?.();defeated()
        mode='won';syncSound();if(!practice)send('win',kills,p.hp)
      }
      break
    case 'needles': {
      const tip=needleTip(b.t)
      for(const x of needles()){
        if(abs(x-p.x)<52&&tip>=p.y-128&&tip-176<p.y)damage(Difficulty.hit(14),sign(p.x-x),false,b,'ranged')
      }
      if(b.t>2.13)next('stalk')
      break
    }
    case 'charge':
      if(b.t>1.36){next('beam');shake=6}
      break
    case 'beam':
      if((p.x-b.x)*b.dir>40&&p.y>arenaY-142)damage(Difficulty.hit(21),b.dir,false,b,'ranged')
      if(b.t>.48)next('recover')
      break
    case 'recover':
      if(b.t>1.12){
        b.dir=b.x<cam+640?1:-1;next('fly')
      }
      break
  }
}

function pecking(t){return t>=.55&&t<.73||t>=.97&&t<1.15}
function waves(){
  return (boss.rage?[1,2.42]:[1]).filter(t=>boss.t>=t).map(t=>(boss.t-t)*818)
}
function needles(){
  return Array.from({length:13},(_,i)=>boss.lane+(i-6)*210).filter(x=>x>=cam&&x<=cam+1280)
}
function needleTip(t){return min(arenaY+16,(t-1.18)*1120+100)}
function bossStatus(){
  if(boss.kind==='rabbit')return rabbitStatus()
  const b=boss
  move(470,19)
  ribbon(0,0,674,79,ink,white)
  ribbon(13,6,115,32,b.rage?red:yellow,null)
  text(b.rage?'BOSS 2/2':'BOSS 1/2',70,22,18,ink)
  text('抖动的凶鸡',221,22,25)
  text(b.hp+' / '+b.max,586,23,20)
  if(b.rage){
    text('暴走 · 破甲',369,22,20,'#ff7996')
    if(mode==='play'&&b.hp>0&&b.hp<b.max)text('回血中',465,22,20,mint)
  }else text('第一形态',402,22,20,yellow)
  rect(24,46,621,18,'#52334a')
  rect(24,46,621*b.hp/b.max,18,b.rage?'#ff3454':'#ff943d')
  rect(24,46,621*b.hp/b.max,5,'#ffffff69')
  for(let i=1;i<10;i++)rect(24+62.1*i,46,2,18,ink)
  end()
  const hint={
    intro:'空中无敌，等它落地！',fly:'空中无敌  ·  躲开巧克力炸弹',
    aim:'俯冲锁定  ·  离开红圈',dive:'俯冲！',rest:'落地了  ·  趁现在反击！',
    stalk:'小心追击！',peck:'小鸡啄米  ·  连啄两下，跳起或绕后',
    kick:'鸡爪飞踹  ·  起跳躲开',sweep:b.rage?'双重甩发  ·  连躲两道发刃':'中分大回旋  ·  跳过发刃',
    needles:'天降发针  ·  走到红线之间',
    charge:'激光蓄力  ·  跳起或绕后',beam:'灼热激光！',recover:'力竭  ·  反击！',
    burrow:b.finale?'最后的反扑  ·  它钻进地里了':'钻进地里了  ·  地下无敌',
    tunnel:'地底有动静  ·  别站着不动',lock:'我们的羁绊在背后  ·  离开红圈或跳起',
    burst:'我们的羁绊在背后！',
    land:b.death?'致命一击！它也落到了地面':'暴走落地  ·  准备躲发针',
    fallen:'凶鸡只剩 1 点生命，战斗结束',
    escape:b.hp?'凶鸡带着 1 点生命逃跑了':'击败抖动的凶鸡！它落荒而逃'
  }
  const safe=['rest','recover','escape','fallen'].includes(b.phase)
  text(hint[b.phase],806,123,23,safe?mint:yellow,6)
  if(b.cut<.95){
    const offset=1-min(1,b.cut*9,(.95-b.cut)*9)
    move(640-1280*offset*offset,235,-.045)
    poly([-568,-68,584,-89,537,72,-603,49],ink,white,7)
    c.clip()
    for(let j=0;j<28;j++){
      const y=j*6-85
      poly([-600,y,-70+sin(j*9+clock*14)*210,y+9,-600,y+18],j%2?red:'#8c1448')
    }
    c.drawImage(art.fury,1408,53,247,179,-427,-244,523,378)
    text('看！得！见！了！',307,-14,47,yellow,9,417)
    text('满血暴走  攻速↑ 移速↑ 防御↓ 持续回血',307,38,20,white,5,417)
    end()
  }
}
function targetRing(x,r,f,y=arenaY){
  oval(x,y-2,r,16,'#ff184b60',ink,6)
  oval(x,y-2,r,16,null,'#ff365c',4)
  oval(x,y-2,r*(1-f),16*(1-f),null,white,3)
  for(const i of [-1,1])line([x+i*r,y-6,x+i*r,y-31],red,5)
}
// Body anchors keep the feet planted as the beak, leg and hair extend.
const roosterFrames=[
  [0,0,435,434,213,222],[452,0,430,434,654,222],
  [877,0,448,434,1095,222],[1333,0,441,434,1540,416],
  [0,460,432,411,198,855],[436,475,443,395,701,824],
  [884,463,437,396,1137,831],[1323,469,451,394,1553,823]
]
function bossFrame(i,x,y,size,dir,turn=0){
  const [u,v,w,h,ax,ay]=roosterFrames[i]
  const s=size/444
  move(x,y,turn,-dir*s,s)
  c.drawImage(boss.rage?art.fury:art.fringe,u,v,w,h,u-ax,v-ay,w,h)
  end()
}
function hairStrike(b){
  const t=b.t
  if(b.phase==='peck'||b.phase==='kick'){
    const kick=b.phase==='kick',wind=kick?.74:.55
    const reach=kick?min(554,(b.dir===1?cam+1280-b.x:b.x-cam)):178
    move(b.x,arenaY-5,0,b.dir,1)
    if(t<wind){
      poly([0,0,reach,0,reach-24,-18,0,-18],'#ff334b77',red,2)
      rect(0,-11,reach*t/wind,5,yellow)
      for(let i=31;i<reach-9;i+=64)chevron(i,-18,yellow,.65)
      text('!',42,-234,39,yellow,6)
    }else if(kick&&t<1.12){
      for(let j=0;j<6;j++){
        const y=-52-j*20
        line([-140-65*cos(clock*24+j),y,28,y],j%2?white:yellow,4)
      }
    }
    end()
  }
  if(b.phase==='sweep'){
    const countdown=t<1?1-t:b.rage&&t<2.42?2.42-t:0
    if(countdown>0&&countdown<=1){
      targetRing(b.x,156,1-countdown)
      for(const side of [-1,1])chevron(b.x+side*150,arenaY-37,yellow,side)
    }
    for(const reach of waves()){
      for(const side of [-1,1]){
        move(b.x+reach*side,arenaY,0,side,1)
        const accent=b.rage?'#ff3b56':'#af87ff'
        poly([-121,-12,-24,-24,-62,-47,4,-33,-23,-92,35,-51,39,-15,-2,0],ink,white,3)
        poly([-98,-9,7,-19,-19,-32,23,-25,-2,-67,32,-37,29,-14],accent)
        star(28,-9,14,5,yellow)
        end()
      }
    }
  }
  if(b.phase==='needles'){
    for(const x of needles()){
      if(t<1.18){
        rect(x-52,151,104,arenaY-151,'#ed143943')
        c.setLineDash([14,9]);line([x,155,x,arenaY],red,4);c.setLineDash([])
        targetRing(x,52,t/1.18)
        move(x,172,PI/2);chevron(0,0,yellow);end()
      }else{
        move(x,needleTip(t))
        poly([0,0,-21,-103,-3,-80,-22,-184,6,-143,24,-156,16,-36],ink,white,3)
        poly([0,-12,-10,-75,7,-56,-11,-151,15,-105],'#ff2849')
        if(needleTip(t)>=arenaY)star(0,-13,31,6,yellow,ink)
        end()
      }
    }
  }
}
function drawBoss(){
  const b=boss,phase=b.phase
  const tremble=b.rage?sin(clock*93)*5:0
  const x=b.x+tremble,air=airborne()
  const y=b.y-(air&&phase!=='intro'?83:110)+(air?sin(clock*7)*6:0)
  const laser=phase==='charge'||phase==='beam'
  if(phase==='intro'){
    move(cam+640,283,-.055)
    ribbon(-307,-53,608,106,ink,white)
    text('首领出没',-166,-2,34,yellow)
    text('抖动的凶鸡',89,-2,45,white)
    if(!started)text(touch?'按方向键开战':'按 A 或 D 开战',0,86,23,white,6)
    end()
  }
  if(phase==='aim'||phase==='dive'){
    const k=phase==='aim'?min(1,b.t*b.rate/.82):1
    const target=b.tx
    poly([b.sx,228,target-impactRadius,arenaY,target+impactRadius,arenaY],'#ff20553d')
    c.setLineDash([12,10]);line([b.sx,228,target,arenaY],red,4);c.setLineDash([])
    targetRing(target,impactRadius,k)
    text('!',target,arenaY-65,57,yellow,7)
  }
  for(const egg of b.bombs){
    const f=egg.age
    const ex=egg.from+(egg.x-egg.from)*f
    const ey=egg.y+(arenaY-egg.y-15)*f*f-36*sin(PI*f)
    targetRing(egg.x,blastRadius,f)
    move(ex,ey,.3*sin(8*f))
    c.drawImage(art.boss,1024,512,512,512,-42,-42,84,84)
    end()
    if(f>.58)text('!',egg.x,arenaY-48,32,yellow,5)
  }
  if(digging.includes(phase))return drawDig(b)
  oval(b.x,arenaY,air?52:91,10,'#28102b70')
  hairStrike(b)
  c.save()
  if(b.rage){
    c.shadowBlur=19;c.shadowColor='#ff2348'
    for(const side of [-1,1]){
      move(x+side*100,y,.16*side,side,1)
      line([0,-55,19,-36,4,-23,25,-5],ink,9)
      line([0,-55,19,-36,4,-23,25,-5],yellow,4);end()
    }
  }
  if(b.flash>0)c.filter='brightness(2)'
  const jab=phase==='peck'&&pecking(b.t)
  const kick=phase==='kick'&&b.t>=.74&&b.t<1.28
  const sweep=phase==='sweep'&&waves().some(d=>d<400)
  let pose=3
  if(phase==='fly')pose=Math.floor(clock*9*b.rate)%2
  if(phase==='dive'||phase==='aim')pose=2
  if(laser)pose=4
  if(jab)pose=5
  if(kick)pose=6
  if(sweep)pose=7
  const angle=phase==='stalk'?.08*sin(clock*21):phase==='peck'&&!jab?-.11*b.dir:0
  const foot=pose<3?y:b.y-(phase==='stalk'?abs(sin(clock*14))*12:0)
  bossFrame(pose,x,foot,kick||jab?304:sweep?338:272,b.dir,angle+tremble*.009+JunmanImpact.tilt(b))
  end()
  if(phase==='rest'){
    for(let i=0;i<3;i++){
      const a=clock*5+i*2*PI/3
      star(x+cos(a)*55,y-127+12*sin(a),14,5,yellow,ink,2)
    }
  }
  if(laser){
    const beam=phase==='beam',f=beam?1:min(1,b.t/1.36)
    const mouth=x+b.dir*39,level=arenaY-122,edge=b.dir>0?cam+1280:cam
    move(mouth,level)
    const ray=[0,0,edge-mouth,0]
    c.shadowBlur=20;c.shadowColor='#ff193e'
    if(beam){
      line(ray,'#fe1049',48);line(ray,'#ff9e2b',35);line(ray,white,19+sin(clock*50)*4)
    }else{
      c.setLineDash([19,8]);line(ray,red,4);c.setLineDash([])
      line(ray,'#ffc955a8',f*14)
    }
    star(0,0,11+29*f,10,'#ff732b',yellow,3)
    oval(0,0,8+f*15,8+f*15,yellow)
    oval(0,0,5+f*11,5+f*11,white)
    if(!beam)for(let i=0;i<9;i++){
      const a=i*2.4+clock*2,r=115-((clock*2+i*.25)%1)*84
      star(r*cos(a),r*sin(a),8,4,yellow,red,1)
    }
    end()
  }
}
// Draws only the part above the floor, so the boss sinks into and rises out of the road.
function aboveGround(draw){
  c.save();c.beginPath();c.rect(cam-200,-600,1680,arenaY+604);c.clip()
  draw()
  c.restore()
}
function crack(x){
  oval(x,arenaY+3,46,9,'#1a0c1ccc')
  line([x-58,arenaY+4,x-36,arenaY-5,x-18,arenaY+6,x+4,arenaY-4,x+24,arenaY+7,x+44,arenaY-3,x+62,arenaY+4],ink,5)
  for(const i of [-1,1])line([x+i*30,arenaY,x+i*48,arenaY+14],ink,4)
}
function mound(x,moving){
  const swell=moving?sin(clock*38)*3:0
  oval(x,arenaY+3,76,11,'#28102b70')
  c.beginPath();c.ellipse(x,arenaY+2,64,32+swell,0,PI,2*PI);c.closePath();paint('#8a5a3c',ink,4)
  c.beginPath();c.ellipse(x-10,arenaY-6,38,15+swell/2,0,PI,2*PI);c.closePath();paint('#a87250')
  // The comb peeking out shows where the boss is under the road.
  poly([x-16,arenaY-28-swell,x-10,arenaY-52-swell,x-1,arenaY-36-swell,x+7,arenaY-58-swell,x+13,arenaY-37-swell,x+22,arenaY-48-swell,x+20,arenaY-26-swell],red,ink,3)
  for(let i=0;i<6;i++){
    const lift=moving?abs(sin(clock*11+i*1.9))*(26+i*5):0
    const rx=x+(i-2.5)*21+(moving?sin(clock*7+i)*6:0),ry=arenaY-6-lift
    poly([rx-7,ry,rx-3,ry-9,rx+6,ry-7,rx+8,ry+1,rx,ry+5],i%2?'#6d4a37':'#b78d63',ink,2)
  }
}
function drawDig(b){
  const phase=b.phase,f=min(1,b.t*b.dig/(dig[phase]||1))
  const angle=Math.atan2(-butt,b.k*behind)
  const from=(x,y)=>[x-cos(angle)*beakTip,y-sin(angle)*beakTip]
  if(b.cracked&&['burrow','tunnel','lock'].includes(phase))crack(b.hole)
  if(phase==='burrow'){
    const [y,turn]=burrowPose(f,b.dir)
    oval(b.hole,arenaY,40+30*f,8,'#28102b70')
    aboveGround(()=>bossFrame(2,b.hole,y,272,b.dir,turn))
  }
  if(phase==='tunnel'||phase==='lock')mound(b.x,phase==='tunnel')
  if(phase==='lock'){
    const [cx]=beak(beakCap/2),[sx,sy]=beak(beakCap),[ex,ey]=beak(burstTop)
    poly([b.lx-b.k*beakReach,arenaY,b.lx+b.k*beakReach,arenaY,sx+b.k*beakReach,sy,sx-b.k*beakReach,sy],'#ff20554a')
    c.setLineDash([12,10]);line([b.lx,arenaY,ex,ey],red,4);c.setLineDash([])
    chevron(ex,ey,yellow,b.k)
    targetRing(cx,digRadius,f)
    text('!',cx,arenaY-150,57,yellow,7)
  }
  if(phase==='burst'){
    const [bx,by]=beak(f*burstTop),[ax,ay]=from(bx,by)
    crack(b.lx)
    for(let i=1;i<5;i++){
      const [lx,ly]=beak(max(0,f*burstTop-i*34))
      star(lx,ly,24-i*4,6,i%2?dust:white,ink,2)
    }
    aboveGround(()=>bossFrame(2,ax,ay,272,b.k,beakTurn(angle,b.k)))
  }
  if(phase==='land'){
    const [ax,ay]=from(b.sx,b.sy)
    const x=ax+(b.tx-ax)*f,y=ay+(arenaY-110-ay)*f*f-70*sin(PI*f)
    oval(x,arenaY,52+39*f,10,'#28102b70')
    bossFrame(2,x,y,272,b.k,beakTurn(angle,b.k)*(1-f))
  }
  if(phase==='escape'){
    // A smooth arc: slide forward out of the ground, then curve up and off the top of the screen.
    const t=b.t/dig.escape,n=Math.hypot(behind,butt)
    const bx=b.sx+b.k*behind/n*240*t
    const by=b.sy-butt/n*240*t-460*t*t
    const [ax,ay]=from(bx,by)
    for(let i=1;i<4;i++)star(ax-b.k*i*38,ay+i*52,20-i*4,5,yellow,ink,2)
    bossFrame(2,ax,ay,272,b.k,beakTurn(angle,b.k)+b.k*t*3)
  }
}
