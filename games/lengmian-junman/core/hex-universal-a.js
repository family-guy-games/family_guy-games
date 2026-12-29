// Universal attack-rhythm expansion. Contact history is bounded and local to
// the card/attempt; every trigger is checked against current Hex ownership.
function createUniversalACards(){
  const rows=[
    [0,'switch','damage','switch', 'flat',3,1.5,'换个招','1.2秒内换一种攻击命中，额外造成3伤害（间隔1.5秒）。'],
    [0,'focus','damage','focus','flat',2,1.1,'贴身节拍','0.6秒内连续命中同一敌人，额外造成2伤害（间隔1.1秒）。'],
    [0,'scatter','damage','scatter','flat',3,1.7,'见缝插针','1.2秒内从一个敌人换到另一敌人命中，额外造成3伤害（间隔1.7秒）。'],
    [0,'healthy','damage','healthy','flat',3,2,'趁锋未钝','技能攻击生命高于80%的敌人，额外造成3伤害（间隔2秒）。'],
    [0,'middle','damage','middle','flat',3,2,'稳扎稳打','普攻命中生命35%至65%的敌人，额外造成3伤害（间隔2秒）。'],
    [0,'balance','damage','balance','flat',3,2.5,'中段发力','当前能量45至65时技能命中额外造成3伤害（间隔2.5秒）。'],
    [0,'prepare','damage','prepare','flat',4,2,'两步起手','2秒内先对同一敌人普攻两次，再用技能命中，额外造成4伤害（间隔2秒）。'],
    [0,'follow','damage','follow','flat',3,2,'重击追手','1.5秒内对同一目标造成至少25点技能伤害后接普攻，额外造成3伤害（间隔2秒）。'],
    [0,'transfer','damage','transfer','flat',4,2.5,'转身找人','击杀后2秒内命中不同于前次攻击的目标，额外造成4伤害（间隔2.5秒）。'],
    [0,'afterfield','damage','afterfield','flat',4,3,'收势不歇','大招结束后2秒内普通攻击命中，额外造成4伤害（间隔3秒）。'],
    [0,'spread','hit','spread','energy',3,4,'雨点三落','2秒内连续命中三次且至少涉及两个不同目标，获得3能量（间隔4秒，力场外）。'],
    [0,'anticipate','cast','anticipate','shield',2,3,'有备而来','1.5秒内连续两次有效普攻后发动技能，获得2点护盾（上限20，间隔3秒）。'],

    [1,'return','damage','return','flat',7,3,'回环打击','2秒内对同一敌人交替三次攻击，第三次类型与第一次相同，额外造成7伤害（间隔3秒）。'],
    [1,'alternate','damage','alternate','flat',8,3,'左右开弓','2.5秒内普攻和技能交替命中四次，第四次额外造成8伤害（间隔3秒）。'],
    [1,'toolbox','damage','toolbox','flat',8,3.5,'三件法宝','2.5秒内三种不同技能命中，第三种额外造成8伤害（间隔3.5秒）。'],
    [1,'bounce','hit','bounce','energy',5,3,'来回腾挪','2秒内按同一目标、另一目标、原目标的顺序命中，获得5能量（间隔3秒，力场外）。'],
    [1,'loaded','damage','loaded','flat',8,4,'静候时机','能量达到100但尚未开大时普攻命中，额外造成8伤害（间隔4秒）。'],
    [1,'bold','damage','bold','flat',8,4,'以弱击强','自身生命低于40%，技能攻击生命高于70%的敌人额外造成8伤害（间隔4秒）。'],
    [1,'clean','damage','clean','flat',7,3,'从容收刀','自身生命高于80%，普攻命中生命低于30%的敌人额外造成7伤害（间隔3秒）。'],
    [1,'recover-sequence','hit','recover','cooldown',0.6,4,'吃痛换招','受到至少12实际伤害后2秒内，在一次普攻命中之后接技能命中，缩短当前最长技能冷却0.6秒（间隔4秒）。'],
    [1,'field-tail','damage','fieldtail','flat',10,5,'余势如潮','一次大招内至少两次技能命中，大招结束后2秒内普攻额外造成10伤害（间隔5秒）。'],
    [1,'two-tools','hit','twotools','heal',3,4,'双技回生','2.5秒内先用两种不同技能命中同一目标，再接普攻，恢复3生命（间隔4秒）。'],
    [1,'press','hit','press','shield',5,4,'施压成墙','2秒内命中同一敌人三次，第三次为技能，获得5点护盾（上限20，间隔4秒）。'],

    [2,'triangle','hit','triangle','shield',7,5,'三面围城','2秒内连续命中三次且至少涉及两个不同敌人，第三次为技能，获得7点护盾（上限20，间隔5秒）。'],
    [2,'siege','damage','siege','flat',12,4,'五叠攻坚','3秒内连续命中同一目标五次，第五击额外造成12伤害（间隔4秒）。'],
    [2,'recipe','damage','recipe','flat',14,5,'五式方程','4秒内连续普攻三次再接两种不同技能命中，最后一击额外造成14伤害（间隔5秒）。'],
    [2,'arsenal','damage','arsenal','flat',12,5,'兵器博览','4秒内用四种不同攻击命中，第四种额外造成12伤害（间隔5秒）。'],
    [2,'weave','damage','weave','flat',12,5,'双线突击','3秒内交替命中两个敌人四次，第四次为技能，额外造成12伤害（间隔5秒）。'],
    [2,'seal','damage','seal','flat',14,4,'封口之击','3秒内对同一敌人累计三次命中后，攻击低于25%生命的该目标额外造成14伤害（每敌一次，间隔4秒）。'],
    [2,'hunt','damage','hunt','flat',16,8,'猎场节奏','8秒内完成三次击杀，下一次技能命中额外造成16伤害并清空击杀计数（间隔8秒）。'],
    [2,'entry','damage','entry','flat',14,6,'蓄势入阵','3秒内在大招外用两种不同技能命中，再于大招内命中，额外造成14伤害（间隔6秒）。'],
    [2,'wager','damage','wager','wager',12,5,'押注攻势','大招外能量至少90，普攻接技能命中时消耗8能量额外造成12伤害（间隔5秒）。'],
    [2,'rapid','hit','rapid','energy',7,6,'急速轮转','3秒内连续以技能命中三次且最后一次伤害至少25，获得7能量（间隔6秒，力场外）。'],
    [2,'triad-skill','hit','triadskill','heal',6,6,'三功调息','4秒内三种不同技能命中同一敌人，恢复6生命（间隔6秒）。']
  ]
  return rows.map(([tier,id,event,condition,effectType,n,gap,name,effect])=>({
    id:'universal-a-'+id,owner:'common',tier,unlock:1,kind:'通用·战术',name,effect,
    universalARule:{event,condition,effectType,n,gap}
  }))
}

