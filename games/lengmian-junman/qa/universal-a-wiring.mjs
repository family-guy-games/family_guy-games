// Same 34 exact scenarios as the isolated test, but the real serialized
// Hex API owns cards, dispatches each event, and applies cross-module caps.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {cases,effect} from './universal-a.mjs'
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const world={}
const source=[
  'characters/maigei/card-catalog.js','core/hex-common-expansion.js',
  'core/hex-cold-expansion.js','core/hex-universal-a.js','core/hex-universal-b.js',
  'core/hex-universal-c.js','core/hex.js'
].map(read).join('\n')+'\n;({H:createHex(),cards:createUniversalACards()})'
const {H,cards}=runInNewContext(source,{window:world,parent:world,addEventListener(){}})
function fixture(id,where){
  H.attach({...H.begin(),active:where==='active'?[id]:[],kept:where==='kept'?[id]:[]})
  const p={hp:90,maxHp:100,energy:50,shield:0,cd:{punch:2,kick:1,step:1}}
  const a={hp:50,max:100},b={hp:50,max:100},c={hp:50,max:100}
  const ctx=(type='hit',target=a,extra={})=>({type,target,amount:25,inField:false,...extra})
  const h=(type,target,extra)=>H.hit(p,ctx(type,target,extra))
  const t=(dt=0,inField=false)=>H.tick(p,dt,{inField})
  const dmg=(type,target,extra)=>H.damage(p,20,ctx(type,target,extra))
  const cast=type=>H.cast(p,type,{inField:false})
  const kill=()=>H.kill(p,{})
  const hurt=d=>{const ev=H.hurt(p,d,{kind:'melee'});p.hp=Math.max(0,p.hp-ev.damage)}
  const field=()=>H.fieldStart(p)
  const value=()=>[p.hp,p.energy,p.shield,p.cd.punch,p.cd.kick,p.cd.step]
  return {p,a,b,c,h,t,dmg,cast,kill,hurt,field,value}
}
for(const [name,prep,params,bad] of cases){
  const id='universal-a-'+name,card=cards.find(c=>c.id===id),r=card.universalARule
  const key=r.event==='cast'?'cast':r.effectType
  const expected=key==='wager'?[r.n,8]:key==='flat'?[r.n,0]:r.n
  const absent=key==='wager'||key==='flat'?[0,0]:0
  for(const where of ['active','kept']){
    const f=fixture(id,where);prep(f)
    assert(H.has(id),id+' owned '+where)
    assert.deepEqual(effect(f,key,...params(f)),expected,id+' real '+where)
    assert.deepEqual(effect(f,key,...params(f)),absent,id+' real cooldown '+where)
    const no=fixture(id,where);prep(no);bad(no)
    assert.deepEqual(effect(no,key,...params(no)),absent,id+' real unmet '+where)
  }
  const off=fixture(id,null);prep(off)
  assert(!H.has(id))
  assert.deepEqual(effect(off,key,...params(off)),absent,id+' real unowned')
  for(const hero of ['lengmian-junman','maigei']){
    assert.equal(H.poolFor(hero).some(c=>c.id===id),!H.card(id).legacy,id+' actual pool '+hero)
  }
}
console.log('34/34 universal-a definitions passed shared Hex assertions; pool eligibility follows legacy state')
