import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
import './revive.mjs'
const controller=['core/skills.js','characters/maigei/card-catalog.js','characters/maigei/cards.js'].map(f=>readFileSync(f,'utf8')).join('\n')

// Use the actual compiled controller without graphics or an enemy AI.
const skills=JSON.parse(readFileSync('characters/maigei/skills.json'))
const run={hero:'maigei',boons:['focus'],hp:70,xp:0}
const source=readFileSync('core/adventure.js','utf8').replace('/* roster */',JSON.stringify({maigei:{skills}}))
const combat=readFileSync('core/combat.js','utf8')
const {Skills,Combat,createBladeDeck}=runInNewContext([source,combat,controller,';({Skills,Combat,createBladeDeck})'].join('\n'),{run,debug:null})
function fight(){
  const player=Combat.player()
  const body={x:200,dir:1,z:0,vz:0,dx:0,immune:0,jumps:0,stun:0}
  const foes=[280,290].map(x=>({x,z:0,h:140,hp:800,max:800}))
  const events=[]
  const noop=()=>{}
  const deck=createBladeDeck(()=>true,noop,()=>s)
  const level={player,attack:damage=>({damage,hit:new Set()}),ultimate:()=>Combat.ultimate(player),
    hit(a,e,blocked){
      if(!Combat.hit(player,a,e,blocked))return false
      e.hp-=Combat.damage(a.damage,player.attack)
      return true
    }
  }
  const s=Skills.realtime({
    level,me:body,foes,axis:()=>0,held:()=>false,floor:514,width:1280,has:deck.has,
    lift:noop,stagger:noop,alive:()=>foes,colors:{},
    events:{pop:noop,burst:noop,sound:noop,ripple:noop,quake:noop,effect:kind=>events.push(kind)},
    hit(e,a){if(s.connect(a,e)&&a.type==='dragon')e.stun=skills.ultimate.stun}
  })
  function advance(n){for(let i=0;i<n;i++)s.tick(1/120)}
  return {player,body,foes,events,s,deck,advance}
}
{
  const {s,player,events,foes,advance}=fight()
  s.press('punch')
  assert.equal(player.cd.punch,2.8*.88)
  advance(75)
  assert.deepEqual(foes.map(e=>e.hp),[767,767])
  assert.equal(player.hp,78)
  assert.equal(events.filter(x=>x==='stab').length,4)
  s.press('kick')
  assert.equal(s.charge.follow,true)
  assert.equal(s.charge.time/s.charge.duration,.35)
  advance(130)
  s.press('step')
  assert.equal(s.move.power,1)
  assert.equal(s.move.base,51)
  advance(100)
  assert(s.chargedSword&&s.sword.ou)
  s.press('punch')
  assert.equal(s.move.follow,true)
}
{
  const {s,player,foes,advance}=fight()
  s.press('kick');s.release('kick')
  assert.equal(s.move.reach,145)
  assert.equal(s.move.base,22)
  advance(50)
  s.provoke(foes[1]);s.press('lasso')
  assert.equal(s.move.target,foes[1])
  assert.equal(s.move.attack.type,'lasso')
  assert.equal(player.cd.lasso,5)
  advance(122)
  assert.deepEqual(foes.map(e=>e.hp),[778,751])
  s.provoke(foes[0])
  assert.equal(s.anger,null)
  advance(480)
  assert.equal(s.anger,null)
  s.provoke(foes[0])
  foes.shift();s.tick(.01)
  assert.equal(s.anger,null)
}
{
  const {s,player,foes,advance}=fight()
  player.energy=99;s.press('field')
  assert.equal(s.move,null)
  player.energy=100;s.press('field')
  advance(85)
  assert.equal(foes[0].hp,800)
  advance(1)
  assert.equal(foes[0].hp,655)
  assert.equal(foes[0].stun,1.5)
  assert.equal(s.sword.boost,5)
  advance(32)
  s.press('jab');advance(1)
  assert.equal(foes[0].hp,641)
  assert.equal(player.energy,0)
  advance(570)
  assert.equal(s.sword.boost,0)
}
{
  const {deck,player,s,advance}=fight()
  deck.selectedCards.add('kHeal')
  player.energy=100;s.press('field');advance(86)
  assert.equal(player.hp,81,'甘霖命中两人回复 8 + 3')
}
{
  const {deck:s}=fight()
  s.toggleBook()
  const pool=new Set()
  for(let g=0;g<7;g++){
    for(let r=0;r<3;r++){
      for(let i=1;i<=5;i++){
        s.bookKey('Backspace');s.bookKey('Digit'+i)
        pool.add([...s.selectedCards][0])
      }
      s.bookKey('ArrowDown')
    }
    s.bookKey('ArrowRight')
  }
  assert.equal(pool.size,105)
  s.bookKey('Digit1');s.bookKey('Digit2')
  assert.equal(s.selectedCards.size,2)
  assert.equal(fight().deck.selectedCards.size,0)
  assert.deepEqual(run.boons,['focus'])
}
{
  const {s,deck,player,foes,advance}=fight()
  deck.selectedCards.add('uHeal')
  deck.selectedCards.add('iBrace')
  foes[0].hp=33
  s.press('punch');advance(75)
  assert.equal(player.hp,83)
  s.press('kick');s.interrupt()
  assert(s.charge?.braced)
  s.interrupt()
  assert.equal(s.charge,null)
}
console.log('Skill timing, links, counters, upgrades and 105 trial cards OK')
