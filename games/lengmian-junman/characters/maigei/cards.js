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
  [kit.ultimate.name]:[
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

// The deck belongs to one attempt. Only preview sessions can open it.
function createBladeDeck(canOpen,resetInputs,getSkills){
  const selectedCards=new Set()
  const has=id=>selectedCards.has(id)
  const cardGroups=Object.keys(swordCards)
  let book=false,groupIndex=0,gradeIndex=0
  function bookCards(){
    return swordCards[cardGroups[groupIndex]].slice(gradeIndex*5,gradeIndex*5+5)
  }
  function toggleBook(){
    if(!canOpen())return
    resetInputs()
    book=!book
    if(!book)getSkills().chargedSword=has('edgeStart')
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
  return {
    selectedCards,has,bookKey,bookClick,toggleBook,bookCards,groups:cardGroups,
    get book(){return book},get groupIndex(){return groupIndex},get gradeIndex(){return gradeIndex}
  }
}
