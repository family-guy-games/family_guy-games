import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

// Execute the shared player source, including its real revive entry point.
// Level hooks may replace the hero object and rewind the encounter's kills.
const source=['../core/junman-impact.js','../engines/side-scroller/player.js'].map(file=>readFileSync(new URL(file,import.meta.url),'utf8')).join('\n')
for(const role of ['lengmian-junman','maigei'])for(const outcome of ['absent','declined','restarted']){
  const original={hp:0,maxHp:105,x:870,stun:.3,knock:420,vy:-230,inv:0}
  const replacement={hp:100,maxHp:100,x:200,stun:.5,knock:99,vy:50,inv:0}
  const calls=[]
  const enemy={hp:10,junmanAir:'slam',junmanSlamDamage:14}
  const held=new Set(['attack','right'])
  const state={
    hero:original,kills:5,mode:'lost',cooldown:null,side:{},run:{hero:role},field:6,boss:null,enemies:[enemy],
    clearInput(){held.clear();calls.push('input')},
    Combat:{
      revive(hero,kills){
        calls.push('fallback')
        assert.equal(hero,original)
        assert.equal(kills,5)
        hero.hp=hero.maxHp
      },
      cooldown(hero){assert.equal(hero,state.hero);return {punch:2.8}},
    },
    syncSound(){assert.equal(state.mode,'play');calls.push('sound')},
    frame(){assert.equal(state.hero.hp,state.hero.maxHp);calls.push('frame')},
  }
  if(outcome!=='absent')state.side.revive=()=>{
    calls.push('hook')
    assert.equal(held.size,0,'clear held attacks before restarting the encounter')
    assert.equal(state.mode,'lost')
    if(outcome==='declined')return false
    state.hero=replacement
    state.kills=4
    return true
  }
  runInNewContext(source+'\nrevive()',state)
  const restarted=outcome==='restarted'
  assert.equal(state.hero,restarted?replacement:original)
  assert.equal(state.hero.x,restarted?200:870,'fallback revives in place')
  assert.equal(state.kills,restarted?4:5,'preserve the level checkpoint after restart')
  assert.equal(state.hero.hp,state.hero.maxHp)
  assert.deepEqual([state.hero.stun,state.hero.knock,state.hero.vy,state.hero.inv],[0,0,0,2])
  assert.deepEqual(state.cooldown,{punch:2.8})
  assert.equal(held.size,0)
  assert.equal(!!enemy.junmanSlamDamage,role!=='lengmian-junman','only Cold clears pending slam when reviving')
  assert.equal(state.field,role==='lengmian-junman'?0:6,'only Cold cancels paid K window on revive')
  assert.deepEqual(calls,[
    'input',...(outcome==='absent'?[]:['hook']),...(restarted?[]:['fallback']),'sound','frame',
  ],'one revive path, followed by shared input/render recovery')
}
console.log('Shared revive: default, declined and encounter restart OK')
