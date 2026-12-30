// Exact independent assertions for every new universal card at the shared
// hook layer. Integration tests in qa/hex.mjs exercise host draw/pick/keep.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const source=readFileSync(new URL('../core/hex-common-expansion.js',import.meta.url),'utf8')
const {createCommonExpansionCards,C}=runInNewContext(source+'\n;({createCommonExpansionCards,C:createCommonExpansion})')
const cards=createCommonExpansionCards()
assert.equal(cards.length,24)
assert.equal(new Set(cards.map(c=>c.id)).size,24)
assert.equal(new Set(cards.map(c=>c.name)).size,24)
assert.deepEqual([0,1,2].map(t=>cards.filter(c=>c.tier===t).length),[3,10,11])
assert(cards.every(c=>c.owner==='common'&&c.unlock===1&&c.effect.length>5))
const tested=new Set()
function setup(...names){
  const held=new Set(names.map(n=>'common-'+n))
  for(const id of held)tested.add(id)
  const p={hp:60,maxHp:100,energy:10,shield:0,cd:{punch:3,kick:2,step:1}}
  const exec=C({has:id=>held.has(id),healPlayer:(p,n)=>{const got=Math.min(n,p.maxHp-p.hp);p.hp+=got;return got}})
  const enemy=()=>({hp:100,max:100})
  const a=enemy(),b=enemy(),c=enemy()
  const hit=(target=a,amount=20)=>{
    const d=exec.damage(p,amount,{target})
    const ev={energy:0,heal:0}
    exec.hit(p,{target,amount:d},ev)
    return d
  }
  const hurt=(amount=10)=>{
    let d=exec.hurt(p,amount,{},{}),absorbed=Math.min(d,p.shield)
    p.shield-=absorbed;d=Math.round(d-absorbed)
    exec.afterHurt(p,d,{},{})
    p.hp=Math.max(0,p.hp-d)
    return d
  }
  const tick=dt=>exec.tick(p,dt,{},{})
  const kill=()=>exec.kill(p,{}, {})
  const field=()=>{p.energy=0;p.energy=Math.min(100,exec.fieldStart(p,0))}
  return {p,exec,held,a,b,c,hit,hurt,tick,kill,field}
}
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`)
{
  const f=setup('first-impression')
  assert.deepEqual([f.hit(),f.hit(),f.hit(f.b)],[24,20,24])
}
{
  const f=setup('padding')
  assert.equal(f.hurt(2),1)
  assert.equal(f.hurt(9),9)
  f.tick(6)
  assert.equal(f.hurt(9),6)
}
{
  const f=setup('pocket')
  f.kill();f.kill();assert.equal(f.p.energy,14)
  f.tick(1.5);f.kill();assert.equal(f.p.energy,18)
  f.p.energy=99;f.tick(1.5);f.kill();assert.equal(f.p.energy,100)
}
{
  const f=setup('armorer')
  for(let i=0;i<7;i++)f.hit()
  assert.equal(f.p.shield,0)
  f.hit();assert.equal(f.p.shield,6)
  for(let i=0;i<8;i++)f.hit()
  assert.equal(f.p.shield,6)
  f.tick(3);f.hit();assert.equal(f.p.shield,12)
  f.p.shield=24;f.tick(3)
  for(let i=0;i<8;i++)f.hit()
  assert.equal(f.p.shield,24,'never lowers existing stronger shield')
}
{
  const f=setup('reflection')
  f.hurt(9);near(f.p.cd.punch,3)
  f.hurt(10);near(f.p.cd.punch,2.6);near(f.p.cd.kick,1.6);near(f.p.cd.step,.6)
  f.hurt(10);near(f.p.cd.punch,2.6)
  f.p.hp=90;f.tick(4);f.hurt(10);near(f.p.cd.step,.2)
}
{
  const f=setup('crisis-charge')
  f.p.hp=35;f.hurt(1);assert.equal(f.p.energy,28)
  f.p.hp=36;f.hurt(2);assert.equal(f.p.energy,28)
  const x=setup('crisis-charge')
  x.hurt(100);assert.equal(x.p.energy,10,'no trigger on death')
}
{
  const f=setup('recycle')
  f.kill();near(f.p.cd.punch,2.2);near(f.p.cd.kick,2)
  f.kill();near(f.p.cd.punch,2.2)
  f.tick(2.5);f.kill();near(f.p.cd.punch,1.4)
}
{
  const f=setup('field-medic')
  f.field();assert.equal(f.p.hp,66)
  f.field();assert.equal(f.p.hp,66)
  f.tick(8);f.field();assert.equal(f.p.hp,72)
}
{
  const f=setup('breath')
  f.tick(2.99);assert.equal(f.hit(),20)
  f.tick(3);assert.equal(f.hit(),28);assert.equal(f.hit(),20)
}
{
  const f=setup('tough')
  f.p.hp=90;assert.equal(f.hurt(20),16)
  assert.equal(f.hurt(20),20)
  f.tick(6);assert.equal(f.hurt(20),20,'not when below health threshold')
}
{
  const f=setup('bandage')
  f.kill();assert.equal(f.p.hp,60)
  f.hurt(12);f.tick(2);f.kill();assert.equal(f.p.hp,56)
  f.kill();assert.equal(f.p.hp,56)
  f.tick(5);f.hurt(10);f.tick(6);f.kill();assert.equal(f.p.hp,46,'expired')
}
{
  const f=setup('triad')
  f.hit(f.a);f.hit(f.a);f.hit(f.b);assert.equal(f.p.hp,60)
  f.tick(1.9);f.hit(f.c);assert.equal(f.p.hp,65)
  for(const t of [f.a,f.b,f.c])f.hit(t)
  assert.equal(f.p.hp,65)
  f.tick(5);f.hit(f.a);f.tick(1.5);f.hit(f.b);f.tick(.6);f.hit(f.c)
  assert.equal(f.p.hp,65,'all 3 enemies must fit the same 2s window')
}
{
  const f=setup('retort')
  f.hurt(4);f.tick(1.9);assert.equal(f.hit(),28);assert.equal(f.hit(),20)
  f.tick(2);f.hurt(4);f.tick(2.1);assert.equal(f.hit(),20)
}
{
  const f=setup('engine')
  const ds=[]
  for(let i=0;i<7;i++){ds.push(f.hit());f.tick(.5)}
  assert.deepEqual(ds,[20,20,20,20,20,32,20])
  f.tick(2.1);for(let i=0;i<5;i++)assert.equal(f.hit(),20)
}
{
  const f=setup('field-shield')
  f.field();assert.equal(f.p.shield,18)
  f.field();assert.equal(f.p.shield,18)
  f.tick(8);f.field();assert.equal(f.p.shield,25)
}
{
  const f=setup('comeback')
  f.p.hp=30;f.hurt(6);assert.equal(f.p.hp,24);assert.equal(f.p.shield,20)
  f.p.hp=30;f.p.shield=0;f.hurt(6);assert.equal(f.p.shield,0)
}
{
  const f=setup('reserve')
  f.p.hp=30;f.field();assert.equal(f.p.energy,12);assert.equal(f.p.hp,42)
  f.field();assert.equal(f.p.energy,0);assert.equal(f.p.hp,42)
  f.tick(8);f.field();assert.equal(f.p.energy,12);assert.equal(f.p.hp,42)
}
{
  const f=setup('rotation')
  f.hit();near(f.p.cd.punch,1.8);near(f.p.cd.kick,.8);near(f.p.cd.step,0)
  f.hit();near(f.p.cd.punch,1.8)
  f.tick(8);f.hit();near(f.p.cd.kick,0)
}
{
  const f=setup('low-charge')
  f.p.energy=24;f.hit();assert.equal(f.p.energy,33)
  f.p.energy=10;f.hit();assert.equal(f.p.energy,10)
  f.tick(6);f.hit();assert.equal(f.p.energy,19)
}
{
  const f=setup('finisher')
  f.a.hp=30;assert.equal(f.hit(f.a,100),100)
  f.a.hp=29;assert.equal(f.hit(f.a,100),125)
  assert.equal(f.hit(f.a,20),26)
}
{
  const f=setup('respite')
  f.p.hp=30;f.hurt(6);f.tick(2.9);assert.equal(f.p.hp,24)
  f.hurt(1);f.tick(2.9);assert.equal(f.p.hp,23)
  f.tick(.2);assert.equal(f.p.hp,43);assert.equal(f.p.shield,8)
  f.p.hp=26;f.p.shield=0;f.hurt(3);f.tick(5);assert.equal(f.p.hp,23,'one successful respite per player')
}
{
  const f=setup('kill-shield')
  f.kill();assert.equal(f.p.shield,8)
  f.kill();assert.equal(f.p.shield,8)
  f.tick(3);f.kill();assert.equal(f.p.shield,16)
  f.tick(3);f.kill();assert.equal(f.p.shield,20)
}
{
  const f=setup('scars')
  f.hurt(1);f.hurt(1);assert.equal(f.hit(),20)
  f.hurt(1);f.hurt(1);assert.equal(f.hit(),40);assert.equal(f.hit(),20)
}
{
  const f=setup('cd-pressure')
  assert.equal(f.hit(f.a,100),110)
  f.p.cd.kick=f.p.cd.step=0
  assert.equal(f.hit(f.a,100),100)
}
{
  // All cards held in stress harness: this exceeds the formal slots, so it
  // verifies resource/cooldown bounds even when every mechanism overlaps.
  const f=setup(...cards.map(c=>c.id.slice(7)))
  f.p.hp=90;f.p.energy=100
  for(let i=0;i<300;i++){
    f.tick(.2)
    const d=f.hit(f.a,100)
    assert(d<=200&&d>0&&Number.isFinite(d))
    if(i%8===0){f.field();f.p.hp=90;f.hurt(20);f.kill()}
    assert(f.p.energy>=0&&f.p.energy<=100)
    assert(f.p.hp>=0&&f.p.hp<=f.p.maxHp)
    assert(f.p.shield>=0&&f.p.shield<=25)
    assert(Object.values(f.p.cd).every(v=>v>=0))
  }
  // Removal has immediate effect, even when previously armed.
  f.held.clear()
  const before=JSON.stringify(f.p)
  assert.equal(f.hit(f.b),20)
  f.kill();f.tick(10)
  assert.equal(JSON.stringify(f.p),before)
}
{
  const f=setup('engine')
  for(let i=0;i<5;i++)f.hit()
  f.held.clear();f.exec.syncOwnership()
  f.held.add('common-engine');f.exec.syncOwnership()
  assert.equal(f.hit(),20,'replacement resets incomplete count')
}
{
  const f=setup('crisis-charge')
  f.p.hp=35;f.hurt(1)
  f.held.clear();f.exec.syncOwnership()
  f.held.add('common-crisis-charge');f.exec.syncOwnership()
  f.p.hp=35;f.hurt(1)
  assert.equal(f.p.energy,28,'replacement cannot reset one-per-attempt effect')
}
assert.deepEqual([...tested].sort(),Array.from(cards,c=>c.id).sort())
console.log('24 new common cards: exact mechanic-by-mechanic assertions, cooldown & stacking bounds passed')
