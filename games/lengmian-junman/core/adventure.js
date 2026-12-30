// Shared by the host and each sandbox. Only the host writes checkpoints.
function createAdventure(roster,hex=null,training=null){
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
      cooldown:.88**count('focus')*(mod?.cooldown||1),
      skill:training?training.modifiers(run.skillLevels):null}
  }
  function begin(hero,stage){
    if(!Object.hasOwn(roster,hero))throw Error('未知角色')
    return {hero,stage,revivesLeft:MAX_REVIVES,xp:0,hp:100,boons:[],completed:[],pending:false,done:false,
      ...(hex?{hex:hex.begin(),hexGuideSeen:false}:{}),
      ...(training?{skillLevels:training.begin(),skillPending:null,skillBase:1}:{})}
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
    if(training){
      if(!out.skillLevels){
        const level=1+Math.floor((out.xp||0)/40)
        out={...out,skillLevels:training.begin(),skillPending:null,skillBase:level}
      }else{
        if(out.skillPending===undefined)out={...out,skillPending:null}
        if(out.skillBase===undefined)out={...out,skillBase:1}
      }
      // 旧存档停在技能三选一的进度：读档时直接随机补学，不再弹窗。
      if(out.skillPending){
        const settled=autoSkill(out,out.skillPending.level)
        if(settled)out=settled.run
      }
    }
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
    const next=hex.offer(run.hex||hex.begin(),run.hero,stage,random,ban)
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
    const next=hex.reroll(run.hex,run.hero,stage,random,ban)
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
    const reset={...owned,active:[],pending:null}
    const out={...run,hex:{...reset,stacks:hex.pruneStacks(reset)}}
    out.hp=Math.min(out.hp,stats(out).maxHp)
    return out
  }
  function skillOwed(run,level=stats(run).level){
    if(!training||!Number.isInteger(level))return 0
    const base=Number.isInteger(run?.skillBase)?run.skillBase:1
    return Math.max(0,level-base-training.total(run?.skillLevels))
  }
  // 升级不弹三选一：每次欠下的等级从还没满级的技能里随机强化一项。
  // 旧存档里遗留的候选从当时的三张里随机补一张，再结算后面欠下的等级。
  function autoSkill(run,level=stats(run).level,random=Math.random){
    if(!training||!run?.skillLevels)return null
    let out=run
    const ids=[]
    const learn=pool=>{
      const levels=training.normalize(out.skillLevels)
      const open=pool.filter(id=>levels[id]<training.MAX)
      if(!open.length)return false
      const id=open[Math.min(open.length-1,Math.floor(random()*open.length))]
      out={...out,skillLevels:{...levels,[id]:levels[id]+1},skillPending:null}
      ids.push(id)
      return true
    }
    if(out.skillPending){
      const legacy=out.skillPending
      level=Math.max(level,legacy.level||0)
      if(!learn(legacy.offer))out={...out,skillPending:null}
    }
    let owed=skillOwed(out,level)
    while(owed-->0&&ids.length<training.MAX*training.slots.length)if(!learn(training.slots))break
    return out===run?null:{run:out,ids}
  }
  function skillInfo(run,id){
    if(!training||!training.slots.includes(id))return null
    const kit=roster[run.hero]?.skills
    const name=kit?.[id]?.name||id
    return {id,name,level:(run.skillLevels?.[id]||0),max:training.MAX,
      effect:training.describe(id,name,kit?.style)}
  }
  // Absence represents a pre-onboarding save: never reintroduce pickup hints to returning players.
  function markHexGuide(run){
    return run?.hexGuideSeen===false?{...run,hexGuideSeen:true}:null
  }
  function valid(run,list){
    const pendingSkill=run?.skillPending
    return run&&Object.hasOwn(roster,run.hero)&&list.some(l=>l.id===run.stage)&&
      (run.revivesLeft===undefined||Number.isInteger(run.revivesLeft)&&run.revivesLeft>=0&&run.revivesLeft<=MAX_REVIVES)&&
      Number.isSafeInteger(run.xp)&&run.xp>=0&&Array.isArray(run.boons)&&run.boons.every(b=>Object.hasOwn(upgrades,b))&&
      Number.isInteger(run.hp)&&run.hp>0&&run.hp<=stats(run).maxHp&&
      typeof run.done==='boolean'&&typeof run.pending==='boolean'&&!(run.pending&&run.done)&&
      (run.hexGuideSeen===undefined||typeof run.hexGuideSeen==='boolean')&&
      (run.completed===undefined||Array.isArray(run.completed)&&run.completed.every(id=>typeof id==='string')&&
        new Set(run.completed).size===run.completed.length&&run.completed.includes(run.stage)===run.done)&&
      (run.bossEscaped===undefined||run.bossEscaped!==null&&typeof run.bossEscaped==='object'&&
        !Array.isArray(run.bossEscaped)&&Object.entries(run.bossEscaped).every(([id,value])=>
          typeof value==='boolean'&&(run.completed?.includes(id)||run.pending&&id===run.stage)))&&
      (!hex||run.hex===undefined||hex.valid(run.hex)&&(!run.hex.pending||run.hex.pending.stage===run.stage))&&
      (!training||run.skillLevels===undefined||training.valid(run.skillLevels)&&
        (run.skillBase===undefined||Number.isInteger(run.skillBase)&&run.skillBase>=1)&&
        (pendingSkill===undefined||pendingSkill===null||
          Number.isInteger(pendingSkill.level)&&pendingSkill.level>=1&&
          Array.isArray(pendingSkill.offer)&&pendingSkill.offer.length>0&&pendingSkill.offer.length<=3&&
          new Set(pendingSkill.offer).size===pendingSkill.offer.length&&
          pendingSkill.offer.every(id=>training.slots.includes(id)&&run.skillLevels[id]<training.MAX)))
  }
  return {roster,MAX_REVIVES,reviveText,upgrades,stats,begin,clear,choose,grant,offerHex,pickHex,replaceHex,discardHex,rerollHex,addHexDice,keepHex,retryHex,
    skillOwed,autoSkill,skillInfo,markHexGuide,valid,resume,hex,training}
}
const Adventure=createAdventure(/* roster */,typeof createHex==='function'?createHex():null,
  typeof createSkillTraining==='function'?createSkillTraining():null)
