// Shared by the host and each sandbox. Only the host writes checkpoints.
function createAdventure(roster,hex=null){
  const MAX_REVIVES=5
  function reviveText(run){
    return run.revivesLeft?'满血复活剩余 '+run.revivesLeft+' / '+MAX_REVIVES+' 次':'本轮复活次数已用完'
  }
  const upgrades={power:'强攻 · 伤害 +15%',life:'体魄 · 生命上限 +25',focus:'专注 · 主动技能冷却缩短'}
  function stats(run,kills=0){
    const level=1+Math.floor((run.xp+kills*10)/40)
    const count=id=>run.boons.filter(x=>x===id).length
    const mod=hex?hex.modifiers(run.hex):null
    return {level,maxHp:100+(level-1)*5+25*count('life')+(mod?.maxHp||0),
      attack:(100+(level-1)*4+count('power')*15)/100*(mod?.directDamage||1),
      cooldown:.88**count('focus')*(mod?.cooldown||1)}
  }
  function begin(hero,stage){
    if(!Object.hasOwn(roster,hero))throw Error('未知角色')
    return {hero,stage,revivesLeft:MAX_REVIVES,xp:0,hp:100,boons:[],completed:[],pending:false,done:false,
      ...(hex?{hex:hex.begin()}:{})}
  }
  function clear(run,report,limit){
    if(run.pending||run.done||run.completed.includes(run.stage)||
      !Number.isSafeInteger(report?.kills)||report.kills<0||report.kills>limit||
      !Number.isInteger(report.hp)||report.hp<1||report.hp>stats(run,report.kills).maxHp)return null
    const next={...run,hp:report.hp,xp:run.xp+report.kills*10,pending:true}
    // Only the host can choose the stage key. Absence means no recorded outcome.
    if(report.bossEscaped!==undefined){
      if(typeof report.bossEscaped!=='boolean')return null
      next.bossEscaped={...run.bossEscaped,[run.stage]:report.bossEscaped}
    }
    return next
  }
  function resume(run,list){
    let out=run.revivesLeft===undefined?{...run,revivesLeft:MAX_REVIVES}:run
    // Legacy saves recorded one boon per completed stage, but no ID history.
    if(!out.completed){
      const others=list.map(l=>l.id).filter(id=>id!==run.stage)
      const completed=others.slice(0,Math.max(0,out.boons.length-Number(out.done)))
      if(out.done)completed.push(out.stage)
      out={...out,completed}
    }
    if(hex&&out.hex)out={...out,hex:hex.normalize(out.hex)}
    if(hex&&!out.hex&&!out.pending)out={...out,hex:hex.begin()}
    if(!out.done)return out
    const next=list.find(l=>!out.completed.includes(l.id))
    return next?{...out,stage:next.id,done:false}:out
  }
  function choose(run,id,list){
    if(!run.pending||run.completed.includes(run.stage)||!Object.hasOwn(upgrades,id))return null
    const out={...run,done:true,pending:false,boons:[...run.boons,id],completed:[...run.completed,run.stage]}
    out.hp=Math.min(stats(out).maxHp,run.hp+25+(id==='life'?25:0))
    return resume(out,list)
  }
  function grant(run,id){
    if(!Object.hasOwn(upgrades,id)||!Number.isInteger(run.revivesLeft)||
      run.revivesLeft<1||run.revivesLeft>MAX_REVIVES)return null
    const out={...run,boons:[...run.boons,id],revivesLeft:run.revivesLeft-1}
    out.hp=stats(out).maxHp
    return out
  }
  function offerHex(run,stage,random,ban){
    if(!hex||run.pending||run.done||run.completed.includes(run.stage))return null
    const next=hex.offer(run.hex||hex.begin(),stage,random,ban)
    return next?{...run,hex:{...next,pending:{...next.pending,stage:run.stage}}}:null
  }
  function pickHex(run,id){
    if(!hex||!run.hex)return null
    const picked=hex.pick(run.hex,id)
    return picked?{...run,hex:picked.hex}:null
  }
  function replaceHex(run,removeId){
    if(!hex||!run?.hex?.pending?.pick)return null
    const next=hex.replace(run.hex,removeId)
    return next?{...run,hex:next}:null
  }
  function discardHex(run){
    if(!hex||!run?.hex?.pending)return null
    const next=hex.discard(run.hex)
    return next?{...run,hex:next}:null
  }
  function rerollHex(run,stage,random,ban){
    if(!hex||!run?.hex?.pending)return null
    const next=hex.reroll(run.hex,stage,random,ban)
    return next?{...run,hex:{...next,pending:{...next.pending,stage:run.stage}}}:null
  }
  function addHexDice(run,n=1){
    if(!hex||!run)return null
    return {...run,hex:hex.addDice(run.hex||hex.begin(),n)}
  }
  function keepHex(run,id,list){
    if(!hex||!run.pending||run.completed.includes(run.stage))return null
    const kept=hex.keep(run.hex||hex.begin(),id??null)
    if(!kept)return null
    const out={...run,done:true,pending:false,hex:kept,
      completed:[...run.completed,run.stage]}
    out.hp=Math.min(stats(out).maxHp,run.hp+25)
    return resume(out,list)
  }
  // Retry returns to the stage-entry hex state: temporary cards and an unopened
  // orb are lost, kept cards survive the whole adventure.
  function retryHex(run){
    if(!hex||!run?.hex)return run
    const owned=hex.normalize(run.hex)
    if(!owned.active.length&&!owned.pending)return run
    const out={...run,hex:{...owned,active:[],pending:null}}
    out.hp=Math.min(out.hp,stats(out).maxHp)
    return out
  }
  function valid(run,list){
    return run&&Object.hasOwn(roster,run.hero)&&list.some(l=>l.id===run.stage)&&
      (run.revivesLeft===undefined||Number.isInteger(run.revivesLeft)&&run.revivesLeft>=0&&run.revivesLeft<=MAX_REVIVES)&&
      Number.isSafeInteger(run.xp)&&run.xp>=0&&Array.isArray(run.boons)&&run.boons.every(b=>Object.hasOwn(upgrades,b))&&
      Number.isInteger(run.hp)&&run.hp>0&&run.hp<=stats(run).maxHp&&
      typeof run.done==='boolean'&&typeof run.pending==='boolean'&&!(run.pending&&run.done)&&
      (run.completed===undefined||Array.isArray(run.completed)&&run.completed.every(id=>typeof id==='string')&&
        new Set(run.completed).size===run.completed.length&&run.completed.includes(run.stage)===run.done)&&
      (run.bossEscaped===undefined||run.bossEscaped!==null&&typeof run.bossEscaped==='object'&&
        !Array.isArray(run.bossEscaped)&&Object.entries(run.bossEscaped).every(([id,value])=>
          typeof value==='boolean'&&(run.completed?.includes(id)||run.pending&&id===run.stage)))&&
      (!hex||run.hex===undefined||hex.valid(run.hex)&&(!run.hex.pending||run.hex.pending.stage===run.stage))
  }
  return {roster,MAX_REVIVES,reviveText,upgrades,stats,begin,clear,choose,grant,offerHex,pickHex,replaceHex,discardHex,rerollHex,addHexDice,keepHex,retryHex,valid,resume,hex}
}
const Adventure=createAdventure(/* roster */,typeof createHex==='function'?createHex():null)
