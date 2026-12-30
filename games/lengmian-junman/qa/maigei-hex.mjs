import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'

// Exact core/controller, no renderer or enemy AI. Every individual official
// card must change a live combat outcome in a deterministic context, compared
// with the same no-card context. Trial loadout is tested separately.
const read=f=>readFileSync(f,'utf8')
const kit=JSON.parse(read('characters/maigei/skills.json'))
const source=[
  read('characters/maigei/card-catalog.js'),read('core/hex-common-expansion.js'),read('core/hex-cold-expansion.js'),read('core/hex-universal-a.js'),read('core/hex-universal-b.js'),read('core/hex-universal-c.js'),read('core/hex.js'),'const Hex=createHex()',
  read('core/adventure.js').replace('/* roster */',JSON.stringify({maigei:{skills:kit}})),
  read('core/combat.js'),read('core/skills.js'),read('characters/maigei/cards.js'),
  '({Hex,Adventure,Combat,Skills,createBladeDeck,createMaigeiCardGroups})'
].join('\n')
const run={hero:'maigei',boons:[],hp:50,xp:0}
const window={}
const {Hex:H,Adventure:A,Combat:C,Skills:S,createBladeDeck,createMaigeiCardGroups}=runInNewContext(source,{
  run,debug:null,window,parent:window,addEventListener(){}
})
const plain=x=>JSON.parse(JSON.stringify(x))
const groups=Object.entries(createMaigeiCardGroups())
const ids=groups.flatMap(([,rows])=>rows.map(r=>r[0]))
assert.equal(ids.length,105)
assert.equal(new Set(ids).size,105)
assert.equal(H.cards.length,389)
assert.equal(H.poolFor('maigei').length,90)
assert.equal(H.poolFor('lengmian-junman').length,90)
assert.equal(H.cards.filter(c=>c.owner==='maigei'&&!c.legacy).length,45)
assert.deepEqual([0,1,2].map(tier=>H.cards.filter(c=>c.owner==='maigei'&&!c.legacy&&c.tier===tier).length),[20,15,10])
for(const [kind,rows] of groups){
  assert.equal(rows.length,15)
  for(const [index,[id,,name,effect]] of rows.entries()){
    const card=H.card('maigei-'+id)
    assert.deepEqual(plain([card.owner,card.tier,card.unlock,card.kind,card.name,card.effect]),
      ['maigei',Math.floor(index/5),1,kind,name,effect])
    assert.equal(H.poolFor('maigei',null,1).some(c=>c.id===card.id),!card.legacy)
    assert(!H.poolFor('lengmian-junman').some(c=>c.id===card.id))
    assert(!H.poolFor('qiao-bu-re').some(c=>c.id===card.id))
    assert(!H.poolFor('xiao-cheng-xu').some(c=>c.id===card.id))
    if(card.legacy)continue
    // Force only this card's tier plus two peers to verify actual draw/pick
    // and continue-save validation for all 45 active official ids.
    const peers=H.poolFor('maigei').filter(c=>c.tier===card.tier&&c.id!==card.id).slice(0,2)
    const allowed=[card.id,...peers.map(c=>c.id)]
    const ban=H.poolFor('maigei').filter(c=>!allowed.includes(c.id)).map(c=>c.id)
    const offer=A.offerHex(A.begin('maigei','street'),1,()=>.1,ban)
    assert(offer.hex.pending.offer.includes(card.id),id)
    const picked=A.pickHex(offer,card.id)
    assert(plain(picked.hex.active).includes(card.id))
    const kept=A.keepHex({...picked,pending:true},card.id,[{id:'street'},{id:'next'}])
    assert.deepEqual(plain(kept.hex.kept),[card.id])
    assert(A.valid(kept,[{id:'street'},{id:'next'}]))
  }
}

// Restore all classic cards with stable IDs and current values, including exact
// combinations with the new universal cards. The heat scene still bans
// speed-fruit (sugar) at draw time, but the ID is always loadable.
const classic={
  meat:['maxHp',20],fist:['directDamage',1],skin:['damageTaken',.90],
  shoes:['moveSpeed',1.15],battery:['energyOnHit',1],fruit:['fruitHeal',10],
  delivery:['pickup',2],sugar:['speedFruit',4],ranged:['rangedDamageTaken',.75],
  melee:['meleeDamageTaken',.85],buffet:['maxHp',35],saver:['cooldown',.82],
  'heavy-fist':['directDamage',1.18],reckless:['directDamage',1.35]
}
for(const [id,[key,value]] of Object.entries(classic)){
  H.attach({...H.begin(),active:[id]})
  assert(Math.abs(H.modifiers()[key]-value)<1e-10,id)
  assert.equal(H.poolFor('maigei').some(c=>c.id===id),!H.card(id).legacy)
  assert.equal(H.poolFor('lengmian-junman').some(c=>c.id===id),!H.card(id).legacy)
}
H.attach({...H.begin(),active:['gongji','heavy-fist','reckless','fist']})
assert(Math.abs(H.modifiers().directDamage-1.63)<1e-10)
assert.equal(H.damage({},100,{type:'jab'}),115)
assert.equal(H.damage({},100,{type:'thrust'}),100)
assert.equal(H.taken(100),120)
H.attach({...H.begin(),active:['skin','ranged','melee','tiegu']})
assert.equal(H.taken(100,'ranged'),68)
assert.equal(H.taken(100,'melee'),77)
H.attach({...H.begin(),active:['zhuanzhu','saver','tipo','meat'],kept:['buffet']})
assert(Math.abs(H.modifiers().cooldown-.88*.82)<1e-10)
assert.equal(H.modifiers().maxHp,80)
assert.equal(H.card('meat').heal,20)
assert.equal(H.card('buffet').heal,35)
H.attach(H.begin())

