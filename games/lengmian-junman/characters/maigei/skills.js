const {punch:thrust,kick:draw,step:dash}=definition
const slash={name:definition.labels.field,...definition.ultimate}
// 麦给专属卡池。每组按普通、黄金、棱彩各五张排列，数字为通关解锁关数。
const swordCards={
  '普攻':[
    ['open',3,'先声夺人','普攻第一剑伤害提高 12%。'],
    ['longJ',1,'一寸长','三段普攻的攻击距离增加 18。'],
    ['chain',1,'慢慢来','衔接下一剑的时间延长 0.35 秒。'],
    ['second',1,'双保险','普攻第二剑伤害提高 12%。'],
    ['hop',1,'踏前一步','普攻前两剑各多向前踏 12 距离。'],
    ['closeJ',2,'贴身护卫','距离不超过 95 时，普攻伤害提高 10%。'],
    ['finish',1,'收剑入鞘','第三剑伤害提高 15%。'],
    ['highJ',2,'登高一剑','空中普攻距离增加 30，伤害提高 12%。'],
    ['jReach',1,'长袖善舞','第三剑攻击距离增加 44。'],
    ['jStep',1,'剑尖点地','第三剑命中返还一闪 0.22 秒冷却。'],
    ['swiftJ',5,'急板三拍','普攻前两剑的动作时间缩短 12%。'],
    ['backJ',4,'背后有眼','第三剑同时斩中身后 128 范围内的敌人。'],
    ['lastJ',4,'最后通牒','对生命低于 30% 的目标，普攻伤害提高 18%。'],
    ['jKill',4,'见好就收','第三剑击败敌人回复 4 点生命，每剑限一次。'],
    ['jElite',2,'以小博大','第三剑对精英和首领的伤害提高 22%。']
  ],
  '剑心':[
    ['edge',1,'开刃','剑心额外伤害从 6 提至 8。'],
    ['edgeJ',1,'剑气外放','带剑心的普攻距离增加 32。'],
    ['edgeU',1,'针尖麦芒','带剑心的第一刺伤害提高 16%。'],
    ['edgeI',2,'月晕','带剑心的拔刀斩半径增加 28。'],
    ['edgeFoot',1,'轻装','持有剑心时地面移动速度提高 8%。'],
    ['edgeBack',3,'以战养战','消耗剑心返还一闪 0.32 秒冷却。'],
    ['edgeCast',1,'心无旁骛','持有剑心时，拔刀斩蓄满时间缩短 16%。'],
    ['edgeCut',1,'心斩','带剑心的拔刀斩伤害提高 12%。'],
    ['edgeSpear',1,'心无杂念','带剑心起手的连刺全程距离增加 42。'],
    ['edgeBoss',1,'直面强敌','带剑心的一击对精英和首领多造成 4 点伤害。'],
    ['edgeStart',3,'枕戈待旦','每波开始时自动获得剑心。'],
    ['edgeHeal',1,'护心镜','消耗剑心回复 3 点生命，每次消耗限一次。'],
    ['edgeTide',1,'心如止水','持有剑心时，受到的伤害降低 15%。'],
    ['edgeCdr',1,'双向磨刀','消耗剑心时，连刺和拔刀斩各返还 0.35 秒冷却。'],
    ['edgeDragon',2,'龙眼','带剑心的大招伤害提高 12%。']
  ],
  '连刺':[
    ['uReach',1,'探路','连刺攻击距离增加 24。'],
    ['uOpener',1,'先手针','第一刺多造成 2 点伤害。'],
    ['uFast',1,'快递加急','连刺每两刺之间的间隔缩短 0.012 秒。'],
    ['uCdr',1,'紧凑阵形','连刺冷却缩短 0.2 秒。'],
    ['uFoot',2,'进击步法','连刺全程额外前进 36 距离。'],
    ['uEnd',1,'一锤定音','末刺伤害提高 25%。'],
    ['uClose',1,'短兵相接','距离不超过 100 时，连刺伤害提高 12%。'],
    ['uGuard',2,'迎刃而上','连刺动作期间受到的伤害降低 25%。'],
    ['uI',2,'针线活','末刺命中返还拔刀斩 0.42 秒冷却。'],
    ['uElite',2,'专破硬壳','连刺对精英和首领的伤害提高 12%。'],
    ['uFan',2,'回马枪','末刺也会刺中身后 150 范围的敌人。'],
    ['uFar',4,'隔桌取菜','距离超过 138 时，连刺伤害提高 22%。'],
    ['uCount',2,'第五封信','末刺前多刺一次，额外一刺伤害为 6。'],
    ['uMark',4,'只此一家','前三刺全中同一个敌人时，末刺对它多造成 8 点伤害。'],
    ['uHeal',2,'针灸','末刺击败敌人回复 5 点生命，每轮限一次。']
  ],
  '拔刀斩':[
    ['iReach',1,'月满西楼','拔刀斩半径增加 22。'],
    ['iQuick',1,'当机立断','蓄力不足一半时，拔刀斩伤害提高 12%。'],
    ['iCast',1,'削短刀鞘','拔刀斩蓄满时间缩短 10%。'],
    ['iCdr',1,'收刀有方','拔刀斩冷却缩短 0.25 秒。'],
    ['iStart',1,'起手生风','拔刀斩起手自带 8% 蓄力。'],
    ['iGuard',3,'沉肩','蓄力期间受到的伤害降低 25%。'],
    ['iFull',2,'月盈','满蓄力拔刀斩伤害提高 12%。'],
    ['iWalk',1,'步月','蓄力时可用方向键以 90 的速度移动。'],
    ['iRing',2,'外环锋刃','距离超过 160 时，拔刀斩伤害提高 18%。'],
    ['iMiss',1,'空山回响','拔刀斩落空返还 1.2 秒冷却。'],
    ['iBrace',4,'定海针','蓄力时第一次普通受击保留蓄力，仍会损失生命。'],
    ['iBack',5,'回身月','拔刀斩对背后的敌人伤害提高 24%。'],
    ['iGroup',4,'团圆饭','拔刀斩同时命中至少两人时返还 1 秒冷却。'],
    ['iWide',3,'大圆满','满蓄力时，拔刀斩半径额外增加 62。'],
    ['iFinish',4,'残月','拔刀斩对生命低于 35% 的目标伤害提高 22%。']
  ],
  '一闪':[
    ['oReach',2,'远行','一闪突进距离增加 38。'],
    ['oWind',1,'先拔为快','一闪起势缩短 0.045 秒。'],
    ['oCdr',1,'脚步轻快','一闪每段恢复时间缩短 0.2 秒。'],
    ['oEdge',1,'刃尖','一闪的剑尖判定向前延长 24。'],
    ['oDmg',1,'破风','一闪伤害提高 10%。'],
    ['oArmor',3,'架刀格挡','一闪拔刀架势期间受到的伤害降低 35%。'],
    ['oSafe',2,'过隙','一闪突进后的闪避保护延长 0.09 秒。'],
    ['oLast',3,'孤注一掷','用掉最后一段一闪时，该段伤害提高 20%。'],
    ['oElite',1,'越过高墙','一闪对精英和首领的伤害提高 18%。'],
    ['oU',1,'递剑','一闪命中返还连刺 0.4 秒冷却。'],
    ['oGroup',4,'一线穿珠','一闪命中至少两人时返还 0.85 秒恢复时间。'],
    ['oKill',2,'脱身','一闪击败敌人返还 1 秒恢复时间，每闪限一次。'],
    ['oDouble',5,'二度闪光','两秒内第二次一闪伤害提高 25%。'],
    ['oFast',3,'瞬步','一闪突进耗时缩短 28%，距离不变。'],
    ['oHeal',1,'穿针引线','一闪命中两个不同目标时，回复 4 点生命。']
  ],
  [slash.name]:[
    ['kReach',3,'龙须','大招向前延长 38 距离。'],
    ['kNear',1,'龙爪','落点前方 135 范围内，大招伤害提高 8%。'],
    ['kFar',1,'龙尾','距离超过 215 时，大招伤害提高 10%。'],
    ['kJump',1,'跃龙门','起跳时向前最多多跃进 45 距离。'],
    ['kTime',1,'余辉','大招的攻防增益延长 0.4 秒。'],
    ['kDrill',3,'青鳞连刺','大招增益期间，连刺的攻击距离增加 56。'],
    ['kDraw',1,'月下拔刀','大招增益期间，拔刀斩的蓄满时间缩短 25%。'],
    ['kJab',3,'斩浪','大招增益期间，普攻距离增加 42。'],
    ['kStep',1,'腾云','大招落地后返还一闪 0.75 秒恢复时间。'],
    ['kElite',2,'逆鳞','大招对精英和首领伤害提高 12%。'],
    ['kHeart',4,'点睛','大招落地后获得剑心。'],
    ['kBack',5,'神龙摆尾','大招也会扫中身后 126 范围内的敌人，后方只受四成伤害。'],
    ['kArmor',1,'龙鳞甲','大招增益期间，受到的伤害再降低 18%。'],
    ['kCycle',5,'风云再起','大招命中后，连刺和拔刀斩各返还 1 秒冷却。'],
    ['kHeal',4,'甘霖','大招命中后每名敌人回复 3 点生命，最多回复 9 点。']
  ],
  '连招':[
    ['uiTime',1,'从容收刀','末刺接拔刀斩的衔接窗口延长 0.5 秒。'],
    ['ioTime',2,'转腕','蓄力转穿身斩时，一闪起势缩短 0.05 秒。'],
    ['ouTime',1,'回眸','一闪接回身追刺的窗口延长 0.5 秒。'],
    ['uiReach',1,'圆桌','末刺接拔刀斩时，拔刀半径增加 26。'],
    ['ouReach',2,'回首望月','一闪接回身追刺时，连刺距离增加 34。'],
    ['uiPower',1,'借势','末刺接拔刀斩时，起手蓄力从 35% 提到 55%。'],
    ['ioReach',2,'一线天','穿身斩突进距离增加 58。'],
    ['ouFast',1,'身后留锋','回身追刺的刺击间隔缩短 18%。'],
    ['jiCast',1,'三合一','普攻第三剑命中后 1.5 秒内拔刀，起手自带 25% 蓄力。'],
    ['ioPower',2,'穿心','满蓄力穿身斩伤害提高 16%。'],
    ['uiCdr',5,'首尾相连','末刺接拔刀斩并命中时，连刺冷却缩短 0.8 秒。'],
    ['ioHeart',3,'穿云','穿身斩命中时返还拔刀斩 0.9 秒冷却。'],
    ['ouEnd',4,'雁回','回身追刺末刺多造成 7 点伤害。'],
    ['ojEnd',3,'闪后收尾','一闪命中后 1.2 秒内接普攻，直接打出第三剑。'],
    ['ikPower',3,'满月升龙','满蓄拔刀斩命中后 2 秒内开大，大招伤害提高 16%。']
  ]
}
const rarities=['普通','黄金','棱彩']

