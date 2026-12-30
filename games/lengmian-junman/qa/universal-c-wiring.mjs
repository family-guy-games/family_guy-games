// Exercise the complete shared Hex owner/attach/event wrapper, not just the
// isolated card factory. Reuse the exact sequences from the per-card tests.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {runInNewContext} from 'node:vm'
import {cases} from './universal-c.mjs'
const root=process.env.JM_HEX_WIRING_ROOT||fileURLToPath(new URL('../',import.meta.url))
const read=f=>readFileSync(resolve(root,f),'utf8')
const sources=['characters/maigei/card-catalog.js','core/hex-common-expansion.js','core/hex-cold-expansion.js',
  'core/hex-universal-a.js','core/hex-universal-b.js','core/hex-universal-c.js','core/hex.js'].map(read)
const world={}
const createHex=runInNewContext(sources.join('\n')+'\n;createHex',{window:world,parent:world,addEventListener(){}})
function harness(id,role,ownership){
  const H=createHex(),state=H.begin()
  const card='universal-c-'+id
  assert.equal(H.card(card)?.owner,'common')
  assert.equal(H.poolFor(role).some(c=>c.id===card),!H.card(card).legacy)
  if(ownership==='active')state.active=[card]
  if(ownership==='kept')state.kept=[card]
  H.attach(state)
  const p={energy:10,hp:80,maxHp:100,shield:0,cd:{punch:4,kick:4,step:4}}
  const types=role==='maigei'?{J:'jab',U:'thrust',I:'draw',O:'flash',F:'lasso'}:{J:'hit',U:'punch',I:'kick',O:'step',F:'upper'}
  const target=()=>({hp:100,max:100}),a=target(),b=target(),c=target()
  let fieldGain=0
  const h={H,p,a,b,c,cast:(x,f=false)=>H.cast(p,types[x],{inField:f}),hit:(x,target=a,f=false)=>H.hit(p,{type:types[x],target,inField:f}),
    tick:(t,f=false)=>H.tick(p,t,{inField:f}),kill:(f=false)=>H.kill(p,{inField:f}),hurt:d=>H.hurt(p,d,{kind:'melee'}),
    field:()=>{fieldGain+=H.fieldStart(p)},snapshot:()=>[p.energy,...Object.values(p.cd),fieldGain].map(n=>Math.round(n*1e6)/1e6)}
  h.tick(0)
  return h
}
function sharedExpected(tuple){
  const out=[...tuple]
  // Unlike the standalone expansion, Hex.fieldStart credits returned energy.
  out[0]=Math.min(100,out[0]+out[4])
  return out
}
let exercised=0
for(const role of ['lengmian-junman','maigei'])for(const [id,setup,sequence,expected,negativeExpected] of cases){
  const off=harness(id,role,'off')
  setup?.(off)
  const base=off.snapshot()
  sequence(off,false)
  assert.deepEqual(off.snapshot(),base,id+' '+role+' unowned shared module')
  for(const ownership of ['active','kept']){
    const on=harness(id,role,ownership),negative=harness(id,role,ownership)
    setup?.(on);setup?.(negative)
    sequence(on,false);sequence(negative,true)
    assert.deepEqual(on.snapshot(),sharedExpected(expected),id+' '+role+' '+ownership+' actual Hex')
    assert.deepEqual(negative.snapshot(),sharedExpected(negativeExpected||base),id+' '+role+' '+ownership+' wrong predicate')
    exercised++
  }
}
const x=harness('cross-cd','lengmian-junman','active')
x.cast('U')
x.H.attach(x.H.begin())
x.H.attach({...x.H.begin(),active:['universal-c-cross-cd']})
x.cast('I')
assert.deepEqual(x.snapshot(),[10,4,4,4,0])
x.cast('U')
assert.deepEqual(x.snapshot(),[10,4,3.78,4,0])
x.H.attach(x.H.begin())
x.H.attach({...x.H.begin(),kept:['universal-c-cross-cd']})
x.cast('I');x.cast('U')
assert.deepEqual(x.snapshot(),[10,4,3.78,4,0],'cannot erase trigger cooldown by replacing card')
const y=harness('field-fund','maigei','kept')
y.field();y.field()
assert.deepEqual(y.snapshot(),[20,3.5,4,4,10],'actual fieldStart gain applied only once')
console.log('33/33 resource definitions: actual Hex positive/negative + unowned, '+exercised+' role/active/kept combinations; replacement and fieldStart total verified')
