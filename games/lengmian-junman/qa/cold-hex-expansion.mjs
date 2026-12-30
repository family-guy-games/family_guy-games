// Fast isolated actual expansion executor tests, all 92 cards/each rule.
// Fixtures construct the relevant contacts/timing while inactive; then toggle
// ownership and verify the exact advertised effect and absence without ownership.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const source=readFileSync(new URL('../core/hex-cold-expansion.js',import.meta.url),'utf8')
const {createColdExpansionCards:createCards,createColdExpansion:createRuntime}=runInNewContext(source+'\n;({createColdExpansionCards,createColdExpansion})')
const cards=createCards()
// Actual complete host-facing Hex module: no fake registry, no stubbed
// modifier pipeline. Neutral retained card enables the runtime while priming
// contact history; then actual attach toggles candidate card ownership.
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const actualSource=['characters/maigei/card-catalog.js','core/hex-common-expansion.js',
  'core/hex-cold-expansion.js','core/hex-universal-a.js','core/hex-universal-b.js','core/hex-universal-c.js','core/hex.js'].map(read).join('\n')+'\n;createHex'
const actualWindow={}
const createHex=runInNewContext(actualSource,{window:actualWindow,parent:actualWindow,addEventListener(){}})
const actual=createHex()
assert.equal(actual.poolFor('lengmian-junman').length,90)
assert.equal(actual.cards.filter(c=>c.owner==='lengmian-junman'&&!c.legacy).length,45)
assert.deepEqual([0,1,2].map(tier=>actual.cards.filter(c=>c.owner==='lengmian-junman'&&!c.legacy&&c.tier===tier).length),[20,15,10])
const oldCounts={
  连击:[2,1,1],身法:[0,0,0],冲拳蓄踢:[0,0,0],回牙:[1,0,1],牙印:[1,1,1],时停:[1,2,1],连招:[0,0,0]
}
assert.equal(cards.length,92)
assert.equal(new Set(cards.map(c=>c.id)).size,92)
assert.equal(new Set(cards.map(c=>c.name)).size,92)
for(const [kind,old] of Object.entries(oldCounts)){
  for(let tier=0;tier<3;tier++)assert.equal(cards.filter(c=>c.kind===kind&&c.tier===tier).length+old[tier],5,kind+'-'+tier)
}
assert(cards.every(c=>c.owner==='lengmian-junman'&&c.unlock===1&&c.coldRules.length&&c.id.startsWith('cold-')))
function fixture(card,rule,owned,integrated=false){
  let active=false
  const p={hp:30,maxHp:120,energy:25,shield:0,cd:{punch:2,kick:2,step:2}}
  const target={hp:20,max:100,marks:10}
  const w=rule.when,e=rule.do
  const h=()=>{}
  const H=integrated?createHex():null
  const attach=ids=>H.attach({...H.begin(),active:ids,stacks:{fist:25}})
  if(H)attach(['gongji'])
  const rt=H?{
    ...H,hurt:(p,d,c)=>H.hurt(p,d,c).damage,afterHurt:(p,d)=>H.hurt(p,d,{kind:'melee'}),
    hit:(p,c,e)=>Object.assign(e,H.hit(p,c)),
    kill:(p,c,e)=>Object.assign(e,H.kill(p,c)),
    tick:(p,n,c,e)=>Object.assign(e,H.tick(p,n,c)),
    fieldStart:(p,gain)=>H.fieldStart(p)+gain
  }:createRuntime({has:id=>owned&&active&&id===card.id,
    healPlayer(p,n){const got=Math.min(n,p.maxHp-p.hp);p.hp+=got;return got},
    mark:t=>t?.marks||0,markCap:()=>20,stack:id=>id==='fist'?25:0,gain:h,cards:[{...card,coldRules:[rule]}]})
  const actualType=t=>({normal:'hit',punchOnly:'punch',tooth:'upper',charged:'kick',heavySkill:'punch'})[t]||t
  const tick=(n=.25,ctx={})=>rt.tick(p,n,ctx,{})
  const hit=(type,ctx={})=>rt.hit(p,{type:actualType(type),target,...ctx},{})
  if(w.recentHurt!==undefined)rt.afterHurt(p,30)
  if(w.recentStep!==undefined)rt.cast(p,'step')
  if(w.recentFull!==undefined)hit('kick',{full:true})
  if(w.nth)for(let i=1;i<w.nth;i++){hit('normal');tick(.08)}
  if(w.prev)hit(w.prev)
  if(w.prevLast)hit('normal',{last:true})
  let type=actualType(w.type||'normal')
  if(w.notNormal)type='punch'
  if(w.variety){hit('punch');tick(.08);hit('step');tick(.08);type='hit'}
  if(w.marks)target.marks=Math.max(w.marks,10)
  if(w.idle)tick(w.idle+.1)
  if(w.fieldEnded)rt.tick(p,0,{inField:true},{})
  active=true
  if(H)attach(owned?['gongji',card.id]:['gongji'])
  if(e.every)for(let i=1;i<e.every;i++)hit(type,{inField:true})
  const snapshot=()=>({hp:p.hp,energy:p.energy,shield:p.shield,cd:{...p.cd},marks:target.marks})
  const before=snapshot(),ev={}
  const ctx={type,target,last:!!w.last,full:!!w.full,inField:!!w.inField,kind:w.kind||'melee'}
  let actual
  switch(rule.on){
    case 'range':actual=rt.rangeScale(type);break
    case 'charge':actual=rt.chargeSpeed(type);break
    case 'charges':actual=rt.stepCharges(2);break
    case 'toothWindow':actual=rt.toothWindow(2);break
    case 'fieldBonus':actual=rt.fieldBonus();break
    case 'fieldStart':actual=rt.fieldStart(p,10);break
    case 'damage':actual=rt.damage(p,100,ctx);break
    case 'hurt':actual=rt.hurt(p,100,ctx,ev);break
    case 'hit':rt.hit(p,ctx,ev);break
    case 'kill':rt.kill(p,ctx,ev);break
    case 'tick':rt.tick(p,rule.gap||.1,ctx,ev);break
    case 'cast':actual=rt.cast(p,type,ctx);break
    default:assert.fail('unhandled '+rule.on)
  }
  return {before,after:snapshot(),actual,ev,rt,p,target,ctx}
}
let rules=0
for(const integrated of [false,true])for(const card of cards)for(const rule of card.coldRules){
  const {before,after,actual,ev}=fixture(card,rule,true,integrated),off=fixture(card,rule,false,integrated)
  assert.deepEqual(off.after,off.before,card.id+' inactive mutations')
  const d=rule.do
  const eq=(a,b)=>assert(Math.abs(a-b)<1e-8,card.id+' '+rule.on+' expected '+b+', got '+a)
  const same=JSON.stringify
  switch(rule.on){
    case 'range':case 'charge':eq(actual,1+d.scale);eq(off.actual,1);break
    case 'charges':eq(actual,2+d.charges);eq(off.actual,2);break
    case 'toothWindow':eq(actual,2+d.window);eq(off.actual,2);break
    case 'fieldBonus':eq(actual,d.seconds);eq(off.actual,0);break
    case 'fieldStart':eq(actual,10+(d.energy||0));eq(off.actual,10);break
    case 'damage':eq(actual,d.perMark?138:Math.round(100*(1+(d.amp||0))+(integrated&&card.id==='cold-fistfinish'?12:d.flat||0)+(d.hurtFlat?Math.min(d.hurtFlat[1],Math.round(30*d.hurtFlat[0])):0)));eq(off.actual,100);break
    case 'hurt':eq(actual,100*(1-d.resist));eq(off.actual,100);break
    case 'cast':eq(actual.chainBonus,d.chain||0);eq(actual.travelScale,1+(d.travel||0));eq(actual.immuneBonus,d.immune||0);break
  }
  if(d.heal)eq(after.hp-before.hp,d.heal)
  if(d.energy&&(rule.on!=='fieldStart'||integrated))eq(after.energy-before.energy,d.energy)
  if(d.shield)eq(after.shield-before.shield,d.shield)
  if(d.marks)eq(after.marks-before.marks,d.marks)
  if(d.consume)eq(before.marks-after.marks,d.consume-(integrated&&card.id==='cold-markrelay'?1:0))
  if(d.cd){
    const [slot,val]=d.cd
    for(const k of ['punch','kick','step'])eq(before.cd[k]-after.cd[k],
      slot===k||slot==='all'||slot==='both'&&k!=='step'?val:0)
  }
  if(d.fieldPlus)eq(ev.fieldPlus,d.fieldPlus)
  assert(same(after)!==same(off.after)||same(actual)!==same(off.actual)||same(ev)!==same(off.ev),card.id+' no observed effect')
  rules++
}
// Whole-deck combination boundaries test, intentionally beyond a live save's
// ownership limit: guards/cooldowns must keep resource values finite.
const p={hp:112,maxHp:120,energy:96,shield:24,cd:{punch:.31,kick:.31,step:.31}}
const target={hp:10,max:100,marks:20}
const rt=createRuntime({has:()=>true,healPlayer(p,n){const got=Math.min(p.maxHp-p.hp,n);p.hp+=got;return got},
  mark:t=>t?.marks||0,markCap:()=>20,stack:()=>50,gain(){},cards})