// 试装只保留在本关的实例中，正式冒险不写入额外强化。
const selectedCards=new Set()
const has=id=>knight&&selectedCards.has(id)
const sword={boost:0,maxBoost:5,ui:0,ou:0,ji:0,oj:0,ik:0,double:0,turn:1}
function clearLinks(){
  anger=null
  for(const key of swordTimers)if(key!=='boost')sword[key]=0
  if(has('edgeStart'))chargedSword=true
}
const swordTimers=['boost','ui','ou','ji','oj','ik','double']
function reduceCD(slot,seconds){
  p.cd[slot]=Math.max(0,p.cd[slot]-seconds)
}
function restore(n){
  const amount=Math.min(n,p.maxHp-p.hp)
  if(amount>0){
    p.hp+=amount
    pop(me.x,world.floor-me.z-173,'+'+amount,mint)
  }
}
function swordDamage(a,e){
  const d=(e.x-me.x)*a.dir,dist=Math.abs(d),low=e.hp/(e===world.boss?world.bossHp(e):e.max)
  let bonus=0,flat=0
  if(a.swordBonus){
    if(has('edgeBoss')&&e.elite)flat+=4
    if(has('edgeU')&&a.type==='thrust'&&a.index===1)bonus+=.16
    if(has('edgeCut')&&a.type==='draw')bonus+=.12
    if(has('edgeDragon')&&a.type==='dragon')bonus+=.12
  }
  if(a.type==='jab'){
    if(has('open')&&combo===0)bonus+=.12
    if(has('second')&&combo===1)bonus+=.12
    if(has('closeJ')&&dist<=95)bonus+=.1
    if(has('highJ')&&a.air)bonus+=.12
    if(has('lastJ')&&low<.3)bonus+=.18
    if(combo===2){
      if(has('finish'))bonus+=.15
      if(has('jElite')&&e.elite)bonus+=.22
    }
  }else if(a.type==='thrust'){
    if(has('uOpener')&&a.index===1)flat+=2
    if(has('uClose')&&dist<=100)bonus+=.12
    if(has('uElite')&&e.elite)bonus+=.12
    if(has('uFar')&&dist>138)bonus+=.22
    if(a.index===a.count){
      if(has('uEnd'))bonus+=.25
      if(has('uMark')&&a.marks.get(e)===3)flat+=8
      if(has('ouEnd')&&a.follow)flat+=7
    }
  }else if(a.type==='draw'){
    if(has('iQuick')&&a.power<.5)bonus+=.12
    if(has('iFull')&&a.power===1)bonus+=.12
    if(has('iRing')&&dist>160)bonus+=.18
    if(has('iBack')&&d<0)bonus+=.24
    if(has('iFinish')&&low<.35)bonus+=.22
  }else if(a.type==='flash'){
    if(has('oDmg'))bonus+=.1
    if(has('oLast')&&!steps)bonus+=.2
    if(has('oElite')&&e.elite)bonus+=.18
    if(has('oDouble')&&a.double)bonus+=.25
    if(has('ioPower')&&a.power===1)bonus+=.16
  }else if(a.type==='dragon'){
    if(d<0)return a.base*.4
    if(has('kNear')&&dist<=135)bonus+=.08
    if(has('kFar')&&dist>215)bonus+=.1
    if(has('kElite')&&e.elite)bonus+=.12
    if(has('ikPower')&&a.linked)bonus+=.16
  }
  return (a.base+flat)*(1+bonus)*(sword.boost&&a.type!=='dragon'?1+slash.boost:1)
}
function swordHit(a,e){
  const first=a.attack.hit.size===1
  if(first&&a.swordBonus){
    chargedSword=false
    if(has('edgeBack'))reduceCD('step',.32)
    if(has('edgeHeal'))restore(3)
    if(has('edgeCdr')){reduceCD('punch',.35);reduceCD('kick',.35)}
  }
  if(a.type==='jab'&&combo===2){
    sword.ji=1.5
    if(first&&has('jStep'))reduceCD('step',.22)
    if(!e.hp&&has('jKill')&&!a.healed){a.healed=true;restore(4)}
  }
  if(a.type==='thrust'){
    if(first)restore(thrust.heal)
    if(a.index<=3)a.marks.set(e,(a.marks.get(e)||0)+1)
    if(a.index===a.count){
      sword.ui=1.05+(has('uiTime') ? .5:0)
      if(first&&has('uI'))reduceCD('kick',.42)
      if(!e.hp&&has('uHeal')&&!a.healed){a.healed=true;restore(5)}
    }
  }
  if(a.type==='draw'&&first){
    if(a.power===1)sword.ik=2
    if(has('uiCdr')&&a.follow)reduceCD('punch',.8)
  }
  if(a.type==='flash'){
    if(first){
      sword.oj=1.2
      if(has('oU'))reduceCD('punch',.4)
      if(has('ioHeart')&&a.power!==null)reduceCD('kick',.9)
    }
    if(a.attack.hit.size===2){
      if(has('oGroup'))reduceCD('step',.85)
      if(has('oHeal'))restore(4)
    }
    if(!e.hp&&has('oKill')&&!a.refund){a.refund=true;reduceCD('step',1)}
  }
}
function defendSword(damage){
  // Apply the temporary defense separately from card reductions and round just once.
  if(sword.boost)damage*=1-slash.boost
  let resist=0
  if(has('edgeTide')&&chargedSword)resist+=.15
  if(has('kArmor')&&sword.boost)resist+=.18
  if(has('uGuard')&&move?.type==='thrust')resist+=.25
  if(has('iGuard')&&charge)resist+=.25
  if(has('oArmor')&&move?.type==='flash'&&move.t<move.wind)resist+=.35
  return Math.max(1,Math.round(damage*(1-resist)))
}
function blade(a,damage){
  a.swordBonus=chargedSword&&a.type!=='flash'
  a.base=damage+(a.swordBonus?(has('edge')?8:dash.edge):0)
  a.attack=attack(a.base)
  a.heavy=damage>=22
}
function swordMove(type,life,reach,damage,data={}){
  chain=0
  me.dx=0
  move={type,dir:me.dir,t:0,life,reach,...data}
  if(damage)blade(move,damage)
}
function beginThrust(){
  if(p.cd.punch||charge)return
  const follow=sword.ou>0
  if(follow)me.dir=sword.turn
  else if(axis())me.dir=axis()
  sword.ou=0
  const count=thrust.hits+(has('uCount')?1:0)
  const spacing=(thrust.spacing-(has('uFast') ? .012:0))*(follow&&has('ouFast') ? .82:1)
  const reach=thrust.reach+(has('uReach')?24:0)+(chargedSword&&has('edgeSpear')?42:0)+
    (sword.boost&&has('kDrill')?56:0)+(follow&&has('ouReach')?34:0)
  p.cd.punch=Combat.cooldown(p).punch*(has('uCdr')?2.6/2.8:1)
  swordMove('thrust',.217+(count-1)*spacing,reach,0,{marks:new Map(),follow,index:0,count,spacing})
  if(follow)pop(me.x,300,'回身追刺',mint)
}
function beginDraw(){
  if(p.cd.kick||charge)return
  if(axis())me.dir=axis()
  const follow=sword.ui>0
  const preload=follow?(has('uiPower') ? .55:.35):sword.ji&&has('jiCast') ? .25:0
  const duration=draw.duration*(has('iCast') ? .9:1)*(chargedSword&&has('edgeCast') ? .84:1)*
    (sword.boost&&has('kDraw') ? .75:1)
  charge={time:duration*(preload+(has('iStart') ? .08:0)),duration,follow}
  move=null
  sword.ui=sword.ji=0
  if(follow)pop(me.x,300,'借势拔刀',mint)
  sound(170,600,.22,'triangle')
}
function commitDraw(){
  const c=charge
  charge=null
  p.cd.kick=Combat.cooldown(p).kick*(has('iCdr')?3.55/3.8:1)
  return Math.min(1,c.time/c.duration)
}
function drawRadius(power,follow){
  return draw.reach+draw.extraReach*power+(has('iReach')?22:0)+(chargedSword&&has('edgeI')?28:0)+
    (power===1&&has('iWide')?62:0)+(follow&&has('uiReach')?26:0)
}
function releaseDraw(){
  const follow=charge.follow,power=commitDraw()
  const radius=drawRadius(power,follow)
  swordMove('draw',.345,radius,Math.round(draw.damage+draw.chargeBonus*power),{power,follow})
}
function flashCooldown(){
  return Combat.cooldown(p).step*(knight&&has('oCdr')?3/3.2:1)
}
function beginFlash(){
  if(!steps)return
  if(axis())me.dir=axis()
  const power=charge?commitDraw():null
  const linked=power!==null
  sword.ou=0
  steps--
  if(!p.cd.step)p.cd.step=flashCooldown()
  const wind=dash.wind-(has('oWind') ? .045:0)-(linked&&has('ioTime') ? .05:0)
  const travel=has('oFast') ? .115:dash.travel
  const range=dash.range+(has('oReach')?38:0)+(linked&&has('ioReach')?58:0)
  swordMove('flash',wind+travel+.108,dash.reach+(has('oEdge')?24:0),linked?Math.round(25+26*power):dash.damage,
    {wind,travel,range,power,from:me.x,double:sword.double>0})
  if(linked)pop(me.x,300,'穿身斩',mint)
  sound(295,567,wind,'triangle')
}
function beginDragon(){
  if(axis())me.dir=axis()
  let distance=118+(has('kJump')?45:0)
  for(const e of world.foes){
    const delta=(e.x-me.x)*me.dir
    if(delta>=0)distance=Math.min(distance,Math.max(0,delta-92))
  }
  charge=null
  me.stun=me.vz=0
  me.immune=Math.max(me.immune,slash.impact+.03)
  swordMove('dragon',slash.end,slash.reach+(has('kReach')?38:0),slash.damage,
    {distance,fromZ:me.z,peak:Math.max(189,me.z+54),linked:sword.ik>0})
  burst(me.x,world.floor-me.z-40,mint,14)
  sound(151,1190,slash.peak,'triangle',.12)
}
function swordContact(a){
  for(const e of world.foes){
    const d=(e.x-me.x)*a.dir
    const extra=e===world.boss&&e.bar===2?92:e.elite?34:0
    if(a.type==='draw'){
      if(Math.hypot(d,e.z+e.h/2-me.z-82)>a.reach+extra)continue
    }else{
      const rear=a.type==='thrust'&&a.index===a.count&&has('uFan')?150:
        a.type==='dragon'?(has('kBack')?126:0):24
      if(d< -rear||d>a.reach+extra||me.z>e.z+e.h+12||e.z>me.z+(a.type==='dragon'?300:148))continue
    }
    hit(e,a)
    if(!move||!world.foes.length)break
  }
}
function updateDragon(a,dt){
  const t=a.t
  const progress=t=>clamp((t-slash.rise)/(slash.impact-slash.rise),0,1)
  me.x=clamp(me.x+(progress(t)-progress(t-dt))*a.distance*a.dir+me.dx*dt,world.left,world.right)
  me.dx*=Math.exp(-8*dt)
  if(t<slash.peak){
    const up=clamp((t-slash.rise)/(slash.peak-slash.rise),0,1)
    me.z=a.peak-(a.peak-a.fromZ)*(1-up)**2
  }else if(t<slash.impact){
    me.z=a.peak*(1-((t-slash.peak)/(slash.impact-slash.peak))**2)
  }else if(!a.landed){
    a.landed=true
    me.z=me.vz=me.jumps=0
    swordContact(a)
    const hits=a.attack.hit.size
    sword.maxBoost=slash.duration+(has('kTime') ? .4:0)
    sword.boost=sword.maxBoost
    if(has('kStep'))reduceCD('step',.75)
    if(has('kHeart'))chargedSword=true
    if(has('kCycle')&&hits){reduceCD('punch',1);reduceCD('kick',1)}
    if(has('kHeal'))restore(Math.min(3,hits)*3)
    const center=me.x+a.dir*a.reach/2
    burst(center,world.floor-20,mint,31)
    ripple(center,world.floor-34,gold,a.reach/2)
    quake(10)
    sound(218,32,.36,'sawtooth',.08)
  }
}
// One counter per hit. Keep the actual attacker even when a projectile arrives later.
function beginLasso(){
  const target=anger
  const {damage,duration,cooldown}=definition.lasso
  p.cd.lasso=cooldown
  anger=charge=null
  world.restrain(target,duration)
  const distance=target===world.boss&&world.boss.bar===2?166:100
  me.dir=sign(target.x-me.x)
  if(me.x+me.dir*distance<world.left+2||me.x+me.dir*distance>world.right-2)me.dir*=-1
  me.stun=me.dx=0
  me.immune=Math.max(me.immune,duration)
  target.dx=target.vz=0
  swordMove('lasso',duration,0,0,{target,from:target.x,height:target.z,to:me.x+me.dir*distance,
    base:damage,heavy:true,attack:attack(damage)})
  sound(210,740,.19,'triangle')
}
function updateLasso(a){
  const e=a.target
  if(a.t<definition.lasso.impact){
    const u=clamp((a.t-.1)/.23,0,1)
    e.x=a.to+(a.from-a.to)*(1-u)**2
    e.z=a.height*(1-u)
  }else if(!a.cracked){
    a.cracked=true
    hit(e,a)
    pop(e.x,world.floor-e.h-10,'啪！',gold)
    sound(1320,55,.09,'sawtooth',.1)
  }
}
function updateSword(a,dt){
  a.t+=dt
  if(a.type==='lasso'){lift(me,dt);updateLasso(a)}
  else if(a.type==='dragon')updateDragon(a,dt)
  else{
    lift(me,dt)
    if(a.type==='thrust'){
      if(a.index<a.count&&a.t>=.056+a.index*a.spacing){
        a.index++
        const last=a.index===a.count
        const gap=world.foes.some(e=>(e.x-me.x)*a.dir>=0&&(e.x-me.x)*a.dir<82)
        if(!gap)me.x=clamp(me.x+a.dir*(has('uFoot')?84:48)/a.count,world.left,world.right)
        blade(a,last?thrust.finish:a.index===4?6:thrust.damage)
        swordContact(a)
        const z=world.floor-me.z-73-[0,15,-14,7,0][a.index-1]
        effect('stab',me.x,z,last?gold:mint,.15,{dir:a.dir,reach:a.reach})
        sound(439+a.index*44,115,.09,'triangle')
      }
    }else if(a.type==='draw'&&!a.cut&&a.t>.08){
      a.cut=true
      swordContact(a)
      const n=a.attack.hit.size
      if(n>=2&&has('iGroup'))reduceCD('kick',1)
      if(!n&&has('iMiss'))reduceCD('kick',1.2)
      effect('circle',me.x,world.floor-me.z-82,a.power===1?gold:mint,.315,{radius:a.reach})
      sound(762,101,.23,'triangle',.1)
    }else if(a.type==='flash'&&a.t>=a.wind){
      if(!a.released){
        a.released=true
        a.from=me.x
        me.immune=Math.max(me.immune,a.travel+.11+(has('oSafe') ? .09:0))
        chargedSword=true
        sword.double=2
        sound(868,121,.17,'triangle')
      }
      if(!a.crossed){
        const u=clamp((a.t-a.wind)/a.travel,0,1)
        me.x=clamp(a.from+a.dir*a.range*u,world.left,world.right)
        swordContact(a)
        if(u===1){
          a.crossed=true
          if([...a.attack.hit].some(e=>(me.x-e.x)*a.dir>0)){
            sword.ou=1.18+(has('ouTime') ? .5:0)
            sword.turn=-a.dir
          }
        }
      }
    }
  }
  if(move===a&&a.t>=a.life)move=null
}
function swordAction(key){
  if(move?.type==='dragon'||move?.type==='lasso')return
  if(key==='lasso'&&anger&&world.foes.includes(anger)&&anger.hp>0)return beginLasso()
  if(key==='field'){
    if(!sword.boost&&Combat.ultimate(p))beginDragon()
    return
  }
  if(me.stun>0)return
  if(move&&move.type!=='jab'){
    const link=(key==='kick'&&move.type==='thrust'&&sword.ui)||
      (key==='punch'&&move.type==='flash'&&move.crossed&&sword.ou)
    if(!link)return
  }
  if(key==='step')beginFlash()
  else if(key==='punch')beginThrust()
  else if(key==='kick')beginDraw()
  else if(key==='jab'&&!move&&!charge)normal()
  else if(key==='jump'&&!charge&&me.jumps<2){
    me.jumps++
    me.vz=730
    burst(me.x,world.floor-me.z,cream,5)
    sound(234,534,.13)
  }
}


