// Runs inside a level. Shared settlement for arena, scrolling and turn-based adapters.
const fighter=Adventure.roster[run.hero]
const kit=fighter.skills
const Combat=(()=>{
  const actionSlots={jab:'jab',hit:'jab',punch:'punch',blast:'punch',thrust:'punch',
    kick:'kick',air:'kick',draw:'kick',fieldblast:'ultimate',step:'step',flash:'step',dragon:'ultimate',ultimate:'ultimate'}
  function skillSlot(type){
    return actionSlots[type]||null
  }
  function skillScale(p,slot){
    return slot&&p.skill?.[slot]?.damage||1
  }
  function player(){
    return {hp:run.hp,energy:debug?.energy||0,cd:{punch:0,kick:0,step:0},...Adventure.stats(run)}
  }
  // Round once, after skill bonuses, growth and boss defense. Products of
  // decimal multipliers can land a few floating-point steps below a half.
  function damage(base,attack,defense=0,skill=1){
    const value=base*attack*(1-defense)*skill
    const half=Math.floor(value)+.5
    return Math.round(Math.abs(value-half)<=4*Number.EPSILON*value?half:value)
  }
  function hit(p,action,target,ultimate){
    if(target.hp<=0||action.hit.has(target))return false
    action.hit.add(target)
    const hard=action.damage>=22
    const bonus=typeof Hex!=='undefined'?Hex.modifiers().energyOnHit:0
    if(!ultimate&&!action.noEnergy)p.energy=Math.min(100,p.energy+(hard?kit.heavyEnergy:5)+bonus)
    return true
  }
  function revive(p,kills){
    // The save only knows entry XP. Include this battle's kills in the live cap.
    Object.assign(p,Adventure.stats(run,kills))
    p.hp=p.maxHp
  }
  function reward(p,kills){
    const before=p.maxHp,beforeLevel=p.level
    Object.assign(p,Adventure.stats(run,kills))
    p.hp=Math.min(p.maxHp,p.hp+p.maxHp-before+kit.heal)
    if(p.level>beforeLevel&&(typeof practice==='undefined'||!practice)&&typeof Training!=='undefined')Training.request(p.level)
    return p.maxHp>before
  }
  // Refresh derived stats after a hex stack changed max hp (战意 / 花苞).
  function sync(p,kills){
    const before=p.maxHp
    Object.assign(p,Adventure.stats(run,kills))
    const gain=Math.max(0,p.maxHp-before)
    if(gain)p.hp=Math.min(p.maxHp,p.hp+gain)
    return gain
  }
  function ultimate(p){
    if(p.energy!==kit.ultimate.cost)return false
    if(!debug?.infinite)p.energy=0
    return true
  }
  function cooldown(p){
    const wait=(slot,base)=>Math.max(.3,base*p.cooldown-(p.skill?.[slot]?.cooldown||0))
    return {punch:wait('punch',kit.punch.cd),kick:wait('kick',kit.kick.cd),
      step:wait('step',kit.step.cd)}
  }
  function ultimateDuration(p,base){
    const bonus=typeof Hex!=='undefined'?Hex.fieldBonus():0
    return Math.max(0,base+(p.skill?.ultimate?.duration||0)+bonus)
  }
  function ultimateTurns(p,base){
    return base+Math.floor((p.skill?.ultimate?.level||0)/2)
  }
  return {player,damage,hit,revive,reward,sync,ultimate,cooldown,skillSlot,skillScale,ultimateDuration,ultimateTurns}
})()
