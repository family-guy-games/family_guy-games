// Shared by the host and every sandbox. The host owns saved state; a sandbox
// receives the selected card and keeps a live copy only for immediate combat.
function createHex(){
  const tiers=Object.freeze(['普通','黄金','棱彩'])
  const MAX_ACTIVE=4
  const MAX_LUCK=3
  const MAX_DICE=9
  const DROP_RATES=Object.freeze({energy:.12,dice:.2})
  // Only cards with real combat effects belong here. The 195-card playground
  // remains the design catalogue until another card gets an implementation.
  const cards=Object.freeze([
    {id:'meat',tier:0,unlock:1,kind:'属性',name:'多长一块肉',
      effect:'生命上限 +20，立刻回复 20 点生命。',heal:20,mods:{maxHp:20}},
    {id:'fist',tier:0,unlock:1,kind:'属性',name:'拳头硬了',
      effect:'所有直接攻击伤害 +10%。',mods:{direct:.10}},
    {id:'skin',tier:0,unlock:1,kind:'属性',name:'脸皮加厚',
      effect:'受到的敌人伤害降低 10%。',mods:{taken:-.10}},
    {id:'shoes',tier:0,unlock:1,kind:'属性',name:'鞋底抹油',
      effect:'地面跑速 +15%，不改变技能位移。',mods:{move:.15}},
    {id:'battery',tier:0,unlock:1,kind:'属性',name:'充电宝',
      effect:'每次有效命中额外获得 1 点力场能量。',mods:{energy:1}},
    {id:'fruit',tier:0,unlock:1,kind:'属性',name:'水果加量',
      effect:'生命果额外回复 10 点生命。',mods:{fruitHeal:10}},
    {id:'delivery',tier:0,unlock:1,kind:'属性',name:'外卖送到',
      effect:'拾取果子的距离扩大到原来的 2 倍。',mods:{pickup:2}},
    {id:'sugar',tier:0,unlock:1,kind:'属性',name:'糖分超标',
      effect:'加速果的效果延长 4 秒。',mods:{speedFruit:4}},
    {id:'ranged',tier:0,unlock:1,kind:'属性',name:'举手投降',
      effect:'受到远程弹丸的伤害降低 25%。',mods:{ranged:-.25}},
    {id:'melee',tier:0,unlock:1,kind:'属性',name:'头铁协会',
      effect:'受到近身攻击的伤害降低 15%。',mods:{melee:-.15}},
    {id:'buffet',tier:1,unlock:1,kind:'属性',name:'有备而胖',
      effect:'生命上限 +35，立刻回复 35 点生命。',heal:35,mods:{maxHp:35}},
    {id:'saver',tier:1,unlock:1,kind:'属性',name:'省电模式',
      effect:'三个主动技能的冷却时间缩短 18%。',mods:{cooldown:-.18}},
    {id:'heavy-fist',tier:1,unlock:1,kind:'属性',name:'重拳出击',
      effect:'所有直接攻击伤害 +18%。',mods:{direct:.18}},
    {id:'reckless',tier:2,unlock:1,kind:'属性',name:'破釜沉舟',
      effect:'所有直接攻击伤害 +50%，受到的敌人伤害也提高 20%。',mods:{direct:.50,taken:.20}}
  ].map(card=>Object.freeze({...card,mods:Object.freeze({...card.mods})})))
  const byId=new Map(cards.map(card=>[card.id,card]))
  let current=begin(),attached=false,locked=false,listening=false
  const listeners=new Set()

  function begin(){
    return {active:[],kept:[],pending:null,luck:0,dice:0}
  }
  function normalize(value){
    const state=value&&typeof value==='object'?value:{}
    const active=[],kept=[]
    if(Array.isArray(state.active))for(const id of state.active)
      if(byId.has(id)&&active.length<MAX_ACTIVE&&!active.includes(id))active.push(id)
    if(Array.isArray(state.kept))for(const id of state.kept)
      if(byId.has(id)&&!kept.includes(id)&&!active.includes(id))kept.push(id)
    const pending=state.pending&&typeof state.pending.stage==='string'&&
      Array.isArray(state.pending.offer)&&state.pending.offer.length===3&&
      new Set(state.pending.offer).size===3&&state.pending.offer.every(id=>
        byId.has(id)&&!active.includes(id)&&!kept.includes(id))
      ?{stage:state.pending.stage,offer:[...state.pending.offer],
        ...(state.pending.offer.includes(state.pending.pick)?{pick:state.pending.pick}:{})}:null
    const luck=Number.isInteger(state.luck)?Math.max(0,Math.min(MAX_LUCK,state.luck)):0
    const dice=Number.isInteger(state.dice)?Math.max(0,Math.min(MAX_DICE,state.dice)):0
    return {active,kept,pending,luck,dice}
  }
  function valid(value){
    if(!value||typeof value!=='object'||!Array.isArray(value.active)||!Array.isArray(value.kept))return false
    if(!value.active.every(id=>byId.has(id))||!value.kept.every(id=>byId.has(id)))return false
    if(value.active.length>MAX_ACTIVE||new Set(value.active).size!==value.active.length||
      new Set(value.kept).size!==value.kept.length||value.active.some(id=>value.kept.includes(id)))return false
    const optional=(n,max)=>n===undefined||Number.isInteger(n)&&n>=0&&n<=max
    if(!optional(value.luck,MAX_LUCK)||!optional(value.dice,MAX_DICE))return false
    if(value.pending===null)return true
    const pending=value.pending
    return !!pending&&typeof pending==='object'&&typeof pending.stage==='string'&&
      Array.isArray(pending.offer)&&pending.offer.length===3&&new Set(pending.offer).size===3&&
      pending.offer.every(id=>byId.has(id)&&!value.active.includes(id)&&!value.kept.includes(id))&&
      (pending.pick===undefined||pending.offer.includes(pending.pick))
  }
  function shuffle(list,random){
    const out=[...list]
    for(let i=out.length-1;i>0;i--){
      const j=Math.min(i,Math.floor(random()*(i+1)))
      ;[out[i],out[j]]=[out[j],out[i]]
    }
    return out
  }
  // Each luck point moves 8 points of weight from common to gold and prism.
  // Tiers without any drawable card are dropped and the rest are renormalized.
  function tierChances(luck,available){
    const points=Number.isInteger(luck)?Math.max(0,Math.min(MAX_LUCK,luck)):0
    const base=[(60-8*points)/100,(30+5*points)/100,(10+3*points)/100]
    if(!Array.isArray(available))return base
    const open=base.map((weight,tier)=>available[tier]?weight:0)
    const sum=open.reduce((total,weight)=>total+weight,0)
    return sum>0?open.map(weight=>weight/sum):base
  }
  const unlockLimit=stage=>Math.max(1,Math.min(5,stage))
  function pool(state,stage,ban){
    const owned=normalize(state)
    const used=new Set([...owned.active,...owned.kept])
    const banned=new Set(ban)
    return cards.filter(card=>card.unlock<=unlockLimit(stage)&&!used.has(card.id)&&!banned.has(card.id))
  }
  function availableTiers(state,stage=1,ban=[]){
    const unlocked=pool(state,stage,ban)
    return [0,1,2].map(tier=>unlocked.some(card=>card.tier===tier))
  }
  function draw(state,stage=1,random=Math.random,exclude=[],ban=[]){
    const owned=normalize(state)
    const unlocked=pool(owned,stage,ban)
    if(unlocked.length<3)return null
    const skip=new Set(exclude)
    const fresh=unlocked.filter(card=>!skip.has(card.id))
    const available=[0,1,2].map(tier=>unlocked.some(card=>card.tier===tier))
    const chances=tierChances(owned.luck,available)
    const roll=random()
    let tier=available.lastIndexOf(true),acc=0
    for(let i=0;i<3;i++){
      acc+=chances[i]
      if(roll<acc){tier=i;break}
    }
    if(!available[tier])tier=available.lastIndexOf(true)
    // Fill from the rolled tier first, then step down so a short tier still
    // reads as the rolled quality instead of dissolving into a random mix.
    const order=tier===0?[0,1,2]:tier===1?[1,0,2]:[2,1,0]
    const picked=[]
    const take=list=>{
      for(const quality of order){
        picked.push(...shuffle(list.filter(card=>card.tier===quality),random))
        if(picked.length>=3)return true
      }
      return false
    }
    // A reroll prefers cards outside the previous offer; only a pool too small
    // to fill three slots falls back to repeating the excluded ones.
    if(!take(fresh))take(unlocked.filter(card=>skip.has(card.id)))
    return picked.slice(0,3)
  }
  function offer(state,stage,random=Math.random,ban=[]){
    const owned=normalize(state)
    if(owned.pending)return null
    const picked=draw(owned,stage,random,[],ban)
    if(!picked)return null
    return {...owned,pending:{stage:String(stage),offer:picked.map(card=>card.id)}}
  }
  function pick(state,id){
    if(!valid(state)||!state.pending||state.pending.pick||!state.pending.offer.includes(id))return null
    const card=byId.get(id)
    if(!card)return null
    const owned=normalize(state)
    // Full slots: the chosen card waits for the player to pick one to replace.
    if(owned.active.length>=MAX_ACTIVE)
      return {hex:{...owned,pending:{...owned.pending,pick:id}},card}
    return {hex:{...owned,active:[...owned.active,id],pending:null},card}
  }
  function replace(state,removeId){
    if(!valid(state))return null
    const owned=normalize(state),pick=owned.pending?.pick
    if(!pick||!owned.active.includes(removeId))return null
    return {...owned,active:owned.active.map(id=>id===removeId?pick:id),pending:null}
  }
  function discard(state){
    if(!valid(state)||!state.pending)return null
    return {...normalize(state),pending:null}
  }
  function keep(state,id){
    const owned=normalize(state)
    if(id!==null&&(!owned.active.includes(id)||owned.kept.includes(id)))return null
    return {active:[],kept:id===null?[...owned.kept]:[...owned.kept,id],pending:null,
      luck:Math.min(MAX_LUCK,owned.luck+1),dice:owned.dice}
  }
  function reroll(state,stage=1,random=Math.random,ban=[]){
    const owned=normalize(state)
    if(!owned.pending||owned.pending.pick||owned.dice<=0)return null
    const picked=draw(owned,stage,random,owned.pending.offer,ban)
    if(!picked)return null
    return {...owned,dice:owned.dice-1,pending:{stage:owned.pending.stage,offer:picked.map(card=>card.id)}}
  }
  function addDice(state,n=1){
    const owned=normalize(state)
    const add=Number.isInteger(n)?Math.max(0,n):0
    return {...owned,dice:Math.min(MAX_DICE,owned.dice+add)}
  }
  function modifiers(state){
    const owned=normalize(attached?current:state)
    const total={maxHp:0,directDamage:1,damageTaken:1,rangedDamageTaken:1,
      meleeDamageTaken:1,cooldown:1,moveSpeed:1,pickup:1,fruitHeal:0,speedFruit:0,energyOnHit:0}
    for(const id of [...owned.active,...owned.kept]){
      const m=byId.get(id).mods
      total.maxHp+=m.maxHp||0
      total.directDamage+=m.direct||0
      total.damageTaken*=1+(m.taken||0)
      total.rangedDamageTaken*=1+(m.ranged||0)
      total.meleeDamageTaken*=1+(m.melee||0)
      total.cooldown*=1+(m.cooldown||0)
      total.moveSpeed*=1+(m.move||0)
      total.pickup*=m.pickup||1
      total.fruitHeal+=m.fruitHeal||0
      total.speedFruit+=m.speedFruit||0
      total.energyOnHit+=m.energy||0
    }
    total.damageTaken=Math.max(.1,total.damageTaken)
    total.directDamage=Math.max(.1,total.directDamage)
    total.cooldown=Math.max(.2,total.cooldown)
    total.moveSpeed=Math.max(.2,total.moveSpeed)
    return total
  }
  function taken(damage,kind='melee'){
    const m=modifiers()
    let scale=m.damageTaken
    if(kind==='ranged')scale*=m.rangedDamageTaken
    if(kind==='melee')scale*=m.meleeDamageTaken
    return Math.max(1,Math.round(damage*scale))
  }
  function speed(base){return base*modifiers().moveSpeed}
  function pickupRadius(base){return base*modifiers().pickup}
  function fruitHeal(){return modifiers().fruitHeal}
  function speedFruit(){return modifiers().speedFruit}
  function shouldDrop(elite,random=Math.random){
    return Boolean(elite)||random()<.16
  }
  function rollsDrop(kind,random=Math.random){
    const rate=DROP_RATES[kind]
    return typeof rate==='number'&&random()<rate
  }
  function attach(value){
    current=normalize(value)
    attached=true
    locked=!!current.pending
    if(listening)return
    listening=true
    // The popup lives in the host above this inert iframe. The browser can
    // still deliver a press here for a frame after the popup appears, so hand
    // the point back instead of dropping the click the player aimed at it.
    addEventListener('pointerdown',event=>{
      if(!locked)return
      parent.postMessage({type:'hex-aim',x:event.clientX,y:event.clientY},'*')
    },true)
    addEventListener('message',event=>{
      if(event.source!==parent||!event.data||typeof event.data!=='object')return
      if(event.data.type==='hex-apply'){
        current=normalize(event.data.hex)
        locked=false
        for(const listener of listeners)listener({card:byId.get(event.data.cardId),hex:current})
      }else if(event.data.type==='hex-cancel'){
        current=normalize({...current,pending:null})
        locked=false
        for(const listener of listeners)listener({cancelled:true,hex:current})
      }else if(event.data.type==='hex-sync'&&event.data.hex){
        current=normalize(event.data.hex)
      }
    })
  }
  function open(){
    if(!attached||locked||current.pending)return false
    locked=true
    parent.postMessage({type:'hex-open'},'*')
    return true
  }
  function onChange(listener){
    listeners.add(listener)
    return ()=>listeners.delete(listener)
  }
  return {MAX_ACTIVE,MAX_LUCK,MAX_DICE,tiers,cards,card:id=>byId.get(id),valid,begin,normalize,draw,offer,pick,replace,discard,keep,reroll,addDice,
    tierChances,availableTiers,rollsDrop,modifiers,taken,speed,pickupRadius,fruitHeal,speedFruit,shouldDrop,
    attach,open,onChange,pending:()=>current.pending,activeCount:()=>current.active.length,
    keptCount:()=>current.kept.length,luck:()=>current.luck,dice:()=>current.dice,state:()=>current}
}