const noop=()=>{}
function fight(card,options={}){
  H.attach({...H.begin(),active:card?['maigei-'+card]:[]})
  const player=C.player()
  const me={x:400,z:options.air?65:0,dir:1,vz:0,dx:0,immune:0,jumps:0,stun:0}
  let axis=options.axis??1
  const foes=(options.targets??[70,85]).map((d,i)=>({x:me.x+d,z:0,h:140,
    max:1000,hp:options.hp??1000,elite:true,id:i}))
  player.cd.step=options.cdStep??1
  player.energy=100
  const captures=[]
  const level={player,attack:(damage,skill)=>({damage,skill,hit:new Set()}),
    ultimate:()=>C.ultimate(player),
    hit(a,e,blocked){
      if(!C.hit(player,a,e,blocked))return false
      let amount=C.damage(a.damage,player.attack,0,C.skillScale(player,a.skill))
      amount=H.damage(player,amount,{type:a.type,target:e,inField:blocked,heavy:a.heavy,last:a.last})
      e.hp=Math.max(0,e.hp-amount)
      H.hit(player,{type:a.type,target:e,inField:blocked,heavy:a.heavy,amount,last:a.last})
      return true
    }}
  const s=S.realtime({level,me,foes,axis:()=>axis,held:()=>false,has:options.trialHas,floor:514,width:1280,
    boss:options.boss?foes[0]:undefined,killConfirmed:options.killConfirmed,deferKill:options.deferKill,
    lift:noop,stagger:noop,alive:()=>foes.filter(e=>e.hp>0),colors:{},
    events:{pop:noop,burst:noop,sound:noop,ripple:noop,quake:noop,effect:noop},
    hit(e,a){s.connect(a,e)}
  })
  function snap(){
    const m=s.move,c=s.charge
    captures.push({
      body:[me.x,me.z,me.immune,me.dir],
      p:[player.hp,player.energy,player.cd.punch,player.cd.kick,player.cd.step],
      foes:foes.map(e=>e.hp),charged:s.chargedSword,steps:s.steps,combo:s.combo,chain:s.chain,
      timings:Object.values(s.sword),
      move:m&&[m.type,m.life,m.reach,m.base,m.speed,m.count,m.spacing,m.index,m.power,m.follow,m.wind,m.travel,m.range,m.distance,m.rear,m.attack?.hit.size,m.attack?.damage],
      charge:c&&[c.time,c.duration,c.follow,c.braced],defend:s.defend(100)
    })
  }
  function press(key){s.press(key);snap()}
  function go(t){for(let i=0;i<Math.round(t*120);i++)s.tick(1/120);snap()}
  function release(){s.release('kick');snap()}
  function prime(){s.chargedSword=true;snap()}
  function reposition(){me.x=400;me.dir=1;axis=1}
  return {s,player,me,foes,press,go,release,prime,reposition,snap,captures}
}
const scenario=[
  ['wave',{},f=>{f.s.startWave();f.snap();f.go(.2)}],
  ['walk charged',{},f=>{f.prime();f.go(.2)}],
  ['jab triple',{cdStep:3},f=>{f.prime();for(let i=0;i<3;i++){f.press('jab');f.go(.37)};f.press('kick')}],
  ['jab low target',{hp:44,targets:[70,80,-100]},f=>{for(let i=0;i<3;i++){f.press('jab');f.go(.37)}}],
  ['jab air',{air:true,targets:[95,-100]},f=>{f.prime();for(let i=0;i<3;i++){f.press('jab');f.go(.37)}}],
  ['jab far',{targets:[164,197,-100]},f=>{for(let i=0;i<3;i++){f.press('jab');f.go(.37)}}],
  ['thrust near',{},f=>{f.prime();f.player.cd.kick=1;f.press('punch');f.go(.18);f.go(.65);f.press('kick');f.go(1.2);f.release();f.go(.4)}],
  ['thrust far',{targets:[150,210,-60]},f=>{f.prime();f.press('punch');f.go(.9)}],
  ['thrust link',{},f=>{f.press('punch');f.go(.8);f.press('kick');f.go(.4);f.release();f.go(.4)}],
  ['thrust kill',{hp:33,targets:[65,75]},f=>{f.press('punch');f.go(.9)}],
  ['draw full',{targets:[95,180,-160]},f=>{f.prime();f.press('kick');f.go(1.2);f.release();f.go(.4);f.press('field');f.go(1)}],
  ['draw quick low',{hp:60,targets:[90,180,-130]},f=>{f.press('kick');f.go(.1);f.release();f.go(.4)}],
  ['draw brace',{},f=>{f.press('kick');f.s.interrupt();f.snap();f.s.interrupt();f.snap()}],
  ['draw miss',{targets:[480]},f=>{f.press('kick');f.release();f.go(.4)}],
  ['flash follow',{targets:[110,150]},f=>{f.player.cd.punch=2;f.press('step');f.go(.04);f.go(.42);f.player.cd.punch=0;f.press('punch');f.go(.9)}],
  ['flash two kill',{hp:16,targets:[45,70,210]},f=>{f.player.cd.punch=2;f.press('step');f.go(.04);f.go(.42);f.reposition();f.press('step');f.go(.4)}],
  ['flash two',{targets:[75,100,230]},f=>{f.press('step');f.go(.47);f.reposition();f.press('step');f.go(.4);f.press('jab');f.go(.4)}],
  ['draw flash',{},f=>{f.press('kick');f.go(1.2);f.press('step');f.go(.44)}],
  ['flash then jab',{},f=>{f.press('step');f.go(.46);f.press('jab');f.go(.4)}],
  ['dragon near',{targets:[70,200,290,-100]},f=>{f.prime();f.player.cd.punch=2;f.player.cd.kick=2;f.press('field');f.go(1);f.press('jab');f.go(.4)}],
  ['dragon far',{targets:[400,430]},f=>{f.press('field');f.go(1);f.press('punch');f.go(.8);f.press('kick');f.go(.4)}],
  ['dragon draw',{targets:[200,250]},f=>{f.press('field');f.go(1);f.press('kick');f.go(1.2);f.release();f.go(.4)}]
]
function runScenario(card,[,opts,perform]){
  const f=fight(card,opts)
  perform(f)
  return JSON.stringify(f.captures)
}
const baseline=scenario.map(s=>runScenario(null,s))
// Deferred boss kills keep legal on-hit effects while holding back all three
// skill-specific kill bonuses. Calling the eventual reward twice is harmless.
for(const card of ['jKill','uHeal','oKill']){
  let reward
  const f=fight(card,{boss:true,targets:[70],axis:0,killConfirmed:()=>false,
    deferKill:(target,fn)=>{assert.equal(target,f.foes[0]);reward=fn}})
  if(card==='jKill'){
    for(let i=0;i<2;i++){f.press('jab');f.go(.37);f.reposition()}
    f.press('jab')
  }else f.press(card==='uHeal'?'punch':'step')
  const move=f.s.move
  f.foes[0].hp=1
  if(card==='uHeal'){
    move.index=move.count-1
    f.go(.5) // The real last-thrust handler creates its own attack object.
  }else f.s.connect(move,f.foes[0])
  assert.equal(typeof reward,'function',card+' queues a kill reward')
  const hp=f.player.hp,cd=f.player.cd.step
  reward()
  assert.equal(f.player.hp,hp+(card==='jKill'?3:card==='uHeal'?2:0),card+' pays only the kill bonus')
  assert.equal(f.player.cd.step,card==='oKill'?Math.max(0,cd-1):cd,card+' cooldown reward')
  const paid=[f.player.hp,f.player.cd.step]
  reward()
  assert.deepEqual([f.player.hp,f.player.cd.step],paid,card+' reward is idempotent')
}
const coverage={}
for(const id of ids)coverage[id]=scenario.flatMap((s,i)=>runScenario(id,s)!==baseline[i]?[s[0]]:[])
const missing=ids.filter(id=>!coverage[id].length)
if(missing.length)console.log('Missing isolated combat contexts:',missing)
assert.equal(missing.length,0,'每张正式技能卡都需要实际效果证据：'+missing.join(','))
// Same card in the official pool and trial deck is a Boolean OR, not a
// multiplier. The core sees a live picked card without recreating its runtime.
const live=fight(null)
H.attach({...H.begin(),active:['maigei-longJ']})
live.press('jab')
assert.equal(live.s.move.reach,169)
const deck=createBladeDeck(()=>false,noop,()=>live.s)
deck.toggleBook()
assert.equal(deck.book,false)
assert.equal(deck.has('longJ'),true)
deck.selectedCards.add('longJ')
assert.equal(deck.has('longJ'),true)
let trial
const both=fight(null,{trialHas:id=>trial?.has(id)})
H.attach({...H.begin(),active:['maigei-longJ']})
trial=createBladeDeck(()=>true,noop,()=>both.s)
trial.selectedCards.add('longJ')
assert(trial.has('longJ'))
both.press('jab')
assert.equal(both.s.move.reach,169)
console.log('105/105 麦给卡定义执行覆盖、45 张正式池抽卡/选择/保留及旧卡兼容通过')