const cardGroups=Object.keys(swordCards)
let book=false,groupIndex=0,gradeIndex=0
function bookCards(){
  return swordCards[cardGroups[groupIndex]].slice(gradeIndex*5,gradeIndex*5+5)
}
function toggleBook(){
  if(!knight||world.started||world.paused||world.ended||!world.ready)return
  world.resetInputs()
  book=!book
  if(!book)chargedSword=has('edgeStart')
}
function equip(index){
  const id=bookCards()[index][0]
  if(has(id))selectedCards.delete(id)
  else if(selectedCards.size<2)selectedCards.add(id)
}
function bookKey(code){
  if(['KeyH','Escape','Enter'].includes(code))toggleBook()
  if(code==='Backspace')selectedCards.clear()
  if(code==='ArrowLeft')groupIndex=(groupIndex+6)%7
  if(code==='ArrowRight')groupIndex=(groupIndex+1)%7
  if(code==='ArrowUp')gradeIndex=(gradeIndex+2)%3
  if(code==='ArrowDown')gradeIndex=(gradeIndex+1)%3
  if(/^Digit[1-5]$/.test(code))equip(Number(code.at(-1))-1)
}
function bookClick(x,y){
  if(y>586&&y<675){
    if(x>960)toggleBook()
    else if(x>752)selectedCards.clear()
  }else if(y>108&&y<177&&x>=49&&x<1232){
    groupIndex=Math.min(6,Math.floor((x-49)/169))
  }else if(y>183&&y<244&&x>49&&x<590){
    gradeIndex=Math.min(2,Math.floor((x-49)/180))
  }else if(y>254&&y<565&&x>=49&&x<1234)equip(Math.floor((x-49)/237))
}
// The follow-up prompt uses the same inputs as the skill buttons, including hold/release for I.
function comboPrompt(){
  if(!knight||!world.started||world.film||world.between)return
  if(anger)return ['lasso','F 牛仔捆绑',1]
  if(me.stun)return
  if(charge&&steps)return ['step','O 穿身斩',Math.min(1,charge.time/charge.duration)]
  if(move&&move.type!=='jab'&&move.type!=='thrust'&&!(move.type==='flash'&&move.crossed))return
  if(sword.ou&&!p.cd.punch&&move?.type!=='thrust')
    return ['punch','U 回身追刺',sword.ou/(has('ouTime')?1.68:1.18)]
  if(sword.ui&&!p.cd.kick&&move?.type!=='flash')
    return ['kick','I 借势拔刀',sword.ui/(has('uiTime')?1.55:1.05)]
}
