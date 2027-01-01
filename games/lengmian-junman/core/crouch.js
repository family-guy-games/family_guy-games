// Grounded posture only. Low projectiles, ground attacks and status effects still connect.
const Crouch=(()=>{
  function requested(p,held,ground){
    return ground&&held('crouch')&&!held('left')&&!held('right')&&!(p.stun>0)
  }
  function reset(p){if(p)p.crouchProgress=0}
  function tick(p,dt,held,ground,skills){
    const move=skills?skills.move:p.act,source=skills||p
    if(!requested(p,held,ground)||source.charge||source.fieldCharge||
       (move&&!['hit','jab'].includes(move.type)))return reset(p)
    p.crouchProgress=Math.min(.1,(p.crouchProgress||0)+dt)
  }
  const active=(p,held,ground)=>requested(p,held,ground)&&p.crouchProgress>=.1-1e-9
  const height=(h,p,held,ground)=>active(p,held,ground)?Math.min(h,68):h
  const overlaps=(edge,p,held,ground)=>!active(p,held,ground)||edge<=68
  return {reset,tick,active,height,overlaps}
})()