const fieldGain=rt.fieldStart(p,0);assert(fieldGain<=14)
assert(p.hp<=p.maxHp&&p.shield<=25)
for(let i=0;i<100;i++){
  rt.cast(p,'step');rt.hit(p,{type:'step',target},{});rt.hit(p,{type:'kick',full:true,target},{});rt.hit(p,{type:'hit',last:true,target},{})
  rt.damage(p,100,{type:'hit',last:true,target,inField:true});rt.tick(p,.03,{inField:true},{})
}
assert(p.hp<=p.maxHp&&p.shield<=25&&p.energy<=100&&target.marks<=20&&target.marks>=0)
assert(Object.values(p.cd).every(x=>x>=.3))
assert(rt.chargeSpeed()<=1.3&&rt.rangeScale('blast')<=1.4&&rt.stepCharges(2)<=3)
assert(rt.fieldBonus()<=2.5&&rt.toothWindow(2)<=2.9)
console.log('冷面新增 '+cards.length+' 张海克斯、'+rules+' 个独立和正式共享 Hex 执行器正反例及资源组合边界通过')
// Explicit non-trigger windows and re-entry: no repeated same-frame mark,
// stale sequence cannot trigger a third technique, partial charge is not full,
// and removing an owned card cannot leave a new multiplier/or effect behind.
let active=new Set(['cold-markstep','cold-chainvar','cold-fullblast','cold-markpop','cold-fieldentry'])
const ctrl={hp:80,maxHp:120,energy:30,shield:40,cd:{punch:2,kick:2,step:2}}
const foe={hp:80,max:100,marks:0}
const ctl=createRuntime({has:id=>active.has(id),healPlayer(p,n){const got=Math.min(n,p.maxHp-p.hp);p.hp+=got;return got},
  mark:t=>t?.marks||0,markCap:()=>20,stack:()=>0,gain(){},cards})
