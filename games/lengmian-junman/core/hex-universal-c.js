// Shared universal cooldown/energy/ultimate strategy cards. Kept independent:
// the host serializes both factories into every level sandbox.
function createUniversalCCards(){
  const rows=[
    [0,'cross-cd','轮转','双式接力','1.5 秒内先后施放主技能 U、I（任意顺序），前一个技能剩余冷却缩短 0.22 秒，间隔 3 秒。'],
    [0,'idle-step','资源','蓄步','连续 3 秒没有施放 U/I/O，随后施放 O 时额外获得 3 能量（大招外，间隔 4 秒）。'],
    [0,'field-primer','大招','冲锋发令','开启大招时若 U 正在冷却，U 剩余冷却缩短 0.35 秒，间隔 8 秒。'],
    [0,'field-rest','大招','散场小跑','大招结束时 O 剩余冷却缩短 0.45 秒。'],
    [0,'follow-basic','资源','接手零钱','施放 U 后 1.3 秒内首次普攻命中额外获得 3 能量（大招外，间隔 3 秒）。'],
    [0,'step-kill','资源','疾行收成','施放 O 后 1.5 秒内击杀敌人额外获得 4 能量（大招外，间隔 3 秒）。'],
    [0,'step-bridge','轮转','借步换招','U 命中后 1.4 秒内施放 O，使 I 剩余冷却缩短 0.3 秒，间隔 3 秒。'],
    [0,'counter-bonus','资源','见招拆招','实际受伤后 1.8 秒内首次施放 F 时额外获得 2 能量（大招外，间隔 4 秒）。'],
    [0,'double-debt','轮转','双招未歇','击杀时若 U、I 均还需冷却超过 1 秒，O 剩余冷却缩短 0.35 秒，间隔 3 秒。'],
    [0,'silent-hit','资源','以技代拳','连续 2.5 秒未普攻命中后，U/I/O 命中且能量低于 40 时额外获得 3 能量（大招外，间隔 4 秒）。'],
    [1,'cast-trio','轮转','三式工牌','4 秒内各施放一次 U/I/O 后，三技能剩余冷却各缩短 0.35 秒，间隔 5 秒。'],
    [1,'cast-sweep','轮转','奔袭换挡','施放 O 后 1.6 秒内首次施放 I 时，U 剩余冷却缩短 0.55 秒，并额外获得 2 能量（大招外，间隔 4 秒）。'],
    [1,'counter-return','轮转','反招归步','U/I/O 命中后 2 秒内首次 F 命中，使 O 剩余冷却缩短 0.65 秒，间隔 4 秒。'],
    [1,'field-exit-reserve','资源','谢幕余电','大招结束时能量低于 20，返还 9 能量。'],
    [1,'field-dual','大招','双轮预热','开启大招时若 U、I 剩余冷却均至少 1.2 秒，各缩短剩余冷却 0.55 秒，间隔 8 秒。'],
    [1,'field-twin','轮转','力场双轴','大招期间 1.8 秒内命中两种不同的 U/I/O 技能，使剩余冷却最长的技能缩短 0.65 秒，间隔 3 秒。'],
    [1,'triple-debt','轮转','三班倒','普攻命中时若 U/I/O 剩余冷却均超过 0.5 秒，缩短其中最长者 0.5 秒，间隔 4 秒。'],
    [1,'quiet-recovery','轮转','停手换气','连续 3 秒不施放 U/I/O 后，再施放任一该技能时，使另一个剩余冷却最长的技能缩短 0.6 秒，间隔 5 秒。'],
    [1,'double-target','资源','左右同靶','2 秒内先后以 U、I 命中同一名敌人，额外获得 8 能量（大招外，间隔 5 秒）。'],
    [1,'invest','交易','拆借电量','大招外，能量为 45 至 70 时施放 U 或 I，消耗 4 能量使另一技能剩余冷却缩短 0.5 秒，间隔 4 秒。'],
    [1,'ready-exit','资源','整装退场','大招结束时若 U/I/O 均已冷却完成，额外获得 10 能量。'],
    [2,'exact-relay','轮转','三键接驳','3 秒内依次施放 U、O、I 时，三技能剩余冷却各缩短 0.7 秒，间隔 7 秒。'],
    [2,'target-trio','资源','同靶三奏','3 秒内以 U/I/O 三种技能命中同一名敌人，额外获得 12 能量（大招外，间隔 6 秒）。'],
    [2,'symmetry','轮转','双轨转接','施放 U 或 I 时若另一技能与 O 的剩余冷却都至少为 2 秒，则这两个技能剩余冷却各缩短 0.75 秒，间隔 6 秒。'],
    [2,'last-cast','大招','谢幕余音','大招结束时，使本次大招期间最后一次命中的 U/I/O 技能剩余冷却缩短 1.1 秒。'],
    [2,'opening-window','大招','开幕冲程','开启大招后 3 秒内首次 U/I/O 命中，使另一剩余冷却最长的技能缩短 0.9 秒，间隔 8 秒。'],
    [2,'field-double-cast','大招','先声双轴','开启大招的前 2 秒内都施放过 U 和 I，使 O 剩余冷却缩短 0.9 秒，仅触发一次。'],
    [2,'overcharge-debt','交易','过载换挡','大招外，能量为 80 至 99 且至少两技能尚需冷却超过 1 秒时，U/I/O 命中消耗 10 能量，三个技能剩余冷却各缩短 0.65 秒，间隔 6 秒。'],
    [2,'field-fund','大招','预支备用','开启大招时若三个技能均正在冷却，返还 10 能量，并缩短最长者剩余冷却 0.5 秒，间隔 8 秒。'],
    [2,'multi-enemy','资源','双点同步','1.5 秒内同一种 U/I/O 技能命中两个不同敌人后，额外获得 8 能量并使 O 剩余冷却缩短 0.6 秒（大招外，间隔 6 秒）。'],
    [2,'postfield-kill','大招','返程奖状','大招结束后 3 秒内首次击杀额外获得 14 能量（大招外，每次结束最多一次）。'],
    [2,'injury-relay','轮转','受挫再进','施放 O 后 2 秒内实际扣血，再于扣血后 2 秒内首次施放 U/I，使 O 剩余冷却缩短 1.2 秒，间隔 7 秒。'],
    [2,'deep-silence','资源','闷声猛进','连续 4 秒未命中 U/I/O 后，首次 U/I/O 命中且能量低于 25 时额外获得 12 能量，并使 O 剩余冷却缩短 0.7 秒（大招外，间隔 8 秒）。']
  ]
  return rows.map(([tier,id,kind,name,effect])=>({id:'universal-c-'+id,owner:'common',tier,unlock:1,kind:'通用·'+kind,name,effect}))
}

