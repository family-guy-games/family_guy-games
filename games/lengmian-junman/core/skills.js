// One controller per fight. Scene adapters own terrain, opponent reactions and rendering.
function createSkills(world,player=world.player,applyHit=world.hit){
  const definition=fighter.skills
  const knight=definition.style==='sword',counter=definition.passive==='tooth'
  if(!knight&&world.classic)return world.classic
  const fieldDuration=definition.arenaSeconds
  const fists=definition.arena
  const noop=()=>{}
  const p=player
  const {body:me,axis,held,ctx,art,lift,
    sound=noop,pop=noop,effect=noop,burst=noop,quake=noop,ripple=noop}=world
  const W=1280,H=720
  const attack=damage=>({damage,hit:new Set()})
  const alive=()=>world.foes.filter(e=>e.hp>0)
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
  const sign=n=>n<0?-1:1
  const ink='#0c1025', cream='#fff6df', gold='#ffdb58', mint='#63f7cc', red='#ff5758', pink='#ff87bb'
  let field=0, tooth=null, chargedSword=false
  let anger=null
  if(knight)p.cd.lasso=0
  let move=null, charge=null, combo=0, chain=0, steps=2, running=false

  /* sword rules */
  /* sword view */

  function hurt(damage,dir,source,pullTo){
    if(me.immune>0||debug?.invincible||p.hp<=0)return false
    if(counter)tooth={x:me.x,z:me.z,dir:-dir,life:2}
    if(knight)damage=defendSword(damage)
    p.hp=Math.max(0,p.hp-damage)
    if(knight&&!p.cd.lasso&&p.hp&&source?.hp&&world.foes.includes(source)){
      anger=source
      pop(me.x,world.floor-me.z-220,'发怒！',red)
    }
    me.dx=dir*445
    if(pullTo!==undefined)me.dx=clamp((pullTo-me.x)*8,-2900,2900)
    me.immune=.78
    me.stun=.24
    if(has('iBrace')&&charge&&!charge.braced){
      charge.braced=true
      pop(me.x,world.floor-me.z-224,'定海针',mint)
    }else move=charge=null
    chain=0
    world.flash?.(.29)
    quake(6)
    burst(me.x,world.floor-me.z-93,red)
    pop(me.x,world.floor-me.z-175,'−'+damage,'#ff856e')
    sound(146,36,.23,'sawtooth')
    return true
  }
  function hit(e,a){
    const before=e.hp, oldBar=e.bar, oldLevel=p.level, hp=p.hp
    if(knight)a.attack.damage=swordDamage(a,e)
    if(!applyHit(a,e,field>0||sword.boost>0||a.type==='dragon'))return
    if(knight)swordHit(a,e)
    const x=e.x-a.dir*24, y=world.floor-e.z-e.h*.55
    pop(x,y-46,oldBar!==e.bar?before:before-e.hp,a.heavy?gold:cream)
    burst(x,y,a.heavy?gold:mint,a.heavy?14:7)
    sound(a.heavy?198:265,44,.145,'triangle',.16)
    if(p.level>oldLevel)pop(me.x,world.floor-me.z-190,'升级  Lv.'+p.level,gold)
    else if(p.hp>hp)pop(me.x,world.floor-me.z-175,'+'+(p.hp-hp),mint)
    if(a.heavy){
      quake(5)
      world.stop?.(.041)
      ripple(x,y,gold,74)
    }
    world.react(e,a,oldBar,a.type==='dragon'?slash.stun:0)
  }
  // Every swing, including a dash through a group, owns a single Combat hit set.
  function strike(type,damage,life,reach,speed,pose,options={}){
    move={type,dir:me.dir,life,t:0,reach,speed,pose,heavy:damage>=22,...options}
    if(knight)blade(move,damage)
    else move.attack=attack(damage)
    if(type==='step')me.immune=Math.max(me.immune,.32)
    sound(type==='step'?615:295,79,.12,'triangle')
  }
  function aim(){
    const near=alive().sort((a,b)=>Math.abs(me.x-a.x)-Math.abs(me.x-b.x))[0]
    if(axis())me.dir=axis()
    else if(near)me.dir=sign(near.x-me.x)
  }
  function normal(){
    aim()
    const damage=definition.jab
    combo=chain>0?(combo+1)%damage.length:0
    if(sword.oj&&has('ojEnd')){combo=2;sword.oj=0}
    chain=has('chain') ? .99:.64
    const last=combo===damage.length-1
    const air=me.z>0
    const reach=knight ? 151+(has('longJ')?18:0)+(last&&has('jReach')?44:0)+
      (has('highJ')&&air?30:0)+(has('edgeJ')&&chargedSword?32:0)+(sword.boost&&has('kJab')?42:0) : 130
    strike('jab',damage[combo],last ? .35 : has('swiftJ') ? .192:.218,reach,last?145:has('hop')?150:94,
      knight?8+combo:[8,9,10,8,12][combo],{air,rear:last&&has('backJ')?128:47})
  }
  function finishCharge(blast){
    const power=Math.min(1,charge.time/1.05)
    charge=null
    p.cd.kick=Combat.cooldown(p).kick
    if(blast)p.cd.punch=Combat.cooldown(p).punch
    const k=fists.kick
    strike(blast?'blast':'kick',Math.round(blast?k.blast+power*k.blastBonus:k.damage+power*k.chargeBonus),.38,
      blast?237:166,blast?120:535,blast?13:12,{radial:blast})
    if(blast){
      ripple(me.x,world.floor-me.z-66,gold,237)
      quake(6)
    }
  }
  function action(key){
    if(knight)return swordAction(key)
    if(key==='field'&&!field&&Combat.ultimate(p)){
      field=fieldDuration
      world.flash?.(.38)
      sound(92,812,.48,'triangle',.16)
      ripple(me.x,world.floor-me.z-84,mint,405)
      pop(me.x,world.floor-me.z-190,'动漫力场',mint)
      return
    }
    if(key==='tooth'&&tooth){
      Object.assign(me,{x:tooth.x,z:tooth.z,dir:tooth.dir,vz:364,dx:0,immune:.45,stun:0})
      tooth=charge=null
      strike('counter',fists.special.damage,fists.special.duration,fists.special.reach,72,11,{radial:true,launch:true})
      return
    }
    if(me.stun>0)return
    if(key==='jump'&&me.jumps<2&&move?.type!=='step'){
      me.jumps++
      me.vz=730
      burst(me.x,world.floor-me.z,cream,5)
      sound(234,534,.13)
    }
    if(key==='step'&&steps&&move?.type!=='step'){
      steps--
      if(!p.cd.step)p.cd.step=Combat.cooldown(p).step
      if(axis())me.dir=axis()
      charge=null
      me.dx=0
      strike('step',fists.step.damage,fists.step.duration,fists.step.reach,1430,6,{radial:true})
      return
    }
    if(key==='punch'&&!p.cd.punch){
      if(charge)return finishCharge(true)
      aim()
      p.cd.punch=Combat.cooldown(p).punch
      me.vz=483
      me.jumps=Math.max(1,me.jumps)
      strike('punch',fists.punch.damage,fists.punch.duration,fists.punch.reach,443,11,{launch:true})
      return
    }
    if(key==='kick'&&!p.cd.kick&&!charge){
      if(move?.type==='punch'&&move.attack.hit.size&&me.z>0){
        p.cd.kick=Combat.cooldown(p).kick
        me.vz=40
        strike('kick',fists.kick.air,.39,171,535,12)
      }else if(move?.type!=='punch'){
        aim()
        move=null
        charge={time:0}
      }
    }
    if(key==='jab'&&!move&&!charge)normal()
  }
  function updateHero(dt){
    for(const key of Object.keys(p.cd))p.cd[key]=Math.max(0,p.cd[key]-dt)
    if(!p.cd.step&&steps<2){
      steps++
      if(steps<2)p.cd.step=flashCooldown()
    }
    if(tooth&&(tooth.life-=dt)<=0)tooth=null
    me.immune=Math.max(0,me.immune-dt)
    me.stun=Math.max(0,me.stun-dt)
    chain-=dt
    running=false
    if(knight){
      for(const key of swordTimers)sword[key]=sword[key]>dt+1e-9?sword[key]-dt:0
      if(move&&move.type!=='jab')return updateSword(move,dt)
      if(charge){
        charge.time+=dt
        if(charge.time+1e-9>=charge.duration)charge.time=charge.duration
        if(axis())me.dir=axis()
        if(has('iWalk'))me.x+=axis()*90*dt
        lift(me,dt)
        return
      }
    }
    const dir=axis()
    if(!me.stun&&!move&&!charge&&held('jab'))normal()
    if(charge){
      charge.time+=dt
      if(dir)me.dir=dir
      me.x+=me.dir*(130+Math.min(1,charge.time)*255)*dt
      running=true
    }else if(!move&&!me.stun&&dir){
      running=true
      me.dir=dir
      me.x+=dir*(world.haste?460:368)*dt*(chargedSword&&has('edgeFoot')?1.08:1)
    }
    if(move){
      const close=move.type==='jab'&&world.foes.some(e=>Math.abs(e.x-me.x)<93&&(e.x-me.x)*move.dir>0)
      if(!close)me.x+=(move.speed*move.dir+(move.type==='jab'?dir*190:0))*dt
    }
    lift(me,dt)
    if(!move)return
    const a=move
    a.t+=dt
    for(const e of world.foes){
      const distance=(e.x-me.x)*a.dir,extra=e===world.boss&&world.boss.bar===2?99:e.elite?32:0
      if(a.t<a.life*.77&&distance<=a.reach+extra&&distance>=-(a.radial?a.reach+extra:(a.rear||47)+extra)
          &&me.z<e.z+e.h+12&&e.z<me.z+155)hit(e,a)
      if(world.film||world.boss?.hp===0)return
    }
    if(a.t>=a.life)move=null
  }

  function tick(dt){
    field=field>dt+1e-9?field-dt:0
    updateHero(dt*(field?2:1))
    prune()
  }
  function prune(){
    if(anger&&(!anger.hp||!world.foes.includes(anger)))anger=null
  }
  function release(key,cancel=false){
    if(key==='kick'&&!held('kick')&&charge){
      if(cancel)charge=null
      else if(knight)releaseDraw()
      else finishCharge(false)
    }
  }
  function cancel(){charge=null;running=false}
  function interrupt(){charge=move=null}
  function phase(){interrupt();tooth=anger=null}
  function reset(){interrupt();chain=0;tooth=null;me.dx=0;clearLinks()}
  return {
    definition,press:action,release,tick,hurt,reset,phase,cancel,interrupt,prune,
    draw:drawHero,bladeEffect,comboPrompt,toggleBook,bookClick,bookKey,drawBook,
    slash,sword,has,selectedCards,fieldDuration,flashCooldown,
    get book(){return book},get move(){return move},get charge(){return charge},
    get controlsHeight(){return move?.type==='dragon'},
    get enemySpeed(){return field ? .2:1},get field(){return field},get tooth(){return tooth},get steps(){return steps},
    get anger(){return anger},get chargedSword(){return chargedSword}
  }
}
