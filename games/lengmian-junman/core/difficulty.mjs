// Static authoring budget. This factory is serialized into each level sandbox.
// It never reads run, player HP, card ownership, debug or random values.
export function createDifficulty(profile=null){
  const adjusted=profile?.adjust??{normalHp:1,eliteHp:1,damage:1}
  const round=(value,multiplier)=>value===0?0:Math.max(1,Math.round(value*multiplier))
  function health(base,elite=false){
    return round(base,elite?adjusted.eliteHp:adjusted.normalHp)
  }
  function hit(base){
    return round(base,adjusted.damage)
  }
  function bossHit(base){return round(base,adjusted.bossDamage??adjusted.damage)}
  function recovery(base,elite=false){return base*(elite?1:adjusted.normalRest??1)}
  function bars(base){
    if(!Array.isArray(base)||!base.length||!base.every(n=>Number.isSafeInteger(n)&&n>0))throw Error('Boss血条必须为正整数列表')
    const authored=profile?.encounter?.bossBars
    if(authored&&authored.length!==base.length)throw Error('难度配置的Boss阶段数与关卡不一致')
    return [...(authored??base)]
  }
  return Object.freeze({health,hit,bossHit,recovery,bars,coefficient:profile?.coefficient??null})
}

// The coefficient is a design target, not a measured probability of death.
// Normalize HP to reference ordinary-hit equivalents; exclude boons/Hex.
export function reference(entryXp){
  const level=1+Math.floor(entryXp/40)
  const attack=1+(level-1)*.04
  return {entryXp,level,hp:100+(level-1)*5,attack,hit:13.8*attack}
}
export function summarizeDifficulty(profile){
  const {coefficient,entryXp,encounter}=profile
  const d=createDifficulty(profile),ref=reference(entryXp)
  const group=(rows,elite)=>rows.reduce((a,[base,count])=>({
    hp:a.hp+d.health(base,elite)*count,count:a.count+count
  }),{hp:0,count:0})
  const regular=group(encounter.normal,false),elite=group(encounter.elite,true)
  const boss=encounter.bossBars.reduce((a,b)=>a+b,0)
  const genericMaxHit=d.hit(encounter.maxHit)
  // Older v1 budgets declare a combined maximum. Avoid pretending it is a measured split.
  const normalMaxHit=encounter.bossMaxHit===undefined?null:genericMaxHit
  const bossMaxHit=encounter.bossMaxHit===undefined?null:d.bossHit(encounter.bossMaxHit)
  const fixedMaxHit=encounter.fixedMaxHit??null
  const maxHit=Math.max(genericMaxHit,bossMaxHit??0,fixedMaxHit??0)
  // Flag/stacked attacks are explicit mechanics; do not rescale individual hits twice.
  const peakHit=Math.round(maxHit*encounter.peakMultiplier)
  const expected={
    normalMean:[3*coefficient,7*coefficient],
    eliteMean:[9*coefficient,20*coefficient],
    boss:[45*coefficient,85*coefficient],
    regularHitCap:.25,peakHitCap:.35
  }
  const actual={
    normalMean:regular.count?regular.hp/regular.count/ref.hit:0,
    eliteMean:elite.count?elite.hp/elite.count/ref.hit:0,
    boss:boss/ref.hit,hitRatio:maxHit/ref.hp,peakRatio:peakHit/ref.hp
  }
  const outside=[]
  for(const [key,count] of [['normalMean',regular.count],['eliteMean',elite.count],['boss',boss]]){
    if(count&&(actual[key]<expected[key][0]||actual[key]>expected[key][1]))outside.push(key)
  }
  // Single-hit cap is a safety limit, while health workload bands are design guidance.
  if(actual.hitRatio>expected.regularHitCap)outside.push('regularHitCap')
  if(actual.peakRatio>expected.peakHitCap)outside.push('peakHitCap')
  return {coefficient,reference:ref,regular,elite,boss,maxHit,peakHit,normalMaxHit,bossMaxHit,fixedMaxHit,
    expected,actual,outside,peakEnemies:encounter.peakEnemies,mechanics:encounter.mechanics}
}


// A transparent design-budget index relative to the fixed calibrated first stage.
// This is not used in combat nor a statistical fit to observed win rates.
export function budgetIndex(budget){
  const workload=(budget.regular.hp+budget.elite.hp)/budget.reference.hit
  const boss=budget.actual.boss
  const pressure=budget.actual.hitRatio
  const ratios={mob:workload/(837/13.8),boss:boss/(880/13.8),hit:pressure/.19}
  const index=ratios.mob**.35*ratios.boss**.45*ratios.hit**.20
  return {index,ratios,delta:index-budget.coefficient}
}
