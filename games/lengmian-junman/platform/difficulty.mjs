import {readFileSync,readdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createDifficulty,summarizeDifficulty,budgetIndex} from '../core/difficulty.mjs'

const positive=n=>Number.isSafeInteger(n)&&n>0
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0
const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x)
export function checkDifficulty(profile,dir='level'){
  // Older branches and mixed previews predate this optional authoring contract.
  // Missing configuration is deliberately identity; never change legacy stats by stealth.
  if(profile===undefined)return null
  const fail=msg=>{throw Error(dir+'/level.json difficulty: '+msg)}
  if(!record(profile)||profile.version!==1)fail('需要 version:1')
  const {coefficient,entryXp,adjust,encounter,exceptions={}}=profile
  if(!Number.isFinite(coefficient)||coefficient<.75||coefficient>5||!nonnegative(entryXp)||entryXp>1000000)
    fail('coefficient 须为 .75–5，entryXp 为非负整数（标准入关经验）')
  if(!record(adjust)||!['normalHp','eliteHp','damage'].every(k=>
    Number.isFinite(adjust[k])&&adjust[k]>=.5&&adjust[k]<=3))fail('三项独立倍率须为 .5–3')
  if(adjust.bossDamage!==undefined&&(!Number.isFinite(adjust.bossDamage)||adjust.bossDamage<.5||adjust.bossDamage>3))fail('独立Boss伤害倍率须为 .5–3')
  if(adjust.normalRest!==undefined&&(!Number.isFinite(adjust.normalRest)||adjust.normalRest<.8||adjust.normalRest>1.5))fail('普通怪收招恢复倍率须为 .8–1.5')
  if(!record(encounter))fail('缺少 encounter 预算')
  for(const name of ['normal','elite']){
    const group=encounter[name]
    if(!Array.isArray(group)||!group.every(row=>Array.isArray(row)&&row.length===2&&
      row.every(positive)&&row[0]<=1000000&&row[1]<=1000))fail(name+' 须为 [基准血量,数量] 列表')
  }
  if(!Array.isArray(encounter.bossBars)||!encounter.bossBars.length||
    !encounter.bossBars.every(n=>positive(n)&&n<=1000000))fail('bossBars 须为正整数血条')
  if(!positive(encounter.maxHit)||encounter.maxHit>10000||!Number.isFinite(encounter.peakMultiplier)||
    encounter.peakMultiplier<1||encounter.peakMultiplier>3||!positive(encounter.peakEnemies)||
    !Array.isArray(encounter.mechanics)||!encounter.mechanics.length||
    !encounter.mechanics.every(s=>typeof s==='string'&&s.trim()))
    fail('需要常规最高单击、额外伤害倍率、并发敌数、机制标签')
  if(encounter.bossMaxHit!==undefined&&(!positive(encounter.bossMaxHit)||encounter.bossMaxHit>10000))fail('Boss常规最高基础单击须为正整数')
  if(adjust.bossDamage!==undefined&&encounter.bossMaxHit===undefined)fail('独立Boss伤害倍率必须声明 bossMaxHit')
  if(encounter.fixedMaxHit!==undefined&&(!nonnegative(encounter.fixedMaxHit)||encounter.fixedMaxHit>10000))fail('固定机关/地形最高单击须为非负整数')
  if(!record(exceptions)||Object.values(exceptions).some(s=>typeof s!=='string'||!s.trim()))
    fail('exceptions 必须是可审查的例外理由')
  const budget=summarizeDifficulty(profile)
  // Even explicitly justified intentional execution is a mechanic, not an ordinary hit.
  if(budget.outside.some(k=>k==='regularHitCap'||k==='peakHitCap'))fail('单击伤害超过安全上限（25%/35% 基础生命）')
  for(const key of budget.outside)if(!Object.hasOwn(exceptions,key))fail('预算超出 '+key+'，请调整或写明例外理由')
  return budget
}
// Release admission is intentionally separate from old mixed/standalone previews.
export function checkReleaseDifficulty(meta,dir){
  if(meta.published===true&&meta.difficulty===undefined)
    throw Error(dir+'/level.json 正式发布关卡必须声明 version:1 difficulty 预算')
  return checkDifficulty(meta.difficulty,dir)
}
export function difficultySource(profile,dir){
  checkDifficulty(profile,dir)
  return 'const Difficulty=('+createDifficulty.toString()+')('+JSON.stringify(profile??null).replaceAll('<','\\u003c')+');\n'
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const rows=[]
  for(const d of readdirSync('levels',{withFileTypes:true}).filter(d=>d.isDirectory())){
    const dir='levels/'+d.name
    const meta=JSON.parse(readFileSync(dir+'/level.json','utf8'))
    const b=checkDifficulty(meta.difficulty,dir)
    if(!b){console.log(meta.title+': 旧版/未编写预算（倍率保持原始值）');continue}
    const r=x=>Number(x.toFixed(2)),i=budgetIndex(b)
    rows.push({order:meta.order,stage:meta.title,D:b.coefficient,index:r(i.index),delta:r(i.delta),Lv:b.reference.level,
      HP:b.reference.hp,atk:r(b.reference.attack),normalHP:b.regular.hp,eliteHP:b.elite.hp,
      bossHP:b.boss,normalHits:r(b.actual.normalMean),eliteHits:r(b.actual.eliteMean),
      bossHits:r(b.actual.boss),normalMaxHit:b.normalMaxHit??'—',bossMaxHit:b.bossMaxHit??'—',fixedMaxHit:b.fixedMaxHit??'—',maxHit:b.maxHit,peakHit:b.peakHit,peakEnemies:b.peakEnemies,
      exceptions:b.outside.join(',')||'—'})
  }
  console.table(rows.sort((a,b)=>a.order-b.order))
}
