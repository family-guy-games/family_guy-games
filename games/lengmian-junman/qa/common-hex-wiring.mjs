// Integration rather than a mock of the card engine: use the exact shared
// createHex and Adventure sources which host/sandboxes serialize in production.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const heroes=['lengmian-junman','maigei','qiao-bu-re','xiao-cheng-xu']
const stages=['upside-down-street','carrot-rescue','next-stop','gold-coast','mushroom-street'].map(id=>({id}))
const readJson=f=>JSON.parse(read(f))
const roster=Object.fromEntries(heroes.map(hero=>[hero,{
  ...readJson('characters/'+hero+'/character.json'),
  skills:readJson('characters/'+hero+'/skills.json')
}]))
const source=[
  read('characters/maigei/card-catalog.js'),read('core/hex-common-expansion.js'),
  read('core/hex-cold-expansion.js'),read('core/hex-universal-a.js'),read('core/hex-universal-b.js'),read('core/hex-universal-c.js'),read('core/hex.js'),
  read('core/adventure.js').replace('/* roster */',JSON.stringify(roster)),
  ';({H:createHex(),A:Adventure,common:createCommonExpansionCards(),cold:createColdExpansionCards(),universal:[...createUniversalACards(),...createUniversalBCards(),...createUniversalCCards()]})'
].join('\n')
const world={}
const {H,A,common,cold,universal}=runInNewContext(source,{window:world,parent:world,addEventListener(){}})
const plain=x=>JSON.parse(JSON.stringify(x))
const byTier=(cards)=>[0,1,2].map(tier=>cards.filter(c=>c.tier===tier).length)
const commonCards=H.cards.filter(c=>c.owner==='common')
const activeCommon=commonCards.filter(c=>!c.legacy)
assert.equal(common.length,24)
assert.equal(commonCards.length,161)
assert.deepEqual(byTier(commonCards),[55,54,52])
assert.equal(activeCommon.length,45)
assert.deepEqual(byTier(activeCommon),[20,15,10])
assert.equal(H.cards.length,423)
assert.equal(H.cards.filter(c=>c.legacy).length,259)
assert.equal(new Set([...H.poolFor('lengmian-junman'),...H.poolFor('maigei')].map(c=>c.id)).size,135)
assert.equal(H.cards.filter(c=>!['common','lengmian-junman','maigei'].includes(c.owner)).length,29) // 135 active formal cards + 29 future-role cards
assert.equal(new Set(H.cards.map(c=>c.id)).size,H.cards.length)
assert.equal(new Set(commonCards.map(c=>c.name)).size,161)
for(const hero of heroes){
  for(let i=0;i<stages.length;i++){
    const ban=stages[i].id==='next-stop'?['sugar']:[]
    const pool=H.poolFor(hero,null,i+1,ban)
    assert(pool.every(c=>c.owner==='common'||c.owner===hero))
    assert.equal(pool.filter(c=>c.owner==='common').length,45)
    if(hero==='lengmian-junman'||hero==='maigei'){
      assert.equal(pool.length,90)
      assert.deepEqual(byTier(pool),[40,30,20])
    }
    for(const c of activeCommon)assert(pool.some(x=>x.id===c.id),hero+' '+stages[i].id+' '+c.id)
    for(const c of commonCards.filter(c=>c.legacy))assert(!pool.some(x=>x.id===c.id),c.id)
  }
}

