// 通用能力扩容。所有卡都使用共享战斗事件，不检查角色 ID 或技能类型。
// 此文件中的两个工厂须保持独立：宿主将函数源码序列化到关卡沙箱。
function createCommonExpansionCards(){
  const rows=[
    [0,'common-first-impression','战斗','见面礼','对每名敌人的第一次命中额外造成 4 点伤害。'],
    [0,'common-padding','防御','应急护垫','每 6 秒可抵挡一次伤害中的 3 点（至少保留 1 点，护盾仍可挡下）。'],
    [0,'common-pocket','资源','战利零钱','击杀额外获得 4 点能量，触发间隔 1.5 秒。'],
    [1,'common-armorer','防御','裁缝手艺','每累计 8 次有效命中获得 6 点护盾（上限 18），触发间隔 3 秒。'],
    [1,'common-reflection','循环','吃亏长记性','一次实际扣血至少 10 点时，三个主动技能冷却各缩短 0.4 秒，间隔 4 秒。'],
    [1,'common-crisis-charge','资源','紧急插座','本次挑战首次受伤从至少 35% 生命降至低于 35% 且存活，获得 18 能量。'],
    [1,'common-recycle','循环','废物利用','击杀使剩余冷却最长的主动技能缩短 0.8 秒，触发间隔 2.5 秒。'],
    [1,'common-field-medic','恢复','大招急救箱','开启大招立即回复 6 点生命，触发间隔 8 秒。'],
    [1,'common-breath','战斗','喘口气接着打','连续 3 秒未命中后，下一次命中额外造成 8 点伤害，然后重新计时。'],
    [1,'common-tough','防御','嘴硬护体','生命高于 70% 且来伤至少 16 时减伤 20%，触发间隔 6 秒。'],
    [1,'common-bandage','恢复','战地绷带','实际扣血后 5 秒内首次击杀额外回复 8 点生命，触发间隔 5 秒。'],
    [1,'common-triad','恢复','雨露均沾','2 秒内依次命中 3 名不同的敌人回复 5 点生命，触发间隔 5 秒。'],
    [1,'common-retort','战斗','还我一拳','实际扣血后 2 秒内下一次有效命中额外造成 8 点伤害，触发间隔 3 秒。'],
    [2,'common-engine','战斗','六拍引擎','有效命中相邻间隔不超过 2 秒时，第 6 次命中额外造成 12 点伤害，随后重新计数。'],
    [2,'common-field-shield','防御','持久防线','开启大招获得 18 点护盾（上限 25），触发间隔 8 秒。'],
    [2,'common-comeback','防御','逆风返场','本次挑战首次受伤从至少 25% 生命降至低于 25% 且存活，获得 20 点护盾（上限 25）。'],
    [2,'common-reserve','资源','隐藏备用电源','开启大招时返还 12 点能量，生命低于 35% 时另回复 12 点生命，触发间隔 8 秒。'],
    [2,'common-rotation','循环','高效轮转','命中时若有正在冷却的主动技能，三个主动技能冷却各缩短 1.2 秒，触发间隔 8 秒。'],
    [2,'common-low-charge','资源','见底充电','攻击命中后若能量不足 25，额外获得 9 点能量，触发间隔 6 秒。'],
    [2,'common-finisher','战斗','点到即止','攻击生命低于 30% 的目标时，追加 30% 伤害，单次额外伤害最多 25 点。'],
    [2,'common-respite','恢复','一口仙气','受伤后生命低于 25% 且存活，持续 3 秒不再受伤时若仍低于 25%，回复 20 生命并获得 8 护盾（上限 25），本次挑战仅成功一次。'],
    [2,'common-kill-shield','防御','以战护战','击杀获得 8 点护盾（上限 20），触发间隔 3 秒。'],
    [2,'common-scars','战斗','伤痕勋章','每累计 3 次实际扣血充能，下一次有效命中额外造成 20 点伤害，最多储存一次。'],
    [2,'common-cd-pressure','战斗','忙里偷闲','命中时若至少两个主动技能正在冷却，额外造成 12% 伤害（单次额外伤害最多 10 点）。']
  ]
  return rows.map(([tier,id,kind,name,effect])=>({id,owner:'common',tier,unlock:1,kind:'通用·'+kind,name,effect}))
}

