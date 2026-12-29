// Universal defensive, injury/recovery and resource-trade cards.
// Hook functions and catalog remain self-contained for sandbox serialization.
function createUniversalBCards(){
  const rows=[
    [0,'wind-lining','防护','挡风衬里','有护盾时受到至少8点远程来伤，抵挡2点（间隔4秒）。'],
    [0,'impact-spring','循环','缓震弹簧','实际近战扣血至少12点，使顺身冷却缩短0.25秒（间隔4秒）。'],
    [0,'warm-thread','恢复','余温丝线','实际扣血后1.2秒内下一次有效命中回复2生命（间隔5秒）。'],
    [0,'unshielded-lining','防护','空盾夹层','无护盾且来伤在4至8点之间，抵挡2点（间隔4秒）。'],
    [0,'blocked-breath','资源','挡下再喘','完全被护盾吸收且吸收至少3点伤害时，力场外返还2能量（间隔4秒）。'],
    [0,'last-stitch','防护','余针收口','击杀后2秒内下一次有效命中获得3盾（上限18，间隔5秒）。'],
    [0,'step-lining','身法','掠过护肩','顺身或闪现命中后1.2秒内首次近战来伤抵挡2点（间隔4秒）。'],
    [0,'small-repair','防护','碎线缝合','3秒内实际扣血两次且每次不超过5，第二次后获得3盾（上限18，间隔6秒）。'],
    [0,'rest-foot','恢复','停脚包扎','实际扣血后4秒内连续站立1.5秒，若生命低于70%回复3生命（间隔8秒）。'],
    [0,'field-aftercare','恢复','收势止痛','力场结束后2秒内首次命中且生命低于65%，回复3生命（间隔6秒）。'],
    [0,'swap-guard','资源','换侧呼吸','3秒内先受近战再受远程、或相反，第二次实际扣血返还3能量（力场外，间隔5秒）。'],
    [1,'crack-charge','资源','碎盾线圈','护盾被击碎且仍有实际扣血时，力场外返还6能量（间隔6秒）。'],
    [1,'ranged-bandage','恢复','隔空回针','实际远程扣血至少8点后2秒内下一次非普攻命中回复5生命（间隔6秒）。'],
    [1,'hunt-guard','防护','追猎护手','实际扣血后2秒内击杀获得6盾（上限20，间隔6秒）。'],
    [1,'impact-bundle','防护','双震绑带','3秒内两次连续实际扣血合计至少20点，第二次后获得6盾（上限20，间隔6秒）。'],
    [1,'fall-reset','循环','断档整备','本次挑战第一次受伤从至少60%生命降到低于60%且存活，三个技能冷却各减0.35秒。'],
    [1,'mixed-padding','防护','单双护板','实际扣血后3秒内，下一次不同类型来伤减轻25%（间隔5秒；仅近战/远程互换）。'],
    [1,'steady-shell','防护','静立护壳','实际扣血后5秒内连续站立2秒，获得6盾（上限20，间隔8秒）。'],
    [1,'shield-trade','恢复','拆垫止血','发动大招且护盾至少5点、生命低于65%时，消耗5盾恢复6生命（间隔9秒）。'],
    [1,'mutual-prey','恢复','双残收割','自身生命低于40%时，命中后敌人生命低于25%，回复5生命（间隔5秒）。'],
    [1,'brace-combo','循环','反击复位','实际扣血后2秒内命中，接下来2秒内再次实际扣血，冷却最长的技能减0.55秒（间隔6秒）。'],
    [1,'blocked-reel','循环','挡后卷线','一次吸收至少6点伤害，使冷却最长的技能缩短0.5秒（间隔5秒）。'],
    [2,'same-kind-guard','防护','重复撞针','3秒内两次相同类型实际扣血、第二次后生命低于40%，获得10盾（上限24，间隔9秒）。'],
    [2,'strong-shield-repay','战斗','护盾回响','一次吸收至少10点伤害后1.5秒内下一次有效命中额外造成10点伤害（间隔6秒）。'],
    [2,'injury-rotation','循环','伤后两拍','实际扣血后2秒内连续命中两次且生命低于45%，若至少两个技能冷却中，则所有冷却各减0.6秒（间隔7秒）。'],
    [2,'shield-medic','恢复','破壳急救','已有生命损失时，护盾被击碎仍有实际扣血且存活，立即回复7生命（间隔8秒）。'],
    [2,'low-station','防护','孤注防线','实际扣血后6秒内连续站立2.5秒且生命低于30%，获得12盾（上限24，间隔10秒）。'],
    [2,'field-carry','恢复','时境余护','大招期间受到实际扣血，大招结束后4秒内下一次击杀回复6生命并获得6盾（上限24，间隔9秒）。'],
    [2,'shield-sacrifice','资源','盾换动能','发动大招且仍有至少12盾时消耗12盾，额外返还9能量（间隔10秒）。'],
    [2,'counter-three','防护','三锋补壁','一次吸收至少5点伤害后3秒内命中三次且至少涉及两个不同敌人，获得10盾（上限24，间隔8秒）。'],
    [2,'critical-coupon','资源','临界免息','本次挑战首次受伤跌破20%生命且存活，若3秒内有效命中则获得10能量并缩短顺身冷却0.65秒（仅一次）。'],
    [2,'retreat-restore','恢复','以退为进','实际扣血后4秒未命中敌人；6秒内的下一次命中若生命低于50%，回复8生命（间隔9秒）。'],
    [2,'alternating-wall','防护','两面壁垒','4秒内依次受到近战、远程、近战或相反的三次实际扣血，获得12盾（上限24，间隔10秒）。']
  ]
  return rows.map(([tier,id,kind,name,effect])=>({id:'universal-b-'+id,owner:'common',tier,unlock:1,kind:'通用·'+kind,name,effect}))
}
function createUniversalB({has,healPlayer}){
  const id=x=>'universal-b-'+x,map=new WeakMap(),ownership=new Map()
  function syncOwnership(){for(const [k,o] of ownership){const a=has(k);if(o.active&&!a)o.epoch++;o.active=a}}
  function state(p){syncOwnership();let s=map.get(p);if(!s){s={now:0,cards:new Map(),inField:false};map.set(p,s)}return s}
  function get(s,k){const uid=id(k);let o=ownership.get(uid);if(!o){o={epoch:0,active:has(uid)};ownership.set(uid,o)}
    let c=s.cards.get(uid);if(!c||c.epoch!==o.epoch){c={epoch:o.epoch,next:c?.next,used:c?.used};s.cards.set(uid,c)}return c}
  function each(s,k,fn){if(has(id(k)))fn(get(s,k))}
  function ready(c,s,gap,pred=true){if(!pred||s.now<(c.next??-Infinity))return false;c.next=s.now+gap;return true}
  const ratio=p=>p.maxHp>0?p.hp/p.maxHp:1, alive=p=>p.hp>0
  const kind=k=>k==='ranged'||k==='melee'
  const swapped=(a,b)=>kind(a)&&kind(b)&&a!==b
  const skills=['punch','kick','step'],cool=p=>skills.filter(k=>(p.cd?.[k]||0)>0)
  const longest=p=>cool(p).sort((a,b)=>p.cd[b]-p.cd[a]).slice(0,1)
  function reduce(p,keys,n){for(const k of keys)if((p.cd?.[k]||0)>.3)p.cd[k]=Math.max(.3,p.cd[k]-n)}
  function shield(p,n,cap){if((p.shield||0)<cap)p.shield=Math.min(cap,(p.shield||0)+n)}
  function heal(p,n,ev){const d=healPlayer(p,n);if(ev)ev.heal=(ev.heal||0)+d}
  function energy(p,n,ev){const before=p.energy||0;p.energy=Math.min(100,before+n);if(ev)ev.energy=(ev.energy||0)+p.energy-before}
  function valid(c,s){return c.until!==undefined&&s.now<=c.until}
  function arm(c,s,seconds){c.until=s.now+seconds}
  function clear(c){delete c.until}
  const normal=t=>t==='hit'||t==='jab'||t==='normal'
  const step=t=>t==='step'||t==='flash'
  function damage(p,amount,ctx={}){
    if(!p||!(amount>0))return amount
    const s=state(p)
    each(s,'strong-shield-repay',c=>{if(ready(c,s,6,valid(c,s))){amount+=10;clear(c)}})
    return amount
  }
  function hurt(p,d,ctx={},ev={}){
    if(!p||!(d>0))return d
    const s=state(p),incoming=d
    each(s,'wind-lining',c=>{if(ready(c,s,4,p.shield>0&&ctx.kind==='ranged'&&incoming>=8))d-=2})
    each(s,'unshielded-lining',c=>{if(ready(c,s,4,!(p.shield>0)&&incoming>=4&&incoming<=8))d-=2})
    each(s,'step-lining',c=>{if(ready(c,s,4,valid(c,s)&&ctx.kind==='melee')){d-=2;clear(c)}})
    each(s,'mixed-padding',c=>{if(ready(c,s,5,valid(c,s)&&swapped(c.kind,ctx.kind))){d*=.75;clear(c)}})
    // No more than 50% damage reduction from this module; shielding happens later.
    return Math.max(Math.min(1,incoming),incoming*.5,d)
  }
  function afterHurt(p,d,ctx={},ev={}){
    if(!p||!alive(p))return
    const s=state(p),abs=ev.absorbed||0,post=p.hp-d,shieldBroken=abs>0&&!(p.shield>0)&&d>0
    each(s,'blocked-breath',c=>{if(ready(c,s,4,d===0&&abs>=3&&!ctx.inField))energy(p,2,ev)})
    each(s,'blocked-reel',c=>{const keys=longest(p);if(ready(c,s,5,abs>=6&&keys.length>0))reduce(p,keys,.5)})
    each(s,'strong-shield-repay',c=>{if(abs>=10)arm(c,s,1.5)})
    each(s,'counter-three',c=>{if(abs>=5){arm(c,s,3);c.targets=new Set();c.count=0}})
    if(!(d>0)||post<=0)return
    each(s,'impact-spring',c=>{if(ready(c,s,4,ctx.kind==='melee'&&d>=12))reduce(p,['step'],.25)})
    each(s,'warm-thread',c=>arm(c,s,1.2))
    each(s,'small-repair',c=>{if(d>5){clear(c);return}if(valid(c,s)&&ready(c,s,6)){shield(p,3,18);clear(c)}else arm(c,s,3)})
    each(s,'rest-foot',c=>{arm(c,s,4);c.stand=0})
    each(s,'swap-guard',c=>{if(ready(c,s,5,valid(c,s)&&swapped(c.kind,ctx.kind)&&!ctx.inField)){energy(p,3,ev);clear(c)}else{arm(c,s,3);c.kind=ctx.kind}})
    each(s,'crack-charge',c=>{if(ready(c,s,6,shieldBroken&&!ctx.inField))energy(p,6,ev)})
    each(s,'ranged-bandage',c=>{if(ctx.kind==='ranged'&&d>=8)arm(c,s,2)})
    each(s,'hunt-guard',c=>arm(c,s,2))
    each(s,'impact-bundle',c=>{if(ready(c,s,6,valid(c,s)&&c.prev+d>=20)){shield(p,6,20);clear(c)}else{arm(c,s,3);c.prev=d}})
    each(s,'fall-reset',c=>{if(!c.used&&ratio(p)>=.6&&post<p.maxHp*.6){c.used=true;reduce(p,skills,.35)}})
    each(s,'mixed-padding',c=>{arm(c,s,3);c.kind=ctx.kind})
    each(s,'steady-shell',c=>{arm(c,s,5);c.stand=0})
    each(s,'brace-combo',c=>{if(ready(c,s,6,c.phase===2&&valid(c,s))){reduce(p,longest(p),.55);clear(c);c.phase=0}else{arm(c,s,2);c.phase=1}})
    each(s,'same-kind-guard',c=>{if(ready(c,s,9,valid(c,s)&&kind(ctx.kind)&&c.kind===ctx.kind&&post<p.maxHp*.4)){shield(p,10,24);clear(c)}else{arm(c,s,3);c.kind=ctx.kind}})
    each(s,'injury-rotation',c=>{arm(c,s,2);c.count=0})
    each(s,'shield-medic',c=>{if(ready(c,s,8,shieldBroken&&ratio(p)<1))heal(p,7,ev)})
    each(s,'low-station',c=>{arm(c,s,6);c.stand=0})
    each(s,'field-carry',c=>{if(ctx.inField)c.wounded=true})
    each(s,'critical-coupon',c=>{if(!c.used&&ratio(p)>=.2&&post<p.maxHp*.2){c.used=true;arm(c,s,3)}})
    each(s,'retreat-restore',c=>{c.hurtAt=s.now;arm(c,s,6);c.interrupted=false})
    each(s,'alternating-wall',c=>{if(valid(c,s)&&swapped(c.kind,ctx.kind)){c.count=(c.count||1)+1}else{c.count=1;arm(c,s,4)}
      c.kind=ctx.kind
      if(c.count>=3){if(ready(c,s,10))shield(p,12,24);clear(c);c.count=0}})
  }
  function hit(p,ctx={},ev={}){
    if(!p||!alive(p))return
    const s=state(p)
    each(s,'warm-thread',c=>{if(ready(c,s,5,valid(c,s))){heal(p,2,ev);clear(c)}})
    each(s,'last-stitch',c=>{if(ready(c,s,5,valid(c,s))){shield(p,3,18);clear(c)}})
    each(s,'step-lining',c=>{if(step(ctx.type))arm(c,s,1.2)})
    each(s,'field-aftercare',c=>{if(ready(c,s,6,valid(c,s)&&ratio(p)<.65)){heal(p,3,ev);clear(c)}})
    each(s,'ranged-bandage',c=>{if(ready(c,s,6,valid(c,s)&&!normal(ctx.type))){heal(p,5,ev);clear(c)}})
    each(s,'mutual-prey',c=>{if(ready(c,s,5,ratio(p)<.4&&ctx.target?.max>0&&ctx.target.hp<ctx.target.max*.25))heal(p,5,ev)})
    each(s,'brace-combo',c=>{if(c.phase===1&&valid(c,s)){c.phase=2;arm(c,s,2)}})
    each(s,'injury-rotation',c=>{if(valid(c,s)&&++c.count>=2){if(ready(c,s,7,ratio(p)<.45&&cool(p).length>=2))reduce(p,skills,.6);clear(c)}})
    each(s,'counter-three',c=>{if(valid(c,s)&&ctx.target&&typeof ctx.target==='object'){c.targets.add(ctx.target);c.count=(c.count||0)+1;if(c.count>=3&&c.targets.size>=2){if(ready(c,s,8))shield(p,10,24);clear(c);c.targets.clear()}}})
    each(s,'critical-coupon',c=>{if(valid(c,s)){energy(p,10,ev);reduce(p,['step'],.65);clear(c)}})
    each(s,'retreat-restore',c=>{if(valid(c,s)){if(ready(c,s,9,!c.interrupted&&s.now-c.hurtAt>=4&&ratio(p)<.5)){heal(p,8,ev);clear(c)}else c.interrupted=true}})
  }
  function kill(p,ctx={},ev={}){if(!p||!alive(p))return;const s=state(p)
    each(s,'last-stitch',c=>arm(c,s,2))
    each(s,'hunt-guard',c=>{if(ready(c,s,6,valid(c,s))){shield(p,6,20);clear(c)}})
    each(s,'field-carry',c=>{if(ready(c,s,9,valid(c,s))){heal(p,6,ev);shield(p,6,24);clear(c)}})}
  function tick(p,dt,ctx={},ev={}){
    if(!p||!alive(p)||!Number.isFinite(dt)||dt<0)return
    const s=state(p);s.now+=dt
    for(const [k,seconds,hp,n,cap,gap] of [['rest-foot',1.5,.7,3,0,8],['steady-shell',2,1.01,6,20,8],['low-station',2.5,.3,12,24,10]]){
      each(s,k,c=>{if(!valid(c,s))return;c.stand=ctx.standing?(c.stand||0)+dt:0
        if(ready(c,s,gap,c.stand>=seconds&&ratio(p)<hp)){if(cap)shield(p,n,cap);else heal(p,n,ev);clear(c)}})
    }
    if(s.inField&&!ctx.inField){
      each(s,'field-aftercare',c=>arm(c,s,2))
      each(s,'field-carry',c=>{if(c.wounded){arm(c,s,4);c.wounded=false}})
    }
    s.inField=!!ctx.inField
    each(s,'counter-three',c=>{if(!valid(c,s))c.targets?.clear()})
  }
  function fieldStart(p,baseGain=0){
    if(!p)return baseGain
    const s=state(p);s.inField=true
    each(s,'field-carry',c=>{c.wounded=false;clear(c)})
    each(s,'shield-trade',c=>{if(ready(c,s,9,p.shield>=5&&ratio(p)<.65)){p.shield-=5;heal(p,6)}})
    each(s,'shield-sacrifice',c=>{if(ready(c,s,10,p.shield>=12)){p.shield-=12;baseGain+=9}})
    return baseGain
  }
  return {damage,hit,kill,hurt,afterHurt,tick,fieldStart,syncOwnership,cast:()=>({chainBonus:0,travelScale:1,immuneBonus:0})}
}
