const species=[
// name, health, height, attack reach, damage, windup, speed, recovery, blast damage, blast radius
  ['忧郁拳手',54,103,101,9,.5,116,1.1],
  ['墨炮手',43,97,760,8,.83,0,2],
  ['重锤精英',132,154,192,18,.9,88,1.55],
  ['摇旗手',48,122,0,0,0,0,0],
  ['怪物队长',216,164,247,16,.67,134,1.27],
  ['菜篮喽啰',58,108,108,9,.48,128,1.05],
  ['弹弓菜贩',46,100,760,8,.8,0,1.9],
  ['萝卜旗手',50,124,0,0,0,0,0],
  ['铁锅厨子',148,150,188,17,.86,84,1.5],
  ['笼车看守',228,168,236,16,.92,120,1.35],
  ['蓝莓爆浆麻将怪',50,118,560,8,.8,90,1.8,14,120]
]
// The blueberry stays on the road for a fixed time after its health runs out, then bursts.
const berryType=10,berryDying=3,berryWarn=.6,berryRush=1.4,mahjongTiles=34
// Half the berries are the poopy form. Its burst applies seven poison ticks instead.
const berryPoison=3.5,berryPoisonTicks=7,berryPoisonTick=.5,berryPoisonDamage=2,berrySlow=.8

// A chapter spans every district before its boss. Always scale from the base stats.
const healthPercent=[100,120,145,175,210,250]
function enemyStats(type,chapter){
  const [name,base,h,reach,attack,wind,speed,rest,blast,radius]=species[type]
  const elite=[2,4,8,9].includes(type)
  // Standalone file:// card-draw playground also consumes this source without a level build.
  // It previews the uncalibrated authored values; compiled games always receive Difficulty.
  const rawHP=Math.round(base*healthPercent[chapter-1]/100),rawPower=attack?attack+chapter-1:0
  const hp=typeof Difficulty==='undefined'?rawHP:Difficulty.health(rawHP,elite)
  const power=typeof Difficulty==='undefined'?rawPower:Difficulty.hit(rawPower)
  const blastPower=blast&&(typeof Difficulty==='undefined'?blast+chapter-1:Difficulty.hit(blast+chapter-1))
  return {name,hp,max:hp,h,reach,power,wind,speed,rest,...blast&&{blast:blastPower,radius}}
}
