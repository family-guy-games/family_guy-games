import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pack} from '../platform/levels.mjs'
import {runInNewContext} from 'node:vm'
import {createDifficulty,reference,summarizeDifficulty,budgetIndex} from '../core/difficulty.mjs'
import {checkDifficulty,checkReleaseDifficulty,difficultySource} from '../platform/difficulty.mjs'
const read=p=>readFileSync(p,'utf8')
const identity=createDifficulty()
assert.equal(identity.health(99,true),99)
assert.equal(identity.hit(0),0)
assert.equal(identity.hit(9),9)
assert.equal(identity.bossHit(9),9)
assert.equal(createDifficulty({...identity,adjust:{normalHp:1,eliteHp:1,damage:1.2}}).bossHit(10),12)
assert.deepEqual(identity.bars([520,520]),[520,520])
assert.deepEqual(reference(0),{entryXp:0,level:1,hp:100,attack:1,hit:13.8})
assert.equal(reference(310).level,8)
const expected={
 'upside-down-street':[1,0,883,330,880,24],
 'carrot-rescue':[1.15,130,306,543,1170,21],
 'next-stop':[1.30,200,648,720,2240,18],
 'gold-coast':[1.50,310,825,493,2772,26],
 'mushroom-street':[1.75,460,2987,1220,2020,26]
}
const profile=id=>JSON.parse(read('levels/'+id+'/level.json')).difficulty
for(const [id,want] of Object.entries(expected)){
 const p=profile(id),b=checkDifficulty(p,id)
 assert.deepEqual([p.coefficient,p.entryXp,b.regular.hp,b.elite.hp,b.boss,b.maxHit],want)
 assert(b.actual.hitRatio<=.25&&b.actual.peakRatio<=.35)
 const source=difficultySource(p,id)
 assert.deepEqual(JSON.parse(runInNewContext(source+'JSON.stringify(Difficulty.bars([1,1]))')),p.encounter.bossBars)
 // Verify isolation: same authored stats for different run/card/player data.
 const result=runInNewContext(source+'Difficulty.health(99,true)+":"+Difficulty.hit(14)',{run:{xp:9999,hp:1},Hex:{modifiers(){throw Error('difficulty must not read cards')}}})
 assert.equal(result,createDifficulty(p).health(99,true)+':'+createDifficulty(p).hit(14))
}
const streetBudget=checkDifficulty(profile('upside-down-street'))
assert.deepEqual([streetBudget.normalMaxHit,streetBudget.bossMaxHit,streetBudget.maxHit,streetBudget.peakHit],[20,24,24,30])
assert.equal(streetBudget.peakHit,Math.round(streetBudget.normalMaxHit*1.5),'only mobs receive flag damage buff')
const p=profile('carrot-rescue')
assert.throws(()=>checkDifficulty({...p,coefficient:0}),/coefficient/)
assert.throws(()=>checkDifficulty({...p,adjust:{...p.adjust,damage:4}}),/倍率/)
assert.throws(()=>checkDifficulty({...p,encounter:{...p.encounter,bossBars:[0,2]}}),/bossBars/)
assert.throws(()=>checkDifficulty({...p,encounter:{...p.encounter,maxHit:50}}),/伤害超过/)
assert.throws(()=>checkDifficulty({...p,encounter:{...p.encounter,elite:[[1,2]]}}),/超出 eliteMean/)
assert.throws(()=>createDifficulty(p).bars([1]),/阶段数/)
assert.equal(checkDifficulty(undefined),null)
assert.throws(()=>checkReleaseDifficulty({published:true},'levels/new-level'),/正式发布关卡必须声明/)
assert.equal(checkReleaseDifficulty({published:false},'levels/legacy-preview'),null)
assert.equal(checkReleaseDifficulty({published:true,difficulty:p},'levels/new-level').coefficient,1.15)
const safe=difficultySource({...p,encounter:{...p.encounter,mechanics:['</script>']}})
assert(!/<\/script/i.test(safe),'script end marker is escaped in embedded JSON')
assert.equal(runInNewContext(safe+'Difficulty.hit(10)'),12)
// Test the actual catalog pack admission used by formal build, not only its validator.
const temp=mkdtempSync(join(tmpdir(),'difficulty-release-'))
try{
 const meta={title:'Release admission fixture',order:10,characters:['lengmian-junman'],maxKills:1,published:true}
 const writeMeta=m=>writeFileSync(join(temp,'level.json'),JSON.stringify(m))
 writeFileSync(join(temp,'game.js'),'const releaseAdmissionFixture=true;')
 writeMeta(meta)
 assert.equal(pack('difficulty-admission',temp).published,true,'legacy mixed preview uses identity')
 assert.throws(()=>pack('difficulty-admission',temp,{release:true}),/正式发布关卡必须声明/)
 writeMeta({...meta,published:false})
 assert.equal(pack('difficulty-admission',temp,{release:true}).published,false)
 writeMeta({...meta,difficulty:p})
 assert.equal(pack('difficulty-admission',temp,{release:true}).published,true)
}finally{rmSync(temp,{recursive:true,force:true})}
const d=createDifficulty(p);assert.equal(d.health(70),84);assert.equal(d.hit(10),12)
assert.equal(d.hit(1),1);assert.equal(d.hit(0),0)
assert.equal(summarizeDifficulty(profile('gold-coast')).boss,2772)
assert(Math.abs(budgetIndex(summarizeDifficulty(profile('upside-down-street'))).index-1.193)<.01,'explicit 20-monster encounter budget')
assert.equal(identity.recovery(1.2),1.2)
assert.equal(createDifficulty(profile('gold-coast')).recovery(1.2),1.2)
assert.equal(createDifficulty(profile('gold-coast')).recovery(1.2,true),1.2)
assert.throws(()=>checkDifficulty({...p,adjust:{...p.adjust,normalRest:.3}}),/收招/)
// Source-authored fixed encounter rows must agree with the declared budget.
// Read only literal arrays/objects, not executable game code.
const literal=(src,name,end,ctx={})=>{
 const start=src.indexOf('const '+name+'=')
 const tail=src.indexOf(end,start)
 assert(start>=0&&tail>start,name+' declaration')
 return JSON.parse(JSON.stringify(runInNewContext('('+src.slice(start+('const '+name+'=').length,tail+end.length)+')',ctx)))
}
const counts=rows=>Object.fromEntries([...new Set(rows)].sort((a,b)=>a-b).map(hp=>[hp,rows.filter(n=>n===hp).length]))
const checkRows=(id,groups)=>{
 const p=profile(id)
 for(const key of ['normal','elite'])assert.deepEqual(counts(groups[key]),Object.fromEntries(p.encounter[key]),id+' '+key+' source budget')
}
const side=(id,source,roads,chapter)=>{
 const species=literal(source,'species','\n]')
 const groups={normal:[],elite:[]}
 for(const [type] of roads.flatMap(r=>r[4]))groups[[2,4,8,9].includes(type)?'elite':'normal'].push(Math.round(species[type][1]*chapter))
 checkRows(id,groups)
}
const first='levels/upside-down-street/src/'
const streetRoads=literal(read(first+'battle.js'),'roads','\n]',{berryType:10})
side('upside-down-street',read(first+'enemies.js'),streetRoads,1)
assert.equal(streetRoads.flatMap(r=>r[4]).length+1,JSON.parse(read('levels/upside-down-street/level.json')).maxKills,'mob count plus final boss kill matches host cap')
assert.equal(Math.max(...streetRoads.map(r=>r[4].length)),profile('upside-down-street').encounter.peakEnemies,'authored peak matches difficulty budget')
const carrot=read('levels/carrot-rescue/game.js')
side('carrot-rescue',carrot,literal(carrot,'farm','\n]'),1.2)
const heat=read('levels/next-stop/game.js')
const food=literal(heat,'food','\n}',{tea:{},gold:'',mint:'',pink:''})
const heatRows={normal:[],elite:[]}
for(const [kind] of literal(heat,'waves','\n]').flatMap(w=>w.group))heatRows[food[kind].elite?'elite':'normal'].push(food[kind].hp)
checkRows('next-stop',heatRows)
const gold=read('levels/gold-coast/game.js'),stats=literal(gold,'stats','\n]'),goldRows={normal:[],elite:[]}
literal(gold,'roads','\n]').forEach((r,n)=>r[4].forEach(([type])=>goldRows[type===2||n===2&&type===0?'elite':'normal'].push(stats[type].hp)))
checkRows('gold-coast',goldRows)
const gp=profile('gold-coast'),gd=createDifficulty(gp),gb=checkDifficulty(gp)
assert.equal(gd.hit(12),15);assert.equal(gd.bossHit(17),26);assert.equal(gd.bossHit(13),20)
assert.deepEqual([gb.normalMaxHit,gb.bossMaxHit,gb.fixedMaxHit,gb.maxHit],[15,26,12,26])
assert.equal(Math.max(...stats.map(s=>s.power)),gp.encounter.maxHit)
assert.equal(Math.max(...[...gold.matchAll(/bossPower\((\d+)\)/g)].map(m=>Number(m[1]))),gp.encounter.bossMaxHit)
assert.equal(Math.max(...[...gold.matchAll(/damage\((\d+),/g)].map(m=>Number(m[1]))),gp.encounter.fixedMaxHit)
assert.equal(Math.max(...literal(gold,'roads','\n]').map(r=>r[4].length)),gp.encounter.peakEnemies)
assert.throws(()=>checkDifficulty({...gp,adjust:{...gp.adjust,bossDamage:2.5}}),/伤害超过/)
assert.throws(()=>checkDifficulty({...gp,encounter:{...gp.encounter,bossMaxHit:undefined}}),/bossMaxHit/)
assert.throws(()=>checkDifficulty({...gp,encounter:{...gp.encounter,fixedMaxHit:99}}),/伤害超过/)


const fungus=read('levels/mushroom-street/game.js')
const fungusTypes=JSON.parse(JSON.stringify(runInNewContext(fungus.slice(fungus.indexOf('const TYPES=')+'const TYPES='.length,fungus.indexOf('\n})',fungus.indexOf('const TYPES='))+3))))
const fungusRows={normal:[],elite:[]}
let fungusPeak=0
for(const wave of literal(fungus,'waves','\n]')){
 let total=0
 for(const group of wave.groups)for(const [kind] of group.members){
   const row=fungusTypes[kind];fungusRows[row.elite?'elite':'normal'].push(row.hp);total++
   if(kind==='enoki'){for(let i=0;i<3;i++)fungusRows.normal.push(fungusTypes.sprout.hp);total+=2}
 }
 fungusPeak=Math.max(fungusPeak,total)
}
checkRows('mushroom-street',fungusRows)
const mp=profile('mushroom-street')
assert.equal(fungusPeak,mp.encounter.peakEnemies)
assert.equal(Math.max(...Object.values(fungusTypes).map(e=>e.damage)),mp.encounter.maxHit)
assert.deepEqual(mp.encounter.bossBars,[760,1260])
assert.equal(mp.encounter.bossMaxHit,Math.round(20*1.28))
assert.equal(checkDifficulty(mp).peakHit,48)
console.log('Static difficulty profile budgets, safety caps, validation, rounding and legacy identity OK')