function createUniversalA({has,healPlayer}){
  const cards=createUniversalACards()
  const players=new WeakMap(),owners=new Map()
  // Acquisition/removal cannot accumulate card-specific combat history; paid
  // cooldown deadlines and per-enemy once-only activations survive swaps.
  function syncOwnership(){
    for(const [id,m] of owners){
      const owned=has(id)
      if(m.owned&&!owned)m.epoch++
      m.owned=owned
    }
  }
  function get(p){
    syncOwnership()
    let s=players.get(p)
    if(!s){s={now:0,cards:new Map()};players.set(p,s)}
    return s
  }
  function cardState(s,id){
    let o=owners.get(id)
    if(!o){o={owned:has(id),epoch:0};owners.set(id,o)}
    let c=s.cards.get(id)
    if(!c||c.epoch!==o.epoch){
      c={epoch:o.epoch,h:[],kills:[],next:c?.next||0,seen:c?.seen,fieldHits:0,endedHits:0}
      s.cards.set(id,c)
    }
    return c
  }
  // Normalize real hit types from all four stages / both attack engines.
  const typeOf=t=>['hit','jab','normal'].includes(t)?'normal':({air:'kick',upper:'tooth',counter:'tooth'}[t]||t)
  const known=t=>['normal','punch','blast','kick','tooth','step','thrust','draw','flash','lasso','dragon','back'].includes(t)
  const skill=t=>known(t)&&t!=='normal'
  const fraction=p=>p?.maxHp>0?p.hp/p.maxHp:1
  const enemy=t=>t?.max>0?t.hp/t.max:NaN
  const types=h=>new Set(h.map(x=>x.type)).size
  const targets=h=>new Set(h.map(x=>x.target)).size
  const same=h=>!!h.length&&!!h[0].target&&h.every(x=>x.target===h[0].target)
  function conditions(key,p,x,c,now){
    const within=(t,w)=>Number.isFinite(t)&&now-t<=w
    const history=(n,w)=>c.h.slice(-n).filter(h=>within(h.at,w))
    const total=(n,w)=>[...history(n-1,w),x]
    const prev=(w=2)=>history(1,w)[0]
    const basic=x.type==='normal', sk=skill(x.type), target=x.target, ef=enemy(target), pf=fraction(p)
    const a=prev()
    switch(key){
      case 'switch':return !!prev(1.2)&&prev(1.2).type!==x.type
      case 'focus':return !!target&&prev(.6)?.target===target
      case 'scatter':return !!target&&!!prev(1.2)?.target&&prev(1.2).target!==target
      case 'healthy':return sk&&ef>.8
      case 'middle':return basic&&ef>=.35&&ef<=.65
      case 'balance':return sk&&p.energy>=45&&p.energy<=65
      case 'prepare':{const h=total(3,2);return sk&&h.length===3&&same(h)&&h.slice(0,2).every(y=>y.type==='normal')}
      case 'follow':return basic&&!!target&&prev(1.5)?.target===target&&skill(prev(1.5)?.type)&&prev(1.5).amount>=25
      case 'transfer':return within(c.killedAt,2)&&!!c.killedTarget&&!!target&&c.killedTarget!==target
      case 'afterfield':return basic&&within(c.fieldEnd,2)
      case 'spread':{const h=total(3,2);return !x.inField&&h.length===3&&h.every(y=>y.target)&&targets(h)>=2}
      case 'anticipate':{const h=history(2,1.5);return sk&&h.length===2&&h.every(y=>y.type==='normal')}
      case 'return':{const h=total(3,2);return h.length===3&&same(h)&&h[0].type===x.type&&h[1].type!==x.type}
      case 'alternate':{const h=total(4,2.5);return h.length===4&&h.every((y,i)=>!i||(y.type==='normal')!==(h[i-1].type==='normal'))}
      case 'toolbox':{const h=total(3,2.5);return h.length===3&&h.every(y=>skill(y.type))&&types(h)===3}
      case 'bounce':{const h=total(3,2);return !x.inField&&h.length===3&&h.every(y=>y.target)&&h[0].target===target&&h[1].target!==target}
      case 'loaded':return basic&&!x.inField&&p.energy>=100
      case 'bold':return pf<.4&&ef>.7&&sk
      case 'clean':return pf>.8&&ef<.3&&basic
      case 'recover':return sk&&c.hurtDamage>=12&&within(c.hurtAt,2)&&a?.type==='normal'&&a.at>=c.hurtAt&&['punch','kick','step'].some(k=>p.cd?.[k]>.3)
      case 'fieldtail':return basic&&within(c.fieldEnd,2)&&c.endedHits>=2
      case 'twotools':{const h=total(3,2.5);return basic&&h.length===3&&same(h)&&h.slice(0,2).every(y=>skill(y.type))&&h[0].type!==h[1].type}
      case 'press':{const h=total(3,2);return sk&&h.length===3&&same(h)}
      case 'triangle':{const h=total(3,2);return sk&&h.length===3&&h.every(y=>y.target)&&targets(h)>=2}
      case 'siege':{const h=total(5,3);return h.length===5&&same(h)}
      case 'recipe':{const h=total(5,4);return h.length===5&&h.slice(0,3).every(y=>y.type==='normal')&&h.slice(3).every(y=>skill(y.type))&&h[3].type!==x.type}
      case 'arsenal':{const h=total(4,4);return h.length===4&&types(h)===4}
      case 'weave':{const h=total(4,3);return sk&&h.length===4&&h.every(y=>y.target)&&h[0].target===h[2].target&&h[1].target===target&&h[0].target!==target}
      case 'seal':{const h=total(4,3);return ef<.25&&h.length===4&&same(h)&&!c.seen?.has(target)}
      case 'hunt':return sk&&c.kills.filter(t=>within(t,8)).length>=3
      case 'entry':{const h=history(2,3);return x.inField&&h.length===2&&h.every(y=>!y.inField&&skill(y.type))&&types(h)===2}
      case 'wager':return !x.inField&&p.energy>=90&&sk&&a?.type==='normal'
      case 'rapid':{const h=total(3,3);return !x.inField&&x.amount>=25&&h.length===3&&h.every(y=>skill(y.type))}
      case 'triadskill':{const h=total(3,4);return h.length===3&&same(h)&&h.every(y=>skill(y.type))&&types(h)===3}
    }
    return false
  }
  function dispatch(event,p,ctx={},ev={}){
    if(!p)return 0
    const s=get(p),now=s.now
    const x={type:typeOf(ctx.type),target:ctx.target,amount:ctx.amount||0,inField:!!ctx.inField,at:now}
    if(!known(x.type))return 0
    let damage=0,energy=0,shield=0,healed=0,cooldown=0
    for(const card of cards){
      if(!has(card.id))continue
      const c=cardState(s,card.id),r=card.universalARule
      if(r.event===event&&c.next<=now&&conditions(r.condition,p,x,c,now)){
        let fired=true
        if(r.effectType==='flat'){const n=Math.min(r.n,Math.max(0,20-damage));damage+=n;fired=!!n}
        else if(r.effectType==='wager'){
          const n=Math.min(r.n,Math.max(0,20-damage));if(n){p.energy-=8;damage+=n}else fired=false
        }else if(r.effectType==='energy'){
          const n=Math.min(r.n,Math.max(0,8-energy),Math.max(0,100-(p.energy||0)))
          p.energy=(p.energy||0)+n;energy+=n;fired=!!n
        }else if(r.effectType==='shield'){
          const n=Math.min(r.n,Math.max(0,20-(p.shield||0)),Math.max(0,10-shield))
          p.shield=(p.shield||0)+n;shield+=n;fired=!!n
        }else if(r.effectType==='heal'){
          const n=healPlayer(p,Math.min(r.n,Math.max(0,7-healed)));healed+=n;fired=!!n
        }else if(r.effectType==='cooldown'){
          const k=['punch','kick','step'].filter(k=>p.cd?.[k]>.3).sort((a,b)=>p.cd[b]-p.cd[a])[0]
          const n=k?Math.min(r.n,Math.max(0,p.cd[k]-.3),Math.max(0,.6-cooldown)):0
          if(n){p.cd[k]-=n;cooldown+=n}fired=!!n
        }
        if(fired){
          c.next=now+r.gap
          if(r.condition==='seal'){c.seen??=new WeakSet();c.seen.add(x.target)}
          if(r.condition==='hunt')c.kills=[]
        }
      }
      if(event==='hit'){
        c.h=[...c.h.filter(y=>now-y.at<=4),x].slice(-5)
        if(x.inField&&skill(x.type))c.fieldHits=Math.min(2,c.fieldHits+1)
      }
    }
    if(energy)ev.energy=(ev.energy||0)+energy
    if(healed)ev.heal=(ev.heal||0)+healed
    if(shield)ev.shield=true
    return damage
  }
  function tick(p,dt,ctx={},ev={}){
    if(!p||!Number.isFinite(dt)||dt<0)return
    const s=get(p);s.now+=dt
    for(const card of cards)if(has(card.id)){
      const c=cardState(s,card.id)
      if(c.inField&&!ctx.inField){c.fieldEnd=s.now;c.endedHits=c.fieldHits;c.fieldHits=0}
      c.inField=!!ctx.inField
      c.h=c.h.filter(x=>s.now-x.at<=4)
      c.kills=c.kills.filter(t=>s.now-t<=8)
    }
  }
  function kill(p){
    if(!p)return
    const s=get(p)
    for(const card of cards)if(has(card.id)){
      const c=cardState(s,card.id);c.killedAt=s.now;c.killedTarget=c.h.at(-1)?.target
      c.kills=[...c.kills.filter(t=>s.now-t<=8),s.now].slice(-3)
    }
  }
  function afterHurt(p,d){
    if(!p||!(d>0)||d>=p.hp)return
    const s=get(p)
    for(const card of cards)if(has(card.id)){
      const c=cardState(s,card.id);c.hurtAt=s.now;c.hurtDamage=d
    }
  }
  function fieldStart(p,baseGain=0){
    if(p){const s=get(p);for(const card of cards)if(has(card.id)){
      const c=cardState(s,card.id);c.inField=true;c.fieldHits=0;c.fieldEnd=undefined;c.endedHits=0
    }}
    return baseGain
  }
  return {
    damage:(p,amount,ctx)=>amount>0?amount+dispatch('damage',p,ctx):amount,
    hit:(p,ctx,ev)=>{dispatch('hit',p,ctx,ev)},
    kill,hurt:(p,d)=>d,afterHurt,tick,fieldStart,
    cast:(p,type,ctx)=>{dispatch('cast',p,{...ctx,type});return {}},
    syncOwnership
  }
}