function createUniversalC({has,healPlayer}){
  const keys=['cross-cd','idle-step','field-primer','field-rest','follow-basic','step-kill','step-bridge','counter-bonus','double-debt','silent-hit',
    'cast-trio','cast-sweep','counter-return','field-exit-reserve','field-dual','field-twin','triple-debt','quiet-recovery','double-target','invest','ready-exit',
    'exact-relay','target-trio','symmetry','last-cast','opening-window','field-double-cast','overcharge-debt','field-fund','multi-enemy','postfield-kill','injury-relay','deep-silence']
  const own=new Map(),players=new WeakMap(),slots=['punch','kick','step']
  const active=k=>has('universal-c-'+k)
  function syncOwnership(){
    for(const [k,m] of own){const on=active(k);if(m.on&&!on)m.epoch++;m.on=on}
  }
  function get(p){
    syncOwnership()
    let s=players.get(p)
    if(!s){s={now:0,cards:new Map()};players.set(p,s)}
    return s
  }
  function card(s,k){
    let m=own.get(k)
    if(!m){m={on:active(k),epoch:0};own.set(k,m)}
    let c=s.cards.get(k)
    // Unowned windows/counters vanish immediately; already-paid cooldowns survive.
    if(!c||c.epoch!==m.epoch){c={epoch:m.epoch,next:c?.next||0,start:s.now};s.cards.set(k,c)}
    return c
  }
  function visit(p,fn){
    if(!p)return
    const s=get(p)
    for(const k of keys)if(active(k))fn(k,card(s,k),s.now)
  }
  function ready(c,t){return c.next<=t}
  function done(c,t,gap=0){c.next=t+gap}
  function kind(type){
    if(['hit','jab','normal'].includes(type))return 'normal'
    if(['punch','thrust','blast'].includes(type))return 'punch'
    if(['kick','draw','air'].includes(type))return 'kick'
    if(['step','flash'].includes(type))return 'step'
    if(['upper','counter','tooth','lasso'].includes(type))return 'counter'
    return type||''
  }
  const skill=k=>slots.includes(k)
  const ui=k=>k==='punch'||k==='kick'
  const other=k=>k==='punch'?'kick':'punch'
  const cd=(p,k)=>Math.max(0,Number(p.cd?.[k])||0)
  const canCut=(p,k)=>!!k&&cd(p,k)>.3
  const isReady=(p,k)=>cd(p,k)<=0
  function longest(p,except=null){return slots.filter(k=>k!==except&&canCut(p,k)).sort((a,b)=>cd(p,b)-cd(p,a))[0]}
  function cut(p,arr,n){
    let changed=false
    for(const k of arr)if(canCut(p,k)){
      p.cd[k]=Math.max(.3,cd(p,k)-n);changed=true
    }
    return changed
  }
  function gain(p,n,ev){
    const old=Math.max(0,p.energy||0)
    p.energy=Math.min(100,old+n)
    if(ev)ev.energy=(ev.energy||0)+p.energy-old
    return p.energy>old
  }
  const recent=(t,at,span)=>at!=null&&t-at>=0&&t-at<=span
  function updateSet(c,t,span,type,target=undefined){
    if(c.setAt==null||t-c.setAt>span||c.setTarget!==target){
      c.setAt=t;c.set=new Set();c.setTarget=target
    }
    c.set.add(type)
    return c.set.size
  }
  function clearSet(c){c.setAt=undefined;c.setTarget=undefined;c.set=undefined}
  function cast(p,type,ctx={}){
    const knd=kind(type),inField=!!ctx.inField
    visit(p,(k,c,t)=>{
      if(ready(c,t)){
        switch(k){
          case 'cross-cd':
            if(ui(knd)&&ui(c.lastCast)&&c.lastCast!==knd&&recent(t,c.lastCastAt,1.5)&&cut(p,[c.lastCast],.22))done(c,t,3)
            break
          case 'idle-step':
            if(knd==='step'&&!inField&&t-(c.lastCastAt??c.start)>=3&&gain(p,3))done(c,t,4)
            break
          case 'step-bridge':
            if(knd==='step'&&c.lastSkillHit==='punch'&&recent(t,c.lastSkillHitAt,1.4)&&cut(p,['kick'],.3))done(c,t,3)
            break
          case 'counter-bonus':
            if(knd==='counter'&&!inField&&recent(t,c.hurtAt,1.8)&&gain(p,2))done(c,t,4)
            break
          case 'cast-trio':
            if(skill(knd)&&updateSet(c,t,4,knd)===3&&cut(p,slots,.35)){done(c,t,5);clearSet(c)}
            break
          case 'cast-sweep':
            if(knd==='kick'&&!inField&&c.lastCast==='step'&&recent(t,c.lastCastAt,1.6)){
              const changed=cut(p,['punch'],.55),charged=gain(p,2)
              if(changed||charged)done(c,t,4)
            }
            break
          case 'quiet-recovery':
            if(skill(knd)&&t-(c.lastCastAt??c.start)>=3&&cut(p,[longest(p,knd)],.6))done(c,t,5)
            break
          case 'invest':
            if(!inField&&ui(knd)&&(p.energy||0)>=45&&p.energy<=70&&canCut(p,other(knd))){
              p.energy-=4;cut(p,[other(knd)],.5);done(c,t,4)
            }
            break
          case 'exact-relay':
            if(skill(knd)){
              if(knd==='punch'){c.relayAt=t;c.relay='punch'}
              else if(knd==='step'&&c.relay==='punch'&&recent(t,c.relayAt,3))c.relay='step'
              else if(knd==='kick'&&c.relay==='step'&&recent(t,c.relayAt,3)){
                if(cut(p,slots,.7))done(c,t,7)
                c.relay=undefined
              }else c.relay=undefined
            }
            break
          case 'symmetry':
            if(ui(knd)&&cd(p,other(knd))>=2&&cd(p,'step')>=2){
              cut(p,[other(knd),'step'],.75);done(c,t,6)
            }
            break
          case 'field-double-cast':
            if(inField&&ui(knd)&&c.fieldDouble&&recent(t,c.fieldAt,2)){
              c.fieldDouble.add(knd)
              if(c.fieldDouble.size===2){cut(p,['step'],.9);c.fieldDouble=null}
            }
            break
          case 'injury-relay':
            if(ui(knd)&&recent(t,c.injuryRelayAt,2)&&cut(p,['step'],1.2)){done(c,t,7);c.injuryRelayAt=undefined}
            break
        }
      }
      if(skill(knd)){
        c.lastCast=knd;c.lastCastAt=t
        if(knd==='step')c.lastStepAt=t
        if(knd==='punch')c.lastPunchAt=t
      }
    })
    // Effects only update shared resources; no positional/action modification.
    return {travelScale:1,chainBonus:0,immuneBonus:0}
  }
  function hit(p,ctx={},ev={}){
    const knd=kind(ctx.type),inField=!!ctx.inField,target=ctx.target
    visit(p,(k,c,t)=>{
      if(ready(c,t)){
        switch(k){
          case 'follow-basic':
            if(knd==='normal'&&!inField&&recent(t,c.lastPunchAt,1.3)&&gain(p,3,ev))done(c,t,3)
            break
          case 'silent-hit':
            if(skill(knd)&&!inField&&(p.energy||0)<40&&t-(c.lastNormalHitAt??c.start)>=2.5&&gain(p,3,ev))done(c,t,4)
            break
          case 'counter-return':
            if(knd==='counter'&&recent(t,c.lastSkillHitAt,2)&&cut(p,['step'],.65))done(c,t,4)
            break
          case 'field-twin':
            if(inField&&skill(knd)&&updateSet(c,t,1.8,knd)>=2&&cut(p,[longest(p)],.65)){done(c,t,3);clearSet(c)}
            break
          case 'triple-debt':
            if(knd==='normal'&&slots.every(x=>cd(p,x)>.5)&&cut(p,[longest(p)],.5))done(c,t,4)
            break
          case 'double-target':
            if(!inField&&target&&ui(knd)&&updateSet(c,t,2,knd,target)===2){
              gain(p,8,ev);done(c,t,5);clearSet(c)
            }
            break
          case 'target-trio':
            if(!inField&&target&&skill(knd)&&updateSet(c,t,3,knd,target)===3){
              gain(p,12,ev);done(c,t,6);clearSet(c)
            }
            break
          case 'opening-window':
            if(inField&&skill(knd)&&c.fieldOpen&&recent(t,c.fieldAt,3)){
              c.fieldOpen=false
              if(cut(p,[longest(p,knd)],.9))done(c,t,8)
            }
            break
          case 'overcharge-debt':
            if(!inField&&skill(knd)&&(p.energy||0)>=80&&p.energy<=99&&slots.filter(x=>cd(p,x)>1).length>=2){
              p.energy-=10;cut(p,slots,.65);done(c,t,6)
            }
            break
          case 'multi-enemy':
            if(!inField&&skill(knd)&&target&&updateSet(c,t,1.5,target,knd)===2){
              gain(p,8,ev);cut(p,['step'],.6);done(c,t,6);clearSet(c)
            }
            break
          case 'deep-silence':
            if(skill(knd)&&!inField&&(p.energy||0)<25&&t-(c.lastSkillHitAt??c.start)>=4){
              gain(p,12,ev);cut(p,['step'],.7);done(c,t,8)
            }
            break
        }
      }
      if(knd==='normal')c.lastNormalHitAt=t
      if(skill(knd)){
        c.lastSkillHit=knd;c.lastSkillHitAt=t
        if(inField)c.fieldLastSkill=knd
      }
    })
  }
  function kill(p,ctx={},ev={}){
    visit(p,(k,c,t)=>{
      if(!ready(c,t))return
      switch(k){
        case 'step-kill':
          if(!ctx.inField&&recent(t,c.lastStepAt,1.5)&&gain(p,4,ev))done(c,t,3)
          break
        case 'double-debt':
          if(cd(p,'punch')>1&&cd(p,'kick')>1&&cut(p,['step'],.35))done(c,t,3)
          break
        case 'postfield-kill':
          if(!ctx.inField&&recent(t,c.fieldEndAt,3)){
            c.fieldEndAt=undefined;gain(p,14,ev)
          }
          break
      }
    })
  }
  function afterHurt(p,d,ctx={},ev={}){
    if(!p||!(d>0)||d>=p.hp)return
    visit(p,(k,c,t)=>{
      c.hurtAt=t
      if(k==='injury-relay'&&recent(t,c.lastStepAt,2))c.injuryRelayAt=t
    })
  }
  function fieldStart(p,baseGain=0){
    let out=baseGain
    visit(p,(k,c,t)=>{
      if(c.inField)return // repeated field-start events cannot spend/earn twice
      c.inField=true;c.fieldAt=t;c.fieldLastSkill=undefined;c.fieldEndAt=undefined
      c.fieldDouble=k==='field-double-cast'?new Set():null
      c.fieldOpen=k==='opening-window'
      clearSet(c)
      if(!ready(c,t))return
      switch(k){
        case 'field-primer':
          if(cut(p,['punch'],.35))done(c,t,8)
          break
        case 'field-dual':
          if(cd(p,'punch')>=1.2&&cd(p,'kick')>=1.2){cut(p,['punch','kick'],.55);done(c,t,8)}
          break
        case 'field-fund':
          if(slots.every(x=>cd(p,x)>0)){out+=10;cut(p,[longest(p)],.5);done(c,t,8)}
          break
      }
    })
    return out
  }
  function tick(p,dt,ctx={},ev={}){
    if(!p||!Number.isFinite(dt)||dt<0)return
    const s=get(p)
    s.now+=dt
    for(const k of keys)if(active(k)){
      const c=card(s,k),t=s.now,inField=!!ctx.inField
      if(c.inField&&!inField){
        c.fieldDouble=null;c.fieldOpen=false;clearSet(c)
        switch(k){
          case 'field-rest':cut(p,['step'],.45);break
          case 'field-exit-reserve':if((p.energy||0)<20)gain(p,9,ev);break
          case 'ready-exit':if(slots.every(slot=>isReady(p,slot)))gain(p,10,ev);break
          case 'last-cast':if(c.fieldLastSkill)cut(p,[c.fieldLastSkill],1.1);break
          case 'postfield-kill':c.fieldEndAt=t;break
        }
        c.fieldLastSkill=undefined;c.fieldAt=undefined
      }
      if(!c.inField&&inField)c.fieldLastSkill=undefined
      c.inField=inField
      // A target reference may live for at most the longest combination window.
      if(c.setAt!=null&&t-c.setAt>4)clearSet(c)
    }
  }
  return {damage:(p,amount)=>amount,hit,kill,hurt:(p,d)=>d,afterHurt,tick,fieldStart,cast,syncOwnership}
}
