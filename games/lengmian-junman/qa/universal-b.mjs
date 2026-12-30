// Independent precise behavioral tests for all 33 defensive universal cards.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const here=dirname(fileURLToPath(import.meta.url))
const source=readFileSync(process.argv[2]||join(here,'../core/hex-universal-b.js'),'utf8')
const {catalog,make}=runInNewContext(source+'\n;({catalog:createUniversalBCards(),make:createUniversalB})')
assert.equal(catalog.length,33)
assert.equal(new Set(catalog.map(c=>c.id)).size,33)
assert.deepEqual([0,1,2].map(t=>catalog.filter(c=>c.tier===t).length),[11,11,11])
assert(catalog.every(c=>c.owner==='common'&&c.unlock===1))
const R=(x)=>Math.round(x*1e6)/1e6
function fixture(card){
  const active=new Set(card?[card]:[])
  const p={hp:70,maxHp:100,energy:20,shield:0,cd:{punch:3,kick:2,step:1}}
  const rt=make({has:x=>active.has(x),healPlayer(p,n){let got=Math.min(n,p.maxHp-p.hp);p.hp+=got;return got}})
  const t=[{hp:90,max:100},{hp:60,max:100},{hp:30,max:100}]
  const hit=(type='hit',target=t[0],inField=false)=>rt.hit(p,{type,target,inField},{})
  const tick=(dt,standing=false,inField=false)=>rt.tick(p,dt,{standing,inField},{})
  const kill=(inField=false)=>rt.kill(p,{inField},{})
  const hurt=(d,kind='melee',abs=0,inField=false)=>{rt.afterHurt(p,d,{kind,inField},{absorbed:abs});p.hp-=d}
  const incoming=(d,kind='melee')=>R(rt.hurt(p,d,{kind},{}))
  const field=()=>rt.fieldStart(p,0)
  const damage=(amount=100)=>rt.damage(p,amount,{type:'hit',target:t[0]}, {})
  return {active,p,t,rt,hit,tick,kill,hurt,incoming,field,damage}
}
const cases=[
 ['wind-lining',f=>{f.p.shield=6;return [f.incoming(8,'ranged'),f.incoming(8,'ranged'),f.incoming(7,'ranged')]},[6,8,7],[8,8,7]],
 ['impact-spring',f=>{f.hurt(12);return R(f.p.cd.step)},.75,1],
 ['warm-thread',f=>{f.hurt(10);f.hit();f.hit();return f.p.hp},62,60],
 ['unshielded-lining',f=>[f.incoming(6),f.incoming(6),f.incoming(9)],[4,6,9],[6,6,9]],
 ['blocked-breath',f=>{f.hurt(0,'melee',3);f.hurt(0,'melee',3);return f.p.energy},22,20],
 ['last-stitch',f=>{f.kill();f.tick(1);f.hit();f.hit();return f.p.shield},3,0],
 ['step-lining',f=>{f.hit('flash');f.tick(1);return [f.incoming(8),f.incoming(8)]},[6,8],[8,8]],
 ['small-repair',f=>{f.hurt(4);f.tick(1);f.hurt(5);f.hurt(3);return f.p.shield},3,0],
 ['rest-foot',f=>{f.hurt(8);f.tick(1,true);f.tick(.5,true);return f.p.hp},65,62],
 ['field-aftercare',f=>{f.p.hp=50;f.field();f.tick(.25,false,true);f.tick(.25,false,false);f.hit();return f.p.hp},53,50],
 ['swap-guard',f=>{f.hurt(4,'ranged');f.tick(1);f.hurt(5,'melee');return f.p.energy},23,20],
 ['crack-charge',f=>{f.p.shield=0;f.hurt(3,'melee',7);return f.p.energy},26,20],
 ['ranged-bandage',f=>{f.hurt(8,'ranged');f.hit('hit');const a=f.p.hp;f.hit('draw');return [a,f.p.hp]},[62,67],[62,62]],
 ['hunt-guard',f=>{f.hurt(4);f.kill();f.kill();return f.p.shield},6,0],
 ['impact-bundle',f=>{f.hurt(10);f.tick(1);f.hurt(10);return f.p.shield},6,0],
 ['fall-reset',f=>{f.p.hp=70;f.hurt(12);const a=f.p.cd.punch;f.p.hp=70;f.hurt(12);return [R(a),R(f.p.cd.punch)]},[2.65,2.65],[3,3]],
 ['mixed-padding',f=>{f.hurt(6,'melee');return [f.incoming(20,'ranged'),f.incoming(20,'ranged')]},[15,20],[20,20]],
 ['steady-shell',f=>{f.hurt(7);f.tick(1,true);f.tick(1,true);return f.p.shield},6,0],
 ['shield-trade',f=>{f.p.hp=50;f.p.shield=8;f.field();f.field();return [f.p.hp,f.p.shield]},[56,3],[50,8]],
 ['mutual-prey',f=>{f.p.hp=30;f.t[0].hp=24;f.hit();f.hit();return f.p.hp},35,30],
 ['brace-combo',f=>{f.hurt(6);f.hit();f.tick(1);f.hurt(6);return R(f.p.cd.punch)},2.45,3],
 ['blocked-reel',f=>{f.hurt(0,'melee',6);return R(f.p.cd.punch)},2.5,3],
 ['same-kind-guard',f=>{f.p.hp=52;f.hurt(7);f.tick(1);f.hurt(7);return f.p.shield},10,0],
 ['strong-shield-repay',f=>{f.hurt(0,'ranged',10);return [f.damage(),f.damage()]},[110,100],[100,100]],
 ['injury-rotation',f=>{f.p.hp=40;f.hurt(6);f.hit();f.tick(.1);f.hit();return [R(f.p.cd.punch),R(f.p.cd.kick),R(f.p.cd.step)]},[2.4,1.4,.4],[3,2,1]],
 ['shield-medic',f=>{f.hurt(4,'melee',8);return f.p.hp},73,66],
 ['low-station',f=>{f.p.hp=30;f.hurt(4);f.tick(2.5,true);return f.p.shield},12,0],
 ['field-carry',f=>{f.field();f.hurt(8,'melee',0,true);f.tick(.5,false,true);f.tick(.5,false,false);f.kill();return [f.p.hp,f.p.shield]},[68,6],[62,0]],
 ['shield-sacrifice',f=>{f.p.shield=24;const a=f.field(),b=f.field();return [a,b,f.p.shield]},[12,0,24],[0,0,24]],
 ['counter-three',f=>{f.hurt(0,'melee',5);f.hit('hit',f.t[0]);f.hit('hit',f.t[1]);f.hit('hit',f.t[0]);return f.p.shield},10,0],
 ['critical-coupon',f=>{f.p.hp=25;f.hurt(7);f.hit();f.hit();return [f.p.energy,R(f.p.cd.step)]},[30,.35],[20,1]],
 ['retreat-restore',f=>{f.p.hp=42;f.hurt(4);f.tick(4);f.hit();return f.p.hp},46,38],
 ['alternating-wall',f=>{f.hurt(4,'melee');f.tick(1);f.hurt(4,'ranged');f.tick(1);f.hurt(4,'melee');return f.p.shield},12,0]
]
assert.equal(cases.length,33)
assert.deepEqual(cases.map(([id])=>'universal-b-'+id).sort(),Array.from(catalog,c=>c.id).sort())
for(const [name,act,expected,off] of cases){
  const id='universal-b-'+name
  assert.deepEqual(act(fixture(id)),expected,id)
  assert.deepEqual(act(fixture()),off,id+' inactive')
}
// Switching away/back discards unconsumed windows while preserving paid cooldown.
{
  const id='universal-b-warm-thread',f=fixture(id)
  f.hurt(10);f.active.clear();f.rt.syncOwnership();f.active.add(id);f.rt.syncOwnership()
  f.hit();assert.equal(f.p.hp,60)
  f.hurt(5);f.hit();assert.equal(f.p.hp,57)
  f.active.clear();f.rt.syncOwnership();f.active.add(id);f.rt.syncOwnership();f.hurt(1);f.hit();assert.equal(f.p.hp,56)
}
// Fixed/time conditions and resource floors, no effect while card absent.
{
  const f=fixture('universal-b-retreat-restore');f.p.hp=45;f.hurt(4);f.hit();f.tick(4);f.hit();assert.equal(f.p.hp,41)
  const g=fixture('universal-b-shield-sacrifice');g.p.shield=11;assert.equal(g.field(),5);assert.equal(g.p.shield,11)
  const h=fixture('universal-b-impact-spring');h.p.cd.step=.1;h.hurt(12);assert.equal(h.p.cd.step,.1)
  const j=fixture('universal-b-counter-three');j.hurt(0,'ranged',5);j.hit('hit',j.t[0]);j.hit('hit',j.t[0]);j.hit('hit',j.t[0]);assert.equal(j.p.shield,10)
  const k=fixture('universal-b-shield-medic');k.p.hp=4;k.hurt(5,'melee',7);assert.equal(k.p.hp,-1)
  const l=fixture('universal-b-same-kind-guard');l.p.hp=52;l.hurt(7);l.tick(4);l.hurt(7);assert.equal(l.p.shield,0)
}
console.log('33/33 universal-b exact positive and negative controls; ownership, cooldown, time and shield bounds passed')