function forceOffer(run,id){
  const stage=stages.findIndex(l=>l.id===run.stage)+1
  const pool=H.poolFor(run.hero,run.hex,stage)
  const card=pool.find(c=>c.id===id)
  assert(card,'card not eligible '+id)
  const peers=pool.filter(c=>c.tier===card.tier&&c.id!==id).slice(0,2).map(c=>c.id)
  const selected=[id,...peers]
  const ban=pool.filter(c=>!selected.includes(c.id)).map(c=>c.id)
  const offer=A.offerHex(run,stage,()=>.1,ban)
  assert(offer&&offer.hex.pending.offer.includes(id),id)
  assert.equal(offer.hex.pending.offer.length,3)
  return offer
}
function pickAndPersist(hero,id){
  let run=A.begin(hero,stages[0].id)
  const pre=forceOffer(run,id)
  assert(A.valid(pre,stages),'pending save invalid')
  // A full temporary hand must route through replacement instead of growing
  // past four or silently clearing another card.
  run={...run,hex:{...run.hex,active:['gongji','tipo','shoes','skin']}}
  const pending=A.pickHex(forceOffer(run,id),id)
  assert.equal(pending.hex.pending.pick,id)
  assert.equal(pending.hex.active.length,4)
  assert(A.replaceHex(pending,'gongji'))
  const replaced=A.replaceHex(pending,'gongji')
  assert(replaced.hex.active.includes(id)&&!replaced.hex.active.includes('gongji'))
  assert.equal(replaced.hex.active.length,4)
  const active=A.pickHex(pre,id)
  assert.deepEqual(plain(active.hex.active),[id])
  assert(A.valid(active,stages))
  assert(!H.poolFor(hero,active.hex,1).some(c=>c.id===id))
  const roundtrip=A.resume(plain(active),stages)
  assert.deepEqual(plain(roundtrip.hex),plain(active.hex))
  const settled=A.clear(active,{kills:0,hp:100},10)
  const kept=A.keepHex(settled,id,stages)
  assert.equal(kept.stage,stages[1].id)
  assert.deepEqual(plain(kept.hex.kept),[id])
  assert.equal(kept.hex.active.length,0)
  assert(!H.poolFor(hero,kept.hex,2).some(c=>c.id===id))
  assert(A.valid(A.resume(plain(kept),stages),stages))
  return {active:roundtrip.hex,kept:kept.hex}
}

