import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const {cards,create}=runInNewContext(read('core/hex-universal-c.js')+'\n;({cards:createUniversalCCards(),create:createUniversalC})')
assert.equal(cards.length,33)
assert.deepEqual([0,1,2].map(t=>cards.filter(c=>c.tier===t).length),[10,11,12])
assert.equal(new Set(cards.map(c=>c.id)).size,33)
assert.equal(new Set(cards.map(c=>c.name)).size,33)
assert(cards.every(c=>c.owner==='common'&&c.unlock===1&&c.effect.length>10))

function harness(id,role,on=true){
  const held=new Set(on?['universal-c-'+id]:[])
  const api=create({has:k=>held.has(k),healPlayer(){throw Error('resource cards must not directly heal')}})
  const p={energy:10,hp:80,maxHp:100,cd:{punch:4,kick:4,step:4}}
  const types=role==='maigei'?{J:'jab',U:'thrust',I:'draw',O:'flash',F:'lasso'}:{J:'hit',U:'punch',I:'kick',O:'step',F:'upper'}
  const a={},b={},c={}
  let fieldGain=0
  const h={held,api,p,a,b,c,cast:(x,f=false)=>api.cast(p,types[x],{inField:f}),hit:(x,target=a,f=false)=>api.hit(p,{type:types[x],target,inField:f},{}),
    tick:(t,f=false)=>api.tick(p,t,{inField:f},{}),kill:(f=false)=>api.kill(p,{inField:f},{}),hurt:d=>api.afterHurt(p,d,{kind:'melee'},{}),
    field:()=>{fieldGain+=api.fieldStart(p,0)},snapshot:()=>[p.energy,...Object.values(p.cd),fieldGain].map(n=>Math.round(n*1e6)/1e6)}
  h.tick(0)
  return h
}
export const cases=[
  ['cross-cd',null,(h,n)=>{h.cast('U');h.tick(n?1.6:1);h.cast('I')},[10,3.78,4,4,0]],
  ['idle-step',null,(h,n)=>{h.tick(n?2.9:3.1);h.cast('O')},[13,4,4,4,0]],
  ['field-primer',null,(h,n)=>{if(n)h.p.cd.punch=0;h.field()},[10,3.65,4,4,0],[10,0,4,4,0]],
  ['field-rest',null,(h,n)=>{h.field();h.tick(.2,n)},[10,4,4,3.55,0]],
  ['follow-basic',null,(h,n)=>{h.cast('U');h.tick(n?1.4:1);h.hit('J')},[13,4,4,4,0]],
  ['step-kill',null,(h,n)=>{h.cast('O');h.tick(n?1.6:1);h.kill()},[14,4,4,4,0]],
  ['step-bridge',null,(h,n)=>{h.hit('U');h.tick(n?1.5:1);h.cast('O')},[10,4,3.7,4,0]],
  ['counter-bonus',null,(h,n)=>{h.hurt(n?0:5);h.tick(1);h.cast('F')},[12,4,4,4,0]],
  ['double-debt',null,(h,n)=>{if(n)h.p.cd.kick=1;h.kill()},[10,4,4,3.65,0],[10,4,1,4,0]],
  ['silent-hit',null,(h,n)=>{h.tick(2.6);if(n)h.hit('J');h.hit('U')},[13,4,4,4,0]],
  ['cast-trio',null,(h,n)=>{h.cast('U');h.tick(1);h.cast('I');h.tick(n?4.1:1);h.cast('O')},[10,3.65,3.65,3.65,0]],
  ['cast-sweep',null,(h,n)=>{h.cast('O');h.tick(n?1.7:1);h.cast('I')},[12,3.45,4,4,0]],
  ['counter-return',null,(h,n)=>{h.hit('U');h.tick(n?2.1:1);h.hit('F')},[10,4,4,3.35,0]],
  ['field-exit-reserve',null,(h,n)=>{if(n)h.p.energy=20;h.field();h.tick(.3)},[19,4,4,4,0],[20,4,4,4,0]],
  ['field-dual',h=>{h.p.cd.punch=1.2},(h,n)=>{if(n)h.p.cd.punch=1.19;h.field()},[10,.65,3.45,4,0],[10,1.19,4,4,0]],
  ['field-twin',null,(h,n)=>{h.field();h.hit('U',h.a,true);h.tick(1,true);h.hit(n?'U':'I',h.a,true)},[10,3.35,4,4,0]],
  ['triple-debt',null,(h,n)=>{if(n)h.p.cd.step=.5;h.hit('J')},[10,3.5,4,4,0],[10,4,4,.5,0]],
  ['quiet-recovery',null,(h,n)=>{h.tick(n?2.9:3.1);h.cast('I')},[10,3.4,4,4,0]],
  ['double-target',null,(h,n)=>{h.hit('U',h.a);h.tick(1);h.hit('I',n?h.b:h.a)},[18,4,4,4,0]],
  ['invest',h=>{h.p.energy=50},(h,n)=>{if(n)h.p.energy=71;h.cast('U')},[46,4,3.5,4,0],[71,4,4,4,0]],
  ['ready-exit',h=>{h.p.cd={punch:0,kick:0,step:0}},(h,n)=>{if(n)h.p.cd.step=.1;h.field();h.tick(.3)},[20,0,0,0,0],[10,0,0,.1,0]],
  ['exact-relay',null,(h,n)=>{h.cast('U');h.tick(1);h.cast(n?'I':'O');h.tick(1);h.cast(n?'O':'I')},[10,3.3,3.3,3.3,0]],
  ['target-trio',null,(h,n)=>{h.hit('U',h.a);h.tick(1);h.hit('I',h.a);h.tick(1);h.hit('O',n?h.b:h.a)},[22,4,4,4,0]],
  ['symmetry',null,(h,n)=>{if(n)h.p.cd.step=1.9;h.cast('U')},[10,4,3.25,3.25,0],[10,4,4,1.9,0]],
  ['last-cast',null,(h,n)=>{h.field();h.hit(n?'J':'I',h.a,true);h.tick(.2)},[10,4,2.9,4,0]],
  ['opening-window',null,(h,n)=>{h.field();h.tick(n?3.1:2,true);h.hit('U',h.a,true)},[10,4,3.1,4,0]],
  ['field-double-cast',null,(h,n)=>{h.field();h.cast('U',true);h.tick(n?2.1:1,true);h.cast('I',true)},[10,4,4,3.1,0]],
  ['overcharge-debt',h=>{h.p.energy=90},(h,n)=>{if(n)h.p.energy=79;h.hit('U')},[80,3.35,3.35,3.35,0],[79,4,4,4,0]],
  ['field-fund',null,(h,n)=>{if(n)h.p.cd.step=0;h.field()},[10,3.5,4,4,10],[10,4,4,0,0]],
  ['multi-enemy',null,(h,n)=>{h.hit('U',h.a);h.tick(.5);h.hit('U',n?h.a:h.b)},[18,4,4,3.4,0]],
  ['postfield-kill',null,(h,n)=>{h.field();h.tick(.1);h.tick(n?3.1:2);h.kill();h.kill()},[24,4,4,4,0]],
  ['injury-relay',null,(h,n)=>{h.cast('O');h.tick(1);h.hurt(4);h.tick(n?2.1:1);h.cast('U')},[10,4,4,2.8,0]],
  ['deep-silence',null,(h,n)=>{h.tick(n?3.9:4.1);h.hit('U')},[22,4,4,3.3,0]]
]
assert.equal(cases.length,cards.length)
for(const role of ['lengmian-junman','maigei'])for(const [id,setup,sequence,expected,negativeExpected] of cases){
  const on=harness(id,role),off=harness(id,role,false),negative=harness(id,role)
  for(const h of [on,off,negative])setup?.(h)
  const base=off.snapshot()
  sequence(on,false);sequence(off,false);sequence(negative,true)
  assert.deepEqual(on.snapshot(),expected,id+' '+role+' positive')
  assert.deepEqual(off.snapshot(),base,id+' '+role+' unowned')
  assert.deepEqual(negative.snapshot(),negativeExpected||base,id+' '+role+' wrong predicate')
}
// Replacement clears history, but not a paid trigger's cooldown. Re-picking
// cannot recycle a partial chain nor immediately fire the same card again.
const x=harness('cross-cd','lengmian-junman')
x.cast('U')
x.held.clear();x.api.syncOwnership()
x.held.add('universal-c-cross-cd');x.api.syncOwnership()
x.cast('I')
assert.deepEqual(x.snapshot(),[10,4,4,4,0])
x.cast('U')
assert.deepEqual(x.snapshot(),[10,4,3.78,4,0])
x.held.clear();x.api.syncOwnership()
x.held.add('universal-c-cross-cd');x.api.syncOwnership()
x.cast('I');x.cast('U')
assert.deepEqual(x.snapshot(),[10,4,3.78,4,0])
const y=harness('field-fund','maigei')
y.field();y.field()
assert.deepEqual(y.snapshot(),[10,3.5,4,4,10])
// Every card at once is stricter than real slots. This isolated module must
// leave energy/cooldowns finite and never reduce a cooling slot below .3.
const z=harness('cross-cd','maigei')
for(const c of cards)z.held.add(c.id)
for(let i=0;i<300;i++){
  z.cast(['U','O','I','F'][i%4])
  z.hit(['U','O','I','J','F'][i%5],[z.a,z.b,z.c][i%3])
  if(i%4===0)z.hurt(5)
  if(i%5===0)z.kill()
  if(i%20===0)z.field()
  z.tick(.25,i%20<8)
  assert(z.p.energy>=0&&z.p.energy<=100)
  assert(Object.values(z.p.cd).every(v=>Number.isFinite(v)&&v>=.3))
}
console.log('33 new universal resource cards: 2 role aliases × positive/negative/unowned, ownership and combination bounds passed')