function createCommonExpansion({has,healPlayer}){
  // 临时战斗时钟按玩家对象隔离，关卡重开时自然重置。跨关/刷新保留卡本身，
  // 不持久化战斗计时（同现有临时状态）；没有卡时不产生额外结算。
  const state=new WeakMap(),ownership=new Map()
  // Called after host ownership changes, also checked at every combat event.
  // Reset transient progress on replacement without resetting one-per-attempt
  // uses, already paid cooldowns, or first-contact enemy identities.
  function syncOwnership(){
    for(const [id,meta] of ownership){
      const active=has(id)
      if(meta.active&&!active)meta.epoch++
      meta.active=active
    }
  }
  function get(p){
    syncOwnership()
    let s=state.get(p)
    if(!s){s={now:0,cards:new Map()};state.set(p,s)}
    return s
  }
  function cardState(s,id){
    let owner=ownership.get(id)
    if(!owner){owner={active:has(id),epoch:0};ownership.set(id,owner)}
    let c=s.cards.get(id)
    if(!c||c.epoch!==owner.epoch){
      c={epoch:owner.epoch,next:c?.next,seen:c?.seen,used:c?.used}
      s.cards.set(id,c)
    }
    return c
  }
  function ready(id,s,wait,predicate=()=>true){
    if(!has(id))return false
    const c=cardState(s,id)
    if((c.next||0)>s.now||!predicate(c))return false
    c.next=s.now+wait
    return true
  }
  const slots=['punch','kick','step']
  const cooling=p=>slots.filter(k=>(p.cd?.[k]||0)>0)
  function reduce(p,keys,n){
    if(!p.cd)return
    for(const k of keys)if((p.cd[k]||0)>0)p.cd[k]=Math.max(0,p.cd[k]-n)
  }
  function shield(p,n,limit){
    const old=p.shield||0
    if(old<limit)p.shield=Math.min(limit,old+n)
  }
  function energy(p,n,ev){
    const old=p.energy||0
    p.energy=Math.min(100,old+n)
    if(ev)ev.energy=(ev.energy||0)+p.energy-old
  }
  function heal(p,n,ev){
    const got=healPlayer(p,n)
    if(ev)ev.heal=(ev.heal||0)+got
  }
  const fraction=p=>p.maxHp>0?p.hp/p.maxHp:1
  function crossed(p,d,ratio){
    return p.hp>d&&fraction(p)>=ratio&&(p.hp-d)<ratio*p.maxHp
  }
  function damage(p,amount,ctx={}){
    if(!p||!(amount>0))return amount
    const s=get(p),target=ctx.target
    let extra=0
    if(has('common-first-impression')&&target&&typeof target==='object'){
      const c=cardState(s,'common-first-impression')
      c.seen??=new WeakSet()
      if(!c.seen.has(target)){c.seen.add(target);extra+=4}
    }
    if(has('common-breath')){
      const c=cardState(s,'common-breath')
      // 首次取得时起算；没有命中也要由 tick 推进。
      if(s.now-(c.hitAt??c.start??s.now)>=3)extra+=8
      c.hitAt=s.now
    }
    if(has('common-retort')){
      const c=cardState(s,'common-retort')
      if(c.until!==undefined&&c.until>=s.now){extra+=8;c.until=undefined}
    }
    if(has('common-engine')){
      const c=cardState(s,'common-engine')
      c.count=s.now-(c.hitAt??-Infinity)<=2?(c.count||0)+1:1
      c.hitAt=s.now
      if(c.count>=6){extra+=12;c.count=0}
    }
    if(has('common-finisher')&&target?.max>0&&target.hp<target.max*.3)
      extra+=Math.min(25,Math.round(amount*.30))
    if(has('common-scars')){
      const c=cardState(s,'common-scars')
      if(c.count>=3){extra+=20;c.count=0}
    }
    if(has('common-cd-pressure')&&cooling(p).length>=2)
      extra+=Math.min(10,Math.round(amount*.12))
    // 统一的新增百分比效果以现有最终伤害为基准，各自有上限；不相互放大。
    return amount+extra
  }
  function hit(p,ctx={},ev={}){
    if(!p)return
    const s=get(p),target=ctx.target
    if(has('common-armorer')){
      const c=cardState(s,'common-armorer')
      c.count=Math.min(8,(c.count||0)+1)
      if(ready('common-armorer',s,3,x=>x.count>=8)){
        c.count=0;shield(p,6,18)
      }
    }
    if(has('common-triad')&&target&&typeof target==='object'){
      const c=cardState(s,'common-triad')
      if((c.next||0)<=s.now){
        // 固定 2 秒窗口，不能靠每次间隔 2 秒无限延迟第三个目标。
        if(c.start===undefined||s.now-c.start>2){c.start=s.now;c.targets=new Set()}
        c.targets.add(target)
        if(c.targets.size>=3){
          c.next=s.now+5;c.targets.clear();c.start=undefined;heal(p,5,ev)
        }
      }
    }
    const keys=cooling(p)
    if(ready('common-rotation',s,8,()=>keys.length>0))reduce(p,keys,1.2)
    if(ready('common-low-charge',s,6,()=>(p.energy||0)<25))energy(p,9,ev)
  }
  function kill(p,ctx={},ev={}){
    if(!p)return
    const s=get(p)
    if(ready('common-pocket',s,1.5))energy(p,4,ev)
    const longest=cooling(p).sort((a,b)=>p.cd[b]-p.cd[a])[0]
    if(ready('common-recycle',s,2.5,()=>!!longest))reduce(p,[longest],.8)
    if(has('common-bandage')){
      const c=cardState(s,'common-bandage')
      if(c.until!==undefined&&c.until>=s.now&&(c.next||0)<=s.now){
        c.next=s.now+5;c.until=undefined;heal(p,8,ev)
      }
    }
    if(ready('common-kill-shield',s,3))shield(p,8,20)
  }
  function hurt(p,d,ctx={},ev={}){
    if(!p||!(d>0))return d
    const s=get(p),incoming=d
    if(ready('common-padding',s,6,()=>incoming>1))d=Math.max(1,d-3)
    if(ready('common-tough',s,6,()=>incoming>=16&&fraction(p)>.7))d*=.8
    return d
  }
  function afterHurt(p,d,ctx={},ev={}){
    if(!p||!(d>0)||d>=p.hp)return // 一击致死不生成新资源；不屈结算后可触发。
    const s=get(p)
    if(ready('common-reflection',s,4,()=>d>=10&&cooling(p).length>0))
      reduce(p,cooling(p),.4)
    if(has('common-crisis-charge')&&crossed(p,d,.35)){
      const c=cardState(s,'common-crisis-charge')
      if(!c.used){c.used=true;energy(p,18,ev)}
    }
    if(has('common-comeback')&&crossed(p,d,.25)){
      const c=cardState(s,'common-comeback')
      if(!c.used){c.used=true;shield(p,20,25)}
    }
    if(has('common-bandage'))cardState(s,'common-bandage').until=s.now+5
    if(ready('common-retort',s,3))cardState(s,'common-retort').until=s.now+2
    if(has('common-respite')){
      const c=cardState(s,'common-respite')
      if(!c.used)c.at=(p.hp-d)<.25*p.maxHp?s.now+3:undefined
    }
    if(has('common-scars')){
      const c=cardState(s,'common-scars')
      c.count=Math.min(3,(c.count||0)+1)
    }
  }
  function tick(p,dt,ctx={},ev={}){
    if(!p||!Number.isFinite(dt)||dt<0)return
    const s=get(p)
    // 从开始持有这张卡的首帧起算，不允许预先在别的卡期间积攒等待时间。
    if(has('common-breath')){
      const c=cardState(s,'common-breath')
      c.start??=s.now
    }
    s.now+=dt
    if(has('common-respite')){
      const c=cardState(s,'common-respite')
      if(c.at!==undefined&&s.now>=c.at){
        c.at=undefined
        if(!c.used&&p.hp>0&&fraction(p)<.25){c.used=true;heal(p,20,ev);shield(p,8,25)}
      }
    }
    // 不让已经过期的目标集合长期持有已消失的怪物。
    if(has('common-triad')){
      const c=cardState(s,'common-triad')
      if(c.start!==undefined&&s.now-c.start>2){c.start=undefined;c.targets?.clear()}
    }
  }
  function fieldStart(p,baseGain=0){
    if(!p)return baseGain
    const s=get(p)
    const critical=fraction(p)<.35
    if(ready('common-field-medic',s,8))heal(p,6)
    if(ready('common-field-shield',s,8))shield(p,18,25)
    if(ready('common-reserve',s,8)){
      baseGain+=12
      if(critical)heal(p,12)
    }
    return baseGain
  }
  return {damage,hit,kill,hurt,afterHurt,tick,fieldStart,syncOwnership}
}
