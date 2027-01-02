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
    'common-padding','common-pocket','universal-a-anticipate',
    'universal-b-impact-spring','universal-b-warm-thread',
    'universal-c-cross-cd',
    'yizhan','tiegu','xuneng','yuezhan','buffet','saver','heavy-fist',
    'common-field-medic',
    'common-retort','universal-a-loaded','universal-c-cast-trio',
    'buqu','xueshi','diejiaolong','reckless','common-field-shield',
    'common-reserve','common-rotation','universal-b-strong-shield-repay',
    'qishi','lianhuan','cold-marknormal','liaoya','cold-toothenergy','huti',
    'cold-fieldtime','cold-fieldentry','yayin','cold-marktooth','cold-markstep',
    'cold-chargef','cold-reach','cold-toothrange','cold-fullkick',
    'cold-inch','cold-boomerang','cold-stepshadow','cold-contagion','cold-lockjaw','cold-itchy',
    'moya','huichun','shizhiren','lianguan','cold-jabflow',
    'cold-chargeguard','cold-toothshield','cold-toothpayback','cold-markheavy','cold-markpop','cold-chainvar',
    'cold-retort','cold-slam','cold-markbomb',
    'huimaqiang','wanyaguizong','juedui','wushuang','cold-fistfinish',
    'cold-stepcharge','cold-fullblast','cold-markpierce','cold-onepunch','cold-rewind',
    'maigei-hop','maigei-edge','maigei-edgeJ','maigei-uCdr','maigei-uReach',
    'maigei-iQuick','maigei-oCdr','maigei-kJump',
    'maigei-kTime','maigei-uiTime','maigei-uiReach','maigei-longJ','maigei-second','maigei-iReach','maigei-oWind',
    'maigei-finish','maigei-jStep',
    'maigei-edgeBack','maigei-edgeCast','maigei-uEnd','maigei-oLast','maigei-oArmor','maigei-kStep','maigei-kDrill','maigei-jReach',
    'maigei-ioReach','maigei-edgeStart','maigei-uFan','maigei-uCount','maigei-iWide',
    'maigei-kHeart','maigei-kCycle','maigei-ojEnd',
    'maigei-jianlai','maigei-juhe','maigei-skewer','maigei-flower',
    'maigei-catch','maigei-curtain','maigei-lasso',
    'maigei-cleave','maigei-myriad','maigei-sever',
    'common-woodfish','common-scam','common-blame','common-melon','common-repeater','common-coin',
    'common-playdead','common-koi','common-installment','common-blindbox','common-stand',
    'maigei-qi','maigei-bogo'
  ])
  const STACK_KEYS=Object.freeze(['fist','will','dragon','bud','pressure','seed','hits'])
  const SIGNATURE_STYLES=Object.freeze({
    '连击':'flurry','连招':'flurry','普攻':'slash','剑心':'edge','拔刀斩':'slash',
    '连刺':'pierce','一闪':'flash','身法':'flash','闪身':'flash','回牙':'fang','牙印':'fang',
    '时停':'clock','冲拳蓄踢':'impact','重击':'impact','自动化':'gear',
    '蓄压循环':'charge','蓄压叠层':'charge','花愈':'petal','站桩':'petal','荆棘':'thorn',
    '花苞':'bloom','侬撒宁啊！':'showtime',
    '通用':'core','经典通用':'core',
    '通用·战斗':'bomb','通用·防御':'shield','通用·资源':'bolt','通用·循环':'loop',
    '通用·恢复':'heart','通用·战术':'tactics','通用·轮转':'loop','通用·大招':'crown'
  })
  const SIGNATURE_COLORS=Object.freeze({
    slash:['#7ef2ff','#fff3a3'],flurry:['#9fe8ff','#ffe36d'],pierce:['#d9fbff','#75bfff'],
    flash:['#c7a7ff','#fff0ff'],fang:['#ff738d','#ffd36e'],clock:['#72f4ff','#bda8ff'],
    impact:['#ffb44d','#ffe87d'],gear:['#9ed4ff','#c5fff0'],charge:['#62ffd0','#b7ff78'],
    petal:['#ff9dcc','#ffe2f0'],thorn:['#c9ff62','#79ffc9'],bloom:['#ffd86b','#ff9bcb'],
    showtime:['#ffe36d','#ff7ccf'],core:['#8fe8ff','#d2b8ff'],
    shield:['#8fd8ff','#f0fbff'],bolt:['#ffe94d','#fff8b8'],heart:['#ff8fb1','#ffdbe6'],
    loop:['#8dffc8','#e2fff0'],tactics:['#ffd27a','#fff4d0'],bomb:['#ff975a','#ffe3bd'],
    crown:['#ffd873','#fff6bd'],edge:['#bff5ff','#ffffff']
  })
  // 单卡专属纹章：优先于按流派取图，让同流派的不同卡也有各自的样子。
  const CARD_SIGNATURE=Object.freeze({
    gongji:'impact',tipo:'heart',zhuanzhu:'clock',jianru:'flurry',
    yizhan:'heart',tiegu:'shield',xuneng:'bolt',yuezhan:'flurry',
    buqu:'shield',xueshi:'heart',beishui:'bomb',diejiaolong:'charge',reckless:'bomb',
    skin:'shield',shoes:'flash',battery:'bolt',ranged:'shield',melee:'shield',
    buffet:'heart',saver:'loop','heavy-fist':'impact',
    huichun:'heart','cold-toothshield':'shield','cold-chargeguard':'shield',
    'cold-stepguard':'shield','cold-fieldentry':'shield','maigei-oArmor':'shield',
    'maigei-kHeart':'edge','maigei-edgeStart':'edge','common-woodfish':'heart'
  })
  // 专属命中特效：每张现役卡绑定一种随命中进度播放的动画，由 drawSignature 统一绘制，五关共用。
  const CARD_FX=Object.freeze({
    'gongji':'burst','beishui':'burst','heavy-fist':'burst','reckless':'burst','common-retort':'burst','universal-b-strong-shield-repay':'burst','cold-fullkick':'burst','cold-punchkick':'burst','cold-fullblast':'burst',
    'common-scam':'scam',
    'maigei-longJ':'blades','maigei-second':'blades','maigei-hop':'blades','maigei-finish':'blades','maigei-jReach':'blades','maigei-jStep':'blades','maigei-backJ':'blades','maigei-edge':'blades','maigei-edgeBack':'blades','maigei-edgeCast':'blades',
    'maigei-uReach':'thrust','maigei-uCdr':'thrust','maigei-uFoot':'thrust','maigei-uEnd':'thrust','maigei-uI':'thrust','maigei-uFan':'thrust','maigei-uCount':'thrust','maigei-kDrill':'thrust','maigei-ioReach':'thrust',
    'maigei-iReach':'crescent','maigei-iQuick':'crescent','maigei-iCdr':'crescent','maigei-iWalk':'crescent','maigei-iWide':'crescent','maigei-ikPower':'crescent',
    'shoes':'afterimage','cold-stepguard':'afterimage','cold-stepe':'afterimage','cold-steppunch':'afterimage','cold-stepcharge':'afterimage','maigei-edgeFoot':'afterimage','maigei-oWind':'afterimage','maigei-oCdr':'afterimage','maigei-oDmg':'afterimage','maigei-oLast':'afterimage','maigei-oU':'afterimage','maigei-oDouble':'afterimage','maigei-kStep':'afterimage','maigei-ojEnd':'afterimage',
    'xuneng':'bolts','battery':'bolts','common-pocket':'bolts','common-reserve':'bolts','universal-b-blocked-breath':'bolts','universal-c-follow-basic':'bolts','universal-c-silent-hit':'bolts',
    'tiegu':'shield','buqu':'shield','skin':'shield','ranged':'shield','melee':'shield','common-padding':'shield','common-armorer':'shield','common-field-shield':'shield','cold-chargeguard':'shield','cold-toothshield':'shield','cold-markshield':'shield','maigei-oArmor':'shield','huti':'shield',
    'tipo':'heal','yizhan':'heal','xueshi':'heal','buffet':'heal','common-field-medic':'heal','universal-b-warm-thread':'heal','huichun':'heal',
    'zhuanzhu':'clock','shizhiren':'clock','juedui':'clock','cold-fieldtime':'clock','cold-fieldentry':'clock','cold-fieldstep':'clock',
    'jianru':'chain','yuezhan':'chain','qishi':'chain','lianhuan':'chain','lianguan':'chain','wushuang':'chain','cold-reach':'chain','cold-jabflow':'chain','cold-fistfinish':'chain','cold-chainstep':'chain','cold-chainvar':'chain',
    'liaoya':'fang','yayin':'fang','moya':'fang','huimaqiang':'fang','wanyaguizong':'fang','cold-toothrange':'fang','cold-toothenergy':'fang','cold-toothhurt':'fang','cold-toothpayback':'fang','cold-toothcycle':'fang','cold-marknormal':'fang','cold-markstep':'fang','cold-marktooth':'fang','cold-markheavy':'fang','cold-markpop':'fang','cold-markpierce':'fang',
    'diejiaolong':'dragon','cold-chargef':'dragon',
    'universal-c-field-rest':'crown','maigei-edgeStart':'crown','maigei-kJump':'crown','maigei-kTime':'crown','maigei-kHeart':'crown','maigei-kCycle':'crown',
    'saver':'cycle','common-reflection':'cycle','common-rotation':'cycle','universal-b-impact-spring':'cycle','universal-c-cross-cd':'cycle','universal-c-cast-trio':'cycle','universal-c-exact-relay':'cycle','maigei-uiTime':'cycle','maigei-uiReach':'cycle',
    'universal-a-anticipate':'tactics','universal-a-toolbox':'tactics','universal-a-loaded':'tactics',
    'common-blame':'chain','common-melon':'heal','common-repeater':'afterimage','common-coin':'burst',
    'common-playdead':'shield','common-koi':'cycle','common-installment':'clock',
    'common-blindbox':'tactics','common-stand':'shadow',
    'common-woodfish':'woodfish',
    'cold-inch':'inch',
    'cold-boomerang':'boomerang',
    'cold-stepshadow':'afterimage','cold-contagion':'fang','cold-lockjaw':'lockjaw','cold-itchy':'fang',
    'cold-retort':'parry','cold-slam':'slam','cold-markbomb':'fangbomb','cold-onepunch':'onepunch','cold-rewind':'rewind',
    'maigei-qi':'wave','maigei-edgeJ':'wave',
    'maigei-jianlai':'jianlai','maigei-juhe':'iaido','maigei-skewer':'skewer','maigei-flower':'flower',
    'maigei-catch':'catch','maigei-curtain':'curtain','maigei-lasso':'lasso',
    'maigei-cleave':'cleave','maigei-myriad':'myriad','maigei-sever':'sever',
    'maigei-bogo':'shadow',
  })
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
      effect:'每关一次：受到致死伤害时保留 1 点生命并金身 2 秒（无敌），同时震倒全场敌人 1.5 秒；金身期间每次击杀回复 3 点生命。'},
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
      effect:'第五段普攻和回牙各附 1 层牙印（新增每层 +2 伤害）。回牙消耗 8 层引爆 80 伤害，并震倒全场 0.8 秒、回复 6 点能量（同一目标间隔 4 秒）。'},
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
      }))),
    // 整活卡：机制先行、带专属特效，替换掉几张纯数值卡。
    {id:'common-woodfish',owner:'common',tier:0,unlock:1,kind:'通用·恢复',name:'敲木鱼',
      effect:'每次有效命中敲一下木鱼、功德 +1；攒满 10 点触发「功德圆满」：回复 4 点生命、获得 4 点能量，震退并硬直全场敌人 1 秒。'},
    {id:'common-blame',owner:'common',tier:0,unlock:1,kind:'通用·战斗',name:'甩锅',
      effect:'实际受伤后把这次伤害的一半记在锅上：下一次有效命中连锅甩给目标（4 秒一次）。'},
    {id:'common-melon',owner:'common',tier:0,unlock:1,kind:'通用·恢复',name:'吃瓜',
      effect:'站定 1 秒掏出西瓜啃：每秒回复 2 点生命（最多 3 秒）；啃瓜时被打断，瓜皮飞出滑倒全场敌人 1 秒。'},
    {id:'common-repeater',owner:'common',tier:0,unlock:1,kind:'通用·战斗',name:'复读机',
      effect:'每第 3 次有效命中，0.25 秒后把这一击再读一遍（追加 50% 伤害）。'},
    {id:'common-coin',owner:'common',tier:0,unlock:1,kind:'通用·战斗',name:'抛硬币',
      effect:'每 4 秒抛一次硬币：正面这一击伤害 ×2，反面回复 2 点能量。'},
    {id:'common-scam',owner:'common',tier:1,unlock:1,kind:'通用·战斗',name:'碰瓷',
      effect:'实际受伤后 3 秒内，下一次有效命中触发「赔钱！」：把这次伤害原样砸回袭击者并硬直 1.2 秒。'},
    {id:'common-playdead',owner:'common',tier:1,unlock:1,kind:'通用·防御',name:'装死',
      effect:'生命首次低于 25% 时自动倒地装死 1.5 秒：期间不掉血，起身后的第一击必定暴击（10 秒一次）。'},
    {id:'common-koi',owner:'common',tier:1,unlock:1,kind:'通用·防御',name:'锦鲤',
      effect:'受击时 30% 概率完全无伤，锦鲤游过并回复 4 点能量。'},
    {id:'common-installment',owner:'common',tier:1,unlock:1,kind:'通用·防御',name:'分期付款',
      effect:'受到的伤害只先扣 1/4，剩下 3/4 分成 3 期每秒扣 1 期；每期最多扣到 1 血，不会直接扣死。'},
    {id:'common-blindbox',owner:'common',tier:2,unlock:1,kind:'通用·资源',name:'盲盒',
      effect:'每击杀 8 个敌人开一次盲盒，随机开出：回血 10 / 护盾 15 / 能量 20 / 伤害 ×1.5 持续 6 秒。'},
    {id:'common-stand',owner:'common',tier:2,unlock:1,kind:'通用·战斗',name:'替身',
      effect:'每 3 次有效命中，身后冒出一个替身替你补一拳：追加这一击 100% 的伤害。'},
    {id:'cold-inch',owner:'lengmian-junman',tier:0,unlock:1,kind:'连击',name:'得寸进尺',
      effect:'连续命中同一目标时，每层伤害 +1（最多 +8）；叠满 8 层后的下一击「横扫」：额外 +12 伤害、硬直目标 0.8 秒并重置层数。'},
    {id:'cold-boomerang',owner:'lengmian-junman',tier:1,unlock:1,kind:'回牙',name:'回旋牙',
      effect:'回牙命中后牙齿绕回来再咬一口：0.6 秒后追加这一口 60% 的伤害（至少 5）并再叠 1 层牙印。'},
    {id:'cold-stepshadow',owner:'lengmian-junman',tier:0,unlock:1,kind:'身法',name:'顺身残影',
      effect:'顺身命中后留下残影：0.45 秒后残影再补一拳，追加这一击 60% 的伤害并再叠 1 层牙印。'},
    {id:'cold-contagion',owner:'lengmian-junman',tier:0,unlock:1,kind:'牙印',name:'牙印传染',
      effect:'回牙命中已带 2 层以上牙印的目标，「传染」复制一半牙印（最多 +4 层）并追加 3×复制层数的伤害（每 2 秒一次）。'},
    {id:'cold-lockjaw',owner:'lengmian-junman',tier:0,unlock:1,kind:'牙印',name:'咬住不放',
      effect:'回牙命中后死死咬住目标：之后 3 秒每秒受到 5 点伤害（每 2.5 秒才能再咬一次）。'},
    {id:'cold-itchy',owner:'lengmian-junman',tier:0,unlock:1,kind:'回牙',name:'牙痒痒',
      effect:'每 5 次有效命中后牙痒难耐：下一次回牙额外补一记 60% 的回咬并回复 5 点能量。'},
    {id:'cold-retort',owner:'lengmian-junman',tier:1,unlock:1,kind:'回牙',name:'以牙还牙',
      effect:'受伤后 0.35 秒内回牙命中＝完美弹反：追加刚才所受的伤害（最多 30）、回复 8 点能量并硬直目标 1 秒（每 2 秒一次）。'},
    {id:'cold-slam',owner:'lengmian-junman',tier:1,unlock:1,kind:'冲拳蓄踢',name:'千斤坠',
      effect:'满蓄踢或满蓄冲击拳命中时把敌人踢上天再重重砸下：0.5 秒后追加 16 点伤害（每 2 秒一次）。'},
    {id:'cold-markbomb',owner:'lengmian-junman',tier:1,unlock:1,kind:'牙印',name:'牙印炸弹',
      effect:'回牙命中带 4 层以上牙印的目标会贴上一颗牙印炸弹：消耗最多 8 层牙印，0.8 秒后引爆，每层造成 6 点伤害（每 3 秒一次）。'},
    {id:'cold-onepunch',owner:'lengmian-junman',tier:2,unlock:1,kind:'冲拳蓄踢',name:'一拳超人',
      effect:'满蓄冲击拳或满蓄踢命中时一拳震倒全场：追加 24 点伤害并使全场敌人硬直 1.5 秒（每 6 秒一次）。'},
    {id:'cold-rewind',owner:'lengmian-junman',tier:2,unlock:1,kind:'时停',name:'倒带',
      effect:'每关一次：受到致死伤害时时间倒带，生命回到 1.5 秒前的数值（至少保留 25% 生命上限）。'},
    {id:'maigei-qi',owner:'maigei',tier:0,unlock:1,kind:'普攻',name:'剑气追魂',
      effect:'第三剑命中后 0.55 秒追出一道剑气：对同一目标追加这一击 60% 的伤害（至少 5）。'},
    {id:'maigei-bogo',owner:'maigei',tier:1,unlock:1,kind:'一闪',name:'买一送一',
      effect:'一闪命中后 0.55 秒再补一刀：对同一目标追加这一刀 70% 的伤害（至少 8）。'},
    {id:'maigei-jianlai',owner:'maigei',tier:0,unlock:1,kind:'普攻',name:'剑来',
      effect:'第三剑命中后唤来飞剑：0.25 / 0.4 / 0.55 秒后各落下一道飞剑，每剑追加 4 点伤害。'},
    {id:'maigei-juhe',owner:'maigei',tier:0,unlock:1,kind:'拔刀斩',name:'居合',
      effect:'拔刀斩收刀后 1.5 秒内，下一记普攻化为居合斩：伤害 +60%，0.6 秒后追加 8 点剑伤。'},
    {id:'maigei-skewer',owner:'maigei',tier:0,unlock:1,kind:'连刺',name:'串糖葫芦',
      effect:'连刺每一刺伤害 +15%（最多 +60%，收招后重置）；末刺命中后 0.3 秒追加 8 点贯穿伤害。'},
    {id:'maigei-flower',owner:'maigei',tier:0,unlock:1,kind:'一闪',name:'剑花',
      effect:'一闪命中时在目标身上绽开剑花：0.3 秒后追加 10 点伤害；若是带拔刀蓄力的穿身斩则追加 16 点。'},
    {id:'maigei-catch',owner:'maigei',tier:1,unlock:1,kind:'一闪',name:'空手接白刃',
      effect:'受伤后 0.4 秒内一闪命中＝空手接白刃：追加上次所受伤害的 120%（最多 40）并硬直目标 1 秒（每 2 秒一次）。'},
    {id:'maigei-curtain',owner:'maigei',tier:1,unlock:1,kind:'拔刀斩',name:'剑幕',
      effect:'拔刀斩命中后展开剑幕 3 秒：剑幕期间受到的伤害降低 30%。'},
    {id:'maigei-lasso',owner:'maigei',tier:1,unlock:1,kind:'连招',name:'套马的汉子',
      effect:'捆绑命中后勒紧套索：0.4 秒后追加 12 点伤害并回复 6 点能量（每 2.5 秒一次）。'},
    {id:'maigei-cleave',owner:'maigei',tier:2,unlock:1,kind:'拔刀斩',name:'一刀两断',
      effect:'拔刀斩或一闪命中生命低于 25% 的敌人时直接一刀两断（追加其当前生命的伤害）；对首领改为伤害 +15%。'},
    {id:'maigei-myriad',owner:'maigei',tier:2,unlock:1,kind:'侬撒宁啊！',name:'万剑归宗',
      effect:'大招命中后万剑齐落：0.25 秒起每隔 0.2 秒落下一剑，共 5 剑，每剑 6 点伤害。'},
    {id:'maigei-sever',owner:'maigei',tier:2,unlock:1,kind:'拔刀斩',name:'一剑隔世',
      effect:'满蓄拔刀斩命中时劈开时空：伤害 +40%，0.6 秒后余波再斩 25%，并震倒全场敌人 1 秒（每 5 秒一次）。'}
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
    'common-padding','qishi','lianhuan','cold-reach','cold-opening',
    'maigei-jReach','maigei-uReach','maigei-uOpener','maigei-iReach','maigei-oDmg',
    'heavy-fist','saver','buffet','tiegu','xuneng','common-armorer','common-retort',
    'common-field-medic','common-breath','lianguan','huichun','shizhiren','cold-finisher',
    'maigei-uEnd','maigei-uGuard','maigei-iFull','maigei-oSafe','maigei-kJab',
    'buqu','xueshi','reckless','common-engine','common-field-shield','common-reserve',
    'common-rotation','common-finisher','wushuang','juedui','cold-heavyend','cold-stepcharge',
    'cold-steplunge','cold-chargefast','maigei-jKill','maigei-uCount','maigei-oFast','maigei-kHeal',
    'common-woodfish','common-scam','common-blame','common-melon','common-repeater','common-coin',
    'common-playdead','common-koi','common-installment','common-blindbox','common-stand',
    'cold-inch','cold-boomerang','cold-stepshadow','cold-contagion','cold-lockjaw','cold-itchy',
    'cold-retort','cold-slam','cold-markbomb','cold-onepunch','cold-rewind',
    'maigei-qi','maigei-bogo','maigei-jianlai','maigei-juhe','maigei-skewer','maigei-flower',
    'maigei-catch','maigei-curtain','maigei-lasso','maigei-cleave','maigei-myriad','maigei-sever'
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
    const shield=ids.some(id=>shieldSources.has(id))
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
  function signatureStyle(card){
    return CARD_SIGNATURE[card.id]||SIGNATURE_STYLES[card.kind]||'core'
  }
  function signatureProfile(card,lead=false){
    if(!card)return null
    const style=signatureStyle(card),colors=SIGNATURE_COLORS[style]||SIGNATURE_COLORS.core
    return {id:card.id,name:card.name,kind:card.kind,owner:card.owner,tier:card.tier,
      style,color:colors[0],accent:colors[1],lead,glyph:typeof card.name==='string'?card.name.slice(0,1):'',
      fx:CARD_FX[card.id]||null}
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
  // 美漫风专属命中特效：粗墨线描边 + 平涂高饱和色 + 硬阴影 + 网点 + 拟声词。
  function drawCardFx(ctx,fx,color,accent,t,fade,tier,power){
    const ink='#19132d',paper='#fff6df',yellow='#ffe047',red='#ff4265',orange='#ff8a3d',
      blue='#38c9ff',magenta='#ff6bd6',mint='#63ffcb',violet='#a97bff'
    const base=Math.min(1,fade*2.45)
    const k=(1+(tier||0)*.1)*(power?1.12:1)
    const pop=Math.min(1,t*2.6)
    const over=Math.min(1.16,1+.2*Math.sin(pop*Math.PI))
    const glow=a=>{ctx.globalAlpha=Math.max(0,Math.min(1,a))}
    const poly=(pts,fill,width=5)=>{
      ctx.beginPath()
      pts.forEach((pt,i)=>i?ctx.lineTo(pt[0],pt[1]):ctx.moveTo(pt[0],pt[1]))
      ctx.closePath()
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      if(width){ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke()}
    }
    const shape=(pts,fill,x,y,rot=0,width=5,shadowOff=4)=>{
      ctx.save();ctx.translate(x,y);ctx.rotate(rot)
      if(shadowOff){ctx.save();ctx.translate(shadowOff,shadowOff);poly(pts,ink,0);ctx.restore()}
      poly(pts,fill,width)
      ctx.restore()
    }
    const starPts=(spikes,outer,inner,rot=0)=>{
      const pts=[]
      for(let i=0;i<spikes*2;i++){
        const a=rot+i*Math.PI/spikes,r=i%2?inner:outer
        pts.push([Math.cos(a)*r,Math.sin(a)*r])
      }
      return pts
    }
    const plus=(x,y,s,fill,width=4,rot=0)=>{
      const a=s*.4
      shape([[-a,-s],[a,-s],[a,-a],[s,-a],[s,a],[a,a],[a,s],[-a,s],[-a,a],[-s,a],[-s,-a],[-a,-a]],fill,x,y,rot,width)
    }
    const halftone=(cx,cy,rx,ry,dot,gap,fill,alpha)=>{
      ctx.save()
      ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.clip()
      glow(alpha*base);ctx.fillStyle=fill
      for(let yy=-ry;yy<=ry;yy+=gap)for(let xx=-rx;xx<=rx;xx+=gap){
        const d=dot*(1-Math.abs(yy)/ry*.5)
        if(d<=0)continue
        ctx.beginPath();ctx.arc(cx+xx+(Math.round(yy/gap)&1)*gap*.5,cy+yy,d,0,Math.PI*2);ctx.fill()
      }
      ctx.restore()
    }
    const sfx=(text,x,y,size,rot,fill)=>{
      const grow=.62+.5*pop
      ctx.save();ctx.translate(x,y-size*.55);ctx.rotate(rot)
      ctx.font='900 '+(size*grow)+'px "Arial Black", Impact, "Helvetica Neue", sans-serif'
      ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.lineJoin='round';ctx.strokeStyle=ink;ctx.lineWidth=size*grow*.3
      ctx.strokeText(text,0,0);ctx.fillStyle=fill;ctx.fillText(text,0,0)
      ctx.restore()
    }
    const rays=(count,r1,r2,width,fill,rot=0)=>{
      for(let i=0;i<count;i++){
        const a=rot+i*Math.PI*2/count
        ctx.beginPath();ctx.moveTo(Math.cos(a)*r1,Math.sin(a)*r1);ctx.lineTo(Math.cos(a)*r2,Math.sin(a)*r2)
        ctx.strokeStyle=fill;ctx.lineWidth=width;ctx.lineCap='round';ctx.stroke()
      }
    }
    ctx.save()
    ctx.lineCap='round';ctx.lineJoin='round'
    ctx.shadowColor='transparent';ctx.shadowBlur=0
    glow(base)
    if(fx==='burst'){
      shape(starPts(12,(56+t*26)*k*over,(28+t*9)*k,t*.5),yellow,0,0,0,6,5)
      shape(starPts(12,(34+t*14)*k*over,(18+t*5)*k,t*.5+.26),paper,0,0,0,4,0)
      halftone(52*k,30*k,30*k,22*k,2.6*k,7*k,ink,.35)
      glow(base);rays(10,(66+t*14)*k,(86+t*16)*k,4,ink,t*.4)
      sfx('POW!',(50+t*12)*k,(-54-t*6)*k,30*k,-.14,red)
    }else if(fx==='scam'){
      shape(starPts(10,(54+t*28)*k*over,(26+t*8)*k,-t*.4),orange,0,0,0,6,5)
      shape(starPts(10,(30+t*14)*k*over,(15+t*5)*k,-t*.4+.2),yellow,0,0,0,4,0)
      glow(base)
      for(let i=0;i<5;i++){
        const a=i*1.3+.7+t*.7,r=(60+t*26)*k
        shape([[-7*k,-5*k],[8*k,0],[-7*k,5*k]],paper,Math.cos(a)*r,Math.sin(a)*r,a+t*3,3,0)
      }
      halftone(-52*k,28*k,26*k,20*k,2.4*k,7*k,ink,.3)
      sfx('BAM!',(48+t*12)*k,(-50-t*6)*k,32*k,-.12,red)
    }else if(fx==='blades'){
      for(let i=0;i<3;i++){
        const a=i*Math.PI*2/3+t*3.2
        ctx.save();ctx.rotate(a);ctx.translate((46+t*12)*k*over,0)
        shape([[-2*k,-11*k],[4*k,-11*k],[4*k,11*k],[-2*k,11*k]],yellow,0,0,0,4,3)
        shape([[0,-6*k],[30*k,-2*k],[42*k,0],[30*k,2*k],[0,6*k]],paper,0,0,0,4,3)
        shape([[-16*k,-4*k],[-2*k,-4*k],[-2*k,4*k],[-16*k,4*k]],orange,0,0,0,3,0)
        ctx.restore()
      }
      halftone(0,0,74*k,74*k,2.4*k,9*k,ink,.2)
      glow(base);rays(6,(60+t*10)*k,(72+t*10)*k,3.5,ink,t*.5)
      sfx('SLASH!',(52+t*10)*k,(-52-t*6)*k,26*k,-.16,blue)
    }else if(fx==='thrust'){
      const tip=(72+t*20)*k
      shape([[-54*k,-18*k],[tip,0],[-54*k,18*k]],blue,0,0,0,6,5)
      shape([[-30*k,-7*k],[tip-18*k,0],[-30*k,7*k]],paper,0,0,0,3,0)
      glow(base)
      for(const s of [-1,1])for(let i=0;i<3;i++){
        const y=s*(24+i*8)*k
        ctx.beginPath();ctx.moveTo(-(62-i*8)*k,y);ctx.lineTo((22-i*6)*k,y)
        ctx.strokeStyle=ink;ctx.lineWidth=5;ctx.stroke()
        ctx.beginPath();ctx.moveTo(-(58-i*8)*k,y);ctx.lineTo((18-i*6)*k,y)
        ctx.strokeStyle=paper;ctx.lineWidth=2.4;ctx.stroke()
      }
      sfx('STAB!',(48+t*12)*k,(-48-t*6)*k,28*k,-.1,yellow)
    }else if(fx==='crescent'){
      for(let j=0;j<2;j++){
        const a0=j*Math.PI+(-1.15+t*.5),R=(56+t*18)*k,th=17*k*(1-t*.25)
        ctx.save();ctx.rotate(a0)
        ctx.beginPath();ctx.arc(0,0,R,-.62,.62)
        ctx.arc(-th*1.15,0,R-th*.55,.55,-.55,true)
        ctx.closePath()
        ctx.fillStyle=j?blue:paper;ctx.fill()
        ctx.strokeStyle=ink;ctx.lineWidth=5;ctx.lineJoin='round';ctx.stroke()
        ctx.restore()
      }
      glow(base);rays(5,(62+t*10)*k,(74+t*10)*k,3.5,ink,t*.6)
      sfx('SWOOSH!',(48+t*10)*k,(-50-t*6)*k,24*k,-.12,violet)
    }else if(fx==='afterimage'){
      const cols=[paper,blue,blue,violet]
      for(let i=3;i>=0;i--){
        const off=-(10+i*(13+t*18))*k
        glow(base*(1-i*.2))
        shape([[-20*k,-30*k],[20*k,-26*k],[16*k,28*k],[-22*k,24*k]],cols[i],off,0,0,4,0)
      }
      glow(base);rays(5,(56+t*10)*k,(70+t*12)*k,3.5,ink,t*.5)
      sfx('WHOOSH!',(46+t*10)*k,(-52-t*6)*k,24*k,-.14,magenta)
    }else if(fx==='bolts'){
      shape([[18*k,-72*k],[46*k,-72*k],[24*k,-22*k],[48*k,-22*k],[-8*k,70*k],[6*k,8*k],[-22*k,8*k]],yellow,0,0,0,6,5)
      shape([[42*k,-60*k],[58*k,-60*k],[50*k,-28*k],[62*k,-28*k],[34*k,26*k],[42*k,-8*k],[32*k,-8*k]],yellow,0,0,0,4,0)
      glow(base);rays(7,(64+t*12)*k,(80+t*12)*k,4,ink,-t*.5)
      sfx('ZAP!',(44+t*10)*k,(-58-t*6)*k,30*k,-.1,red)
    }else if(fx==='shield'){
      shape([[-40*k,-42*k],[40*k,-42*k],[46*k,4*k],[0,56*k],[-46*k,4*k]],blue,0,0,0,6,5)
      shape([[-28*k,-30*k],[28*k,-30*k],[32*k,2*k],[0,38*k],[-32*k,2*k]],paper,0,0,0,4,0)
      glow(base);rays(8,(58+t*10)*k,(72+t*10)*k,4,ink,t*.4)
      sfx('CLANG!',(48+t*10)*k,(-52-t*6)*k,24*k,-.12,yellow)
    }else if(fx==='heal'){
      plus(0,0,(52+t*10)*k*over,mint,6)
      plus(0,0,(28+t*6)*k*over,paper,0)
      for(let i=0;i<5;i++){
        const px=Math.sin(i*2.1+1)*40*k*(i%2?1:.6),py=(34-t*86+i*4-(i%3)*9)*k
        plus(px,py,(11-i*.8)*k,i%2?yellow:mint,3,.2*i)
      }
      sfx('PING!',(46+t*10)*k,(-52-t*6)*k,26*k,-.12,red)
    }else if(fx==='clock'){
      ctx.beginPath();ctx.arc(0,0,(56+t*10)*k*over,0,Math.PI*2);ctx.fillStyle=paper;ctx.fill()
      ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.stroke()
      ctx.beginPath();ctx.arc(0,0,(42+t*8)*k,0,Math.PI*2);ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.stroke()
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6+t*.3
        ctx.beginPath();ctx.moveTo(Math.cos(a)*34*k,Math.sin(a)*34*k);ctx.lineTo(Math.cos(a)*40*k,Math.sin(a)*40*k)
        ctx.strokeStyle=ink;ctx.lineWidth=i%3===0?4:2.5;ctx.stroke()
      }
      for(let i=0;i<2;i++){
        const a=-1.2+t*(3.2+i*4),len=(30-i*10)*k
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*len,Math.sin(a)*len)
        ctx.strokeStyle=ink;ctx.lineWidth=8;ctx.lineCap='round';ctx.stroke()
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*len,Math.sin(a)*len)
        ctx.strokeStyle=i?red:blue;ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke()
      }
      ctx.beginPath();ctx.arc(0,0,7*k,0,Math.PI*2);ctx.fillStyle=yellow;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.stroke()
      sfx('TICK!',(46+t*10)*k,(-56-t*6)*k,26*k,-.1,red)
    }else if(fx==='chain'){
      for(let i=0;i<4;i++){
        const q=Math.max(0,Math.min(1,t*1.9-i*.2))
        if(q<=0)continue
        glow(base*(1-q*.15))
        const cx=(-42+i*28)*k,cy=(-12+i*6)*k,r=(22+10*q)*k
        shape(starPts(8,r,r*.56,t*.5+i),i%2?orange:yellow,cx,cy,0,4,3)
        shape(starPts(8,r*.5,r*.28,-t*.4),paper,cx,cy,0,2,0)
      }
      sfx('WHAM!',(46+t*10)*k,(-56-t*6)*k,28*k,-.12,red)
    }else if(fx==='fang'){
      const gap=(64-t*18)*k
      for(let side=-1;side<=1;side+=2){
        const inner=side*gap,outer=side*(gap+22*k)
        shape([[inner,-44*k],[outer,-44*k],[outer,44*k],[inner,44*k]],side<0?red:orange,0,0,0,5,4)
        for(let i=0;i<4;i++){
          const y0=(-36+i*20)*k,y1=y0+16*k
          shape([[inner,y0],[inner,y1],[side*(gap-18*k),(y0+y1)/2]],paper,0,0,0,3,0)
        }
      }
      sfx('CHOMP!',(44+t*10)*k,(-56-t*6)*k,26*k,-.12,yellow)
    }else if(fx==='dragon'){
      for(let side=-1;side<=1;side+=2)for(let i=0;i<3;i++){
        const bx=side*(26+i*15)*k,by=50*k
        shape([[bx-11*k,by],[bx+11*k,by],[bx+side*5*k,by-40*k],[bx,(-64-i*8-t*16)*k]],i%2?yellow:orange,0,0,0,5,i===1?4:0)
      }
      halftone(0,0,70*k,70*k,2.4*k,10*k,red,.18)
      glow(base);rays(6,(60+t*10)*k,(74+t*10)*k,3.5,ink,t*.5)
      sfx('ROAR!',(48+t*10)*k,(-54-t*6)*k,26*k,-.1,red)
    }else if(fx==='crown'){
      shape([[-44*k,26*k],[-54*k,-24*k],[-22*k,2*k],[0,-42*k],[22*k,2*k],[54*k,-24*k],[44*k,26*k]],yellow,0,0,0,6,5)
      shape([[-44*k,26*k],[44*k,26*k],[38*k,42*k],[-38*k,42*k]],orange,0,0,0,5,0)
      glow(base)
      for(const g of [[-54,-24,red],[0,-42,blue],[54,-24,red]]){
        ctx.beginPath();ctx.arc(g[0]*k,g[1]*k,7*k,0,Math.PI*2);ctx.fillStyle=g[2];ctx.fill()
        ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.stroke()
      }
      rays(6,(60+t*10)*k,(74+t*10)*k,3.5,ink,t*.6)
      sfx('TA-DA!',(50+t*10)*k,(-56-t*6)*k,24*k,-.12,violet)
    }else if(fx==='cycle'){
      const r=(52+t*10)*k
      for(let s=0;s<2;s++){
        const a0=t*.8+s*Math.PI,a1=a0+Math.PI*.82
        ctx.beginPath();ctx.arc(0,0,r,a0,a1);ctx.strokeStyle=ink;ctx.lineWidth=15;ctx.lineCap='butt';ctx.stroke()
        ctx.beginPath();ctx.arc(0,0,r,a0,a1);ctx.strokeStyle=s?blue:mint;ctx.lineWidth=8;ctx.lineCap='butt';ctx.stroke()
        ctx.save();ctx.rotate(a1);ctx.translate(r,0)
        shape([[10*k,0],[-9*k,-12*k],[-9*k,12*k]],s?blue:mint,0,0,0,5,0)
        ctx.restore()
      }
      sfx('LOOP!',(46+t*10)*k,(-58-t*6)*k,26*k,-.12,red)
    }else if(fx==='tactics'){
      const r=(52+t*8)*k
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.strokeStyle=ink;ctx.lineWidth=13;ctx.stroke()
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.strokeStyle=paper;ctx.lineWidth=6;ctx.stroke()
      ctx.beginPath();ctx.arc(0,0,(30+t*6)*k,0,Math.PI*2);ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.stroke()
      ctx.beginPath();ctx.arc(0,0,(30+t*6)*k,0,Math.PI*2);ctx.strokeStyle=red;ctx.lineWidth=3;ctx.stroke()
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+t*.6
        ctx.beginPath();ctx.moveTo(Math.cos(a)*48*k,Math.sin(a)*48*k);ctx.lineTo(Math.cos(a)*64*k,Math.sin(a)*64*k)
        ctx.strokeStyle=ink;ctx.lineWidth=9;ctx.lineCap='round';ctx.stroke()
        ctx.beginPath();ctx.moveTo(Math.cos(a)*48*k,Math.sin(a)*48*k);ctx.lineTo(Math.cos(a)*64*k,Math.sin(a)*64*k)
        ctx.strokeStyle=yellow;ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke()
      }
      ctx.beginPath();ctx.arc(0,0,8*k,0,Math.PI*2);ctx.fillStyle=red;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.stroke()
      sfx('LOCK!',(46+t*10)*k,(-56-t*6)*k,26*k,-.1,red)
    }else if(fx==='woodfish'){
      for(let i=0;i<3;i++){
        const q=Math.max(0,Math.min(1,t*1.5-i*.22))
        if(q<=0)continue
        glow(base*(1-q*.15))
        const r=(16+q*54)*k
        ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.strokeStyle=ink;ctx.lineWidth=11*(1-q*.45);ctx.stroke()
        ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.strokeStyle=i%2?yellow:orange;ctx.lineWidth=5.5*(1-q*.45);ctx.stroke()
      }
      glow(base)
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4
        ctx.beginPath();ctx.moveTo(Math.cos(a)*16*k,Math.sin(a)*16*k);ctx.lineTo(Math.cos(a)*26*k,Math.sin(a)*26*k)
        ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.lineCap='round';ctx.stroke()
      }
      sfx('TONK!',(46+t*10)*k,(-56-t*6)*k,28*k,-.12,red)
    }else if(fx==='inch'){
      for(let i=0;i<5;i++){
        const q=Math.max(0,Math.min(1,t*2-i*.16))
        if(q<=0)continue
        glow(base*(.6+q*.4))
        const off=(-26+i*13)*k,len=(30+q*30)*k
        const x1=off-len/2,y1=(26-i*9)*k,x2=off+len/2,y2=(-26+i*9)*k
        ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=ink;ctx.lineWidth=13-q*4;ctx.lineCap='round';ctx.stroke()
        ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=i===4?yellow:paper;ctx.lineWidth=6-q*2;ctx.lineCap='round';ctx.stroke()
      }
      sfx('INCH!',(46+t*10)*k,(-56-t*6)*k,26*k,-.1,red)
    }else if(fx==='boomerang'){
      const a0=-Math.PI/2+.9,a=a0-t*2.1
      ctx.beginPath();ctx.arc(0,10*k,50*k,a0,a,true);ctx.strokeStyle=ink;ctx.lineWidth=10;ctx.lineCap='round';ctx.stroke()
      ctx.beginPath();ctx.arc(0,10*k,50*k,a0,a,true);ctx.strokeStyle=yellow;ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke()
      const tx=Math.cos(a)*50*k,ty=10*k+Math.sin(a)*50*k
      shape([[-8*k,-12*k],[8*k,-12*k],[0,13*k]],paper,tx,ty,a+Math.PI/2,4,0)
      sfx('WHIRL!',(44+t*10)*k,(-56-t*6)*k,24*k,-.12,red)
    }else if(fx==='wave'){
      const cx=(-36+t*82)*k
      ctx.save();ctx.translate(cx,0)
      ctx.beginPath();ctx.arc(0,0,36*k,-1.18,1.18);ctx.arc(-12*k,0,28*k,1.02,-1.02,true);ctx.closePath()
      ctx.fillStyle=paper;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=5;ctx.lineJoin='round';ctx.stroke()
      ctx.restore()
      glow(base)
      for(let i=-2;i<=2;i++){
        ctx.beginPath();ctx.moveTo((cx-36-i*2)*k,i*8*k);ctx.lineTo((cx-58)*k,i*6*k)
        ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke()
      }
      sfx('SHING!',(46+t*10)*k,(-56-t*6)*k,24*k,-.12,blue)
    }else if(fx==='shadow'){
      glow(base*.55)
      shape([[-16*k,-28*k],[16*k,-28*k],[16*k,28*k],[-16*k,28*k]],violet,(-30-t*16)*k,6*k,0,4,0)
      glow(base)
      for(let i=0;i<2;i++){
        const off=i*12*(.4+t)*k
        const x1=(-40+off)*k,y1=(28+off*.4)*k,x2=(30+off)*k,y2=(-26-off*.4)*k
        ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=ink;ctx.lineWidth=15-i*4;ctx.lineCap='round';ctx.stroke()
        ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=i?blue:paper;ctx.lineWidth=7-i*2;ctx.lineCap='round';ctx.stroke()
      }
      sfx('ZIP!',(46+t*10)*k,(-54-t*6)*k,28*k,-.1,yellow)
    }else if(fx==='lockjaw'){
      const bite=(1-Math.min(1,t*2.2))*20*k
      for(let side=-1;side<=1;side+=2){
        ctx.save();ctx.translate(0,side*(48*k-bite))
        shape([[-44*k,-13*k],[44*k,-13*k],[30*k,13*k],[-30*k,13*k]],side<0?red:orange,0,0,0,5,4)
        for(let i=-2;i<=2;i++){
          const x0=i*16*k
          shape([[x0-7*k,-13*k],[x0+7*k,-13*k],[x0,side<0?26*k:-26*k]],paper,0,0,0,3,0)
        }
        ctx.restore()
      }
      glow(base)
      for(const [dx,dy] of [[-34,-44],[30,-52],[44,34]]){
        shape([[dx*k,(dy-9)*k],[dx*k+8*k,dy*k],[dx*k,dy*k+9*k],[dx*k-8*k,dy*k]],blue,0,0,0,3,0)
      }
      sfx('LOCK!',(46+t*10)*k,(-58-t*6)*k,26*k,-.12,red)
    }else if(fx==='parry'){
      const r=(26+t*34)*k
      shape(starPts(10,r*over,r*.4,t*.9),yellow,0,0,0,5,4)
      shape(starPts(8,r*.6*over,r*.24,-t*.7),paper,0,0,0,3,0)
      for(let side=-1;side<=1;side+=2){
        shape([[side*6*k,-40*k],[side*48*k,-30*k],[side*20*k,0]],side<0?red:orange,0,0,0,5,3)
        shape([[side*6*k,40*k],[side*48*k,30*k],[side*20*k,0]],side<0?orange:red,0,0,0,5,3)
      }
      glow(base);rays(8,(50+t*14)*k,(66+t*14)*k,4,ink,t*.5)
      sfx('PARRY!',(48+t*10)*k,(-56-t*6)*k,24*k,-.12,magenta)
    }else if(fx==='slam'){
      const fall=Math.max(0,1-t*1.7),wy=(-86*fall+18)*k
      glow(base)
      for(let i=-1;i<=1;i++){
        ctx.beginPath();ctx.moveTo(i*10*k,(-120*fall-30)*k);ctx.lineTo(i*10*k,wy-34*k)
        ctx.strokeStyle=ink;ctx.lineWidth=9;ctx.lineCap='round';ctx.stroke()
        ctx.beginPath();ctx.moveTo(i*10*k,(-120*fall-30)*k);ctx.lineTo(i*10*k,wy-34*k)
        ctx.strokeStyle=yellow;ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke()
      }
      shape([[-28*k,-22*k],[28*k,-22*k],[36*k,26*k],[-36*k,26*k]],orange,0,wy,0,6,5)
      shape([[-19*k,-10*k],[19*k,-10*k],[23*k,14*k],[-23*k,14*k]],yellow,0,wy,0,4,0)
      shape([[-11*k,-40*k],[11*k,-40*k],[11*k,-22*k],[-11*k,-22*k]],paper,0,wy,0,4,0)
      const rx=(34+(1-fall)*46)*k
      glow(base*.85);ctx.beginPath();ctx.ellipse(0,56*k,rx,rx*.28,0,0,Math.PI*2)
      ctx.strokeStyle=ink;ctx.lineWidth=10;ctx.stroke()
      ctx.beginPath();ctx.ellipse(0,56*k,rx,rx*.28,0,0,Math.PI*2)
      ctx.strokeStyle=yellow;ctx.lineWidth=4;ctx.stroke()
      sfx('THUD!',(48+t*10)*k,(-56-t*6)*k,28*k,-.1,red)
    }else if(fx==='fangbomb'){
      const grow=1+.1*Math.sin(t*16),rad=36*k*grow
      glow(base)
      shape(starPts(14,(58+t*22)*k*over,(26+t*8)*k,t*1.1),orange,0,0,0,5,4)
      shape(starPts(10,(42+t*16)*k*over,(18+t*6)*k,-t*.8),yellow,0,0,0,4,0)
      ctx.beginPath();ctx.arc(0,0,rad,0,Math.PI*2);ctx.fillStyle='#241d3a';ctx.fill()
      ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.stroke()
      for(let i=0;i<5;i++){
        const a=-Math.PI*.78+i*Math.PI*.39,px=Math.cos(a)*rad*.82,py=Math.sin(a)*rad*.82
        shape([[px-8*k,py-5*k],[px+8*k,py-5*k],[px,py+11*k]],paper,0,0,0,3,0)
      }
      ctx.beginPath();ctx.moveTo(rad*.6,-rad*.72);ctx.quadraticCurveTo(rad*1.05,-rad*1.2,rad*.8,-rad*1.5)
      ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.stroke()
      shape(starPts(8,15*k,5*k,t*3),yellow,rad*.8,-rad*1.56,0,3,0)
      sfx('BOOM!',(50+t*10)*k,(-58-t*6)*k,28*k,-.12,red)
    }else if(fx==='onepunch'){
      shape(starPts(16,(78+t*30)*k*over,(40+t*10)*k,t*.4),yellow,0,0,0,6,6)
      shape(starPts(12,(52+t*20)*k*over,(26+t*8)*k,-t*.35),paper,0,0,0,4,0)
      glow(base)
      ctx.save();ctx.rotate(-.2)
      shape([[-34*k,-8*k],[34*k,-8*k],[34*k,34*k],[-34*k,34*k]],paper,0,0,0,6,5)
      for(let i=0;i<4;i++)shape([[-30*k+i*17*k,8*k],[-18*k+i*17*k,8*k],[-18*k+i*17*k,32*k],[-30*k+i*17*k,32*k]],'#ffe9c9',0,0,0,3,0)
      shape([[-46*k,-16*k],[-28*k,-16*k],[-28*k,30*k],[-46*k,30*k]],red,0,0,0,5,3)
      ctx.restore()
      halftone(52*k,34*k,30*k,22*k,2.4*k,7*k,ink,.3)
      sfx('ONE PUNCH!',(64+t*10)*k,(-64-t*6)*k,24*k,-.1,red)
    }else if(fx==='rewind'){
      const r=(54+t*8)*k,cx=-t*22*k
      glow(base)
      ctx.beginPath();ctx.arc(cx,0,r,0,Math.PI*2);ctx.strokeStyle=ink;ctx.lineWidth=14;ctx.stroke()
      ctx.beginPath();ctx.arc(cx,0,r,0,Math.PI*2);ctx.strokeStyle=blue;ctx.lineWidth=7;ctx.stroke()
      for(let i=0;i<2;i++){
        const a0=t*4+i*Math.PI,a1=a0+Math.PI*.9
        ctx.beginPath();ctx.arc(cx,0,r,a0,a1,true);ctx.strokeStyle=mint;ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke()
        const ax=cx+Math.cos(a0)*r,ay=Math.sin(a0)*r
        shape([[11*k,0],[-7*k,-10*k],[-7*k,10*k]],mint,ax,ay,a0+Math.PI/2,4,0)
      }
      ctx.beginPath();ctx.moveTo(cx,0);ctx.lineTo(cx+Math.cos(-1.4-t*7)*r*.72,Math.sin(-1.4-t*7)*r*.72)
      ctx.strokeStyle=ink;ctx.lineWidth=8;ctx.lineCap='round';ctx.stroke()
      ctx.beginPath();ctx.moveTo(cx,0);ctx.lineTo(cx+Math.cos(-1.4-t*7)*r*.72,Math.sin(-1.4-t*7)*r*.72)
      ctx.strokeStyle=yellow;ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke()
      ctx.beginPath();ctx.arc(cx,0,8*k,0,Math.PI*2);ctx.fillStyle=red;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.stroke()
      rays(8,(r+12*k),(r+26*k),4,ink,t*.3)
      sfx('REWIND!',(52+t*10)*k,(-64-t*6)*k,24*k,-.1,violet)
    }else if(fx==='jianlai'){
      glow(base)
      for(let i=0;i<3;i++){
        const q=Math.min(1,Math.max(0,t*2.4-i*.3))
        const yy=(-78+q*78)*k,sx=(i-1)*30*k
        shape([[-3*k,-30*k],[3*k,-30*k],[3*k,18*k],[0,30*k],[-3*k,18*k]],paper,sx,yy,0,4,3)
        shape([[-11*k,-18*k],[11*k,-18*k],[11*k,-12*k],[-11*k,-12*k]],blue,sx,yy,0,3,0)
        ctx.beginPath();ctx.moveTo(sx,yy+34*k);ctx.lineTo(sx,yy+52*k)
        ctx.strokeStyle=ink;ctx.lineWidth=5;ctx.lineCap='round';ctx.stroke()
        rays(4,20*k,34*k,3,yellow,i)
      }
      halftone(0,20*k,56*k,44*k,2.2*k,8*k,blue,.22)
      sfx('SWARM!',(46+t*10)*k,(-58-t*6)*k,26*k,-.12,blue)
    }else if(fx==='iaido'){
      glow(base)
      ctx.save();ctx.rotate(-.12)
      ctx.beginPath();ctx.moveTo(-84*k,20*k);ctx.quadraticCurveTo(0,-30*k,84*k,14*k)
      ctx.strokeStyle=ink;ctx.lineWidth=16;ctx.lineCap='round';ctx.stroke()
      ctx.beginPath();ctx.moveTo(-84*k,20*k);ctx.quadraticCurveTo(0,-30*k,84*k,14*k)
      ctx.strokeStyle=paper;ctx.lineWidth=8;ctx.lineCap='round';ctx.stroke()
      ctx.beginPath();ctx.moveTo(-84*k,20*k);ctx.quadraticCurveTo(0,-30*k,84*k,14*k)
      ctx.strokeStyle=blue;ctx.lineWidth=3;ctx.lineCap='round';ctx.stroke()
      shape([[-52*k,10*k],[-30*k,6*k],[-32*k,22*k],[-54*k,26*k]],orange,0,0,0,4,3)
      ctx.restore()
      for(let i=0;i<4;i++){
        const px=(-40+i*28)*k,py=(34-i*7)*k
        shape([[px-9*k,py],[px+9*k,py-4*k],[px+4*k,py+8*k]],red,0,0,0,3,0)
      }
      sfx('IAI!',(48+t*10)*k,(-56-t*6)*k,28*k,-.14,red)
    }else if(fx==='skewer'){
      glow(base)
      ctx.save();ctx.rotate(-.42+t*.3)
      ctx.beginPath();ctx.moveTo(-68*k,0);ctx.lineTo(76*k,0);ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.lineCap='round';ctx.stroke()
      for(let i=0;i<3;i++){
        const cx=(-38+i*32)*k
        ctx.beginPath();ctx.arc(cx,0,15*k,0,Math.PI*2);ctx.fillStyle=i%2?red:orange;ctx.fill()
        ctx.strokeStyle=ink;ctx.lineWidth=5;ctx.stroke()
        ctx.beginPath();ctx.arc(cx-4*k,-5*k,4*k,0,Math.PI*2);ctx.fillStyle=paper;ctx.fill()
      }
      shape([[66*k,-4*k],[84*k,0],[66*k,4*k]],yellow,0,0,0,3,0)
      ctx.restore()
      halftone(34*k,26*k,30*k,22*k,2.2*k,7*k,ink,.22)
      sfx('SKEWER!',(48+t*10)*k,(-56-t*6)*k,24*k,-.12,red)
    }else if(fx==='flower'){
      glow(base)
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3+t*.9,rr=(34+t*14)*k
        ctx.save();ctx.rotate(a);ctx.translate(rr,0)
        shape([[0,-9*k],[30*k,0],[0,9*k]],i%2?paper:blue,0,0,0,4,3)
        ctx.restore()
      }
      shape(starPts(10,20*k,8*k,-t*1.4),yellow,0,0,0,4,0)
      rays(6,(50+t*14)*k,(64+t*14)*k,3.5,ink,t*.4)
      sfx('BLOOM!',(46+t*10)*k,(-58-t*6)*k,24*k,-.12,magenta)
    }else if(fx==='catch'){
      glow(base)
      shape([[-4*k,-54*k],[4*k,-54*k],[5*k,26*k],[-5*k,26*k]],paper,0,0,0,5,3)
      shape([[-16*k,22*k],[16*k,22*k],[16*k,30*k],[-16*k,30*k]],orange,0,0,0,4,0)
      for(let side=-1;side<=1;side+=2){
        ctx.save();ctx.translate(side*22*k,-8*k);ctx.rotate(side*.34)
        shape([[-18*k,-26*k],[20*k,-22*k],[22*k,26*k],[-16*k,22*k]],side<0?yellow:paper,0,0,0,5,4)
        for(let i=-1;i<=1;i++)shape([[-4*k+i*10*k,-18*k],[4*k+i*10*k,-18*k],[4*k+i*10*k,16*k],[-4*k+i*10*k,16*k]],'#ffe9c9',0,0,0,2.5,0)
        ctx.restore()
      }
      shape(starPts(10,(30+t*20)*k,(13+t*8)*k,t*2),yellow,0,-30*k,0,4,0)
      sfx('CATCH!',(48+t*10)*k,(-58-t*6)*k,26*k,-.12,mint)
    }else if(fx==='curtain'){
      glow(base)
      for(let i=-2;i<=2;i++){
        const x0=i*22*k,h=(56-Math.abs(i)*10+t*10)*k
        shape([[-5*k,-h],[5*k,-h],[5*k,h],[-5*k,h]],i%2?paper:blue,x0,0,0,4,3)
        shape([[-10*k,-h*.55],[10*k,-h*.55],[10*k,-h*.45],[-10*k,-h*.45]],yellow,x0,0,0,3,0)
      }
      ctx.beginPath();ctx.moveTo(-72*k,44*k);ctx.quadraticCurveTo(0,58*k,72*k,44*k)
      ctx.strokeStyle=ink;ctx.lineWidth=7;ctx.stroke()
      halftone(0,0,66*k,54*k,2.2*k,9*k,blue,.2)
      sfx('GUARD!',(46+t*10)*k,(-60-t*6)*k,25*k,-.1,blue)
    }else if(fx==='lasso'){
      const r=(40+t*12)*k
      glow(base)
      ctx.save();ctx.rotate(-.3+t*.6)
      ctx.beginPath();ctx.ellipse(0,0,r,r*.72,0,0,Math.PI*2)
      ctx.strokeStyle=ink;ctx.lineWidth=12;ctx.stroke()
      ctx.beginPath();ctx.ellipse(0,0,r,r*.72,0,0,Math.PI*2)
      ctx.strokeStyle=orange;ctx.lineWidth=6;ctx.stroke()
      ctx.beginPath();ctx.moveTo(r*.94,r*.2);ctx.quadraticCurveTo(r*1.5,r*.9,r*1.05,r*1.5)
      ctx.strokeStyle=ink;ctx.lineWidth=10;ctx.stroke()
      ctx.beginPath();ctx.moveTo(r*.94,r*.2);ctx.quadraticCurveTo(r*1.5,r*.9,r*1.05,r*1.5)
      ctx.strokeStyle=orange;ctx.lineWidth=5;ctx.stroke()
      ctx.restore()
      shape(starPts(10,(26+t*14)*k,(11+t*6)*k,t*1.6),yellow,0,0,0,4,0)
      sfx('YEEHAW!',(50+t*10)*k,(-58-t*6)*k,24*k,-.12,red)
    }else if(fx==='cleave'){
      glow(base)
      for(let side=-1;side<=1;side+=2){
        ctx.save();ctx.translate(side*(16+t*16)*k,side*6*k);ctx.rotate(side*.2)
        shape([[-24*k,-46*k],[24*k,-46*k],[24*k,46*k],[-24*k,46*k]],side<0?orange:red,0,0,0,5,4)
        ctx.restore()
      }
      ctx.beginPath();ctx.moveTo((18+t*10)*k,-70*k);ctx.lineTo((-18-t*10)*k,70*k)
      ctx.strokeStyle=ink;ctx.lineWidth=15;ctx.lineCap='round';ctx.stroke()
      ctx.beginPath();ctx.moveTo((18+t*10)*k,-70*k);ctx.lineTo((-18-t*10)*k,70*k)
      ctx.strokeStyle=paper;ctx.lineWidth=7;ctx.lineCap='round';ctx.stroke()
      ctx.beginPath();ctx.moveTo((18+t*10)*k,-70*k);ctx.lineTo((-18-t*10)*k,70*k)
      ctx.strokeStyle=yellow;ctx.lineWidth=3;ctx.lineCap='round';ctx.stroke()
      sfx('CLEAVE!',(48+t*10)*k,(-60-t*6)*k,25*k,-.12,red)
    }else if(fx==='myriad'){
      glow(base)
      for(let i=0;i<7;i++){
        const q=Math.min(1,Math.max(0,t*2.2-(i%4)*.22))
        const a=-Math.PI/2+(i-3)*.24+t*.15,rr=(24+q*52)*k
        shape([[-3*k,-26*k],[3*k,-26*k],[3*k,14*k],[0,26*k],[-3*k,14*k]],i%2?paper:blue,
          Math.cos(a)*rr*.9,Math.sin(a)*rr*.9,a+Math.PI/2,4,2)
      }
      shape(starPts(12,(62+t*20)*k,(28+t*8)*k,t*.6),yellow,0,0,0,5,0)
      sfx('MYRIAD!',(52+t*10)*k,(-62-t*6)*k,24*k,-.1,blue)
    }else if(fx==='sever'){
      glow(base)
      const gap=(6+t*16)*k
      for(let side=-1;side<=1;side+=2){
        ctx.save();ctx.translate(side*gap,0);ctx.beginPath()
        ctx.rect(side<0?-72*k:2*k,-62*k,70*k,124*k)
        ctx.fillStyle='#141a2e';ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=5;ctx.stroke()
        ctx.restore()
      }
      ctx.beginPath();ctx.moveTo(-80*k,0);ctx.lineTo(80*k,0)
      ctx.strokeStyle=ink;ctx.lineWidth=14;ctx.lineCap='round';ctx.stroke()
      ctx.beginPath();ctx.moveTo(-80*k,0);ctx.lineTo(80*k,0)
      ctx.strokeStyle=paper;ctx.lineWidth=6;ctx.lineCap='round';ctx.stroke()
      ctx.beginPath();ctx.moveTo(-80*k,0);ctx.lineTo(80*k,0)
      ctx.strokeStyle=violet;ctx.lineWidth=3;ctx.lineCap='round';ctx.stroke()
      rays(8,(60+t*16)*k,(76+t*16)*k,3.5,violet,t*.3)
      sfx('SEVER!',(48+t*10)*k,(-62-t*6)*k,26*k,-.1,violet)
    }
    ctx.beginPath();ctx.arc(0,0,29*k,0,Math.PI*2)
    glow(base*.78);ctx.fillStyle='#141a2e';ctx.fill()
    glow(base);ctx.strokeStyle=ink;ctx.lineWidth=5;ctx.stroke()
    ctx.restore()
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

    if(profile.fx)drawCardFx(ctx,profile.fx,color,accent,t,fade,profile.tier,power)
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
    }else if(profile.style==='shield'){
      ctx.beginPath();ctx.moveTo(-25,-27);ctx.lineTo(25,-27);ctx.lineTo(25,2)
      ctx.quadraticCurveTo(25,24,0,35);ctx.quadraticCurveTo(-25,24,-25,2);ctx.closePath()
      stroke(6-t*1.4,accent)
      line(-11,1,-2,11,5,color);line(-2,11,15,-10,5,color)
    }else if(profile.style==='bolt'){
      ctx.beginPath();ctx.moveTo(6,-36);ctx.lineTo(-16,2);ctx.lineTo(-2,2);ctx.lineTo(-8,36)
      ctx.lineTo(18,-6);ctx.lineTo(2,-6);ctx.closePath()
      ctx.fillStyle=accent;ctx.fill();stroke(3,color)
      for(let i=0;i<3;i++){const angle=-2.3+i*.5+t*.5
        line(Math.cos(angle)*34,Math.sin(angle)*34,Math.cos(angle)*46,Math.sin(angle)*46,2.4,color)}
    }else if(profile.style==='heart'){
      ctx.beginPath();ctx.moveTo(0,24+t*8)
      ctx.bezierCurveTo(-34,4,-26,-26,-8,-24);ctx.bezierCurveTo(-2,-23,0,-17,0,-14)
      ctx.bezierCurveTo(0,-17,2,-23,8,-24);ctx.bezierCurveTo(26,-26,34,4,0,24+t*8)
      ctx.fillStyle=color+'88';ctx.fill();stroke(4+t,accent)
      line(-20,-12,-13,-2,2.5,accent)
    }else if(profile.style==='loop'){
      arc(24,t*.6,t*.6+Math.PI*1.15,5,accent)
      arc(24,t*.6+Math.PI,t*.6+Math.PI+Math.PI*1.15,5,color)
      diamond(6,accent,24*Math.cos(t*.6+Math.PI*1.15),24*Math.sin(t*.6+Math.PI*1.15))
      diamond(6,color,-24*Math.cos(t*.6+Math.PI*1.15),-24*Math.sin(t*.6+Math.PI*1.15))
    }else if(profile.style==='tactics'){
      arc(20,t*.7,t*.7+Math.PI*1.7,4,accent)
      for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])
        line(Math.cos(a)*26,Math.sin(a)*26,Math.cos(a)*36,Math.sin(a)*36,3.5,color)
      diamond(7,accent)
    }else if(profile.style==='bomb'){
      arc(20+t*4,0,Math.PI*2,4+t,color)
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4+t*.4
        line(Math.cos(a)*(27+t*10),Math.sin(a)*(27+t*10),
          Math.cos(a)*(37+t*12),Math.sin(a)*(37+t*12),i%2?2.5:4,i%2?accent:color)
      }
      line(14,-24,22,-36,4,accent);diamond(6,accent,25,-38)
    }else if(profile.style==='crown'){
      ctx.beginPath();ctx.moveTo(-28,18);ctx.lineTo(-30,-20);ctx.lineTo(-12,-2);ctx.lineTo(0,-28)
      ctx.lineTo(12,-2);ctx.lineTo(30,-20);ctx.lineTo(28,18);ctx.closePath()
      stroke(5,accent)
      diamond(5,color,-30,-20);diamond(5,color,0,-28);diamond(5,color,30,-20)
      line(-20,24,20,24,3,color)
    }else if(profile.style==='edge'){
      ctx.beginPath();ctx.moveTo(0,-40);ctx.lineTo(10,-12);ctx.lineTo(0,34);ctx.lineTo(-10,-12);ctx.closePath()
      ctx.fillStyle=color+'77';ctx.fill();stroke(4+t,accent)
      line(-18,-8,-30,-20,3,color);line(18,-8,30,-20,3,color)
      line(-22,10,-34,4,2.2,color);line(22,10,34,4,2.2,color)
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
    if(profile.glyph){
      ctx.globalAlpha=Math.min(1,fade*2.2)
      ctx.beginPath();ctx.arc(28,-30,11,0,Math.PI*2)
      ctx.fillStyle='#17213cee';ctx.fill()
      ctx.strokeStyle=accent;ctx.lineWidth=2.4;ctx.stroke()
      ctx.fillStyle=accent;ctx.font='bold 15px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillText(profile.glyph,28,-29)
    }
    if(profile.tier===2){
      ctx.globalAlpha*=.72
      arc(7+52*t,2.2+t,4.4+t,3,'#ff9de2')
      arc(7+52*t,-.9+t,.9+t,2,'#ffe873')
    }
    ctx.restore()
  }
  // Delayed secondary strikes share one queue with 连闪/复读/替身.
  function pushEcho(target,amount,left,name){
    if(!target||!(amount>0))return
    echoes.push({target,amount:Math.max(1,Math.round(amount)),left,name})
  }
  // 倒带：取 1.5 秒前的血量样本，样本不足时退到最早的一笔。
  function rewindHp(p){
    const now=p.hexTime||0,log=p.rewindLog||[]
    const floor=Math.max(1,Math.ceil((p.maxHp||0)*.25))
    if(!log.length)return floor
    let hp=log[0].hp
    for(const item of log)if(item.t<=now-1.5)hp=item.hp
    return Math.max(floor,hp)
  }
  // Outgoing damage after Combat.damage has applied attack and defense.
  function damage(p,amount,ctx={}){
    if(!cardsActive()||!(amount>0))return amount
    const st=current.stacks,type=ctx.type||'',target=ctx.target
    const normal=type==='hit'||type==='jab'
    const tooth=type==='upper'||type==='counter'
    const step=type==='step'||type==='flash'
    let mul=1,flat=0
    if(p){
      if(has('common-coin')&&(p.coinReadyAt||0)<=(p.hexTime||0)){
        p.coinReadyAt=(p.hexTime||0)+4
        if(Math.random()<.5){mul*=2;p.coinFlip='heads'}else p.coinFlip='tails'
      }
      if(has('common-playdead')&&p.playdeadBoost&&(p.hexTime||0)>=(p.playdeadUntil||0)){
        mul*=2;p.playdeadBoost=false
      }
      if(p.boxBoost&&(p.hexTime||0)<p.boxBoost)mul*=1.5
    }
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
      if(has('common-scam')&&p.scamPending>0&&(p.hexTime||0)<=(p.scamUntil||0)){
        flat+=p.scamPending
        p.scamUsed=p.scamPending
      }
      if(has('common-blame')&&p.blamePending>0&&(p.hexTime||0)<=(p.blameUntil||0)){
        flat+=p.blamePending
        p.blameUsed=p.blamePending
      }
      if(has('cold-inch')&&target&&p.chainOn===target){
        const inch=Math.min(8,p.chainHits||0)
        flat+=inch
        if(inch>=8){flat+=12;p.inchSweep=true}
      }
      if(tooth&&has('cold-retort')&&p.retortUntil&&(p.hexTime||0)<p.retortUntil){
        p.retortUsed=Math.min(30,p.retortDmg||0)
        flat+=p.retortUsed
      }
      if(type==='thrust'&&has('maigei-skewer')&&target){
        if(p.skewerOn!==target){p.skewerOn=target;p.skewer=0}
        mul*=1+.15*Math.min(4,p.skewer||0)
      }
      if(type==='jab'&&has('maigei-juhe')&&!ctx.last&&p.juheUntil&&(p.hexTime||0)<p.juheUntil){
        mul*=1.6;p.juheUsed=true
      }
      if(step&&has('maigei-catch')&&target&&p.catchUntil&&(p.hexTime||0)<p.catchUntil&&
        (p.catchReadyAt||0)<=(p.hexTime||0)){
        p.catchUsed=Math.min(40,Math.round((p.catchDmg||0)*1.2))
        flat+=p.catchUsed;p.catchReadyAt=(p.hexTime||0)+2
      }
      if((type==='draw'||type==='flash')&&has('maigei-cleave')&&target&&target.hp>0){
        if(ctx.bossEcho)mul*=1.15
        else if(target.max&&target.hp/target.max<.25){flat+=target.hp;p.cleaveUsed=true}
      }
      if(type==='draw'&&ctx.full&&has('maigei-sever')&&(p.severReadyAt||0)<=(p.hexTime||0)){
        mul*=1.4;p.severUsed=true
      }
      if(has('genshen')&&(p.rootPct||0)>0)mul*=1+(p.rootPct||0)/100
      if(!step&&(p.afterimage||0)>0&&has('canying'))p.afterimage=0
      if((p.breathReady||0)>0&&has('huaxi'))p.breathReady=0
    }
    let resolved=Math.max(1,Math.round(amount*mul)+flat)
    resolved=commonExpansion.damage(p,resolved,ctx)
    resolved=coldExpansion.damage(p,resolved,ctx)
    return universalDamage(p,Math.max(1,Math.round(resolved)),ctx)
  }
  // Called after damage lands. Mutates player energy/health/timers and target marks.
  function hit(p,ctx={}){
    const ev={energy:0,heal:0,detonate:0,marks:0,echo:false,events:[]}
    if(!cardsActive())return ev
    const shieldBefore=p.shield||0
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
    if(has('common-woodfish')){
      p.merit=(p.merit||0)+1
      ev.merit=true
      if(p.merit>=10){
        p.merit=0
        ev.meritFull=true
        heal(4)
        add(4)
        ev.stunAll=Math.max(ev.stunAll||0,1)
      }
    }
    if(has('common-scam')&&p.scamPending>0){
      if(p.scamUsed>0){
        ev.scam=p.scamUsed
        ev.stunTarget=Math.max(ev.stunTarget||0,1.2)
      }
      p.scamPending=0;p.scamUsed=0
    }
    if(has('common-blame')&&p.blamePending>0){
      if(p.blameUsed>0)ev.blame=p.blameUsed
      p.blamePending=0;p.blameUsed=0
    }
    if(p.coinFlip){
      if(p.coinFlip==='tails')add(2)
      ev.coin=p.coinFlip
      p.coinFlip=null
    }
    if(has('common-repeater')&&target&&target.hp>0&&ctx.amount>0){
      p.repeatCount=(p.repeatCount||0)+1
      if(p.repeatCount>=3){
        p.repeatCount=0
        echoes.push({target,amount:Math.max(1,Math.round(ctx.amount*.5)),left:.25,name:'复读'})
        ev.repeater=true
      }
    }
    if(has('common-stand')&&target&&target.hp>0&&ctx.amount>0){
      p.standCount=(p.standCount||0)+1
      if(p.standCount>=3){
        p.standCount=0
        echoes.push({target,amount:Math.max(1,ctx.amount),left:.2,name:'替身'})
        ev.stand=true
      }
    }
    if(has('cold-inch')&&target){
      if(p.inchSweep){
        p.inchSweep=false;p.chainHits=0;p.chainOn=null
        ev.chain=8;ev.chainSweep=12
        ev.stunTarget=Math.max(ev.stunTarget||0,.8)
      }else{
        ev.chain=p.chainOn===target?Math.min(7,p.chainHits||0):0
        if(p.chainOn===target)p.chainHits=Math.min(8,(p.chainHits||0)+1)
        else {p.chainOn=target;p.chainHits=1}
      }
    }
    if(has('cold-stepshadow')&&step&&target&&target.hp>0&&ctx.amount>0){
      pushEcho(target,ctx.amount*.6,.45,'残影')
      const before=mark(target),room=Math.max(0,markCap()-before),add2=Math.min(1,room)
      if(add2>0){target.marks=before+add2;ev.marks=(ev.marks||0)+add2}
      ev.shadow=true
    }
    if(has('cold-itchy')){
      if(tooth&&p.itchReady&&target&&target.hp>0&&ctx.amount>0){
        p.itchReady=false
        pushEcho(target,ctx.amount*.6,.25,'牙痒痒')
        add(5);ev.itch=true
      }else if(!p.itchReady){
        p.itch=(p.itch||0)+1
        if(p.itch>=5){p.itch=0;p.itchReady=true;ev.itchReady=true}
      }
    }
    if(has('cold-boomerang')&&tooth&&target&&target.hp>0&&ctx.amount>0&&
      (p.boomerangAt||0)<=(p.hexTime||0)){
      p.boomerangAt=(p.hexTime||0)+.8
      pushEcho(target,Math.max(5,ctx.amount*.6),.6,'回旋牙')
      const before=mark(target),add2=Math.min(1,Math.max(0,markCap()-before))
      if(add2>0){target.marks=before+add2;ev.marks=(ev.marks||0)+add2}
      ev.echo=true
    }
    if(has('maigei-qi')&&type==='jab'&&ctx.last&&target&&target.hp>0&&ctx.amount>0){
      pushEcho(target,Math.max(5,ctx.amount*.6),.55,'剑气')
      ev.echo=true
    }
    if(has('maigei-jianlai')&&type==='jab'&&ctx.last&&target&&target.hp>0){
      for(const at of [.25,.4,.55])pushEcho(target,4,at,'剑来')
      ev.jianlai=true
    }
    if(has('maigei-juhe')&&p.juheUsed&&target){
      p.juheUsed=false;p.juheUntil=0
      pushEcho(target,8,.6,'居合')
      ev.juhe=true
    }
    if(has('maigei-skewer')&&type==='thrust'&&target){
      if(p.skewerOn===target)p.skewer=(p.skewer||0)+1
      else {p.skewerOn=target;p.skewer=1}
      if(ctx.last&&target.hp>0&&ctx.amount>0){
        pushEcho(target,8,.3,'串糖葫芦')
        ev.skewer=true
      }
    }
    if(has('maigei-flower')&&type==='flash'&&target&&target.hp>0){
      pushEcho(target,ctx.power!=null?16:10,.3,'剑花')
      ev.flower=true
    }
    if(has('maigei-bogo')&&type==='flash'&&target&&target.hp>0&&ctx.amount>0){
      pushEcho(target,Math.max(8,ctx.amount*.7),.55,'买一送一')
      ev.echo=true
    }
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
    if(has('cold-contagion')&&tooth&&target&&target.hp>0&&(p.contagionAt||0)<=(p.hexTime||0)&&mark(target)>=2){
      const applied=Math.min(Math.min(4,Math.floor(mark(target)/2)),Math.max(0,markCap()-mark(target)))
      if(applied>0){
        target.marks=mark(target)+applied
        ev.marks=(ev.marks||0)+applied
        ev.contagion=applied
        p.contagionAt=(p.hexTime||0)+2
        pushEcho(target,applied*3,.3,'牙印传染')
      }
    }
    if(has('cold-lockjaw')&&tooth&&target&&target.hp>0&&(p.lockjawAt||0)<=(p.hexTime||0)){
      p.lockjawAt=(p.hexTime||0)+2.5
      for(const at of [.8,1.8,2.8])pushEcho(target,5,at,'咬住不放')
      ev.lockjaw=true
    }
    if(has('cold-retort')&&tooth&&p.retortUsed>0){
      ev.retort=p.retortUsed
      ev.stunTarget=Math.max(ev.stunTarget||0,1)
      add(8);p.retortUntil=0;p.retortUsed=0
    }
    if(has('cold-slam')&&ctx.full&&(type==='kick'||type==='blast')&&target&&target.hp>0&&
      (p.slamAt||0)<=(p.hexTime||0)){
      p.slamAt=(p.hexTime||0)+2
      pushEcho(target,16,.5,'千斤坠')
      ev.slam=true
    }
    if(has('cold-markbomb')&&tooth&&target&&target.hp>0&&mark(target)>=4&&(p.bombAt||0)<=(p.hexTime||0)){
      const layers=Math.min(8,mark(target))
      target.marks=mark(target)-layers
      p.bombAt=(p.hexTime||0)+3
      pushEcho(target,layers*6,.8,'牙印炸弹')
      ev.bomb=layers
    }
    if(has('cold-onepunch')&&ctx.full&&(type==='blast'||type==='kick')&&target&&
      (p.onepunchAt||0)<=(p.hexTime||0)){
      p.onepunchAt=(p.hexTime||0)+6
      target.hp=Math.max(0,target.hp-24)
      ev.onepunch=24
      ev.stunAll=Math.max(ev.stunAll||0,1.5)
    }
    if(has('maigei-catch')&&step&&p.catchUsed>0){
      ev.catch=p.catchUsed
      ev.stunTarget=Math.max(ev.stunTarget||0,1)
      p.catchUntil=0;p.catchUsed=0
    }
    if(has('maigei-curtain')&&type==='draw'&&target){
      p.curtainUntil=(p.hexTime||0)+3;p.curtainDone=false
      ev.curtain=true
    }
    if(has('maigei-lasso')&&type==='lasso'&&target&&target.hp>0&&(p.lassoAt||0)<=(p.hexTime||0)){
      p.lassoAt=(p.hexTime||0)+2.5
      pushEcho(target,12,.4,'套马的汉子')
      add(6);ev.lasso=true
    }
    if(has('maigei-cleave')&&p.cleaveUsed){p.cleaveUsed=false;ev.cleave=true}
    if(has('maigei-myriad')&&type==='dragon'&&target&&target.hp>0){
      for(let i=0;i<5;i++)pushEcho(target,6,.25+i*.2,'万剑归宗')
      ev.myriad=true
    }
    if(has('maigei-sever')&&p.severUsed){
      p.severUsed=false;p.severReadyAt=(p.hexTime||0)+5
      if(target&&ctx.amount>0)pushEcho(target,Math.max(1,Math.round(ctx.amount*.25)),.6,'一剑隔世')
      ev.sever=true;ev.stunAll=Math.max(ev.stunAll||0,1)
    }
    if(target?.hp>0&&ev.marks)target.hp=Math.max(0,target.hp-2*ev.marks)
    if(tooth&&target){
      if(has('moya')&&mark(target)>=3)heal(Math.floor(mark(target)/3))
      if(has('wanyaguizong')&&mark(target)>=8&&(target.detonateAt||0)<=(p.hexTime||0)+1e-9){
        target.detonateAt=(p.hexTime||0)+4
        target.marks-=8
        ev.detonate=80
        target.hp=Math.max(0,target.hp-ev.detonate)
        add(6);ev.stunAll=Math.max(ev.stunAll||0,.8)
        ev.events.push({kind:'detonate',amount:ev.detonate,target})
      }
    }
    if(ev.fieldPlus)p.hexFieldPlus=(p.hexFieldPlus||0)+ev.fieldPlus
    universalEvent('hit',p,ctx,ev)
    ev.signature=nextSignature()
    if(ev.signature){
      const pops=[]
      if(ev.merit)pops.push(ev.meritFull?'功德圆满！':'功德 +1')
      if(ev.scam)pops.push('赔钱！+'+ev.scam)
      if(ev.blame)pops.push('甩锅！+'+ev.blame)
      if(ev.coin)pops.push(ev.coin==='heads'?'硬币正面！×2':'硬币反面！+2 能量')
      if(ev.repeater)pops.push('复读！')
      if(ev.stand)pops.push('替身！')
      if(ev.chain>0)pops.push('得寸进尺 +'+ev.chain)
      if(ev.chainSweep)pops.push('横扫！+'+ev.chainSweep)
      if(ev.shadow)pops.push('残影！')
      if(ev.itch)pops.push('牙痒痒！+5 能量')
      else if(ev.itchReady)pops.push('牙痒痒！')
      if(ev.contagion)pops.push('牙印传染 +'+ev.contagion)
      if(ev.lockjaw)pops.push('咬住不放！')
      if(ev.retort)pops.push('以牙还牙！+'+ev.retort)
      if(ev.slam)pops.push('千斤坠！')
      if(ev.bomb)pops.push('牙印炸弹 ×'+ev.bomb)
      if(ev.onepunch)pops.push('一拳超人！+'+ev.onepunch)
      if(ev.jianlai)pops.push('剑来！')
      if(ev.juhe)pops.push('居合！')
      if(ev.skewer)pops.push('串糖葫芦！')
      if(ev.flower)pops.push('剑花！')
      if(ev.catch)pops.push('空手接白刃！+'+ev.catch)
      if(ev.curtain)pops.push('剑幕展开！')
      if(ev.lasso)pops.push('套马的汉子！+6 能量')
      if(ev.cleave)pops.push('一刀两断！')
      if(ev.myriad)pops.push('万剑归宗！')
      if(ev.sever)pops.push('一剑隔世！')
      if(ev.energy>0)pops.push('+'+ev.energy+' 能量')
      if(ev.heal>0)pops.push('+'+ev.heal+' 生命')
      if(ev.detonate>0)pops.push('引爆 '+ev.detonate)
      if(ev.marks>0)pops.push('牙印 +'+ev.marks)
      if((p.shield||0)>shieldBefore)pops.push('+'+(Math.round((p.shield-shieldBefore)*10)/10)+' 护盾')
      for(const item of ev.events){
        if(item.kind==='recycle')pops.push('冷却 -0.6s')
        else if(item.kind==='bloom')pops.push('百花齐放！')
        else if(item.kind==='fieldPlus')pops.push('力场 +0.4s')
        else if(item.kind==='steadfast')pops.push('不屈！')
      }
      if(pops.length)ev.signature.pops=pops
    }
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
    if(has('buqu')&&p.steadfastUntil&&(p.hexTime||0)<p.steadfastUntil)ev.heal+=healPlayer(p,3)
    if(has('common-blindbox')){
      p.boxKills=(p.boxKills||0)+1
      if(p.boxKills>=8){
        p.boxKills=0
        const box=['回血 +10','护盾 +15','能量 +20','伤害 ×1.5'][Math.floor(Math.random()*4)]
        ;(p.hexPops=p.hexPops||[]).push('盲盒：'+box)
        if(box==='回血 +10')ev.heal+=healPlayer(p,10)
        else if(box==='护盾 +15')p.shield=Math.min(25,(p.shield||0)+15)
        else if(box==='能量 +20'){const before=p.energy||0;p.energy=Math.min(100,before+20);ev.energy=(ev.energy||0)+p.energy-before}
        else p.boxBoost=(p.hexTime||0)+6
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
    if(d>0&&has('maigei-curtain')&&p.curtainUntil&&(p.hexTime||0)<p.curtainUntil){d*=.7;ev.curtain=true}
    if(d>0&&p.steadfastUntil&&(p.hexTime||0)<p.steadfastUntil){d=0;ev.goldBody=true}
    if(d>0&&has('common-playdead')&&p.playdeadUntil&&(p.hexTime||0)<p.playdeadUntil){d=0;ev.playdead=true}
    if(d>0&&has('common-koi')&&Math.random()<.3){
      d=0;ev.koi=true
      p.energy=Math.min(100,(p.energy||0)+4)
      ;(p.hexPops=p.hexPops||[]).push('锦鲤！')
    }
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
      p.steadfastUntil=(p.hexTime||0)+2
      ;(p.hexPops=p.hexPops||[]).push('回光返照！')
      p.stunAllPending=Math.max(p.stunAllPending||0,1.5)
    }
    ev.damage=Math.max(0,Math.round(d))
    if(has('common-installment')&&ev.damage>0){
      const first=Math.ceil(ev.damage/4),rest=ev.damage-first
      if(rest>0){
        if(!Array.isArray(p.installments))p.installments=[]
        p.installments.push({debt:rest,left:3,t:0})
      }
      ev.damage=first
    }
    if(has('common-playdead')&&ev.damage>0&&p.hp-ev.damage>0&&p.hp-ev.damage<p.maxHp*.25&&(p.playdeadReadyAt||0)<=(p.hexTime||0)){
      p.playdeadUntil=(p.hexTime||0)+1.5;p.playdeadReadyAt=(p.hexTime||0)+10;p.playdeadBoost=true
      ;(p.hexPops=p.hexPops||[]).push('装死！')
    }
    if(has('common-melon')&&(p.melonEat||0)>0){p.melonEat=0;p.melonT=0;p.melonSlip=1}
    if(has('common-scam')&&ev.damage>0){p.scamPending=ev.damage;p.scamUntil=(p.hexTime||0)+3}
    if(has('common-blame')&&ev.damage>0&&(p.blameReadyAt||0)<=(p.hexTime||0)){
      p.blamePending=Math.max(1,Math.round(ev.damage*.5));p.blameUntil=(p.hexTime||0)+3;p.blameReadyAt=(p.hexTime||0)+4
    }
    if(ev.damage>0){
      if(has('cold-retort')){p.retortUntil=(p.hexTime||0)+.35;p.retortDmg=Math.min(30,ev.damage)}
      if(has('maigei-catch')){p.catchUntil=(p.hexTime||0)+.4;p.catchDmg=ev.damage}
    }
    if(has('cold-rewind')&&!p.rewindUsed&&ev.damage>=p.hp&&p.hp>0){
      const back=rewindHp(p)
      p.rewindUsed=true
      ev.rewind=back
      if(back>p.hp){p.hp=back;ev.damage=0}
      else ev.damage=Math.max(0,p.hp-back)
      ;(p.hexPops=p.hexPops||[]).push('倒带！生命回到 '+back)
    }
    commonExpansion.afterHurt?.(p,ev.damage,ctx,ev)
    coldExpansion.afterHurt?.(p,ev.damage,ctx,ev)
    universalEvent('afterHurt',p,ev.damage,ctx,ev)
    return ev
  }
  // Called once per simulation frame. Returns auto-attack, auto-field, echoes.
  function tick(p,dt,ctx={}){
    const ev={openField:false,auto:false,echoes:[],heal:0,energy:0,shield:false,pops:[],stunAll:0}
    if(!cardsActive())return ev
    for(const key of ['thornBuff','seaBuff','afterimage','toothAgain'])
      if((p[key]||0)>0)p[key]=Math.max(0,p[key]-dt)
    p.hexTime=(p.hexTime||0)+dt
    if(has('cold-rewind')&&p.hp>0){
      const log=(p.rewindLog=p.rewindLog||[])
      if(!log.length||p.hexTime-log[log.length-1].t>=.1){
        log.push({t:p.hexTime,hp:p.hp})
        if(log.length>24)log.shift()
      }
    }
    if(has('maigei-curtain')&&p.curtainUntil&&p.hexTime>=p.curtainUntil&&!p.curtainDone){
      p.curtainDone=true
      ;(p.hexPops=p.hexPops||[]).push('剑幕散去')
    }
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
    if(has('common-melon')){
      if(!ctx.standing){p.melonT=0;p.melonEat=0;p.melonDone=0}
      else if(p.hp>0&&!p.melonDone){
        p.melonT=(p.melonT||0)+dt
        while(p.melonT>=1){
          p.melonT-=1
          p.melonEat=(p.melonEat||0)+1
          healTick(2)
          if(p.melonEat>=3){p.melonEat=0;p.melonT=0;p.melonDone=1;break}
        }
      }
    }
    if(has('common-installment')&&Array.isArray(p.installments)&&p.installments.length){
      for(const inst of p.installments){
        inst.t+=dt
        while(inst.t>=1&&inst.left>0&&inst.debt>0){
          inst.t-=1
          const part=Math.min(inst.debt,Math.ceil(inst.debt/inst.left))
          inst.debt-=part;inst.left-=1
          const loss=Math.min(part,Math.max(0,p.hp-1))
          p.hp-=loss
          if(loss>0)(p.hexPops=p.hexPops||[]).push('分期 -'+loss)
          if(p.hp<=1){p.installments=[];break}
        }
        if(p.hp<=1)break
      }
      if(p.installments.length)p.installments=p.installments.filter(inst=>inst.debt>0&&inst.left>0)
    }
    if(p.melonSlip){p.melonSlip=0;ev.stunAll=Math.max(ev.stunAll,1);(p.hexPops=p.hexPops||[]).push('瓜皮滑倒！')}
    if(p.stunAllPending){ev.stunAll=Math.max(ev.stunAll,p.stunAllPending);p.stunAllPending=0}
    if((p.scamPending>0)&&(p.hexTime||0)>(p.scamUntil||0)){p.scamPending=0;p.scamUsed=0}
    if((p.blamePending>0)&&(p.hexTime||0)>(p.blameUntil||0)){p.blamePending=0;p.blameUsed=0}
    if(p.hexPops&&p.hexPops.length){ev.pops.push(...p.hexPops);p.hexPops=[]}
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
    if(p&&type==='draw'&&has('maigei-juhe'))p.juheUntil=(p.hexTime||0)+1.5
    if(p&&type==='thrust'&&has('maigei-skewer')){p.skewer=0;p.skewerOn=null}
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
    draw,offer,pick,replace,discard,keep,reroll,addDice,pruneStacks,availableTiers,tierChances,affinity,rollsDrop,modifiers,taken,speed,pickupRadius,
    fruitHeal,speedFruit,shouldDrop,pool,poolFor,
    has,cap,gain,stack,stacks,markCap,damage,hit,kill,hurt,tick,fieldBonus,fieldStart,chargeSpeed,fieldChargeSpeed,rangeScale,
    stepCharges,stackList,stackText,cast,toothWindow,canTooth,canRecover,heal:healPlayer,signature:nextSignature,signatureProfile,
    drawSignature,
    attach,notifyDrop,open,onChange,pending:()=>current.pending,activeCount:()=>current.active.length,
    keptCount:()=>current.kept.length,luck:()=>current.luck,dice:()=>current.dice,state:()=>current}
}