const act=type=>ctl.hit(ctrl,{type,target:foe},{})
act('step');act('step');assert.equal(foe.marks,1)
ctl.tick(ctrl,1.3,{},{});act('step');assert.equal(foe.marks,2)
assert.equal(ctl.damage(ctrl,100,{type:'kick',target:foe}),100)
assert.equal(foe.marks,2)
foe.marks=3;assert.equal(ctl.damage(ctrl,100,{type:'kick',target:foe}),115)
assert.equal(foe.marks,0)
assert.equal(ctl.damage(ctrl,100,{type:'blast',target:foe,full:false}),100)
assert.equal(ctl.damage(ctrl,100,{type:'blast',target:foe,full:true}),135)
ctl.fieldStart(ctrl,0);assert.equal(ctrl.shield,40,'must not remove existing shield above cap')
ctl.tick(ctrl,2,{},{});act('punch');ctl.tick(ctrl,2,{},{});act('step');act('hit')
assert.equal(ctrl.energy,30,'stale technique cannot proc chain')
ctl.tick(ctrl,2,{},{});act('punch');act('step');act('hit');assert.equal(ctrl.energy,37)
act('punch');act('step');act('hit');assert.equal(ctrl.energy,37,'same-frame chain activation bounded')
active.clear();assert.equal(ctl.damage(ctrl,100,{type:'blast',target:foe,full:true}),100)
console.log('冷面边界：同帧去重、冷却窗口、非满蓄/不足牙印、护盾不倒扣、替换即时失效通过')
// Strict full-core conditional card with and without its stack prerequisite.
const live=createHex(),liveP={hp:70,maxHp:120,energy:0,cd:{punch:2,kick:2,step:2}}
live.attach({...live.begin(),active:['cold-fistfinish']})
assert.equal(live.damage(liveP,100,{type:'hit',last:true}),104)
live.attach({...live.begin(),active:['cold-fistfinish'],stacks:{fist:25}})
assert.equal(live.damage(liveP,100,{type:'hit',last:true}),112)
live.attach({...live.begin(),active:['cold-fieldcharge']})
assert.equal(live.fieldStart(liveP),8);assert.equal(liveP.energy,8,'field refund credited once')
live.attach({...live.begin(),active:['cold-fieldcharge'],kept:['cold-fieldtime']})
assert.equal(live.fieldBonus(),.5)
live.attach({...live.begin(),kept:['cold-fieldtime']})
assert.equal(live.fieldStart(liveP),0);assert.equal(liveP.energy,8)
assert.equal(live.fieldBonus(),.5,'permanent card retained')
for(const id of ['lianguan','wushuang']){
  live.attach({...live.begin(),active:[id]})
  const fighter={hp:100,maxHp:100,cd:{}}
  for(let i=0;i<21;i++)live.hit(fighter,{type:'hit'})
  assert.equal(live.stack('fist'),10)
  assert.equal(live.cap('fist'),50)
  assert.equal(live.damage(fighter,100,{type:'hit',last:true}),id==='lianguan'?110:112)
  assert.equal(live.keep(live.state(),id).stacks.fist,10)
}
assert.equal(live.pruneStacks({kept:['qishi'],stacks:{fist:50}}).fist,30)
live.attach({...live.begin(),active:['shizhiren','juedui','huichun','cold-fieldkill']})
for(let activation=0;activation<2;activation++){
  live.fieldStart(liveP)
  assert.equal(live.fieldBonus(),1)
  assert.equal(live.tick(liveP,1,{inField:true}).heal,6)
  assert.equal(live.hurt(liveP,100,{inField:true}).damage,75)
  for(let i=1;i<=40;i++){
    const hit=live.hit(liveP,{type:'hit',inField:true})
    assert.equal(hit.fieldPlus||0,i%8===0&&i<=32?.5:0)
    if(i<=6)assert.equal(live.kill(liveP,{inField:true}).fieldPlus,i<=5?.4:0)
  }
}
for(const [dragon,bonus] of [[9,0],[10,.05],[19,.05],[20,.15],[50,.15]]){
  live.attach({...live.begin(),active:['diejiaolong'],stacks:{dragon}})
  assert(Math.abs(live.modifiers().directDamage-1-dragon*.006-bonus)<1e-9)
  assert.equal(live.fieldBonus(),dragon>=20?1:0)
}
console.log('正式共享 Hex：拳意独立叠层、力场回血与延长上限、龙鳞档位、能量单次结算和永久保留通过')

