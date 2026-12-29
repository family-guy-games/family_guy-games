// Independent numeric skill training. Hex cards live in core/hex.js.
function createSkillTraining(){
  const slots=Object.freeze(['jab','punch','kick','step','ultimate'])
  const MAX=5
  const rules=Object.freeze({
    jab:{damage:.10},
    punch:{damage:.10,cooldown:.08},
    kick:{damage:.10,cooldown:.10},
    step:{damage:.08,cooldown:.12},
    ultimate:{damage:.12,duration:.4}
  })
  let current=begin(),attached=false,locked=false,listening=false,requested=0,base=1
  const listeners=new Set()

  function begin(){
    return {jab:0,punch:0,kick:0,step:0,ultimate:0}
  }
  function normalize(value){
    const out=begin()
    if(!value||typeof value!=='object'||Array.isArray(value))return out
    for(const slot of slots){
      const n=value[slot]
      if(Number.isInteger(n)&&n>=0)out[slot]=Math.min(MAX,n)
    }
    return out
  }
  function valid(value){
    return !!value&&typeof value==='object'&&!Array.isArray(value)&&
      Object.keys(value).length===slots.length&&
      slots.every(slot=>Number.isInteger(value[slot])&&value[slot]>=0&&value[slot]<=MAX)
  }
  function total(value){
    const levels=normalize(value)
    return slots.reduce((sum,slot)=>sum+levels[slot],0)
  }
  function modifiers(value){
    const levels=normalize(attached?current:value),out={}
    for(const slot of slots){
      const rule=rules[slot],level=levels[slot]
      out[slot]={level,damage:1+(rule.damage||0)*level,
        cooldown:(rule.cooldown||0)*level,duration:(rule.duration||0)*level}
    }
    return out
  }
  function describe(slot,name,style){
    const rule=rules[slot],parts=[]
    if(slot==='ultimate'){
      if(style==='blade'){
        parts.push(name+'伤害 +'+Math.round(rule.damage*100)+'%')
        parts.push('效果持续 +'+rule.duration+' 秒')
      }else{
        parts.push('力场持续 +'+rule.duration+' 秒')
      }
    }else{
      parts.push(name+'伤害 +'+Math.round(rule.damage*100)+'%')
      if(rule.cooldown)parts.push('冷却 -'+rule.cooldown.toFixed(2).replace(/0+$/,'').replace(/\.$/,'')+' 秒')
    }
    return parts.join('，')
  }
  function attach(value,pending=false,baseline=1){
    current=normalize(value)
    base=Number.isInteger(baseline)?baseline:1
    attached=true
    locked=!!pending
    requested=0
    if(listening)return
    listening=true
    addEventListener('message',event=>{
      if(event.source!==parent||!event.data||typeof event.data!=='object')return
      if(event.data.type==='skill-apply'){
        current=normalize(event.data.skills)
        locked=false
        requested=0
        for(const listener of listeners)listener({skills:current,id:event.data.id})
      }else if(event.data.type==='skill-cancel'){
        locked=false
        requested=0
        for(const listener of listeners)listener({cancelled:true,skills:current})
      }
    })
  }
  function request(level){
    if(!attached||!Number.isInteger(level)||level<=requested)return false
    if(level-base-total(current)<=0)return false
    if(slots.every(slot=>current[slot]>=MAX))return false
    requested=level
    if(locked)return false
    locked=true
    const send=()=>{
      if(locked)parent.postMessage({type:'skill-open',level:requested},'*')
    }
    if(typeof queueMicrotask==='function')queueMicrotask(send)
    else Promise.resolve().then(send)
    return true
  }
  function onChange(listener){
    listeners.add(listener)
    return ()=>listeners.delete(listener)
  }
  return {slots,MAX,rules,begin,normalize,valid,total,modifiers,describe,
    attach,request,paused:()=>locked,onChange,state:()=>current}
}
