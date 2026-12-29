// Exact positive, no-card and unmet-condition fixtures for all 34 cards.
// The production factories are evaluated directly (no mock implementation).
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const source=readFileSync(new URL('../core/hex-universal-a.js',import.meta.url),'utf8')
const {createUniversalACards:createCards,createUniversalA:create}=runInNewContext(source+'\n;({createUniversalACards,createUniversalA})')
const cards=createCards()
assert.equal(cards.length,34)
assert.equal(new Set(cards.map(c=>c.id)).size,34)
assert.equal(new Set(cards.map(c=>c.name)).size,34)
assert.deepEqual([0,1,2].map(t=>cards.filter(c=>c.tier===t).length),[12,11,11])
assert(cards.every(c=>c.owner==='common'&&c.unlock===1))

function fixture(id,enabled=true){
  const held=new Set(enabled?[id]:[])
  const rt=create({has:id=>held.has(id),healPlayer(p,n){const got=Math.min(p.maxHp-p.hp,n);p.hp+=got;return got}})
  const p={hp:90,maxHp:100,energy:50,shield:0,cd:{punch:2,kick:1,step:1}}
  const a={hp:50,max:100},b={hp:50,max:100},c={hp:50,max:100}
  const ctx=(type='hit',target=a,extra={})=>({type,target,amount:25,inField:false,...extra})
  const h=(type,target,extra)=>rt.hit(p,ctx(type,target,extra),{})
  const t=(dt=0,field=false)=>rt.tick(p,dt,{inField:field},{})
  const dmg=(type,target,extra)=>rt.damage(p,20,ctx(type,target,extra))
  const cast=type=>rt.cast(p,type,{})
  const kill=()=>rt.kill(p)
  const hurt=d=>rt.afterHurt(p,d)
  const field=()=>rt.fieldStart(p)
  const value=()=>[p.hp,p.energy,p.shield,p.cd.punch,p.cd.kick,p.cd.step]
  return {rt,p,a,b,c,h,t,dmg,cast,kill,hurt,field,value,held}
}
const effect=(f,key,type,target,extra={})=>{
  const before=f.value()
  if(key==='flat'||key==='wager'){
    const n=f.dmg(type,target,extra)-20
    return [n,before[1]-f.p.energy]
  }
  if(key==='cast'){f.cast(type);return f.p.shield-before[2]}
  f.h(type,target,extra)
  const after=f.value()
  if(key==='heal')return after[0]-before[0]
  if(key==='energy')return after[1]-before[1]
  if(key==='shield')return after[2]-before[2]
  if(key==='cooldown')return +(before[3]-after[3]).toFixed(8)
}
// id, prep (actual calls), current contact, condition-negative perturbation
const cases=[
 ['switch',f=>f.h('hit',f.a),f=>['punch',f.a],f=>f.t(1.3)],
 ['focus',f=>f.h('hit',f.a),f=>['hit',f.a],f=>f.t(.61)],
 ['scatter',f=>f.h('hit',f.a),f=>['hit',f.b],f=>f.t(1.21)],
 ['healthy',f=>f.a.hp=90,f=>['punch',f.a],f=>f.a.hp=80],
 ['middle',()=>{},f=>['hit',f.a],f=>f.a.hp=66],
 ['balance',()=>{},f=>['punch',f.a],f=>f.p.energy=66],
 ['prepare',f=>{f.h('hit',f.a);f.h('hit',f.a)},f=>['punch',f.a],f=>f.t(2.1)],
 ['follow',f=>f.h('punch',f.a,{amount:25}),f=>['hit',f.a],f=>f.t(1.6)],
 ['transfer',f=>{f.h('hit',f.a);f.kill()},f=>['hit',f.b],f=>f.t(2.1)],
 ['afterfield',f=>{f.field();f.t(.1,true);f.t(.1,false)},f=>['hit',f.a],f=>f.t(2.1)],
 ['spread',f=>{f.h('hit',f.a);f.h('hit',f.b)},f=>['hit',f.b],f=>f.t(2.1)],
 ['anticipate',f=>{f.h('hit',f.a);f.h('hit',f.a)},f=>['punch',f.a],f=>f.t(1.6)],
 ['return',f=>{f.h('hit',f.a);f.h('punch',f.a)},f=>['hit',f.a],f=>f.t(2.1)],
 ['alternate',f=>{f.h('hit',f.a);f.h('punch',f.a);f.h('hit',f.a)},f=>['kick',f.a],f=>f.t(2.6)],
 ['toolbox',f=>{f.h('punch',f.a);f.h('kick',f.a)},f=>['step',f.a],f=>f.t(2.6)],
 ['bounce',f=>{f.h('hit',f.a);f.h('punch',f.b)},f=>['hit',f.a],f=>f.t(2.1)],
 ['loaded',f=>f.p.energy=100,f=>['hit',f.a],f=>f.p.energy=99],
 ['bold',f=>{f.p.hp=39;f.a.hp=71},f=>['punch',f.a],f=>f.p.hp=40],
 ['clean',f=>f.a.hp=29,f=>['hit',f.a],f=>f.p.hp=80],
 ['recover-sequence',f=>{f.hurt(12);f.h('hit',f.a)},f=>['punch',f.a],f=>f.t(2.1)],
 ['field-tail',f=>{f.field();f.h('punch',f.a,{inField:true});f.h('kick',f.a,{inField:true});f.t(.1,false)},f=>['hit',f.a],f=>f.t(2.1)],
 ['two-tools',f=>{f.h('punch',f.a);f.h('kick',f.a)},f=>['hit',f.a],f=>f.t(2.6)],
 ['press',f=>{f.h('hit',f.a);f.h('hit',f.a)},f=>['punch',f.a],f=>f.t(2.1)],
 ['triangle',f=>{f.h('hit',f.a);f.h('hit',f.b)},f=>['punch',f.a],f=>f.t(2.1)],
 ['siege',f=>{for(let i=0;i<4;i++)f.h('hit',f.a)},f=>['hit',f.a],f=>f.t(3.1)],
 ['recipe',f=>{for(let i=0;i<3;i++)f.h('hit',f.a);f.h('punch',f.a)},f=>['kick',f.a],f=>f.t(4.1)],
 ['arsenal',f=>{f.h('hit',f.a);f.h('punch',f.a);f.h('kick',f.a)},f=>['step',f.a],f=>f.t(4.1)],
 ['weave',f=>{f.h('hit',f.a);f.h('hit',f.b);f.h('hit',f.a)},f=>['punch',f.b],f=>f.t(3.1)],
 ['seal',f=>{f.a.hp=24;for(let i=0;i<3;i++)f.h('hit',f.a)},f=>['hit',f.a],f=>f.a.hp=25],
 ['hunt',f=>{for(let i=0;i<3;i++){f.h('hit',f.a);f.kill()}},f=>['punch',f.a],f=>f.t(8.1)],
 ['entry',f=>{f.h('punch',f.a);f.h('kick',f.a)},f=>['hit',f.a,{inField:true}],f=>f.t(3.1)],
 ['wager',f=>{f.h('hit',f.a);f.p.energy=90},f=>['punch',f.a],f=>f.p.energy=89],
 ['rapid',f=>{f.h('punch',f.a);f.h('kick',f.a)},f=>['punch',f.a,{amount:25}],f=>f.t(3.1)],
 ['triad-skill',f=>{f.h('punch',f.a);f.h('kick',f.a)},f=>['step',f.a],f=>f.t(4.1)]
]
assert.equal(cases.length,34)
for(const [name,prep,params,bad] of cases){
  const id='universal-a-'+name, card=cards.find(c=>c.id===id)
  assert(card,id)
  const r=card.universalARule, key=r.event==='cast'?'cast':r.effectType
  const expected=key==='wager'?[r.n,8]:key==='flat'?[r.n,0]:r.n
  const absent=key==='wager'||key==='flat'?[0,0]:0
  const f=fixture(id);prep(f)
  assert.deepEqual(effect(f,key,...params(f)),expected,id+' positive')
  assert.deepEqual(effect(f,key,...params(f)),absent,id+' same-frame cooldown')
  const off=fixture(id,false);prep(off)
  assert.deepEqual(effect(off,key,...params(off)),absent,id+' unowned')
  const no=fixture(id);prep(no);bad(no)
  assert.deepEqual(effect(no,key,...params(no)),absent,id+' unmet condition')
}
console.log('34/34 universal-a actual factory exact positive/unowned/condition-negative/cooldown checks')
// Swapping out a partly completed chain resets it; reacquiring a card cannot
// immediately bypass its paid cooldown or enemy-once state.
{
  const id='universal-a-prepare',f=fixture(id)
  f.h('hit',f.a);f.h('hit',f.a);f.held.clear();f.rt.syncOwnership();f.held.add(id);f.rt.syncOwnership()
  assert.equal(f.dmg('punch',f.a),20)
  f.h('hit',f.a);f.h('hit',f.a);assert.equal(f.dmg('punch',f.a),24)
  f.held.clear();f.rt.syncOwnership();f.held.add(id);f.rt.syncOwnership()
  f.h('hit',f.a);f.h('hit',f.a);assert.equal(f.dmg('punch',f.a),20)
}
{
  const id='universal-a-seal',f=fixture(id);f.a.hp=20
  for(let i=0;i<3;i++)f.h('hit',f.a)
  assert.equal(f.dmg('hit',f.a),34)
  f.held.clear();f.rt.syncOwnership();f.held.add(id);f.rt.syncOwnership()
  f.t(4.1);for(let i=0;i<3;i++)f.h('hit',f.a)
  assert.equal(f.dmg('hit',f.a),20)
}
// Real fist and sword aliases both reach the same shared skill condition.
for(const alias of ['punch','thrust','draw','flash','dragon','lasso']){
  const f=fixture('universal-a-healthy');f.a.hp=90
  assert.equal(f.dmg(alias,f.a),23)
}
// Extreme out-of-slot combination cannot exhaust or overflow resources.
{
  const f=fixture('');for(const card of cards)f.held.add(card.id)
  const ts=['hit','punch','kick','step','thrust','draw','flash','dragon']
  for(let i=0;i<220;i++){
    const type=ts[i%ts.length],target=[f.a,f.b,f.c][i%3],inField=i%4===1
    f.cast(type)
    const dealt=f.dmg(type,target,{inField})
    assert(dealt>=20&&dealt<=40)
    f.h(type,target,{inField,amount:dealt})
    if(i%8===0){f.kill();f.field()}
    f.hurt(12);f.t(.25,inField)
    assert(f.p.energy>=0&&f.p.energy<=100&&f.p.shield<=20&&f.p.hp<=f.p.maxHp)
    assert(Object.values(f.p.cd).every(c=>c>=0))
  }
}
console.log('Universal-a ownership epoch, fist/sword aliases and extreme mixed-contact bounds passed')

export {cases,effect}