function fight(hex){
  H.attach(hex)
  const p={hp:60,maxHp:100,energy:10,shield:0,cd:{punch:3,kick:2,step:1}}
  const target=()=>({hp:100,max:100}),a=target(),b=target(),c=target()
  function hit(target=a,amount=20){
    const d=H.damage(p,amount,{target,type:'hit'})
    H.hit(p,{amount:d,target,type:'hit'})
    return d
  }
  function hurt(n){
    const ev=H.hurt(p,n,{kind:'melee'})
    p.hp=Math.max(0,p.hp-ev.damage)
    return ev.damage
  }
  const tick=t=>H.tick(p,t,{standing:false})
  const kill=()=>H.kill(p)
  const field=()=>{p.energy=0;H.fieldStart(p)}
  return {p,a,b,c,hit,hurt,tick,kill,field}
}
const cases=[
  ['first-impression',f=>[f.hit(),f.hit(),f.hit(f.b)],[24,20,24]],
  ['padding',f=>{const a=f.hurt(2),b=f.hurt(9);f.tick(6);return [a,b,f.hurt(9)]},[1,9,6]],
  ['pocket',f=>{f.kill();f.kill();const a=f.p.energy;f.tick(1.5);f.kill();return [a,f.p.energy]},[14,18]],
  ['armorer',f=>{for(let i=0;i<7;i++)f.hit();const a=f.p.shield;f.hit();return [a,f.p.shield]},[0,6]],
  ['reflection',f=>{f.hurt(10);return Object.values(f.p.cd)},[2.6,1.6,.6]],
  ['crisis-charge',f=>{f.p.hp=35;f.hurt(1);const a=f.p.energy;f.p.hp=35;f.hurt(1);return [a,f.p.energy]},[28,28]],
  ['recycle',f=>{f.kill();return Object.values(f.p.cd)},[2.2,2,1]],
  ['field-medic',f=>{f.field();const a=f.p.hp;f.field();f.tick(8);f.field();return [a,f.p.hp]},[66,72]],
  ['breath',f=>{f.tick(3);return [f.hit(),f.hit()]},[28,20]],
  ['tough',f=>{f.p.hp=90;return [f.hurt(20),f.hurt(20)]},[16,20]],
  ['bandage',f=>{f.hurt(10);f.kill();return f.p.hp},58],
  ['triad',f=>{f.hit(f.a);f.hit(f.b);f.tick(1.9);f.hit(f.c);return f.p.hp},65],
  ['retort',f=>{f.hurt(5);return [f.hit(),f.hit()]},[28,20]],
  ['engine',f=>{const out=[];for(let i=0;i<7;i++){out.push(f.hit());f.tick(.5)}return out},[20,20,20,20,20,32,20]],
  ['field-shield',f=>{f.field();const a=f.p.shield;f.tick(8);f.field();return [a,f.p.shield]},[18,25]],
  ['comeback',f=>{f.p.hp=30;const d=f.hurt(6);return [d,f.p.hp,f.p.shield]},[6,24,20]],
  ['reserve',f=>{f.p.hp=30;f.field();return [f.p.hp,f.p.energy]},[42,12]],
  ['rotation',f=>{f.hit();return Object.values(f.p.cd)},[1.8,.8,0]],
  ['low-charge',f=>{f.p.energy=24;f.hit();return f.p.energy},33],
  ['finisher',f=>{f.a.hp=30;const a=f.hit(f.a,100);f.a.hp=29;return [a,f.hit(f.a,100),f.hit(f.a,20)]},[100,125,26]],
  ['respite',f=>{f.p.hp=30;f.hurt(6);f.tick(2.9);const a=f.p.hp;f.tick(.2);return [a,f.p.hp,f.p.shield]},[24,44,8]],
  ['kill-shield',f=>{f.kill();const a=f.p.shield;f.kill();f.tick(3);f.kill();return [a,f.p.shield]},[8,16]],
  ['scars',f=>{for(let i=0;i<3;i++)f.hurt(1);return [f.hit(),f.hit()]},[40,20]],
  ['cd-pressure',f=>{const a=f.hit(f.a,100);f.p.cd.kick=f.p.cd.step=0;return [a,f.hit(f.a,100)]},[110,100]]
]
const round=x=>Array.isArray(x)?x.map(round):Math.round(x*1e6)/1e6
assert.equal(cases.length,24)
assert.deepEqual(cases.map(([id])=>'common-'+id).sort(),Array.from(common,c=>c.id).sort())
for(const [name,exercise,expected] of cases){
  const id='common-'+name
  const card=H.card(id)
  const baseline=round(exercise(fight(H.begin())))
  assert.notDeepEqual(baseline,expected,id+' test must distinguish effect from control')
  const origins=card.legacy
    ?{active:{...H.begin(),active:[id]},kept:{...H.begin(),kept:[id]}}
    :Object.fromEntries(heroes.flatMap(hero=>{
      const {active,kept}=pickAndPersist(hero,id)
      return [[hero+' active',active],[hero+' kept',kept]]
    }))
  for(const [origin,hex] of Object.entries(origins)){
    assert(H.valid(hex))
    const actual=round(exercise(fight(hex)))
    assert.deepEqual(actual,expected,id+' '+origin)
  }
}
assert.equal(universal.length,100)
assert.deepEqual(byTier(universal),[33,33,34])
const activeUniversal=universal.filter(c=>!H.card(c.id).legacy)
const legacyUniversal=universal.filter(c=>H.card(c.id).legacy)
assert.equal(activeUniversal.length,7)
assert.equal(legacyUniversal.length,93)
for(const card of universal){
  const legacy=H.card(card.id).legacy
  for(const hero of heroes){
    for(let i=0;i<stages.length;i++)assert.equal(
      H.poolFor(hero,null,i+1,stages[i].id==='next-stop'?['sugar']:[]).some(c=>c.id===card.id),
      !legacy)
  }
  if(legacy){
    assert(H.valid({...H.begin(),active:[card.id]}))
  }else{
    for(const hero of heroes){
      const {active,kept}=pickAndPersist(hero,card.id)
      H.attach(active);assert(H.has(card.id))
      H.attach(kept);assert(H.has(card.id))
    }
  }
}
console.log('100/100 universal definitions executable: 13 active across four identities and 87 retained for old saves')
// Retired role cards stay loadable while the 45 active cards per role use the
// same formal pick/replace/refresh/keep lifecycle from stage 1.
for(const hero of ['lengmian-junman','maigei']){
  const own=H.cards.filter(c=>c.owner===hero)
  const activeOwn=own.filter(c=>!c.legacy)
  assert.equal(own.length,hero==='lengmian-junman'?116:117)
  assert.deepEqual(byTier(own),hero==='lengmian-junman'?[40,39,37]:[40,39,38])
  assert.equal(activeOwn.length,45)
  assert.deepEqual(byTier(activeOwn),[20,15,10])
  for(const card of own){
    assert(!H.poolFor(hero==='maigei'?'lengmian-junman':'maigei').some(c=>c.id===card.id))
    if(card.legacy){
      assert(!H.poolFor(hero).some(c=>c.id===card.id))
      assert(H.valid({...H.begin(),active:[card.id]}))
      continue
    }
    const {active,kept}=pickAndPersist(hero,card.id)
    H.attach(active);assert(H.has(card.id),card.id+' active')
    H.attach(kept);assert(H.has(card.id),card.id+' kept')
  }
}
assert.equal(cold.length,92)
console.log('210/210 exclusive definitions loadable; 90 active cards pass formal offer/pick/replace/save/keep')
 // Reroll with a populated pool never repeats the previous offer when enough
