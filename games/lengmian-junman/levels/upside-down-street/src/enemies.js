const species=[
// name, health, height, attack reach, damage, windup, speed, recovery, blast damage, blast radius
  ['忧郁拳手',54,103,120,13,.24,176,.54],
  ['呕蛋炮手',43,97,760,8,.42,120,1.05],
  ['大力螂',132,154,192,13,.52,120,.86],
  ['纯爱雏鸡',78,122,520,10,.72,680,.65],
  ['赢叽副官',216,164,247,15,.35,176,.70],
  ['菜篮喽啰',58,108,108,9,.48,128,1.05],
  ['弹弓菜贩',46,100,760,8,.8,0,1.9],
  ['萝卜旗手',50,124,0,0,0,0,0],
  ['铁锅厨子',148,150,188,17,.86,84,1.5],
  ['笼车看守',228,168,236,16,.92,120,1.35],
  ['爆浆麻将莓',50,118,560,11,.48,148,1.05,20,180]
]
// The blueberry stays on the road for a fixed time after its health runs out, then bursts.
const berryType=10,berryDying=1.6,berryWarn=.4,berryRush=1.15,mahjongTiles=34
const enemyCritChance=.2,critBase={0:16,1:11,2:19,3:18,4:23,10:20},berrySickCrit=21
// Authored skill damage is independent of ordinary attacks; calibrate once.
const enemySkillDamage={slam:23,swordRain:25,berryPoison:15}
const henRainWind=.42,henRainRest=4.8,henRainRange=720,mahjongVolleyGap=.12
const henBloodRageDuration=5,henWitnessRange=720
function witnessLoveDefeat(chick){
  // A witnessed defeat means nearby and on the current screen, in either facing.
  // recordDefeat owns deduplication, including skill and delayed hex kills.
  if(chick.type!==3||chick.hp>0||chick.spawn>0||chick.x<cam||chick.x>cam+1280)return
  for(const e of enemies){
    if(e.type!==4||e.hp<=0||e.dying||e.spawn>0||e.x<cam||e.x>cam+1280||abs(e.x-chick.x)>henWitnessRange)continue
    e.bloodRage=henBloodRageDuration
    label(e.x,e.y-e.h-75,'血怒！','#ff4566',35)
    burst(e.x,e.y-e.h*.55,'#ff3454',90)
  }
}
function rollEnemyCrit(e){
  // One roll per attack, never per frame or target. Stink eggs keep poison-only hits.
  e.critical=!(e.type===1&&gunnerWeak(e))&&Math.random()<enemyCritChance
  return e.critical
}
function enemyPower(e){return e.critical?(e.type===berryType&&e.form?e.sickCrit:e.critPower):e.power}
function announceEnemyCrit(e){
  if(e.critical)label(e.x,e.y-e.h-55,e.type===berryType?'杠上开花':'暴击！','#ffb653',29)
}
// Authored forms are fixed per road; unspecified berries roll 50% poopy on entry.
// The poopy burst applies seven poison ticks instead.
const berryPoison=3.5,berryPoisonTicks=7,berryPoisonTick=.5,berrySlow=.8
// Restore the previously defined gunner rules (development commit 11e5310).
const weakRatio=.35,stinkDuration=4,stinkTick=.5,stinkDamage=2
const enemyTakeoff=.18,enemyLanding=.16,enemyJumpSpeed=940,enemyFlightRest=3.6
const roachSlamWind=.6,roachSlamLanding=.55,roachSlamJump=680,roachSlamRadius=110
function gunnerWeak(e){return e.type===1&&(e.weak||e.hp<=e.max*weakRatio)}

// A chapter spans every district before its boss. Always scale from the base stats.
const healthPercent=[100,120,145,175,210,250]
function enemyStats(type,chapter){
  const [name,base,h,reach,attack,wind,speed,rest,blast,radius]=species[type]
  const elite=[2,4,8,9].includes(type)
  // Standalone file:// card-draw playground also consumes this source without a level build.
  // It previews the uncalibrated authored values; compiled games always receive Difficulty.
  const rawHP=Math.round(base*healthPercent[chapter-1]/100),rawPower=attack?attack+chapter-1:0
  const hp=typeof Difficulty==='undefined'?rawHP:Difficulty.health(rawHP,elite)
  // Calibrate base and chapter bonus separately so rounding cannot tie ranks.
  const critical=critBase[type],scale=n=>typeof Difficulty==='undefined'?n:Difficulty.hit(n)
  const scaled=base=>scale(base)+scale(chapter-1)
  const power=critical?scaled(attack):scale(rawPower)
  const blastPower=blast&&scaled(blast)
  return {name,hp,max:hp,h,reach,power,wind,speed,rest,
    ...(critical&&{critPower:scaled(critical)}),
    ...(type===2&&{slamPower:scaled(enemySkillDamage.slam)}),
    ...(type===4&&{rainPower:scaled(enemySkillDamage.swordRain)}),
    ...(type===berryType&&{sickCrit:scaled(berrySickCrit),poisonPower:scaled(enemySkillDamage.berryPoison)}),...blast&&{blast:blastPower,radius}}
}
