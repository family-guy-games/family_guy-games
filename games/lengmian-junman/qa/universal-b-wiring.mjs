// Shared production Hex & Adventure wiring for all 33 universal-B cards.
// Uses actual damage/hit/hurt/kill/tick/fieldStart and official save ownership.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=process.argv[2]||join(dirname(fileURLToPath(import.meta.url)),'..')
const read=f=>readFileSync(join(root,f),'utf8')
const heroes=['lengmian-junman','maigei','qiao-bu-re','xiao-cheng-xu']
const stages=['upside-down-street','carrot-rescue','next-stop','gold-coast','mushroom-street'].map(id=>({id}))
const roster=Object.fromEntries(heroes.map(hero=>[hero,{...JSON.parse(read('characters/'+hero+'/character.json')),skills:JSON.parse(read('characters/'+hero+'/skills.json'))}]))
const source=[
  'characters/maigei/card-catalog.js','core/hex-common-expansion.js','core/hex-cold-expansion.js',
  'core/hex-universal-a.js','core/hex-universal-b.js','core/hex-universal-c.js','core/hex.js'
].map(read).concat(read('core/adventure.js').replace('/* roster */',JSON.stringify(roster)),
 ';({H:createHex(),A:Adventure,catalog:createUniversalBCards()})').join('\n')
const world={}
const {H,A,catalog}=runInNewContext(source,{window:world,parent:world,addEventListener(){}})
const R=x=>Math.round(x*1e6)/1e6
const plain=x=>JSON.parse(JSON.stringify(x))
assert.equal(catalog.length,33)
function forceOffer(run,id){
  const stage=stages.findIndex(l=>l.id===run.stage)+1
  const pool=H.poolFor(run.hero,run.hex,stage)
  const card=pool.find(c=>c.id===id);assert(card,id)
  const peers=pool.filter(c=>c.tier===card.tier&&c.id!==id).slice(0,2).map(c=>c.id)
  const selected=[id,...peers]
  const offer=A.offerHex(run,stage,()=>.1,pool.filter(c=>!selected.includes(c.id)).map(c=>c.id))
  assert(offer&&offer.hex.pending.offer.includes(id));assert.equal(offer.hex.pending.offer.length,3)
  return offer
}
function pickAndPersist(hero,id){
  let run=A.begin(hero,stages[0].id)
  const pre=forceOffer(run,id);assert(A.valid(pre,stages))
  run={...run,hex:{...run.hex,active:['gongji','tipo','shoes','skin']}}
  const pending=A.pickHex(forceOffer(run,id),id)
  assert.equal(pending.hex.pending.pick,id);assert.equal(pending.hex.active.length,4)
  const replaced=A.replaceHex(pending,'gongji')
  assert(replaced.hex.active.includes(id)&&!replaced.hex.active.includes('gongji'))
  assert.equal(replaced.hex.active.length,4)
  const active=A.pickHex(pre,id);assert.deepEqual(plain(active.hex.active),[id])
  assert(A.valid(active,stages));assert(!H.poolFor(hero,active.hex,1).some(c=>c.id===id))
  const roundtrip=A.resume(plain(active),stages)
  assert.deepEqual(plain(roundtrip.hex),plain(active.hex))
  const kept=A.keepHex(A.clear(active,{kills:0,hp:100},10),id,stages)
  assert.deepEqual(plain(kept.hex.kept),[id]);assert.equal(kept.stage,stages[1].id)
  assert(A.valid(A.resume(plain(kept),stages),stages))
  assert(!H.poolFor(hero,kept.hex,2).some(c=>c.id===id))
  return {active:roundtrip.hex,kept:kept.hex}
}
function fixture(hex){
  H.attach(hex)
  const p={hp:70,maxHp:100,energy:20,shield:0,cd:{punch:3,kick:2,step:1}}
  const t=[{hp:90,max:100},{hp:60,max:100},{hp:30,max:100}]
  const hit=(type='hit',target=t[0],inField=false)=>H.hit(p,{type,target,inField,amount:20})
  const tick=(dt,standing=false,inField=false)=>H.tick(p,dt,{standing,inField})
  const kill=(inField=false)=>H.kill(p,{inField})
  const hurt=(d,kind='melee',abs=0,inField=false)=>{
    // Controlled shield fixture: absorption is the real shared Hex calculation.
    if(abs>0)p.shield=abs
    const ev=H.hurt(p,d+abs,{kind,inField});p.hp-=ev.damage
  }
  const incoming=(d,kind='melee')=>{
    const before=p.shield
    const ev=H.hurt(p,d,{kind});p.shield=before
    return R(ev.damage+(ev.absorbed||0))
  }
  const field=()=>H.fieldStart(p)
  const damage=(amount=100)=>H.damage(p,amount,{type:'hit',target:t[0]})
  return {p,t,hit,tick,kill,hurt,incoming,field,damage}
}
const cases=[
 ['wind-lining',f=>{f.p.shield=6;return [f.incoming(8,'ranged'),f.incoming(8,'ranged'),f.incoming(7,'ranged')]},[6,8,7],[8,8,7]],
 ['impact-spring',f=>{f.hurt(12);return R(f.p.cd.step)},.75,1],
 ['warm-thread',f=>{f.hurt(10);f.hit();f.hit();return f.p.hp},62,60],
 ['unshielded-lining',f=>[f.incoming(6),f.incoming(6),f.incoming(9)],[4,6,9],[6,6,9]],
 ['blocked-breath',f=>{f.hurt(0,'melee',3);f.hurt(0,'melee',3);return f.p.energy},22,20],
 ['last-stitch',f=>{f.kill();f.tick(1);f.hit();f.hit();return f.p.shield},3,0],
 ['step-lining',f=>{f.hit('flash');f.tick(1);return [f.incoming(8),f.incoming(8)]},[6,8],[8,8]],
 ['small-repair',f=>{f.hurt(4);f.tick(1);f.hurt(5);return f.p.shield},3,0],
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
let checked=0
for(const [name,act,expected,off] of cases){
 const id='universal-b-'+name
 const legacy=H.card(id).legacy
 // Keep a neutral direct-stat card to ensure real shield absorption executes
 // for the control, while the B card itself is absent.
 assert.deepEqual(act(fixture({...H.begin(),kept:['gongji']})),off,id+' control')
 for(const hero of heroes){
   for(let i=0;i<stages.length;i++)assert.equal(
     H.poolFor(hero,null,i+1,stages[i].id==='next-stop'?['sugar']:[]).some(c=>c.id===id),
     !legacy,hero+' '+id)
   const pair=legacy
     ?{active:{...H.begin(),active:[id]},kept:{...H.begin(),kept:[id]}}
     :(()=>{const {active,kept}=pickAndPersist(hero,id);return {active,kept}})()
   for(const [slot,hex] of Object.entries(pair)){
      assert(H.valid(hex))
      assert.deepEqual(act(fixture(hex)),expected,id+' '+hero+' '+slot)
      checked++
   }
 }
}
console.log('33/33 B definitions passed actual Hex hooks; active cards also passed offer/pick/replace/save/keep ('+checked+' checks)')
