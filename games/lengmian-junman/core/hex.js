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
  const STACK_KEYS=Object.freeze(['fist','will','dragon','bud','pressure','seed','hits'])
  const cards=Object.freeze([
    // 通用池：所有角色共享
    {id:'gongji',owner:'common',tier:0,unlock:1,kind:'通用',name:'强攻',
      effect:'所有直接攻击伤害 +15%。',mods:{direct:.15}},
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
      effect:'重击命中额外获得 5 点能量。'},
    {id:'yuezhan',owner:'common',tier:1,unlock:1,kind:'通用',name:'越战越勇',
      effect:'每次击杀叠 1 层「战意」（上限 30），每层最大生命 +1、伤害 +0.5%。'},
    {id:'buqu',owner:'common',tier:2,unlock:1,kind:'通用',name:'不屈',
      effect:'每关一次：受到致死伤害时保留 1 点生命并短暂无敌。'},
    {id:'xueshi',owner:'common',tier:2,unlock:1,kind:'通用',name:'血嗜',
      effect:'每次命中回复 1 点生命。'},
    {id:'beishui',owner:'common',tier:2,unlock:1,kind:'通用',name:'背水一战',
      effect:'生命低于 35% 时伤害 +35%。'},
    {id:'diejiaolong',owner:'common',tier:2,unlock:1,kind:'通用',name:'叠角龙',
      effect:'每次击杀叠 1 层「龙鳞」（上限 50，每层伤害 +0.6%、受伤 -0.5%）；50 层「龙威」伤害再 +15%、力场 +1 秒。'},
    // 冷面俊男：回牙 / 牙印 / 时停 / 连击·拳意
    {id:'qishi',owner:'lengmian-junman',tier:0,unlock:1,kind:'连击',name:'起势',
      effect:'普攻命中叠 1 层「拳意」（上限 30），每层普攻伤害 +1%。'},
    {id:'liaoya',owner:'lengmian-junman',tier:0,unlock:1,kind:'回牙',name:'獠牙',
      effect:'回牙伤害 +35%。'},
    {id:'lianhuan',owner:'lengmian-junman',tier:0,unlock:1,kind:'连击',name:'连环拳',
      effect:'普攻每一段伤害 +10%，第五段再 +15%。'},
    {id:'huti',owner:'lengmian-junman',tier:0,unlock:1,kind:'时停',name:'力场护体',
      effect:'力场中受到的伤害 -25%。'},
    {id:'yayin',owner:'lengmian-junman',tier:0,unlock:1,kind:'牙印',name:'牙印',
      effect:'回牙命中给敌人叠 1 层「牙印」（上限 20），每层使回牙对其伤害 +3%。'},
    {id:'moya',owner:'lengmian-junman',tier:1,unlock:1,kind:'牙印',name:'磨牙',
      effect:'牙印上限 +10；回牙命中带牙印的敌人时，每 5 层牙印回复 1 点生命。'},
    {id:'huichun',owner:'lengmian-junman',tier:1,unlock:1,kind:'时停',name:'力场回春',
      effect:'力场中每秒回复 4 点生命。'},
    {id:'shizhiren',owner:'lengmian-junman',tier:1,unlock:1,kind:'时停',name:'时之刃',
      effect:'力场中伤害 +25%；力场中击杀使力场延长 0.8 秒。'},
    {id:'lianguan',owner:'lengmian-junman',tier:1,unlock:1,kind:'连击',name:'连贯',
      effect:'「拳意」上限 +20；每 10 层拳意，第五段普攻额外 +2 伤害。'},
    {id:'huimaqiang',owner:'lengmian-junman',tier:2,unlock:1,kind:'回牙',name:'回马枪',
      effect:'回牙命中后 1.2 秒内可以再回牙一次。'},
    {id:'wanyaguizong',owner:'lengmian-junman',tier:2,unlock:1,kind:'牙印',name:'万牙归宗',
      effect:'回牙命中 20 层以上牙印的敌人时引爆：造成 10 × 牙印层数 伤害并清空牙印。'},
    {id:'juedui',owner:'lengmian-junman',tier:2,unlock:1,kind:'时停',name:'绝对领域',
      effect:'力场 +2 秒；力场中每秒回复 5 点生命、受到的伤害 -35%。'},
    {id:'wushuang',owner:'lengmian-junman',tier:2,unlock:1,kind:'连击',name:'无双拳意',
      effect:'「拳意」每层效果提升到 +1.5%；50 层进入「拳意贯通」：第五段普攻追加 20 伤害。'},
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
      effect:'冲拳 / 蓄踢伤害 +25%，重击命中额外回复 3 点能量。'},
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
      effect:'所有直接攻击伤害 +10%。',mods:{direct:.10}},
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
      effect:'所有直接攻击伤害 +50%，受到的敌人伤害也提高 20%。',mods:{direct:.50,taken:.20}},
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
  ].map(card=>Object.freeze({...card,mods:Object.freeze({...card.mods})})))
  const byId=new Map(cards.map(card=>[card.id,card]))
  let current=begin(),attached=false,locked=false,listening=false,echoes=[]
  let attachedStage=5,attachedBan=[]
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
    const tierOk=n=>Number.isInteger(n)&&n>=0&&n<tiers.length
    const pending=state.pending&&typeof state.pending.stage==='string'&&
      Array.isArray(state.pending.offer)&&state.pending.offer.length===3&&
      new Set(state.pending.offer).size===3&&state.pending.offer.every(id=>
        byId.has(id)&&!active.includes(id)&&!kept.includes(id))
      ?{stage:state.pending.stage,
        tier:tierOk(state.pending.tier)?state.pending.tier:byId.get(state.pending.offer[0]).tier,
        offer:[...state.pending.offer],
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
      (pending.tier===undefined||Number.isInteger(pending.tier)&&pending.tier>=0&&pending.tier<tiers.length)&&
      (pending.pick===undefined||pending.offer.includes(pending.pick))
  }
  function shuffle(list,random){
    const out=[...list]
    for(let i=out.length-1;i>0;i--){
      const j=Math.min(i,Math.floor(random()*(i+1)))
      ;[out[i],out[j]]=[out[j],out[i]]
    }
    return out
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
  function pickTier(owned,unlocked,random){
    const available=[0,1,2].map(tier=>unlocked.some(card=>card.tier===tier))
    const chances=tierChances(owned.luck,available)
    const roll=random()
    let tier=2,acc=0
    for(let i=0;i<3;i++){
      acc+=chances[i]
      if(roll<acc){tier=i;break}
    }
    if(!available[tier])tier=available.lastIndexOf(true)
    return tier
  }
  function rollTier(state,hero,stage=1,random=Math.random,ban=[]){
    const owned=normalize(state)
    const unlocked=poolFor(hero,owned,stage,ban)
    if(unlocked.length<3)return null
    return pickTier(owned,unlocked,random)
  }
  function rollOrbTier(hero,random=Math.random){
    return rollTier(current,hero,attachedStage,random,attachedBan)
  }
  function draw(state,hero,stage=1,random=Math.random,exclude=[],ban=[],forcedTier=null){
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
    const skip=new Set(exclude)
    const fresh=unlocked.filter(card=>!skip.has(card.id))
    const tier=Number.isInteger(forcedTier)&&forcedTier>=0&&forcedTier<tiers.length
      ?forcedTier:pickTier(owned,unlocked,random)
    const order=tier===0?[0,1,2]:tier===1?[1,0,2]:[2,1,0]
    const picked=[]
    const take=list=>{
      for(const quality of order){
        picked.push(...shuffle(list.filter(card=>card.tier===quality),random))
        if(picked.length>=3)return true
      }
      return false
    }
    if(!take(fresh))take(unlocked.filter(card=>skip.has(card.id)))
    return picked.slice(0,3)
  }
  function offer(state,hero,stage,random=Math.random,ban=[],tier=null){
    if(typeof hero==='number'){
      ban=random
      random=stage
      stage=hero
      hero=undefined
    }
    const owned=normalize(state)
    if(owned.pending)return null
    const unlocked=poolFor(hero,owned,stage,ban)
    if(unlocked.length<3)return null
    const chosen=Number.isInteger(tier)&&tier>=0&&tier<tiers.length?tier:pickTier(owned,unlocked,random)
    const picked=draw(owned,hero,stage,random,[],ban,chosen)
    if(!picked)return null
    return {...owned,pending:{stage:String(stage),tier:chosen,offer:picked.map(card=>card.id)}}
  }
  function pruneStacks(state){
    const kept=new Set(state.kept),out={}
    const sources={fist:'qishi',dragon:'diejiaolong',bud:'bozhong',pressure:'luowen',seed:'huazhong',hits:'huaban'}
    for(const [key,value] of Object.entries(state.stacks||{})){
      if(!(value>0))continue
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
    return {...owned,active:owned.active.map(id=>id===removeId?pick:id),pending:null}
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
    const picked=draw(owned,hero,stage,random,owned.pending.offer,ban,owned.pending.tier)
    if(!picked)return null
    return {...owned,dice:owned.dice-1,pending:{stage:owned.pending.stage,tier:owned.pending.tier,offer:picked.map(card=>card.id)}}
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
      total.directDamage+=dragon*.006+(dragon>=50?.15:0)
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
      case 'fist':return has('qishi')?(has('wushuang')||has('lianguan')?50:30):0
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
  // Outgoing damage after Combat.damage has applied attack and defense.
  function damage(p,amount,ctx={}){
    if(!cardsActive()||!(amount>0))return amount
    const st=current.stacks,type=ctx.type||'',target=ctx.target
    const normal=type==='hit'||type==='jab'
    const tooth=type==='upper'||type==='counter'
    const step=type==='step'||type==='flash'
    let mul=1,flat=0
    if(normal){
      if(has('qishi'))mul*=1+(st.fist||0)*(has('wushuang')?.015:.01)
      if(has('lianhuan'))mul*=ctx.last?1.25:1.10
      if(ctx.last){
        if(has('lianguan'))flat+=Math.floor((st.fist||0)/10)*2
        if(has('wushuang')&&(st.fist||0)>=50)flat+=20
      }
    }
    if(tooth){
      if(has('liaoya'))mul*=1.35
      if(has('yayin')&&target)mul*=1+.03*Math.min(markCap(),mark(target))
    }
    if(ctx.inField){
      if(has('shizhiren'))mul*=1.25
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
  // Called after damage lands. Mutates player energy/health/timers and target marks.
  function hit(p,ctx={}){
    const ev={energy:0,heal:0,detonate:0,marks:0,echo:false,events:[]}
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
    if(normal&&has('qishi'))gain('fist',1)
    if(tooth){
      if(has('yayin')&&target){
        const before=mark(target)
        if(before<markCap()){target.marks=before+1;ev.marks=1}
      }
      if(has('huimaqiang'))p.toothAgain=1.2
      if(has('moya')&&target&&mark(target)>=5)heal(Math.floor(mark(target)/5))
      if(has('wanyaguizong')&&target&&mark(target)>=20){
        const layers=mark(target),extra=10*layers
        target.hp=Math.max(0,target.hp-extra)
        target.marks=0
        ev.detonate=extra
        ev.events.push({kind:'detonate',amount:extra,target})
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
      if(has('xunya'))add(4)
      if(has('zhongquan'))add(3)
      if(has('luowen'))gain('pressure',1)
      if(has('gaoya')&&(current.stacks.pressure||0)>=10)add(Math.floor((current.stacks.pressure||0)/10))
      if(type==='blast'&&has('zhongpao')&&ctx.full)add(10)
    }
    if(type==='auto'&&has('quanzidong'))add(4)
    commonExpansion.hit(p,ctx,ev);coldExpansion.hit(p,ctx,ev)
    universalEvent('hit',p,ctx,ev)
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
    if(has('shizhiren')&&ctx.inField){ev.fieldPlus=.8;ev.events.push({kind:'fieldPlus'})}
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
      if(has('juedui'))d*=.65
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
      if(has('huichun'))healTick(4*dt)
      if(has('juedui'))healTick(5*dt)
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
    if(has('diejiaolong')&&(current.stacks.dragon||0)>=50)extra+=1
    if(has('juedui'))extra+=2
    if(has('xuya-long')&&(current.stacks.pressure||0)>=50)extra+=2
    return extra+(commonExpansion.fieldBonus?.()||0)+(coldExpansion.fieldBonus?.()||0)
  }
  function fieldStart(p){
    if(!cardsActive())return 0
    let gain=0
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

  function attach(value,options){
    current=normalize(value)
    attachedStage=Number.isInteger(options?.stage)?Math.max(1,Math.min(5,options.stage)):5
    attachedBan=Array.isArray(options?.ban)?options.ban.filter(id=>typeof id==='string'):[]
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
  function open(tier){
    if(!attached||locked||current.pending)return false
    locked=true
    const chosen=Number.isInteger(tier)&&tier>=0&&tier<tiers.length?tier:null
    parent.postMessage(chosen===null?{type:'hex-open'}:{type:'hex-open',tier:chosen},'*')
    return true
  }
  // 普攻键上的拾取进度：0.8 秒前不显示，之后从 0 填满到 1.5 秒确认。
  function holdUi(hold){
    if(!(hold>=SHOW_TIME))return 0
    return Math.min(1,(hold-SHOW_TIME)/(HOLD_TIME-SHOW_TIME))
  }
  function onChange(listener){
    listeners.add(listener)
    return ()=>listeners.delete(listener)
  }
  return {MAX_ACTIVE,MAX_LUCK,MAX_DICE,SHOW_TIME,HOLD_TIME,holdUi,tiers,owners:OWNERS,cards,card:id=>byId.get(id),valid,begin,normalize,normalizeStacks,
    draw,offer,rollTier,rollOrbTier,pick,replace,discard,keep,reroll,addDice,pruneStacks,availableTiers,tierChances,rollsDrop,modifiers,taken,speed,pickupRadius,
    fruitHeal,speedFruit,shouldDrop,pool,poolFor,
    has,cap,gain,stack,stacks,markCap,damage,hit,kill,hurt,tick,fieldBonus,fieldStart,chargeSpeed,rangeScale,
    stepCharges,stackList,stackText,cast,toothWindow,heal:healPlayer,
    attach,open,onChange,pending:()=>current.pending,activeCount:()=>current.active.length,
    keptCount:()=>current.kept.length,luck:()=>current.luck,dice:()=>current.dice,state:()=>current}
}