// alternatives exist; quality/ownership/three-card guarantee stay in force.
let reroll=A.addHexDice(A.begin('maigei',stages[0].id),1)
reroll=A.offerHex(reroll,1,()=>.15)
const old=new Set(reroll.hex.pending.offer)
reroll=A.rerollHex(reroll,1,()=>.15)
assert.equal(reroll.hex.dice,0)
assert.equal(reroll.hex.pending.offer.length,3)
assert(reroll.hex.pending.offer.every(id=>!old.has(id)))
assert(reroll.hex.pending.offer.every(id=>['maigei','common'].includes(H.card(id).owner)))
console.log('24/24 common expansion definitions executable; active cards pass offer/pick/replace/save/keep')
// Adversarial cross-expansion stress (more kept cards than any normal four-
// level save). Original multipliers remain, new caps must still be finite,
// and no hit/field/refund loop can overflow combat resources.
for(const hero of ['lengmian-junman','maigei']){
  const all=H.poolFor(hero)
  H.attach({...H.begin(),active:all.slice(0,4).map(c=>c.id),kept:all.slice(4).map(c=>c.id)})
  const p={hp:90,maxHp:120,energy:50,shield:0,cd:{punch:2,kick:2,step:2}}
  const e={hp:20,max:100,marks:10}
  for(let i=0;i<220;i++){
    const type=['hit','step','upper','punch','blast','kick'][i%6]
    const params={type,target:e,full:type==='blast',last:type==='hit',heavy:i%2===0,inField:i%3!==0}
    H.cast(p,type,{inField:params.inField})
    const dealt=H.damage(p,100,params)
    assert(Number.isFinite(dealt)&&dealt>=1&&dealt<=1200,hero+' unreasonable damage '+dealt)
    H.hit(p,{...params,amount:dealt})
    const hurt=H.hurt(p,12,{kind:i%2?'ranged':'melee',inField:params.inField})
    p.hp=Math.max(1,p.hp-hurt.damage)
    if(i%10===0){H.kill(p,{inField:params.inField});p.energy=0;H.fieldStart(p)}
    H.tick(p,.25,{inField:params.inField,standing:false})
    assert(Number.isFinite(p.hp)&&p.hp>0&&p.hp<=p.maxHp)
    assert(Number.isFinite(p.energy)&&p.energy>=0&&p.energy<=100)
    assert(Number.isFinite(p.shield)&&p.shield>=0&&p.shield<=25)
    assert(Object.values(p.cd).every(x=>Number.isFinite(x)&&x>=0))
    e.hp=20
  }
  const mods=H.modifiers()
  assert(mods.cooldown>=.2&&mods.damageTaken>=.1&&Number.isFinite(mods.directDamage))
}
console.log('Common + exclusive extreme combination bounds: both selectable roles, all 90 active cards, 220 mixed contacts')
// Feasible late-fourth-level slot limit (4 temporary + 3 retained): deliberately
// combine old strong modifiers with new tradeoffs and on-hit/field refunds.
// This is a bounded stress scenario, not an exhaustive balance simulation.
for(const hero of ['lengmian-junman','maigei']){
  const active=['universal-a-wager','universal-c-overcharge-debt','universal-b-shield-sacrifice','universal-b-strong-shield-repay']
  const kept=['common-rotation','common-field-shield',hero==='lengmian-junman'?'cold-fieldcharge':'common-reserve']
  const run={...H.begin(),active,kept}
  assert(H.valid(run));H.attach(run)
  const p={hp:72,maxHp:120,energy:90,shield:18,cd:{punch:2,kick:2,step:2}},e={hp:90,max:100}
  for(let i=0;i<120;i++){
    p.energy=Math.min(99,p.energy+3)
    for(const k of Object.keys(p.cd))p.cd[k]=Math.max(.3,p.cd[k])
    H.cast(p,'punch',{inField:false})
    H.hit(p,{type:'hit',target:e,amount:20,inField:false})
    H.damage(p,100,{type:'punch',target:e,inField:false})
    H.hit(p,{type:'punch',target:e,amount:100,inField:false})
    const hurt=H.hurt(p,14,{kind:'melee',inField:false})
    p.hp=Math.max(1,p.hp-hurt.damage)
    H.tick(p,.3,{inField:false})
    if(i%20===0){p.energy=0;H.cast(p,'field',{inField:true});H.fieldStart(p);H.tick(p,.3,{inField:true})}
    assert(p.hp>0&&p.hp<=p.maxHp)
    assert(p.energy>=0&&p.energy<=100)
    assert(p.shield>=0&&p.shield<=25)
    assert(Object.values(p.cd).every(x=>Number.isFinite(x)&&x>=0))
  }
}
console.log('Feasible 4 active + 3 retained high-risk resource combinations bounded for both selectable roles')