// Second K is a distinct ultimate attack: only the historical generic
// full-charge effects opt into a genuine full fieldblast, never old I→U rules.
function k2Rule(id,fieldFull,inField=true,origin='active'){
  live.attach({...live.begin(),[origin]:[id]},'lengmian-junman')
  const p={hp:40,maxHp:100,energy:0,shield:0,cd:{punch:2,kick:2,step:2}}
  const target={hp:1000,max:1000,marks:4}
  const ctx={type:'fieldblast',fieldFull,full:false,inField,target,heavy:true}
  const amount=live.damage(p,100,ctx)
  live.hit(p,{...ctx,amount})
  return {p,target,amount,hurt:()=>live.hurt(p,100,{kind:'melee'}).damage,step:()=>live.hit(p,{type:'step',target})}
}
assert.equal(k2Rule('cold-chargeguard',true).p.shield,7)
assert.equal(k2Rule('cold-chargeguard',false).p.shield,0)
assert.equal(k2Rule('cold-chargeguard',true,false).p.shield,7)
assert.equal(k2Rule('cold-pulseheal',true,true,'kept').p.hp,44)
assert.equal(k2Rule('cold-pulseheal',false,true,'kept').p.hp,40)
assert.equal(k2Rule('cold-chargefast',true,true,'kept').p.cd.step,1.6)
assert.equal(live.fieldChargeSpeed(),1.25)
assert.equal(k2Rule('cold-chargefast',false,true,'kept').p.cd.step,2)
assert.equal(k2Rule('cold-chargef',true).p.cd.step,2)
assert.equal(live.fieldChargeSpeed(),1)
assert.equal(k2Rule('cold-groundguard',true,true,'kept').hurt(),65)
assert.equal(k2Rule('cold-groundguard',false,true,'kept').hurt(),100)
const fullChain=k2Rule('cold-chainfull',true,true,'kept');fullChain.step();assert.equal(fullChain.p.cd.kick,1.4)
const partialChain=k2Rule('cold-chainfull',false,true,'kept');partialChain.step();assert.equal(partialChain.p.cd.kick,2)
assert.equal(k2Rule('cold-fieldburst',true,true,'kept').amount,120)
assert.equal(k2Rule('cold-fieldburst',false,true,'kept').amount,100)
assert.equal(k2Rule('cold-fieldburst',true,false,'kept').amount,100)
assert.equal(k2Rule('cold-fullkick',true,false).p.energy,0)
assert.equal(k2Rule('cold-fullblast',true).amount,100)
assert.equal(k2Rule('cold-blastcycle',true,true,'kept').p.cd.kick,2)
const noConsume=k2Rule('cold-markshatter',true,true,'kept');assert.equal(noConsume.amount,100);assert.equal(noConsume.target.marks,4)
assert.equal(k2Rule('xuneng',true,false).p.energy,5)
console.log('K2 separate true-full context: broad active/legacy effects; ordinary I/I→U filters, late field and energy preserved')
