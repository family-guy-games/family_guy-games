// Shared by the host and every sandbox. The host owns saved state; a sandbox
// receives the selected cards and keeps a live copy only for immediate combat.
function createHex(){
  const tiers=Object.freeze(['普通','黄金','棱彩'])
  const MAX_ACTIVE=4
  const MAX_LUCK=3
  const MAX_DICE=9
  // 发球落地后按住普攻键：到 SHOW_TIME 在普攻键上显示「拾取」进度，到 HOLD_TIME 确认拾取。
  const SHOW_TIME=.8
  const HOLD_TIME=1.5
  const DROP_RATES=Object.freeze({energy:.12,dice:.2})
  const OWNERS=Object.freeze(['common','lengmian-junman','qiao-bu-re','xiao-cheng-xu','maigei'])
  const FORMAL_OWNERS=new Set(['common','lengmian-junman','maigei'])
  const ACTIVE_CARD_IDS=new Set([
    'gongji','tipo','zhuanzhu','jianru','skin','shoes','battery','ranged','melee',
    'common-first-impression','common-padding','common-pocket','universal-a-anticipate',
    'universal-b-impact-spring','universal-b-warm-thread','universal-b-blocked-breath',
    'universal-c-cross-cd','universal-c-field-rest','universal-c-follow-basic','universal-c-silent-hit',
    'yizhan','tiegu','xuneng','yuezhan','buffet','saver','heavy-fist',
    'common-armorer','common-reflection','common-field-medic','common-breath',
    'common-retort','universal-a-toolbox','universal-a-loaded',
    'universal-c-cast-trio',
    'buqu','xueshi','beishui','diejiaolong','reckless','common-field-shield',
    'common-reserve','common-rotation','universal-b-strong-shield-repay',
    'universal-c-exact-relay',
    'qishi','lianhuan','cold-marknormal','liaoya','cold-toothenergy','cold-toothhurt','huti',
    'cold-fieldtime','cold-fieldentry','cold-fieldstep','yayin','cold-marktooth','cold-markstep',
    'cold-stepguard','cold-chargef','cold-reach','cold-toothrange','cold-markstrike','cold-chainstep','cold-fullkick',
    'moya','huichun','shizhiren','lianguan','cold-jabflow',
    'cold-stepe','cold-steppunch','cold-blastreach','cold-chargeguard','cold-punchkick',
    'cold-toothshield','cold-toothpayback','cold-markheavy','cold-markpop','cold-chainvar',
    'huimaqiang','wanyaguizong','juedui','wushuang','cold-fistfinish',
    'cold-stepcharge','cold-fullblast','cold-toothcycle',
    'cold-markpierce','cold-markshield',
    'maigei-open','maigei-hop','maigei-edge','maigei-edgeJ','maigei-uCdr','maigei-uReach',
    'maigei-uFoot','maigei-iQuick','maigei-iCdr','maigei-oCdr','maigei-oDmg','maigei-kJump',
    'maigei-kTime','maigei-uiTime','maigei-uiReach','maigei-longJ','maigei-second','maigei-edgeFoot','maigei-iReach','maigei-oWind',
    'maigei-finish','maigei-jStep',
    'maigei-edgeBack','maigei-edgeCast','maigei-uEnd','maigei-uI','maigei-iWalk','maigei-iFull',
    'maigei-oU','maigei-oLast','maigei-oArmor','maigei-kStep','maigei-kDrill','maigei-jReach',
    'maigei-ioReach','maigei-backJ','maigei-edgeStart','maigei-uFan','maigei-uCount','maigei-iWide','maigei-oDouble','maigei-ikPower',
    'maigei-kHeart','maigei-kCycle','maigei-ojEnd'
  ])
  const STACK_KEYS=Object.freeze(['fist','will','dragon','bud','pressure','seed','hits'])
  const SIGNATURE_STYLES=Object.freeze({
    '连击':'flurry','连招':'flurry','普攻':'slash','剑心':'slash','拔刀斩':'slash',
    '连刺':'pierce','一闪':'flash','身法':'flash','闪身':'flash','回牙':'fang','牙印':'fang',
    '时停':'clock','冲拳蓄踢':'impact','重击':'impact','自动化':'gear',
    '蓄压循环':'charge','蓄压叠层':'charge','花愈':'petal','站桩':'petal','荆棘':'thorn',
    '花苞':'bloom','侬撒宁啊！':'showtime'
  })
  const SIGNATURE_COLORS=Object.freeze({
    slash:['#7ef2ff','#fff3a3'],flurry:['#9fe8ff','#ffe36d'],pierce:['#d9fbff','#75bfff'],
    flash:['#c7a7ff','#fff0ff'],fang:['#ff738d','#ffd36e'],clock:['#72f4ff','#bda8ff'],
    impact:['#ffb44d','#ffe87d'],gear:['#9ed4ff','#c5fff0'],charge:['#62ffd0','#b7ff78'],
    petal:['#ff9dcc','#ffe2f0'],thorn:['#c9ff62','#79ffc9'],bloom:['#ffd86b','#ff9bcb'],
    showtime:['#ffe36d','#ff7ccf'],core:['#8fe8ff','#d2b8ff']
  })
  // 海克斯羁绊：两张指定卡同时持有（active 或 kept 均可）就自动获得对应
  // 独立羁绊海克斯，立即生效且不占 4 个海克斯槽位。羁绊没有等级，数值按
  // 配方中两张卡的品质逐条定值；同一张卡可以出现在多条配方中。
  const BOND_HEXES=Object.freeze([
    // 冷面俊男：拳意 / 回牙 / 时停 / 力场
    {id:'bond-cold-fist',hero:'lengmian-junman',name:'拳意通神',style:'flurry',
      pair:['qishi','wushuang'],
      effect:'每 4 次有效命中：追加 6 点伤害，另按每 5 层「拳意」+1（合计至多 22），额外叠 1 层拳意并回复 3 能量。',
      rule:{every:4,damage:{base:6,key:'fist',div:5,mul:1,max:22},gain:{fist:1},energy:3}},
    {id:'bond-cold-devour',hero:'lengmian-junman',name:'万牙噬心',style:'fang',
      pair:['liaoya','wanyaguizong'],
      effect:'回牙每命中 2 次且目标至少有 5 层牙印：吞掉 5 层牙印，追加 12 伤害、回复 3 生命并回复 3 能量。',
      rule:{kinds:['tooth'],every:2,targetMarks:5,consumeMarks:5,damage:{base:12},heal:3,energy:3}},
    {id:'bond-cold-time',hero:'lengmian-junman',name:'时刃锋芒',style:'clock',
      pair:['shizhiren','gongji'],
      effect:'处于力场时每第 3 次有效命中：追加 10 伤害、回复 4 能量，U/I/O 技能冷却各缩短 0.2 秒。',
      rule:{every:3,inField:true,damage:{base:10},energy:4,cd:{punch:.2,kick:.2,step:.2}}},
    {id:'bond-cold-rhythm',hero:'lengmian-junman',name:'拳意不息',style:'flurry',
      pair:['qishi','jianru'],
      effect:'每 3 次普攻命中：追加 4 点伤害（每 10 层拳意 +1，合计至多 10），额外叠 2 层拳意并回复 4 能量。',
      rule:{kinds:['normal'],every:3,damage:{base:4,key:'fist',div:10,mul:1,max:10},gain:{fist:2},energy:4}},
    {id:'bond-cold-war',hero:'lengmian-junman',name:'战意锋芒',style:'impact',
      pair:['gongji','yuezhan'],
      effect:'每 4 次有效命中：追加 6 点伤害（每 5 层战意 +1，合计至多 12）、回复 2 生命并叠 1 层战意。',
      rule:{every:4,damage:{base:6,key:'will',div:5,mul:1,max:12},heal:2,gain:{will:1}}},
    // 麦给：连刺 / 拔刀斩 / 一闪 / 普攻
    {id:'bond-maigei-thrust',hero:'maigei',name:'千刺归一',style:'pierce',
      pair:['maigei-uReach','maigei-uCount'],
      effect:'连刺每命中 3 次：追加 8 伤害、回复 4 能量并缩短一闪冷却 0.2 秒。',
      rule:{kinds:['thrust'],every:3,damage:{base:8},energy:4,cd:{step:.2}}},
    {id:'bond-maigei-moon',hero:'maigei',name:'满月斩空',style:'slash',
      pair:['maigei-iWide','maigei-ikPower'],
      effect:'拔刀斩每命中 2 次：追加 14 伤害、回复 5 能量并回复 2 生命。',
      rule:{kinds:['draw'],every:2,damage:{base:14},energy:5,heal:2}},
    {id:'bond-maigei-flow',hero:'maigei',name:'流光不灭',style:'flash',
      pair:['maigei-oDouble','maigei-edgeStart'],
      effect:'一闪每命中 2 次：获得 8 点护盾、回复 4 能量并缩短一闪冷却 0.3 秒。',
      rule:{kinds:['flash'],every:2,shield:8,energy:4,cd:{step:.3}}},
    {id:'bond-maigei-sleeve',hero:'maigei',name:'长袖锋芒',style:'slash',
      pair:['maigei-jReach','gongji'],
      effect:'普攻每命中 3 次：追加 10 伤害并回复 3 能量。',
      rule:{kinds:['jab'],every:3,damage:{base:10},energy:3}},
    {id:'bond-maigei-blood',hero:'maigei',name:'嗜血剑心',style:'fang',
      pair:['gongji','xueshi'],
      effect:'每 4 次有效命中：追加 8 伤害并回复 3 生命。',
      rule:{every:4,damage:{base:8},heal:3}},
    // 翘不惹：花愈 / 荆棘 / 花苞 / 站桩
    {id:'bond-qiao-petal',hero:'qiao-bu-re',name:'花雨回春',style:'petal',
      pair:['huaban','huahai'],
      effect:'每 3 次有效命中：回复 5 生命、回复 3 能量并获得 3 点护盾。',
      rule:{every:3,heal:5,energy:3,shield:3}},
    {id:'bond-qiao-thorn',hero:'qiao-bu-re',name:'荆棘加冕',style:'thorn',
      pair:['jingji','jingjiwang'],
      effect:'每 3 次有效命中：追加 10 伤害并获得 6 点护盾。',
      rule:{every:3,damage:{base:10},shield:6}},
    {id:'bond-qiao-bloom',hero:'qiao-bu-re',name:'百花盛放',style:'bloom',
      pair:['bozhong','baihua'],
      effect:'每 4 次有效命中：追加 5 伤害、额外获得 2 朵花苞并回复 3 生命。',
      rule:{every:4,damage:{base:5},gain:{bud:2},heal:3}},
    {id:'bond-qiao-stand',hero:'qiao-bu-re',name:'生生不息',style:'petal',
      pair:['huaban','buqu'],
      effect:'站立时每第 3 次有效命中：回复 4 生命、获得 8 点护盾，U/I/O 技能冷却各缩短 0.3 秒。',
      rule:{every:3,standing:true,heal:4,shield:8,cd:{punch:.3,kick:.3,step:.3}}},
    {id:'bond-qiao-iron',hero:'qiao-bu-re',name:'铁骨长青',style:'thorn',
      pair:['buqu','tiegu'],
      effect:'每 4 次有效命中：追加 8 伤害、回复 2 生命并获得 5 点护盾。',
      rule:{every:4,damage:{base:8},heal:2,shield:5}},
    // 萧承煦：蓄压 / 重击 / 自动化 / 闪身 / 力场
    {id:'bond-xiao-dragon',hero:'xiao-cheng-xu',name:'过载龙压',style:'charge',
      pair:['xuya-long','luowen'],
      effect:'重击每命中 3 次：追加 8 点伤害（每 2 层蓄压 +1，合计至多 24）、额外叠 1 层蓄压并回复 4 能量。',
      rule:{kinds:['heavy'],every:3,damage:{base:8,key:'pressure',div:2,mul:1,max:24},gain:{pressure:1},energy:4}},
    {id:'bond-xiao-field',hero:'xiao-cheng-xu',name:'永动力场',style:'clock',
      pair:['xunhuan','juneng'],
      effect:'处于力场时每第 3 次有效命中：回复 8 能量、获得 5 点护盾，U/I/O 技能冷却各缩短 0.3 秒。',
      rule:{every:3,inField:true,energy:8,shield:5,cd:{punch:.3,kick:.3,step:.3}}},
    {id:'bond-xiao-auto',hero:'xiao-cheng-xu',name:'全自动重拳',style:'gear',
      pair:['zidongquantao','heavy-fist'],
      effect:'自动拳套或重击每命中 3 次：追加 10 伤害并回复 5 能量。',
      rule:{kinds:['heavy','auto'],every:3,damage:{base:10},energy:5}},
    {id:'bond-xiao-cycle',hero:'xiao-cheng-xu',name:'循环锋芒',style:'charge',
      pair:['xunhuan','gongji'],
      effect:'每 4 次有效命中：追加 6 点伤害（每 10 层蓄压 +1，合计至多 10）、额外叠 1 层蓄压并回复 5 能量。',
      rule:{every:4,damage:{base:6,key:'pressure',div:10,mul:1,max:10},gain:{pressure:1},energy:5}},
    {id:'bond-xiao-charge',hero:'xiao-cheng-xu',name:'蓄意成势',style:'gear',
      pair:['heavy-fist','xuneng'],
      effect:'每 3 次有效命中：追加 8 伤害、回复 4 能量并获得 3 点护盾。',
      rule:{every:3,damage:{base:8},energy:4,shield:3}}
  ])
  const cards=Object.freeze([
    // 通用池：所有角色共享
    {id:'gongji',owner:'common',tier:0,unlock:1,kind:'通用',name:'强攻',
      effect:'所有直接攻击伤害 +10%。',mods:{direct:.10}},
    {id:'tipo',owner:'common',tier:0,unlock:1,kind:'通用',name:'体魄',
      effect:'生命上限 +25，立刻回复 25 点生命。',heal:25,mods:{maxHp:25}},
    {id:'zhuanzhu',owner:'common',tier:0,unlock:1,kind:'通用',name:'专注',
      effect:'三个主动技能的冷却时间缩短 12%。',mods:{cooldown:-.12}},
    {id:'jianru',owner:'common',tier:0,unlock:1,kind:'通用',name:'渐入佳境',
      effect:'每次命中叠 1 层「战意」（本局永久，上限 20），每层伤害 +0.5%。'},
    {id:'yizhan',owner:'common',tier:1,unlock:1,kind:'通用',name:'以战养战',
      effect:'每次击杀回复 3 点生命。'},
    {id:'tiegu',owner:'common',tier:1,unlock:1,kind:'通用',name:'铁骨',
      effect:'每次受到的伤害 -2。'},
    {id:'xuneng',owner:'common',tier:1,unlock:1,kind:'通用',name:'蓄能',
      effect:'大招外重击命中额外获得 5 点能量。'},
    {id:'yuezhan',owner:'common',tier:1,unlock:1,kind:'通用',name:'越战越勇',
      effect:'每次击杀叠 1 层「战意」（上限 30），每层最大生命 +1、伤害 +0.5%。'},
    {id:'buqu',owner:'common',tier:2,unlock:1,kind:'通用',name:'不屈',
      effect:'每关一次：受到致死伤害时保留 1 点生命并短暂无敌。'},
    {id:'xueshi',owner:'common',tier:2,unlock:1,kind:'通用',name:'血嗜',
      effect:'每次命中回复 1 点生命。'},
    {id:'beishui',owner:'common',tier:2,unlock:1,kind:'通用',name:'背水一战',
      effect:'生命低于 35% 时伤害 +35%。'},
    {id:'diejiaolong',owner:'common',tier:2,unlock:1,kind:'通用',name:'叠角龙',
      effect:'每次击杀叠 1 层「龙鳞」（上限 50，每层伤害 +0.6%、受伤 -0.5%）；10 层伤害再 +5%，20 层再 +10%、力场 +1 秒。'},
    // 冷面俊男：回牙 / 牙印 / 时停 / 连击·拳意
    {id:'qishi',owner:'lengmian-junman',tier:0,unlock:1,kind:'连击',name:'起势',
      effect:'普攻命中叠 1 层「拳意」（上限 30），每层普攻伤害 +0.8%。'},
    {id:'liaoya',owner:'lengmian-junman',tier:0,unlock:1,kind:'回牙',name:'獠牙',
      effect:'回牙伤害 +35%。'},
    {id:'lianhuan',owner:'lengmian-junman',tier:0,unlock:1,kind:'连击',name:'连环拳',
      effect:'普攻每一段伤害 +10%，第五段再 +15%。'},
    {id:'huti',owner:'lengmian-junman',tier:0,unlock:1,kind:'时停',name:'力场护体',
      effect:'力场中受到的伤害 -25%。'},
    {id:'yayin',owner:'lengmian-junman',tier:0,unlock:1,kind:'牙印',name:'牙印',
      effect:'回牙命中给敌人叠 1 层「牙印」并追加 2 伤害（上限 20），每层使回牙对其伤害 +3%。'},
    {id:'moya',owner:'lengmian-junman',tier:1,unlock:1,kind:'牙印',name:'磨牙',
      effect:'牙印上限 +10。回牙附 2 层，每新增一层追加 2 伤害。每 3 层回复 1 生命。'},
    {id:'huichun',owner:'lengmian-junman',tier:1,unlock:1,kind:'时停',name:'力场回春',
      effect:'力场中每秒回复 3 生命，与绝对领域合计每秒最多 6。'},
    {id:'shizhiren',owner:'lengmian-junman',tier:1,unlock:1,kind:'时停',name:'时之刃',
      effect:'力场中伤害 +20%，每次击杀延长 0.4 秒，每次力场最多延长 2 秒。'},
    {id:'lianguan',owner:'lengmian-junman',tier:1,unlock:1,kind:'连击',name:'连贯',
      effect:'每 2 次普攻命中叠 1 层拳意（有起势时每次），上限 50，每层普攻 +0.8%，每 10 层第五段再 +2 伤害。'},
    {id:'huimaqiang',owner:'lengmian-junman',tier:2,unlock:1,kind:'回牙',name:'回马枪',
      effect:'回牙命中后 1.2 秒内可追击一次，每次受击限一次。'},
    {id:'wanyaguizong',owner:'lengmian-junman',tier:2,unlock:1,kind:'牙印',name:'万牙归宗',
      effect:'第五段普攻和回牙各附 1 层牙印（新增每层 +2 伤害）。回牙消耗 8 层引爆 80 伤害，同一目标间隔 4 秒。'},
    {id:'juedui',owner:'lengmian-junman',tier:2,unlock:1,kind:'时停',name:'绝对领域',
      effect:'力场 +1 秒，力场中减伤 25%，每秒回复 4 生命，与力场回春合计每秒最多 6。'},
    {id:'wushuang',owner:'lengmian-junman',tier:2,unlock:1,kind:'连击',name:'无双拳意',
      effect:'每 2 次普攻命中叠 1 层拳意（有起势时每次），上限 50，每层普攻提升至 +1.2%，满层第五段再 +12 伤害。'},
    // 翘不惹：花愈 / 站桩 / 荆棘花种 / 花苞
    {id:'huaban',owner:'qiao-bu-re',tier:0,unlock:1,kind:'花愈',name:'花瓣',
      effect:'每命中 3 次回复 2 点生命。'},
    {id:'huaxi',owner:'qiao-bu-re',tier:0,unlock:1,kind:'站桩',name:'花息',
      effect:'站立 1.5 秒后，下一击伤害 +6。'},
    {id:'jingji',owner:'qiao-bu-re',tier:0,unlock:1,kind:'荆棘',name:'荆棘',
      effect:'受伤后 3 秒内伤害 +20%。'},
    {id:'bozhong',owner:'qiao-bu-re',tier:0,unlock:1,kind:'花苞',name:'播种',
      effect:'每次击杀获得 1 朵「花苞」（上限 30）。'},
    {id:'shengen',owner:'qiao-bu-re',tier:1,unlock:1,kind:'花愈',name:'深根',
      effect:'击杀敌人回复 3 点生命。'},
    {id:'zhanfang',owner:'qiao-bu-re',tier:1,unlock:1,kind:'站桩',name:'绽放',
      effect:'站立时每秒回复 3 点生命。'},
    {id:'huazhong',owner:'qiao-bu-re',tier:1,unlock:1,kind:'荆棘',name:'花种',
      effect:'击杀叠 1 层「花种」（上限 5）；受伤时消耗 1 层抵挡 5 点伤害。'},
    {id:'hanbao',owner:'qiao-bu-re',tier:1,unlock:1,kind:'花苞',name:'含苞',
      effect:'每 5 朵花苞，所有伤害 +1%。'},
    {id:'genshen',owner:'qiao-bu-re',tier:1,unlock:1,kind:'站桩',name:'根深',
      effect:'每站立 1 秒伤害 +3%（上限 +18%），移动清零。'},
    {id:'fengzhang',owner:'qiao-bu-re',tier:2,unlock:1,kind:'花愈',name:'疯长',
      effect:'溢出治疗转化为护盾（上限 40）；有护盾时伤害 +20%。'},
    {id:'huahai',owner:'qiao-bu-re',tier:2,unlock:1,kind:'花愈',name:'花海',
      effect:'击杀后 4 秒内伤害 +30%，且每秒回复 2 点生命。'},
    {id:'changakai',owner:'qiao-bu-re',tier:2,unlock:1,kind:'站桩',name:'常开不败',
      effect:'站立时每秒回复 6 点生命、受到的伤害 -30%；每站立 4 秒获得 10 点护盾（上限 20）。'},
    {id:'jingjiwang',owner:'qiao-bu-re',tier:2,unlock:1,kind:'荆棘',name:'荆棘王冠',
      effect:'每层花种伤害 +4%；消耗花种时对最近敌人造成 10 × 层数 伤害。'},
    {id:'baihua',owner:'qiao-bu-re',tier:2,unlock:1,kind:'花苞',name:'百花齐放',
      effect:'每朵花苞最大生命 +0.5、治疗 +1%；满 30 朵「盛放」永久伤害 +10% 并回满生命。'},
    // 萧承煦：蓄压循环 / 重击 / 自动化 / 闪身 / 蓄压叠层
    {id:'xunya',owner:'xiao-cheng-xu',tier:0,unlock:1,kind:'蓄压循环',name:'蓄压',
      effect:'重击命中额外获得 4 点能量。'},
    {id:'xuli',owner:'xiao-cheng-xu',tier:0,unlock:1,kind:'重击',name:'蓄力加速',
      effect:'蓄力速度 +25%。'},
    {id:'zidongxuya',owner:'xiao-cheng-xu',tier:0,unlock:1,kind:'自动化',name:'自动蓄压',
      effect:'每 3 秒自动获得 4 点能量。'},
    {id:'canying',owner:'xiao-cheng-xu',tier:0,unlock:1,kind:'闪身',name:'残影',
      effect:'顺身后 1.5 秒内，下一次攻击伤害 +20%。'},
    {id:'luowen',owner:'xiao-cheng-xu',tier:0,unlock:1,kind:'蓄压叠层',name:'蓄能螺纹',
      effect:'重击命中叠 1 层「蓄压」（上限 30），每层重击伤害 +1%。'},
    {id:'juneng',owner:'xiao-cheng-xu',tier:1,unlock:1,kind:'蓄压循环',name:'聚能',
      effect:'释放力场立刻返还 20 点能量。'},
    {id:'zhongquan',owner:'xiao-cheng-xu',tier:1,unlock:1,kind:'重击',name:'重拳',
      effect:'U / I 技能伤害 +25%，重击命中额外回复 3 点能量。'},
    {id:'zidongquantao',owner:'xiao-cheng-xu',tier:1,unlock:1,kind:'自动化',name:'自动拳套',
      effect:'每 4 秒自动向最近敌人打出重拳（14 伤害，计入重击）。'},
    {id:'huiqi',owner:'xiao-cheng-xu',tier:1,unlock:1,kind:'闪身',name:'回气',
      effect:'顺身命中敌人返还 0.6 秒冷却并回复 8 点能量。'},
    {id:'gaoya',owner:'xiao-cheng-xu',tier:1,unlock:1,kind:'蓄压叠层',name:'高压螺纹',
      effect:'「蓄压」上限 +20；每 10 层，重击额外获得 1 点能量。'},
    {id:'xunhuan',owner:'xiao-cheng-xu',tier:2,unlock:1,kind:'蓄压循环',name:'循环力场',
      effect:'开启力场返还 45 点能量；力场中命中额外获得 4 点能量。'},
    {id:'zhongpao',owner:'xiao-cheng-xu',tier:2,unlock:1,kind:'重击',name:'蓄能重炮',
      effect:'蓄力冲击拳范围 +40%、伤害 +35%；满蓄重击额外获得 10 点能量。'},
    {id:'quanzidong',owner:'xiao-cheng-xu',tier:2,unlock:1,kind:'自动化',name:'全自动核心',
      effect:'自动拳套间隔 -1.5 秒且命中额外获得 4 点能量；能量满时自动开启力场。'},
    {id:'lianshan',owner:'xiao-cheng-xu',tier:2,unlock:1,kind:'闪身',name:'连闪',
      effect:'顺身段数 +1；顺身穿过敌人留下残影，0.8 秒后造成 12 点伤害。'},
    {id:'xuya-long',owner:'xiao-cheng-xu',tier:2,unlock:1,kind:'蓄压叠层',name:'蓄压龙',
      effect:'每层「蓄压」效果提升到 +2%；50 层进入「过载形态」：力场 +2 秒、力场内伤害 +30%。'},
    // #33 经典通用卡重新开放；保持稳定 ID，旧存档无需迁移。
    {id:'meat',owner:'common',tier:0,unlock:1,kind:'经典通用',name:'多长一块肉',
      effect:'生命上限 +20，立刻回复 20 点生命。',heal:20,mods:{maxHp:20}},
    {id:'fist',owner:'common',tier:0,unlock:1,kind:'经典通用',name:'拳头硬了',
      effect:'普攻伤害 +15%。'},
    {id:'skin',owner:'common',tier:0,unlock:1,kind:'经典通用',name:'脸皮加厚',
      effect:'受到的敌人伤害降低 10%。',mods:{taken:-.10}},
    {id:'shoes',owner:'common',tier:0,unlock:1,kind:'经典通用',name:'鞋底抹油',
      effect:'地面跑速 +15%，不改变技能位移。',mods:{move:.15}},
    {id:'battery',owner:'common',tier:0,unlock:1,kind:'经典通用',name:'充电宝',
      effect:'每次有效命中额外获得 1 点力场能量。',mods:{energy:1}},
    {id:'fruit',owner:'common',tier:0,unlock:1,kind:'经典通用',name:'水果加量',
      effect:'生命果额外回复 10 点生命。',mods:{fruitHeal:10}},
    {id:'delivery',owner:'common',tier:0,unlock:1,kind:'经典通用',name:'外卖送到',
      effect:'拾取果子的距离扩大到原来的 2 倍。',mods:{pickup:2}},
    {id:'sugar',owner:'common',tier:0,unlock:1,kind:'经典通用',name:'糖分超标',
      effect:'加速果的效果延长 4 秒。',mods:{speedFruit:4}},
    {id:'ranged',owner:'common',tier:0,unlock:1,kind:'经典通用',name:'举手投降',
      effect:'受到远程弹丸的伤害降低 25%。',mods:{ranged:-.25}},
    {id:'melee',owner:'common',tier:0,unlock:1,kind:'经典通用',name:'头铁协会',
      effect:'受到近身攻击的伤害降低 15%。',mods:{melee:-.15}},
    {id:'buffet',owner:'common',tier:1,unlock:1,kind:'经典通用',name:'有备而胖',
      effect:'生命上限 +35，立刻回复 35 点生命。',heal:35,mods:{maxHp:35}},
    {id:'saver',owner:'common',tier:1,unlock:1,kind:'经典通用',name:'省电模式',
      effect:'三个主动技能的冷却时间缩短 18%。',mods:{cooldown:-.18}},
    {id:'heavy-fist',owner:'common',tier:1,unlock:1,kind:'经典通用',name:'重拳出击',
      effect:'所有直接攻击伤害 +18%。',mods:{direct:.18}},
    {id:'reckless',owner:'common',tier:2,unlock:1,kind:'经典通用',name:'破釜沉舟',
      effect:'所有直接攻击伤害 +35%，受到的敌人伤害也提高 20%。',mods:{direct:.35,taken:.20}},
    ...createCommonExpansionCards(),
    ...createUniversalACards(),
    ...createUniversalBCards(),
    ...createUniversalCCards(),
    ...createColdExpansionCards(),
    // 麦给 7×3×5 张技能卡，与调试试装共享原始目录/名称/说明。
    ...Object.entries(createMaigeiCardGroups()).flatMap(([kind,group])=>
      group.map(([id,,name,effect],index)=>({
        id:'maigei-'+id,owner:'maigei',tier:Math.floor(index/5),unlock:1,kind,name,effect
      })))
  ].map(card=>Object.freeze({
    ...card,
    legacy:card.legacy===true||FORMAL_OWNERS.has(card.owner)&&!ACTIVE_CARD_IDS.has(card.id),
    mods:Object.freeze({...card.mods})
  })))
  const byId=new Map(cards.map(card=>[card.id,card]))
  let currentHero=null,current=begin(),attached=false,locked=false,listening=false,echoes=[],dropNotified=false
  let signatureLead=null,signatureCursor=0
  const listeners=new Set()

  function begin(){
    return {active:[],kept:[],pending:null,luck:0,dice:0,stacks:{}}
  }
  function normalizeStacks(value){
    const out={}
    if(value&&typeof value==='object')for(const key of STACK_KEYS){
      const n=value[key]
      if(Number.isFinite(n))out[key]=Math.max(0,Math.min(999,Math.floor(n)))
    }
    return out
  }
  function normalize(value){
    const state=value&&typeof value==='object'?value:{}
    const active=[],kept=[]
    if(Array.isArray(state.active))for(const id of state.active)
      if(byId.has(id)&&active.length<MAX_ACTIVE&&!active.includes(id))active.push(id)
    if(Array.isArray(state.kept))for(const id of state.kept)
      if(byId.has(id)&&!kept.includes(id)&&!active.includes(id))kept.push(id)
    const pending=state.pending&&typeof state.pending.stage==='string'&&
      Array.isArray(state.pending.offer)&&state.pending.offer.length===3&&
      new Set(state.pending.offer).size===3&&state.pending.offer.every(id=>
        byId.has(id)&&!active.includes(id)&&!kept.includes(id))
      ?{stage:state.pending.stage,offer:[...state.pending.offer],
        ...(state.pending.offer.includes(state.pending.pick)?{pick:state.pending.pick}:{})}:null
    const luck=Number.isInteger(state.luck)?Math.max(0,Math.min(MAX_LUCK,state.luck)):0
    const dice=Number.isInteger(state.dice)?Math.max(0,Math.min(MAX_DICE,state.dice)):0
    return {active,kept,pending,luck,dice,stacks:normalizeStacks(state.stacks)}
  }
  function valid(value){
    if(!value||typeof value!=='object'||!Array.isArray(value.active)||!Array.isArray(value.kept))return false
    if(!value.active.every(id=>byId.has(id))||!value.kept.every(id=>byId.has(id)))return false
    if(value.active.length>MAX_ACTIVE||new Set(value.active).size!==value.active.length||
      new Set(value.kept).size!==value.kept.length||value.active.some(id=>value.kept.includes(id)))return false
    const optional=(n,max)=>n===undefined||Number.isInteger(n)&&n>=0&&n<=max
    if(!optional(value.luck,MAX_LUCK)||!optional(value.dice,MAX_DICE))return false
    if(value.stacks!==undefined){
      if(!value.stacks||typeof value.stacks!=='object'||Array.isArray(value.stacks))return false
      for(const [key,n] of Object.entries(value.stacks))
        if(!STACK_KEYS.includes(key)||!Number.isInteger(n)||n<0||n>999)return false
    }
    if(value.pending===null)return true
    const pending=value.pending
    return !!pending&&typeof pending==='object'&&typeof pending.stage==='string'&&
      Array.isArray(pending.offer)&&pending.offer.length===3&&new Set(pending.offer).size===3&&
      pending.offer.every(id=>byId.has(id)&&!value.active.includes(id)&&!value.kept.includes(id))&&
      (pending.pick===undefined||pending.offer.includes(pending.pick))
  }
  const standalone=new Set([
    'gongji','tipo','zhuanzhu','jianru','meat','fist','skin','shoes','battery','melee',
    'common-first-impression','common-padding','qishi','lianhuan','cold-reach','cold-opening',
    'maigei-jReach','maigei-uReach','maigei-uOpener','maigei-iReach','maigei-oDmg',
    'heavy-fist','saver','buffet','tiegu','xuneng','common-armorer','common-retort',
    'common-field-medic','common-breath','lianguan','huichun','shizhiren','cold-finisher',
    'maigei-uEnd','maigei-uGuard','maigei-iFull','maigei-oSafe','maigei-kJab',
    'buqu','xueshi','reckless','common-engine','common-field-shield','common-reserve',
    'common-rotation','common-finisher','wushuang','juedui','cold-heavyend','cold-stepcharge',
    'cold-steplunge','cold-chargefast','maigei-jKill','maigei-uCount','maigei-oFast','maigei-kHeal'
  ])
  const shieldUsers=new Set(['wind-lining','blocked-breath','crack-charge','shield-trade',
    'blocked-reel','strong-shield-repay','shield-medic','shield-sacrifice','counter-three']
    .map(id=>'universal-b-'+id))
  const shieldSources=new Set([
    'common-armorer','common-comeback','common-field-shield','common-kill-shield','common-respite',
    'fengzhang','changakai',
    'universal-a-anticipate','universal-a-press','universal-a-triangle',
    ...['last-stitch','small-repair','hunt-guard','impact-bundle','steady-shell','same-kind-guard',
      'low-station','field-carry','alternating-wall'].map(id=>'universal-b-'+id),
    ...cards.filter(card=>card.coldRules?.some(rule=>rule.do.shield)).map(card=>card.id)
  ])
  const markUsers=['wanyaguizong',...cards.filter(card=>card.coldRules?.some(rule=>rule.when.marks)).map(card=>card.id)]
  const markSources=new Set(['yayin','moya',...markUsers,
    ...cards.filter(card=>card.coldRules?.some(rule=>rule.do.marks)).map(card=>card.id)])
  function drawWeights(owned,hero,stage){
    const boost=new Map(affinity(owned,hero).map(item=>[item.kind,item.multiplier]))
    const ids=[...owned.active,...owned.kept]
    const shield=ids.some(id=>shieldSources.has(id))||bondHexes(owned,hero).some(b=>b.rule.shield)
    const marks=ids.some(id=>markSources.has(id))
    return card=>{
      const id=card.id
      let weight=card.owner===hero?(boost.get(card.kind)||1):1
      if(shieldUsers.has(id))weight*=shield?1.6:.1
      if(marks&&markUsers.includes(id))weight*=1.5
      if(stage>=3&&id==='diejiaolong')weight*=stage===3?.5:.15
      if(stage>=4&&(id==='yuezhan'||id==='common-triad'))weight*=.15
      return weight
    }
  }
  // Each luck point moves 8 points of weight from common to gold and prism.
  // Tiers without a drawable card are dropped and the rest are renormalized.
  function tierChances(luck,available){
    const points=Number.isInteger(luck)?Math.max(0,Math.min(MAX_LUCK,luck)):0
    const base=[(60-8*points)/100,(30+5*points)/100,(10+3*points)/100]
    if(!Array.isArray(available))return base
    const open=base.map((weight,tier)=>available[tier]?weight:0)
    const sum=open.reduce((total,weight)=>total+weight,0)
    return sum>0?open.map(weight=>weight/sum):base
  }
  // Only a hero's own cards form a build tendency. Common cards stay at the
  // baseline weight so generic labels such as 通用·战斗 never become archetypes.
  function affinity(value,hero){
    const owned=normalize(value),counts=new Map()
    for(const id of [...owned.active,...owned.kept]){
      const card=byId.get(id)
      if(!card||card.owner==='common'||card.owner!==hero||!card.kind)continue
      counts.set(card.kind,(counts.get(card.kind)||0)+1)
    }
    return [...counts].map(([kind,count],index)=>({kind,count,
      multiplier:1+.5*Math.min(3,count),index}))
      .sort((a,b)=>b.count-a.count||a.index-b.index)
      .map(({kind,count,multiplier})=>({kind,count,multiplier}))
  }
  function weightedShuffle(list,weight,random){
    const out=[...list]
    const weights=out.map(weight)
    let hasStandalone=false
    for(let i=0;i<out.length;i++){
      let total=0
      for(let j=i;j<out.length;j++)total+=weights[j]
      let roll=random()*total,pick=i
      for(let j=i;j<out.length;j++){
        roll-=weights[j]
        if(roll<0){pick=j;break}
      }
      ;[out[i],out[pick]]=[out[pick],out[i]]
      ;[weights[i],weights[pick]]=[weights[pick],weights[i]]
      if(standalone.has(out[i].id))hasStandalone=true
      // Once three cards and a usable fallback are known, the rest cannot be drawn.
      if(i>=2&&hasStandalone)break
    }
    return out
  }
  function bondHero(value=current){
    const owned=normalize(value)
    for(const id of [...owned.active,...owned.kept]){
      const card=byId.get(id)
      if(card&&card.owner!=='common')return card.owner
    }
    return null
  }
  function bondView(bond){
    const colors=SIGNATURE_COLORS[bond.style]||SIGNATURE_COLORS.core
    return {id:bond.id,name:bond.name,hero:bond.hero,pair:[...bond.pair],
      effect:bond.effect,style:bond.style,color:colors[0],accent:colors[1],rule:bond.rule}
  }
  // 羁绊海克斯不存在于 cards / poolFor / 存档中，只由已持有的两张配方卡派生。
  function bondHexes(value=current,hero=value===current?currentHero:null){
    const owned=normalize(value),held=new Set([...owned.active,...owned.kept])
    const owner=hero||bondHero(owned)
    return BOND_HEXES.filter(bond=>
      (owner?bond.hero===owner:bond.pair.every(id=>byId.get(id)?.owner==='common'))&&
      bond.pair.every(id=>held.has(id)))
      .map(bondView)
  }
  // 三选一提示：只返回这张候选卡新补全的羁绊；已经生效的羁绊不会重复提示。
  function bondHexPreview(value,candidateId,hero=bondHero(value)){
    const candidate=byId.get(candidateId),owned=normalize(value)
    if(!candidate||!hero)return []
    const held=[...owned.active,...owned.kept]
    if(held.includes(candidateId))return []
    const after=new Set([...held,candidateId])
    return BOND_HEXES.flatMap(bond=>{
      if(bond.hero!==hero||!bond.pair.includes(candidateId))return []
      if(!bond.pair.every(id=>after.has(id))||bond.pair.every(id=>held.includes(id)))return []
      const partnerId=bond.pair.find(id=>id!==candidateId),partner=byId.get(partnerId)
      return [{...bondView(bond),
        partner:{id:partner.id,name:partner.name,tier:partner.tier},
        recipe:[{id:partner.id,name:partner.name,tier:partner.tier},
          {id:candidate.id,name:candidate.name,tier:candidate.tier}]}]
    })
  }
  function bondRecipes(){
    return BOND_HEXES.map(bond=>({...bond,pair:[...bond.pair]}))
  }
  const unlockLimit=stage=>Math.max(1,Math.min(5,stage))
  function poolFor(hero,state=null,stage=1,ban=[]){
    const owned=normalize(state)
    const used=new Set([...owned.active,...owned.kept])
    const banned=new Set(ban)
    return cards.filter(card=>!card.legacy&&(card.owner==='common'||card.owner===hero)&&
      card.unlock<=unlockLimit(stage)&&!used.has(card.id)&&!banned.has(card.id))
  }
  function pool(state,hero,stage=1,ban=[]){
    if(typeof hero==='number'){
      ban=stage
      stage=hero
      hero=undefined
    }
    return poolFor(hero,state,stage,ban)
  }
  function availableTiers(state,hero,stage=1,ban=[]){
    if(typeof hero==='number'){
      ban=stage
      stage=hero
      hero=undefined
    }
    const unlocked=poolFor(hero,state,stage,ban)
    return [0,1,2].map(tier=>unlocked.some(card=>card.tier===tier))
  }
  function draw(state,hero,stage=1,random=Math.random,exclude=[],ban=[]){
    if(typeof hero==='number'){
      ban=exclude
      exclude=random
      random=stage
      stage=hero
      hero=undefined
    }
    const owned=normalize(state)
    const unlocked=poolFor(hero,owned,stage,ban)
    if(unlocked.length<3)return null
    const weight=drawWeights(owned,hero,stage)
    const skip=new Set(exclude)
    const fresh=unlocked.filter(card=>!skip.has(card.id))
    const available=[0,1,2].map(tier=>unlocked.some(card=>card.tier===tier))
    const chances=tierChances(owned.luck,available)
    const roll=random()
    let tier=2,acc=0
    for(let i=0;i<3;i++){
      acc+=chances[i]
      if(roll<acc){tier=i;break}
    }
    if(!available[tier])tier=available.lastIndexOf(true)
    const order=tier===0?[0,1,2]:tier===1?[1,0,2]:[2,1,0]
    const picked=[]
    const take=list=>{
      for(const quality of order){
        const group=list.filter(card=>card.tier===quality)
        picked.push(...weightedShuffle(group,weight,random))
        if(picked.length>=3)return true
      }
      return false
    }
    if(!take(fresh))take(unlocked.filter(card=>skip.has(card.id)))
    const offer=picked.slice(0,3)
    if(!offer.some(card=>standalone.has(card.id))){
      const fallback=picked.find(card=>standalone.has(card.id))
      if(fallback)offer[2]=fallback
    }
    return offer
  }
  function offer(state,hero,stage,random=Math.random,ban=[]){
    if(typeof hero==='number'){
      ban=random
      random=stage
      stage=hero
      hero=undefined
    }
    const owned=normalize(state)
    if(owned.pending)return null
    const picked=draw(owned,hero,stage,random,[],ban)
    if(!picked)return null
    return {...owned,pending:{stage:String(stage),offer:picked.map(card=>card.id)}}
  }
  function fistCap(held){
    if(held('wushuang')||held('lianguan'))return 50
    return held('qishi')?30:0
  }
  function pruneStacks(state){
    const kept=new Set(state.kept),out={}
    const sources={dragon:'diejiaolong',bud:'bozhong',pressure:'luowen',seed:'huazhong',hits:'huaban'}
    for(const [key,value] of Object.entries(state.stacks||{})){
      if(!(value>0))continue
      if(key==='fist'){
        const limit=fistCap(id=>kept.has(id))
        if(limit)out.fist=Math.min(value,limit)
        continue
      }
      const ok=key==='will'?(kept.has('jianru')||kept.has('yuezhan')):kept.has(sources[key])
      if(ok)out[key]=value
    }
    return out
  }
  function pick(state,id){
    if(!valid(state)||!state.pending||state.pending.pick||!state.pending.offer.includes(id))return null
    const card=byId.get(id)
    if(!card)return null
    const owned=normalize(state)
    // Full slots: the chosen card waits for the player to pick one to replace.
    if(owned.active.length>=MAX_ACTIVE)
      return {hex:{...owned,pending:{...owned.pending,pick:id}},card}
    return {hex:{...owned,active:[...owned.active,id],pending:null},card}
  }
  function replace(state,removeId){
    if(!valid(state))return null
    const owned=normalize(state),pick=owned.pending?.pick
    if(!pick||!owned.active.includes(removeId))return null
    const active=owned.active.map(id=>id===removeId?pick:id)
    const stacks={...owned.stacks}
    const limit=fistCap(id=>active.includes(id)||owned.kept.includes(id))
    if(!limit)delete stacks.fist
    else if(stacks.fist>limit)stacks.fist=limit
    return {...owned,active,stacks,pending:null}
  }
  function discard(state){
    if(!valid(state)||!state.pending)return null
    return {...normalize(state),pending:null}
  }
  function keep(state,id){
    const owned=normalize(state)
    if(id!==null&&(!owned.active.includes(id)||owned.kept.includes(id)))return null
    const kept=id===null?[...owned.kept]:[...owned.kept,id]
    return {active:[],kept,pending:null,
      luck:Math.min(MAX_LUCK,owned.luck+1),dice:owned.dice,
      stacks:pruneStacks({...owned,kept})}
  }
  function reroll(state,hero,stage=1,random=Math.random,ban=[]){
    if(typeof hero==='number'){
      ban=random
      random=stage
      stage=hero
      hero=undefined
    }
    const owned=normalize(state)
    if(!owned.pending||owned.pending.pick||owned.dice<=0)return null
    const picked=draw(owned,hero,stage,random,owned.pending.offer,ban)
    if(!picked)return null
    return {...owned,dice:owned.dice-1,pending:{stage:owned.pending.stage,offer:picked.map(card=>card.id)}}
  }
  function addDice(state,n=1){
    const owned=normalize(state)
    const add=Number.isInteger(n)?Math.max(0,n):0
    return {...owned,dice:Math.min(MAX_DICE,owned.dice+add)}
  }
  function modifiers(state){
    const owned=normalize(attached?current:state)
    const held=id=>owned.active.includes(id)||owned.kept.includes(id)
    const stacks=owned.stacks
    const total={maxHp:0,directDamage:1,damageTaken:1,rangedDamageTaken:1,
      meleeDamageTaken:1,cooldown:1,moveSpeed:1,pickup:1,fruitHeal:0,speedFruit:0,energyOnHit:0}
    for(const id of [...owned.active,...owned.kept]){
      const m=byId.get(id).mods
      total.maxHp+=m.maxHp||0
      total.directDamage+=m.direct||0
      total.damageTaken*=1+(m.taken||0)
      total.rangedDamageTaken*=1+(m.ranged||0)
      total.meleeDamageTaken*=1+(m.melee||0)
      total.cooldown*=1+(m.cooldown||0)
      total.moveSpeed*=1+(m.move||0)
      total.pickup*=m.pickup||1
      total.fruitHeal+=m.fruitHeal||0
      total.speedFruit+=m.speedFruit||0
      total.energyOnHit+=m.energy||0
    }
    const will=stacks.will||0,dragon=stacks.dragon||0,bud=stacks.bud||0,seed=stacks.seed||0
    if(held('jianru')||held('yuezhan'))total.directDamage+=will*.005
    if(held('diejiaolong')){
      total.directDamage+=dragon*.006+(dragon>=10?.05:0)+(dragon>=20?.10:0)
      total.damageTaken*=1-Math.min(.5,dragon*.005)
    }
    if(held('hanbao'))total.directDamage+=Math.floor(bud/5)*.01
    if(held('baihua')&&bud>=30)total.directDamage+=.10
    if(held('jingjiwang'))total.directDamage+=seed*.04
    if(held('yuezhan'))total.maxHp+=will
    if(held('baihua'))total.maxHp+=Math.floor(bud/2)
    total.maxHp=Math.floor(total.maxHp)
    total.damageTaken=Math.max(.1,total.damageTaken)
    total.directDamage=Math.max(.1,total.directDamage)
    total.cooldown=Math.max(.2,total.cooldown)
    total.moveSpeed=Math.max(.2,total.moveSpeed)
    return total
  }
  function taken(damage,kind='melee'){
    const m=modifiers()
    let scale=m.damageTaken
    if(kind==='ranged')scale*=m.rangedDamageTaken
    if(kind==='melee')scale*=m.meleeDamageTaken
    return Math.max(1,Math.round(damage*scale))
  }
  function speed(base){return base*modifiers().moveSpeed}
  function pickupRadius(base){return base*modifiers().pickup}
  function fruitHeal(){return modifiers().fruitHeal}
  function speedFruit(){return modifiers().speedFruit}
  function shouldDrop(elite,random=Math.random){
    return Boolean(elite)||random()<.16
  }
  function rollsDrop(kind,random=Math.random){
    const rate=DROP_RATES[kind]
    return typeof rate==='number'&&random()<rate
  }

  // ---- live combat state (sandbox only; no-ops without cards) ----
  const has=id=>current.active.includes(id)||current.kept.includes(id)
  const cardsActive=()=>current.active.length+current.kept.length>0
  const commonExpansion=createCommonExpansion({has,healPlayer})
  const coldExpansion=createColdExpansion({has,healPlayer,mark,markCap,stack,gain,cards:createColdExpansionCards()})
  const universalExpansions=[createUniversalA,createUniversalB,createUniversalC].map(factory=>factory({has,healPlayer}))
  const newUniversalHeld=()=>[...current.active,...current.kept].some(id=>id.startsWith('universal-'))
  // Preserve old card arithmetic. The 100 new universal cards share an
  // additive, bounded incremental budget per event across all three groups.
  // Existing effects run before this wrapper, and are never capped/reversed.
  function universalResources(p,ev,apply){
    if(!p)return apply()
    const before={hp:p.hp,energy:p.energy,shield:p.shield,cd:{...p.cd},
      heal:ev?.heal||0,gain:ev?.energy||0}
    const result=apply()
    if(Number.isFinite(p.hp)&&Number.isFinite(before.hp))
      p.hp=Math.max(0,Math.min(p.hp,before.hp+12,p.maxHp??Infinity))
    if(Number.isFinite(p.energy))
      p.energy=Math.max(0,Math.min(p.energy,100,(before.energy||0)+18))
    if(Number.isFinite(p.shield))
      p.shield=Math.max(0,Math.min(p.shield,Math.max(25,before.shield||0)))
    for(const key of ['punch','kick','step','lasso']){
      if(p.cd&&Number.isFinite(p.cd[key])&&Number.isFinite(before.cd[key]))
        p.cd[key]=Math.max(0,p.cd[key],Math.min(before.cd[key],before.cd[key]-1.2))
    }
    if(ev){
      if(Number.isFinite(p.hp)&&Number.isFinite(before.hp)&&('heal' in ev||p.hp>before.hp))
        ev.heal=before.heal+Math.max(0,p.hp-before.hp)
      if(Number.isFinite(p.energy)&&('energy' in ev||p.energy>(before.energy||0)))
        ev.energy=before.gain+Math.max(0,p.energy-(before.energy||0))
    }
    return result
  }
  function universalDamage(p,amount,ctx){
    if(!newUniversalHeld())return amount
    let delta=0
    universalResources(p,null,()=>{for(const x of universalExpansions)delta+=(x.damage?.(p,amount,ctx)??amount)-amount})
    return Math.max(1,Math.round(amount+Math.max(-amount*.35,Math.min(Math.max(24,Math.floor(amount*.65)+18),delta))))
  }
  function universalHurt(p,d,ctx,ev){
    if(!newUniversalHeld()||!(d>0))return d
    let delta=0
    universalResources(p,ev,()=>{for(const x of universalExpansions)delta+=(x.hurt?.(p,d,ctx,ev)??d)-d})
    return Math.max(d*.45,d+delta)
  }
  function universalEvent(event,p,...args){
    // Run passive histories only while any new card is held; ownership change
    // discards per-card pending windows (each factory implements syncOwnership).
    if(!newUniversalHeld())return
    const ev=['hit','kill','afterHurt','tick'].includes(event)?args.at(-1):null
    return universalResources(p,ev,()=>{for(const x of universalExpansions)x[event]?.(p,...args)})
  }
  function syncExpansionOwnership(){
    commonExpansion.syncOwnership?.();coldExpansion.syncOwnership?.()
    for(const x of universalExpansions)x.syncOwnership?.()
  }
  function postStacks(){
    if(!attached||typeof parent==='undefined'||parent===window)return
    parent.postMessage({type:'hex-stacks',stacks:current.stacks},'*')
  }
  function gain(key,n=1){
    const max=cap(key)
    if(max<=0||n<=0)return 0
    const before=current.stacks[key]||0
    const next=Math.min(max,before+n)
    if(next===before)return 0
    current.stacks={...current.stacks,[key]:next}
    postStacks()
    return next-before
  }
  function cap(key){
    switch(key){
      case 'fist':return fistCap(has)
      case 'will':return has('yuezhan')?30:has('jianru')?20:0
      case 'dragon':return has('diejiaolong')?50:0
      case 'bud':return has('bozhong')?30:0
      case 'pressure':return has('luowen')?(has('gaoya')||has('xuya-long')?50:30):0
      case 'seed':return has('huazhong')?5:0
      case 'hits':return has('huaban')?999:0
      default:return 0
    }
  }
  function stack(key){
    return current.stacks[key]||0
  }
  function stacks(){
    return {...current.stacks}
  }
  function markCap(){
    return 20+(has('moya')?10:0)
  }
  function mark(target){
    return target&&Number.isFinite(target.marks)?target.marks:0
  }
  function healPlayer(p,n){
    if(!p||!(n>0))return 0
    let amount=n
    if(has('baihua'))amount*=1+(current.stacks.bud||0)*.01
    amount=Math.max(1,Math.round(amount))
    const room=Math.max(0,(p.maxHp||0)-(p.hp||0))
    const got=Math.min(amount,room)
    p.hp=(p.hp||0)+got
    if(has('fengzhang')&&amount>got){
      const shield=Math.min(40,(p.shield||0)+(amount-got))
      p.shield=shield
    }
    return got
  }
  function signatureStyle(kind){
    return SIGNATURE_STYLES[kind]||'core'
  }
  function signatureProfile(card,lead=false){
    if(!card)return null
    const style=signatureStyle(card.kind),colors=SIGNATURE_COLORS[style]||SIGNATURE_COLORS.core
    return {id:card.id,name:card.name,kind:card.kind,owner:card.owner,tier:card.tier,
      style,color:colors[0],accent:colors[1],lead}
  }
  // Every successful hit showcases the next held card. The newest pick gets
  // one guaranteed lead hit, then active and kept cards rotate fairly.
  function nextSignature(){
    const owned=[...current.active,...current.kept]
    if(!owned.length)return null
    const lead=signatureLead&&owned.includes(signatureLead)
    const id=lead?signatureLead:owned[signatureCursor++%owned.length]
    signatureLead=null
    return signatureProfile(byId.get(id),!!lead)
  }
  function drawSignature(ctx,profile,progress=0,x=0,y=0,power=1){
    if(!ctx||!profile)return
    const t=Math.max(0,Math.min(1,progress)),fade=Math.max(0,1-t)
    const color=profile.color||SIGNATURE_COLORS.core[0],accent=profile.accent||SIGNATURE_COLORS.core[1]
    const scale=(.78+.38*t)*(power?1.12:1)
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(scale,scale)
    ctx.globalAlpha=Math.min(1,fade*2.45)
    ctx.lineCap='round'
    ctx.lineJoin='round'
    ctx.shadowColor=color
    ctx.shadowBlur=10+profile.tier*5
    const stroke=(width,fill=color)=>{ctx.strokeStyle=fill;ctx.lineWidth=width;ctx.stroke()}
    const line=(x1,y1,x2,y2,width=4,fill=color)=>{
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);stroke(width,fill)
    }
    const arc=(radius,start,end,width=4,fill=color)=>{
      ctx.beginPath();ctx.arc(0,0,radius,start,end);stroke(width,fill)
    }
    const diamond=(radius,fill=color,dx=0,dy=0)=>{
      ctx.beginPath();ctx.moveTo(dx,dy-radius);ctx.lineTo(dx+radius*.55,dy)
      ctx.lineTo(dx,dy+radius);ctx.lineTo(dx-radius*.55,dy);ctx.closePath()
      ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=fill;ctx.lineWidth=2;ctx.stroke()
    }
    ctx.globalAlpha*=.78
    arc(22+40*t,-1.8+t*1.7,.32+t*1.7,4+profile.tier,fade<.45?accent:color)
    if(profile.tier>0)arc(31+46*t,1.1+t*1.5,4.3+t*1.3,2.5+profile.tier*.7,accent)
    ctx.globalAlpha=Math.min(1,fade*2.45)

    if(profile.style==='flurry'){
      for(let i=-2;i<=2;i++)line(-30+i*4,-25-i*5,25+i*4,24-i*5,i===0?6:3.5,i===0?accent:color)
    }else if(profile.style==='slash'){
      line(-30,-27,30,25,7,accent);line(-21,29,35,-18,3.5,color)
    }else if(profile.style==='pierce'){
      for(let i=-2;i<=2;i++)line(-42-i*7,i*8,49-i*10,i*4,i===0?5:3,i===0?accent:color)
    }else if(profile.style==='flash'){
      for(let i=-1;i<=1;i++)line(-44-i*7,i*14,10+i*5,i*9,5-Math.abs(i)*1.5,i?color:accent)
      diamond(17,accent)
    }else if(profile.style==='fang'){
      ctx.beginPath();ctx.moveTo(-28,-29);ctx.quadraticCurveTo(5,-4,-28,29)
      ctx.quadraticCurveTo(-11,0,-28,-29);ctx.fillStyle=color+'b8';ctx.fill();stroke(3,accent)
      ctx.beginPath();ctx.moveTo(28,-29);ctx.quadraticCurveTo(-5,-4,28,29)
      ctx.quadraticCurveTo(11,0,28,-29);ctx.fill();stroke(3,color)
    }else if(profile.style==='clock'){
      arc(30,-Math.PI/2+t*.8,.9+t*.8,6,accent)
      for(const angle of [-Math.PI/2,0,Math.PI/2,Math.PI]){
        line(Math.cos(angle)*24,Math.sin(angle)*24,Math.cos(angle)*32,Math.sin(angle)*32,3,color)
      }
      line(0,0,Math.cos(-1.1+t*2)*21,Math.sin(-1.1+t*2)*21,5,accent)
      diamond(7,color)
    }else if(profile.style==='impact'){
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4+t*.45,r=18+t*13
        line(Math.cos(angle)*r,Math.sin(angle)*r,Math.cos(angle)*(r+18),Math.sin(angle)*(r+18),
          i%2?3:5,i%2?color:accent)
      }
      diamond(16-t*8,accent)
    }else if(profile.style==='gear'){
      ctx.beginPath()
      for(let i=0;i<16;i++){
        const angle=i*Math.PI/8+t*.7,r=i%2?28:38
        const px=Math.cos(angle)*r,py=Math.sin(angle)*r
        if(i)ctx.lineTo(px,py);else ctx.moveTo(px,py)
      }
      ctx.closePath();stroke(4+t*.5,accent)
      for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5])
        diamond(6,color,Math.cos(angle)*22,Math.sin(angle)*22)
    }else if(profile.style==='charge'){
      for(let i=0;i<4;i++){
        const yy=26-i*16-t*12
        ctx.beginPath();ctx.moveTo(-22+i*4,yy+9);ctx.lineTo(i*4,yy);ctx.lineTo(22-i*4,yy+9)
        stroke(4+i*.4,i===0?accent:color)
      }
      diamond(10,accent)
    }else if(profile.style==='petal'||profile.style==='bloom'){
      const petals=profile.style==='bloom'?6:5
      ctx.fillStyle=color+'70'
      for(let i=0;i<petals;i++){
        const angle=i*Math.PI*2/petals+t*.35,r=20+t*10
        ctx.save();ctx.rotate(angle);ctx.beginPath()
        ctx.ellipse(0,-r,8,14+t*4,0,0,Math.PI*2);ctx.fill();stroke(3,accent);ctx.restore()
      }
      diamond(profile.style==='bloom'?10:7,accent)
    }else if(profile.style==='thorn'){
      for(let i=0;i<4;i++){
        const angle=i*Math.PI/2+t*.25
        const x1=Math.cos(angle)*33,y1=Math.sin(angle)*33
        const x2=Math.cos(angle+.3)*(38+t*15),y2=Math.sin(angle+.3)*(38+t*15)
        line(x1,y1,x2,y2,5,accent)
        line(-x2*.55,-y2*.55,-x1*.35,-y1*.35,3,color)
      }
      diamond(11,color)
    }else if(profile.style==='showtime'){
      for(let i=0;i<5;i++){
        const angle=i*Math.PI*.4+t*.5,r=26+Math.sin(i*2)*8+t*9
        diamond(7,i%2?color:accent,Math.cos(angle)*r,Math.sin(angle)*r)
      }
      ctx.beginPath();ctx.moveTo(-28,17);ctx.quadraticCurveTo(0,-36,28,17);stroke(5,accent)
    }else{
      diamond(16-t*6,accent)
      line(-29,-24,29,24,4,color);line(-24,25,25,-25,3,accent)
    }
    if(profile.tier===2){
      ctx.globalAlpha*=.72
      arc(7+52*t,2.2+t,4.4+t,3,'#ff9de2')
      arc(7+52*t,-.9+t,.9+t,2,'#ffe873')
    }
    ctx.restore()
  }
  // 羁绊海克斯的专属触发表现：双层反向星环 + 环绕棱晶 + 比普通卡更大的流派纹章。
  function drawBondHex(ctx,bond,progress=0,x=0,y=0,power=1){
    if(!ctx||!bond)return
    const style=bond.style||'core',palette=SIGNATURE_COLORS[style]||SIGNATURE_COLORS.core
    const t=Math.max(0,Math.min(1,progress)),fade=Math.max(0,1-t)
    const scale=(.96+.3*t)*(power?1.16:1)
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(scale,scale)
    ctx.lineCap='round';ctx.lineJoin='round'
    ctx.shadowColor=palette[0];ctx.shadowBlur=18
    const ring=(radius,start,end,width,color)=>{
      ctx.globalAlpha=Math.min(1,fade*2.7)*.82
      ctx.beginPath();ctx.arc(0,0,radius,start,end)
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
    }
    const diamond=(radius,dx,dy,color)=>{
      ctx.beginPath();ctx.moveTo(dx,dy-radius);ctx.lineTo(dx+radius*.6,dy)
      ctx.lineTo(dx,dy+radius);ctx.lineTo(dx-radius*.6,dy);ctx.closePath()
      ctx.fillStyle=color;ctx.fill()
    }
    ring(30+52*t,-1.7+t*2.3,.45+t*2.3,6.5,palette[1])
    ring(46+62*t,.9+t*2.6,4.8+t*2.3,4.2,palette[0])
    ring(20+34*t,t*1.4,t*1.4+Math.PI*1.35,3.2,palette[1])
    ctx.globalAlpha=Math.min(1,fade*2.7)
    for(let i=0;i<5;i++){
      const angle=-Math.PI*.72+i*Math.PI*.36+t*.9,r=50+t*24
      diamond(i%2?5.5:4,Math.cos(angle)*r,Math.sin(angle)*r,i%2?palette[0]:palette[1])
    }
    drawSignature(ctx,{style,color:palette[0],accent:palette[1],tier:2},t,0,0,power)
    ctx.restore()
  }
  // Outgoing damage after Combat.damage has applied attack and defense.
  function damage(p,amount,ctx={}){
    if(!cardsActive()||!(amount>0))return amount
    const st=current.stacks,type=ctx.type||'',target=ctx.target
    const normal=type==='hit'||type==='jab'
    const tooth=type==='upper'||type==='counter'
    const step=type==='step'||type==='flash'
    let mul=1,flat=0
    if(normal){
      if(has('fist'))mul*=1.15
      mul*=1+Math.min(cap('fist'),st.fist||0)*(has('wushuang')?.012:.008)
      if(has('lianhuan'))mul*=ctx.last?1.25:1.10
      if(ctx.last){
        if(has('lianguan'))flat+=Math.floor((st.fist||0)/10)*2
        if(has('wushuang')&&(st.fist||0)>=50)flat+=12
      }
    }
    if(tooth){
      if(has('liaoya'))mul*=1.35
      if(has('yayin')&&target)mul*=1+.03*Math.min(markCap(),mark(target))
    }
    if(ctx.inField){
      if(has('shizhiren'))mul*=1.20
      if(has('xuya-long')&&(st.pressure||0)>=50)mul*=1.30
    }
    if(type==='punch'||type==='kick'||type==='blast'||type==='air'){
      if(has('zhongquan'))mul*=1.25
    }
    if(type==='blast'&&has('zhongpao'))mul*=1.35
    if(ctx.heavy&&has('luowen'))mul*=1+(st.pressure||0)*(has('xuya-long')?.02:.01)
    if(p){
      if(!step&&(p.afterimage||0)>0&&has('canying'))mul*=1.2
      if((p.thornBuff||0)>0&&has('jingji'))mul*=1.2
      if((p.seaBuff||0)>0&&has('huahai'))mul*=1.3
      if(has('fengzhang')&&(p.shield||0)>0)mul*=1.2
      if(has('beishui')&&p.maxHp&&p.hp/p.maxHp<.35)mul*=1.35
      if((p.breathReady||0)>0&&has('huaxi'))flat+=6
      if(has('genshen')&&(p.rootPct||0)>0)mul*=1+(p.rootPct||0)/100
      if(!step&&(p.afterimage||0)>0&&has('canying'))p.afterimage=0
      if((p.breathReady||0)>0&&has('huaxi'))p.breathReady=0
    }
    let resolved=Math.max(1,Math.round(amount*mul)+flat)
    resolved=commonExpansion.damage(p,resolved,ctx)
    resolved=coldExpansion.damage(p,resolved,ctx)
    return universalDamage(p,Math.max(1,Math.round(resolved)),ctx)
  }
  function bondKindMatch(kind,ctx){
    const type=ctx.type||''
    if(kind==='normal')return type==='hit'||type==='jab'
    if(kind==='tooth')return type==='upper'||type==='counter'
    if(kind==='heavy')return !!ctx.heavy
    if(kind==='auto')return type==='auto'
    return type===kind
  }
  // 在 Hex.hit 结算完原卡效果之后触发。每条羁绊独立计数，可按条件筛选命中类型。
  function triggerBondHexes(p,ctx={}){
    if(!cardsActive()||!p)return []
    const out=[]
    for(const bond of bondHexes()){
      const rule=bond.rule
      if(rule.kinds&&!rule.kinds.some(kind=>bondKindMatch(kind,ctx)))continue
      if(rule.inField&&!ctx.inField)continue
      if(rule.standing&&!p.standing)continue
      if(rule.targetMarks&&mark(ctx.target)<rule.targetMarks)continue
      if(!p.bondCounts)p.bondCounts={}
      const hits=(p.bondCounts[bond.id]||0)+1,need=rule.every||1
      if(hits<need){p.bondCounts[bond.id]=hits;continue}
      p.bondCounts[bond.id]=0
      const proc={id:bond.id,name:bond.name,effect:bond.effect,
        style:bond.style,color:bond.color,accent:bond.accent}
      if(rule.consumeMarks&&ctx.target){
        const taken=Math.min(mark(ctx.target),rule.consumeMarks)
        if(taken>0){
          ctx.target.marks=mark(ctx.target)-taken
          proc.consumeMarks=taken
        }
      }
      if(rule.damage&&ctx.target&&ctx.target.hp>0){
        let amount=rule.damage.base||0
        if(rule.damage.key)amount+=Math.floor((current.stacks[rule.damage.key]||0)/rule.damage.div)*(rule.damage.mul||1)
        amount=Math.round(Math.min(rule.damage.max??999,amount))
        if(amount>0){
          ctx.target.hp=Math.max(0,ctx.target.hp-amount)
          proc.damage=amount
        }
      }
      if(rule.energy){
        const got=Math.min(rule.energy,Math.max(0,100-(p.energy||0)))
        if(got>0){p.energy=(p.energy||0)+got;proc.energy=got}
      }
      if(rule.heal){
        const got=healPlayer(p,rule.heal)
        if(got>0)proc.heal=got
      }
      if(rule.shield){
        const before=p.shield||0
        if(before<25)p.shield=Math.min(25,before+rule.shield)
        if(p.shield>before)proc.shield=p.shield-before
      }
      if(rule.cd&&p.cd){
        const reduced={}
        for(const [slot,amount] of Object.entries(rule.cd)){
          if(!Number.isFinite(p.cd[slot])||p.cd[slot]<=0)continue
          const next=Math.max(0,p.cd[slot]-amount)
          if(p.cd[slot]-next>0){reduced[slot]=Math.round((p.cd[slot]-next)*1000)/1000;p.cd[slot]=next}
        }
        if(Object.keys(reduced).length)proc.cooldown=reduced
      }
      if(rule.gain){
        const gained={}
        for(const [key,amount] of Object.entries(rule.gain)){
          const got=gain(key,amount)
          if(got>0)gained[key]=got
        }
        if(Object.keys(gained).length)proc.gain=gained
      }
      if(rule.marks&&ctx.target){
        const before=mark(ctx.target),next=Math.min(markCap(),before+rule.marks)
        if(next>before){ctx.target.marks=next;proc.marks=next-before}
      }
      out.push(proc)
    }
    return out
  }
  // Called after damage lands. Mutates player energy/health/timers and target marks.
  function hit(p,ctx={}){
    const ev={energy:0,heal:0,detonate:0,marks:0,echo:false,bondHexes:[],events:[]}
    if(!cardsActive())return ev
    const type=ctx.type||'',target=ctx.target,inField=!!ctx.inField
    const normal=type==='hit'||type==='jab'
    const tooth=type==='upper'||type==='counter'
    const step=type==='step'||type==='flash'
    const heavy=!!ctx.heavy
    const add=n=>{
      if(!(n>0))return
      p.energy=Math.min(100,(p.energy||0)+n)
      ev.energy+=n
    }
    const heal=n=>{
      const got=healPlayer(p,n)
      ev.heal+=got
      return got
    }
    if(has('jianru'))gain('will',1)
    if(has('xueshi'))heal(1)
    if(has('huaban')){
      gain('hits',1)
      if((current.stacks.hits||0)%3===0)heal(2)
    }
    if(normal&&cap('fist')){
      p.fistProgress=(p.fistProgress||0)+1
      if(has('qishi')||p.fistProgress>=2){
        gain('fist',1)
        p.fistProgress=0
      }
    }
    if(tooth&&has('huimaqiang')&&!p.toothFollowup&&!p.toothAgain)p.toothAgain=1.2
    if(target&&(tooth||normal&&ctx.last)){
      let added=0
      if(tooth){
        if(has('yayin'))added++
        if(has('moya'))added+=2
        if(has('wanyaguizong'))added++
      }else if(markUsers.some(has))added=1
      if(added){
        ev.marks=Math.min(added,Math.max(0,markCap()-mark(target)))
        target.marks=mark(target)+ev.marks
      }
    }
    if(step){
      if(has('canying'))p.afterimage=1.5
      if(has('huiqi')){
        p.cd=p.cd||{}
        p.cd.step=Math.max(0,(p.cd.step||0)-.6)
        add(8)
        ev.events.push({kind:'recycle'})
      }
      if(has('lianshan')&&target&&target.hp>0&&!ctx.bossEcho){
        echoes.push({target,amount:12,left:.8})
        ev.echo=true
      }
    }
    if(inField&&has('xunhuan'))add(4)
    if(heavy){
      if(has('xuneng')&&!inField)add(5)
      if(has('xunya'))add(4)
      if(has('zhongquan'))add(3)
      if(has('luowen'))gain('pressure',1)
      if(has('gaoya')&&(current.stacks.pressure||0)>=10)add(Math.floor((current.stacks.pressure||0)/10))
      if(type==='blast'&&has('zhongpao')&&ctx.full)add(10)
    }
    if(type==='auto'&&has('quanzidong'))add(4)
    commonExpansion.hit(p,ctx,ev);coldExpansion.hit(p,ctx,ev)
    if(target?.hp>0&&ev.marks)target.hp=Math.max(0,target.hp-2*ev.marks)
    if(tooth&&target){
      if(has('moya')&&mark(target)>=3)heal(Math.floor(mark(target)/3))
      if(has('wanyaguizong')&&mark(target)>=8&&(target.detonateAt||0)<=(p.hexTime||0)+1e-9){
        target.detonateAt=(p.hexTime||0)+4
        target.marks-=8
        ev.detonate=80
        target.hp=Math.max(0,target.hp-ev.detonate)
        ev.events.push({kind:'detonate',amount:ev.detonate,target})
      }
    }
    if(ev.fieldPlus)p.hexFieldPlus=(p.hexFieldPlus||0)+ev.fieldPlus
    universalEvent('hit',p,ctx,ev)
    const bondProcs=triggerBondHexes(p,ctx)
    if(bondProcs.length){
      ev.bondHexes.push(...bondProcs)
      for(const bond of bondProcs)ev.events.push({kind:'bondHex',...bond})
    }
    ev.signature=nextSignature()
    return ev
  }
  // Called after an enemy dies.
  function kill(p,ctx={}){
    const ev={fieldPlus:0,bloom:false,heal:0,events:[]}
    if(!cardsActive())return ev
    if(has('yizhan'))ev.heal+=healPlayer(p,3)
    if(has('yuezhan'))gain('will',1)
    if(has('diejiaolong'))gain('dragon',1)
    if(has('bozhong')){
      gain('bud',1)
      if((current.stacks.bud||0)>=30&&has('baihua')){
        p.hp=p.maxHp
        ev.bloom=true
        ev.events.push({kind:'bloom'})
      }
    }
    if(has('shengen'))ev.heal+=healPlayer(p,3)
    if(has('huazhong'))gain('seed',1)
    if(has('huahai'))p.seaBuff=4
    if(has('shizhiren')&&ctx.inField&&(p.fieldExtensions||0)<5){
      p.fieldExtensions=(p.fieldExtensions||0)+1
      ev.fieldPlus=.4
      ev.events.push({kind:'fieldPlus'})
    }
    commonExpansion.kill(p,ctx,ev);coldExpansion.kill(p,ctx,ev)
    universalEvent('kill',p,ctx,ev)
    return ev
  }
  // Called before hp is subtracted. Shields, flat reduction and death saves live here.
  function hurt(p,amount,ctx={}){
    const ev={damage:amount,saved:false,crown:0,absorbed:0,events:[]}
    if(!cardsActive())return ev
    let d=amount
    if(has('tiegu'))d-=2
    if(ctx.inField){
      if(has('huti'))d*=.75
      if(has('juedui'))d*=.75
    }
    if(has('changakai')&&p.standing)d*=.7
    d=commonExpansion.hurt(p,d,ctx,ev)
    d=coldExpansion.hurt(p,d,ctx,ev)
    d=universalHurt(p,d,ctx,ev)
    if((p.shield||0)>0&&d>0){
      const absorbed=Math.min(p.shield,Math.max(0,d))
      p.shield-=absorbed
      d-=absorbed
      ev.absorbed=absorbed
    }
    if(d>0&&has('huazhong')&&(current.stacks.seed||0)>0){
      const layers=current.stacks.seed
      current.stacks={...current.stacks,seed:layers-1}
      postStacks()
      d=Math.max(0,d-5)
      ev.seed=layers
      if(has('jingjiwang'))ev.crown=10*layers
    }
    if(d>0&&has('jingji'))p.thornBuff=3
    if(has('buqu')&&!p.steadfastUsed&&d>=p.hp&&p.hp>0){
      p.steadfastUsed=true
      d=Math.max(0,p.hp-1)
      ev.saved=true
      ev.events.push({kind:'steadfast'})
    }
    ev.damage=Math.max(0,Math.round(d))
    commonExpansion.afterHurt?.(p,ev.damage,ctx,ev)
    coldExpansion.afterHurt?.(p,ev.damage,ctx,ev)
    universalEvent('afterHurt',p,ev.damage,ctx,ev)
    return ev
  }
  // Called once per simulation frame. Returns auto-attack, auto-field, echoes.
  function tick(p,dt,ctx={}){
    const ev={openField:false,auto:false,echoes:[],heal:0,energy:0,shield:false}
    if(!cardsActive())return ev
    for(const key of ['thornBuff','seaBuff','afterimage','toothAgain'])
      if((p[key]||0)>0)p[key]=Math.max(0,p[key]-dt)
    if(has('wanyaguizong'))p.hexTime=(p.hexTime||0)+dt
    p.standing=!!ctx.standing
    const healTick=n=>{
      p.healTick=(p.healTick||0)+n
      const whole=Math.floor(p.healTick)
      if(whole<=0)return
      p.healTick-=whole
      ev.heal+=healPlayer(p,whole)
    }
    if((p.seaBuff||0)>0&&has('huahai'))healTick(2*dt)
    if(ctx.inField){
      const rate=(has('huichun')?3:0)+(has('juedui')?4:0)
      if(rate)healTick(Math.min(6,rate)*dt)
    }
    if(ctx.standing){
      p.standTime=(p.standTime||0)+dt
      if(has('huaxi')&&p.standTime>=1.5)p.breathReady=1
      if(has('zhanfang'))healTick(3*dt)
      if(has('changakai')){
        healTick(6*dt)
        p.everStand=(p.everStand||0)+dt
        if(p.everStand>=4){
          p.everStand-=4
          if((p.shield||0)<20){
            p.shield=Math.min(20,(p.shield||0)+10)
            ev.shield=true
          }
        }
      }
      if(has('genshen'))p.rootPct=Math.min(18,Math.floor(p.standTime)*3)
    }else{
      p.standTime=0
      p.rootPct=0
      p.everStand=0
    }
    if(has('zidongxuya')){
      p.autoCharge=(p.autoCharge||0)+dt
      while(p.autoCharge>=3){
        p.autoCharge-=3
        p.energy=Math.min(100,(p.energy||0)+4)
        ev.energy+=4
      }
    }
    if(has('zidongquantao')){
      const wait=has('quanzidong')?2.5:4
      p.autoGlove=(p.autoGlove||0)+dt
      if(p.autoGlove>=wait){p.autoGlove=0;ev.auto=true}
    }else p.autoGlove=0
    if(has('quanzidong')&&ctx.canField&&!ctx.inField&&(p.energy||0)>=100)ev.openField=true
    for(const echo of echoes){
      echo.left-=dt
      if(echo.left<=0){
        echo.done=true
        // A stale echo fizzles when its target already died before it landed.
        if(echo.target&&echo.target.hp>0){
          echo.target.hp=Math.max(0,echo.target.hp-echo.amount)
          ev.echoes.push(echo)
        }
      }
    }
    echoes=echoes.filter(echo=>!echo.done)
    commonExpansion.tick(p,dt,ctx,ev);coldExpansion.tick(p,dt,ctx,ev)
    universalEvent('tick',p,dt,ctx,ev)
    return ev
  }
  function fieldBonus(){
    if(!cardsActive())return 0
    let extra=0
    if(has('diejiaolong')&&(current.stacks.dragon||0)>=20)extra+=1
    if(has('juedui'))extra+=1
    if(has('xuya-long')&&(current.stacks.pressure||0)>=50)extra+=2
    return extra+(commonExpansion.fieldBonus?.()||0)+(coldExpansion.fieldBonus?.()||0)
  }
  function fieldStart(p){
    if(!cardsActive())return 0
    let gain=0
    p.fieldExtensions=0
    if(has('juneng'))gain+=20
    if(has('xunhuan'))gain+=45
    gain=commonExpansion.fieldStart(p,gain)
    gain=coldExpansion.fieldStart(p,gain)
    if(newUniversalHeld()){
      const base=gain
      let extra=0
      universalResources(p,null,()=>{for(const x of universalExpansions)extra+=(x.fieldStart?.(p,base)??base)-base})
      gain=base+Math.max(0,Math.min(18,extra))
    }
    if(gain)p.energy=Math.min(100,(p.energy||0)+gain)
    return gain
  }
  // This legacy card is broad; the active 蓄势 specifically describes I/old I→U.
  function fieldChargeSpeed(){return has('cold-chargefast')?1.25:1}
  function chargeSpeed(type){
    return (has('xuli')?1.25:1)*(commonExpansion.chargeSpeed?.(type)||1)*(coldExpansion.chargeSpeed?.(type)||1)
  }
  function rangeScale(type){
    return (type==='blast'&&has('zhongpao')?1.4:1)*(commonExpansion.rangeScale?.(type)||1)*(coldExpansion.rangeScale?.(type)||1)
  }
  function stepCharges(base=2){
    let count=base+(has('lianshan')?1:0)
    count=commonExpansion.stepCharges?.(count)??count
    return coldExpansion.stepCharges?.(count)??count
  }
  function cast(p,type,ctx={}){
    const tune=coldExpansion.cast?.(p,type,ctx)||{}
    universalEvent('cast',p,type,ctx)
    return tune
  }
  function canTooth(p,record){
    return !!record||has('huimaqiang')&&p.toothAgain>0
  }
  function canRecover(p){return has('cold-restarter')&&coldExpansion.canRecover(p)}
  function toothWindow(base=2){
    return coldExpansion.toothWindow?.(base)??base
  }
  function stackList(){
    const out=[]
    if(cap('fist')>0)out.push(['拳意',stack('fist'),cap('fist')])
    if(cap('will')>0)out.push(['战意',stack('will'),cap('will')])
    if(cap('dragon')>0)out.push(['龙鳞',stack('dragon'),cap('dragon')])
    if(cap('bud')>0)out.push(['花苞',stack('bud'),cap('bud')])
    if(cap('pressure')>0)out.push(['蓄压',stack('pressure'),cap('pressure')])
    if(cap('seed')>0)out.push(['花种',stack('seed'),cap('seed')])
    return out
  }
  function stackText(){
    return stackList().map(([name,value,max])=>'　'+name+' '+value+'/'+max).join('')
  }

  function attach(value,hero=null){
    currentHero=hero
    current=normalize(value)
    clearExitGuide()
    signatureLead=null
    signatureCursor=0
    syncExpansionOwnership()
    echoes=[]
    attached=true
    locked=!!current.pending
    if(listening)return
    listening=true
    addEventListener('message',event=>{
      if(event.source!==parent||!event.data||typeof event.data!=='object')return
      if(event.data.type==='hex-apply'){
        current=normalize(event.data.hex)
        signatureLead=byId.has(event.data.cardId)?event.data.cardId:null
        signatureCursor=0
        syncExpansionOwnership()
        locked=false
        for(const listener of listeners)listener({card:byId.get(event.data.cardId),hex:current})
      }else if(event.data.type==='hex-cancel'){
        locked=false
        for(const listener of listeners)listener({cancelled:true,hex:current})
      }else if(event.data.type==='hex-sync'&&event.data.hex){
        current=normalize(event.data.hex)
        syncExpansionOwnership()
      }
    })
  }
  // Tell the host once per sandbox, and only after a real orb was created.
  function notifyDrop(){
    if(dropNotified||!attached||typeof parent==='undefined'||parent===window)return
    dropNotified=true
    parent.postMessage({type:'hex-drop'},'*')
  }
  function open(){
    if(!attached||locked||current.pending)return false
    locked=true
    parent.postMessage({type:'hex-open'},'*')
    return true
  }
  // 普攻键上的拾取进度：0.8 秒前不显示，之后从 0 填满到 1.5 秒确认。
  function holdUi(hold){
    if(!(hold>=SHOW_TIME))return 0
    return Math.min(1,(hold-SHOW_TIME)/(HOLD_TIME-SHOW_TIME))
  }
  // Quick pickup displays the action immediately; combat still uses the
  // existing timed progress bar and confirmation.
  function pickupUi(orb,cleared){
    if(!orb)return null
    if(cleared)return {instant:true,progress:1}
    const progress=holdUi(orb.hold)
    return progress>0?{instant:false,progress}:null
  }
  // Scene-exit guidance lives in the sandbox only. A dropped orb is never
  // fabricated or auto-claimed; the original long-hold/host selection owns it.
  let exitWarning=false
  const unclaimed=orbs=>orbs.filter(o=>!o.used&&Number.isFinite(o.x))
  function clearExitGuide(){exitWarning=false}
  function exitGate(orbs,attempt=true){
    const pending=unclaimed(orbs).length>0
    if(!pending)exitWarning=false
    else if(attempt)exitWarning=true
    return pending
  }
  function exitGuideActive(orbs){return exitGate(orbs,false)&&exitWarning}
  function drawExitGuide(ctx,orbs,playerX,cameraX,yOf,time=0){
    if(!exitGuideActive(orbs))return false
    const pending=unclaimed(orbs).sort((a,b)=>Math.abs(a.x-playerX)-Math.abs(b.x-playerX)),o=pending[0]
    const x=o.x-cameraX,y=yOf(o),pulse=Math.sin(time*7)*.5+.5
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 22px sans-serif';ctx.lineJoin='round'
    ctx.fillStyle='#17213cee';ctx.strokeStyle='#f4d782';ctx.lineWidth=2.5
    ctx.beginPath();if(ctx.roundRect)ctx.roundRect(310,136,660,45,13);else ctx.rect(310,136,660,45);ctx.fill();ctx.stroke()
    ctx.fillStyle='#fff7d1';ctx.fillText('还有海克斯未拾取，靠近法球按普攻拾取（剩余 '+pending.length+'）',640,159,635)
    const off=x<58||x>1222,ax=off?(x<58?42:1238):x,ay=off?Math.max(238,Math.min(470,y)):Math.max(222,Math.min(550,y-68-pulse*13))
    ctx.translate(ax,ay)
    if(off)ctx.rotate(x<58?Math.PI/2:-Math.PI/2)
    ctx.scale(1+pulse*.13,1+pulse*.13)
    ctx.shadowColor='#80fff4';ctx.shadowBlur=9+pulse*8
    ctx.beginPath();ctx.moveTo(-13,-25);ctx.lineTo(13,-25);ctx.lineTo(13,-5);ctx.lineTo(28,-5);ctx.lineTo(0,25);ctx.lineTo(-28,-5);ctx.lineTo(-13,-5);ctx.closePath()
    ctx.fillStyle='#80fff1';ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#132b38';ctx.lineWidth=5;ctx.stroke()
    ctx.strokeStyle='#f1fffa';ctx.lineWidth=2;ctx.stroke()
    ctx.restore();return true
  }
  function onChange(listener){
    listeners.add(listener)
    return ()=>listeners.delete(listener)
  }
  return {MAX_ACTIVE,MAX_LUCK,MAX_DICE,SHOW_TIME,HOLD_TIME,holdUi,pickupUi,exitGate,exitGuideActive,clearExitGuide,drawExitGuide,tiers,owners:OWNERS,cards,card:id=>byId.get(id),valid,begin,normalize,normalizeStacks,
    draw,offer,pick,replace,discard,keep,reroll,addDice,pruneStacks,availableTiers,tierChances,affinity,bondHexes,bondHexPreview,bondRecipes,rollsDrop,modifiers,taken,speed,pickupRadius,
    fruitHeal,speedFruit,shouldDrop,pool,poolFor,
    has,cap,gain,stack,stacks,markCap,damage,hit,kill,hurt,tick,fieldBonus,fieldStart,chargeSpeed,fieldChargeSpeed,rangeScale,
    stepCharges,stackList,stackText,cast,toothWindow,canTooth,canRecover,heal:healPlayer,signature:nextSignature,signatureProfile,
    drawSignature,drawBondHex,
    attach,notifyDrop,open,onChange,pending:()=>current.pending,activeCount:()=>current.active.length,
    keptCount:()=>current.kept.length,luck:()=>current.luck,dice:()=>current.dice,state:()=>current}
}
