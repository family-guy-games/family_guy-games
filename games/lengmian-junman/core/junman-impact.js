// Cold Junman only. The scene owns eligibility, damage, hit sets and boundaries.
// No independent update loop: effects use the same pause-aware simulation clock.
const JunmanImpact=(()=>{
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),tau=Math.PI*2
  const type=a=>a?.junmanImpact
  const active=a=>['kick','upper','slam'].includes(type(a))
  const SLAM_RADIUS=120
  const upperTarget=(e,arena=false)=>e?.junmanAir==='upper'&&e.hp>0&&(arena?e.z>1||e.vz>0:e.y<e.floor-1||e.vy<0)
  function launch(e,a,dir,arena=false,damage=0){
    if(type(a)==='slam'){
      // Only the actual victim of this U can be struck down; not another
      // airborne foe, an elite/boss, or a target that already landed.
      if(a.junmanTarget!==e||!upperTarget(e,arena)||(arena?e.z<=1:e.y>=e.floor-1))return false
      e.junmanAir='slam';e.junmanAirDir=dir; e.junmanSlamDamage=Math.round(Math.max(0,damage)*.4)
      if(arena){e.dx=dir*140;e.vz=-920}
      else{e.push=dir*140;e.vy=920;e.prep=e.swing=0;e.stun=Math.max(e.stun||0,.45)}
      return true
    }
    if(!active(a)||!(e.hp>0)||e.junmanAir||e.dying||e.dead)return false
    const kick=type(a)==='kick'
    e.junmanAir=type(a);e.junmanAirDir=dir
    if(arena){
      e.dx=dir*(kick?1020:200)
      e.vz=kick?610:880
    }else{
      e.push=dir*(kick?1120:220)
      e.vy=-(kick?610:880)
      e.prep=e.swing=0
      e.stun=Math.max(e.stun||0,kick?.82:.98)
      if('attackMove'in e)e.attackMove=0
    }
    return true
  }
  function landed(e,onLand){
    if(!e.junmanAir)return
    const move=e.junmanAir,damage=e.junmanSlamDamage||0
    delete e.junmanSlamDamage
    delete e.junmanAir
    delete e.junmanAirDir
    onLand(move,damage)
  }
  // An impact has no energy/ordinary-hit hooks, no launch marker and no recursive splash.
  // Freeze a snapshot: new summons from a splash kill are not retroactive targets.
  function splash(origin,amount,targets,arena,eligible,apply){
    if(!(amount>0))return
    for(const e of targets.slice()){
      if(e===origin||!(e.hp>0)||e.dead||e.dying||e.eaten||e.caught||e.spawn>0||e.spawnGuard>0||!eligible(e))continue
      if(Math.abs(e.x-origin.x)>SLAM_RADIUS)continue
      if(arena?e.z>28:Math.abs(e.y-e.floor)>28||Math.abs(e.floor-origin.floor)>28)continue
      apply(e,amount,Math.sign(e.x-origin.x)||1)
    }
  }
  // A death/revival must not inherit a pending slam from an earlier life.
  function cancelPending(targets){
    for(const e of targets){
      delete e.junmanAir;delete e.junmanAirDir;delete e.junmanSlamDamage;delete e.junmanFieldFlight;delete e.junmanPull
      cancelBoss(e)
    }
  }
  // Second K is directional and owns its immutable origin, facing, screen edge.
  const FIELD_DAMAGE=70,FIELD_STUN=1.5,FIELD_WIND=.08,FIELD_CHARGE=1.1,FIELD_PULL=430
  function fieldPower(time){
    const q=clamp(time/FIELD_CHARGE)
    return {power:q,damage:Math.round(FIELD_DAMAGE+30*q),stun:.5+q}
  }
  function beginFieldCharge(x,dir){return {x,dir,time:0,targets:new Map()}}
  function releasePull(c){
    if(!c)return
    for(const e of c.targets.keys())delete e.junmanPull
    c.targets.clear()
  }
  function gather(c,targets,origin,dir,dt,arena,eligible,bound,onAcquire){
    // Already airborne, casting an invulnerable move or committed to a scripted
    // transition is not eligible. The world and already released shots still run.
    for(const [e] of c.targets){
      if(!targets.includes(e)||!e.hp||e.dead||e.dying||e.eaten||e.caught||!eligible(e)){
        delete e.junmanPull;c.targets.delete(e)
      }
    }
    for(const e of targets.slice().sort((a,b)=>(a.x-b.x)*dir)){
      const d=(e.x-origin)*dir
      if(c.targets.size>=5)break
      if(c.targets.has(e)||d<0||d>FIELD_PULL||!e.hp||e.dead||e.dying||e.eaten||e.caught||e.elite||e.spawn>0||e.spawnGuard>0||e.junmanAir||e.junmanFieldFlight||!eligible(e))continue
      const used=new Set(c.targets.values());let slot=0;while(used.has(slot))slot++
      const desired=origin+dir*(118+58*slot),limit=bound(e,desired)
      if((limit-origin)*dir<92||Math.abs(limit-desired)>22)continue
      c.targets.set(e,slot);e.junmanPull=true;onAcquire(e)
    }
    for(const [e,slot] of c.targets){
      const wanted=origin+dir*(118+58*slot),end=bound(e,wanted)
      if((end-origin)*dir<92||Math.abs(end-wanted)>22){delete e.junmanPull;c.targets.delete(e);continue}
      e.x+=clamp(end-e.x,-780*dt,780*dt)
      if(arena){e.dx=0;e.vz=0;e.z=0}
      else{e.push=0;e.vy=0;e.y=e.floor;e.prep=e.swing=0}
    }
  }
  function drawFieldGather(ctx,x,y,dir,q,time){
    ctx.save();ctx.translate(x+dir*38,y-76);ctx.scale(dir,1);ctx.lineCap='round'
    const r=30+q*32
    ctx.strokeStyle=q>.95?'#fff6bd':'#75fbfb';ctx.lineWidth=3+q*4;ctx.globalAlpha=.85
    for(let i=0;i<3;i++){
      const u=(time*2.8+i/3)%1
      ctx.beginPath();ctx.ellipse(8+u*FIELD_PULL,0,r*(.6+u*.75),18+u*64,0,-Math.PI/2,Math.PI/2);ctx.stroke()
    }
    for(let i=0;i<20;i++){
      const u=1-(time*(1.25+q)+i/20)%1,dx=u*FIELD_PULL,dy=Math.sin(i*3.2)*(18+u*70)
      ctx.globalAlpha=(1-u)*.75+.10;ctx.strokeStyle=i%3?'#85faff':'#fff6cf';ctx.lineWidth=2+i%3
      ctx.beginPath();ctx.moveTo(dx,dy);ctx.lineTo(Math.max(0,dx-48-u*35),dy*.7);ctx.stroke()
    }
    ctx.globalAlpha=.75;ctx.fillStyle='#123a51';ctx.fillRect(-50,-112,100,11)
    ctx.fillStyle='#fff4a6';ctx.fillRect(-48,-110,96*q,7)
    ctx.restore()
  }
  function drawPullMark(ctx,e,x,y,time){
    if(!e.junmanPull)return
    ctx.save();ctx.translate(x,y-e.h*.50);ctx.strokeStyle='#91fff1';ctx.shadowColor='#46e8e3';ctx.shadowBlur=10
    ctx.lineWidth=3;ctx.globalAlpha=.75
    ctx.beginPath();ctx.ellipse(0,24,Math.max(30,e.h*.45),12,0,0,tau);ctx.stroke()
    ctx.globalAlpha=.6;ctx.beginPath();ctx.ellipse(0,-18,Math.max(34,e.h*.49),18,Math.sin(time*7)*.18,0,tau);ctx.stroke()
    ctx.shadowBlur=0;ctx.fillStyle='#d0fff8'
    for(let i=0;i<4;i++){const a=time*4+i*tau/4,px=Math.cos(a)*e.h*.49,py=Math.sin(a)*28-22
      ctx.fillRect(px-2,py-2,4,4)}
    ctx.restore()
  }
  function fieldSpec(origin,dir,edge){
    return {junmanFieldBurst:true,noEnergy:true,fieldOrigin:origin,fieldEdge:edge,dir,reach:Math.max(0,(edge-origin)*dir)}
  }
  function fieldFront(a,e){
    if(!a?.junmanFieldBurst)return true
    const d=(e.x-a.fieldOrigin)*a.dir
    return d>=0&&d<=Math.abs(a.fieldEdge-a.fieldOrigin)&&e.hp>0&&!e.dead&&!e.dying&&!e.eaten&&!e.caught&&!(e.spawn>0)&&!(e.spawnGuard>0)
  }
  function launchField(e,a,edge,arena=false){
    if(!a?.junmanFieldBurst||e.junmanFieldFlight||e.junmanAir||!(e.hp>0)||!fieldFront(a,e))return false
    // Make the furthest opponent the outer slot; following opponents
    // land just inside it instead of stacking at one coordinate.
    const landings=a.fieldLandings??=new Map(),key=arena?'arena':e.floor
    const slot=landings.get(key)||0;landings.set(key,slot+1)
    const inner=edge-a.dir*slot*68
    const to=a.dir>0?Math.max(e.x,inner):Math.min(e.x,inner)
    e.junmanFieldFlight={from:e.x,to,start:arena?e.z:e.y,t:0,life:.42,arena,stun:a.fieldStun??FIELD_STUN}
    if(arena){e.dx=0;e.vz=0}
    else{e.push=0;e.vy=0;e.prep=e.swing=0;e.stun=Math.max(e.stun||0,.42)}
    if('attackMove'in e)e.attackMove=0
    return true
  }
  function tickField(e,dt,onLand){
    const f=e?.junmanFieldFlight;if(!f)return false
    const u=clamp((f.t+=dt)/f.life),arc=4*68*u*(1-u)
    e.x=f.from+(f.to-f.from)*(1-(1-u)**2)
    if(f.arena)e.z=f.start*(1-u)+arc
    else e.y=f.start+(e.floor-f.start)*u-arc
    if(u===1){
      if(f.arena){e.z=0;e.vz=0}
      else{e.y=e.floor;e.vy=0;e.stun=Math.max(e.stun||0,f.stun)}
      delete e.junmanFieldFlight;onLand(f.stun)
    }
    return true
  }
  function drawFieldAura(ctx,x,y,time,ready){
    ctx.save();ctx.translate(x,y);ctx.lineCap='round'
    const r=ready?76:54
    ctx.strokeStyle=ready?'#64f9ef':'#7aceeb';ctx.lineWidth=ready?3.4:2.3
    ctx.globalAlpha=.7;ctx.beginPath();ctx.ellipse(0,-6,r,r*.18,0,0,tau);ctx.stroke()
    for(let i=0;i<8;i++){
      const u=(time*2+i/8)%1,a=i*tau/8+time*2
      ctx.strokeStyle=i%2?'#c8ffff':'#37d5ed';ctx.globalAlpha=(1-u)*.78
      ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.8,-30-u*90);ctx.lineTo(Math.cos(a)*r*.65,-62-u*90);ctx.stroke()
    }
    ctx.restore()
  }
  function drawFieldPunch(ctx,x,y,dir,progress,range,draw){
    const u=clamp(progress)
    if(u<.19){draw(2,x,y,dir);charge(ctx,x,y,u/.19,dir,0);return}
    draw(13,x,y,dir)
    if(u>.83)return
    const t=clamp((u-.19)/.64),len=Math.max(60,range*Math.min(1,t*4))
    ctx.save();ctx.translate(x+dir*35,y-92);ctx.scale(dir,1)
    ctx.globalAlpha=(1-t)**.75
    const grad=ctx.createLinearGradient(0,0,Math.max(1,len),0)
    grad.addColorStop(0,'#fff1afdd');grad.addColorStop(.25,'#7bf9ffa0');grad.addColorStop(1,'#22badf08')
    ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(len,-110);ctx.lineTo(len,110);ctx.lineTo(0,12);ctx.closePath();ctx.fill()
    ctx.strokeStyle='#86f8ff';ctx.lineWidth=7
    for(let i=0;i<4;i++){const fx=len*(.24+i*.24);ctx.beginPath();ctx.ellipse(fx,0,18+i*7,35+i*19,0,-Math.PI/2,Math.PI/2);ctx.stroke()}
    ctx.strokeStyle='#fff6cd';ctx.lineWidth=3
    for(let i=0;i<12;i++){let v=(i-5.5)*11;ctx.beginPath();ctx.moveTo(5,v*.25);ctx.lineTo(len*(.72+i%3*.12),v);ctx.stroke()}
    ctx.restore()
  }
  function bossLaunch(e,a,dir,left,right){
    if(type(a)!=='kick'||e.junmanFlight||!(e.hp>0))return false
    e.junmanFlight={from:e.x,y:e.y,to:clamp(e.x+dir*142,left,right),t:0,life:.48}
    return true
  }
  function cancelBoss(e){
    if(!e?.junmanFlight)return
    e.y=e.junmanFlight.y
    delete e.junmanFlight
  }
  function tickBoss(e,dt,onLand){
    const f=e?.junmanFlight
    if(!f)return false
    const u=clamp((f.t+=dt)/f.life)
    e.x=f.from+(f.to-f.from)*(1-(1-u)**2)
    e.y=f.y-4*68*u*(1-u)
    if(u===1){cancelBoss(e);onLand()}
    return true
  }
  function charge(ctx,x,y,q,dir,time){
    const full=q>=.9,col=full?'#ffd35c':'#79edff',r=35+q*36
    ctx.save();ctx.translate(x,y-12);ctx.lineCap='round'
    ctx.globalAlpha=.5+q*.35;ctx.strokeStyle=col;ctx.lineWidth=2+q*3
    for(let i=0;i<2;i++){
      ctx.beginPath();ctx.ellipse(0,-3-i*10,r+(i?20:0),8+i*4,time*.15,0,tau);ctx.stroke()
    }
    for(let i=0;i<16;i++){
      const u=(time*(1.4+q*2)+i/16)%1,angle=i*tau/16+time*.6
      const sx=Math.cos(angle)*(96-55*u),sy=-78+Math.sin(angle)*(83-48*u)
      ctx.globalAlpha=(1-u)*(.35+q*.65)
      ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx*.70,sy+(-78-sy)*.3);ctx.stroke()
    }
    if(full){
      const pulse=(time*2.7)%1
      ctx.globalAlpha=(1-pulse)*.72;ctx.strokeStyle='#fff4c7';ctx.lineWidth=4
      ctx.beginPath();ctx.ellipse(0,-53,48+pulse*53,58+pulse*22,0,0,tau);ctx.stroke()
      ctx.globalAlpha=.58;ctx.lineWidth=2;ctx.strokeStyle='#e8ae39'
      for(let j=0;j<8;j++){
        const a=j*tau/8
        ctx.beginPath();ctx.moveTo(Math.cos(a)*78,-56+Math.sin(a)*88);ctx.lineTo(Math.cos(a)*61,-56+Math.sin(a)*65);ctx.stroke()
      }
    }
    ctx.restore()
  }
  // Same approved sprite atlas. Poses 2/11/12/13 are crouch/uppercut/flying
  // kick/forward punch. Transforms are presentation only, pivoting at the feet.
  function render(ctx,x,y,dir,q,a,progress,time,draw,sheet=null,fieldCharge=null){
    // Dedicated cells are normalized to 320x320 with feet at y=302.
    // The existing atlas remains the immediate fallback if the optional art is absent.
    function poseAt(pose,special,x=0,y=0,dir=1){
      if(!sheet?.naturalWidth||special<0){draw(pose,x,y,dir);return}
      const size=190,cell=320
      ctx.save();ctx.translate(x,y);ctx.scale(dir,1)
      ctx.drawImage(sheet,special%3*cell,Math.floor(special/3)*cell,cell,cell,-size/2,-size*302/cell,size,size)
      ctx.restore()
    }
    const kind=type(a),power=a?.junmanCharge??0
    if(fieldCharge){const q=fieldPower(fieldCharge.time).power;drawFieldGather(ctx,x,y,fieldCharge.dir,q,time);poseAt(2,1,x,y,fieldCharge.dir);return true}
    if(a?.junmanFieldBurst){drawFieldPunch(ctx,x,y,dir,progress,Math.abs(a.fieldEdge-a.fieldOrigin),draw);return true}
    if(q>0&&!a){
      charge(ctx,x,y,q,dir,time)
      ctx.save();ctx.translate(x,y)
      ctx.rotate(dir*(-.045*q));ctx.scale(1+.055*q,1-.055*q)
      poseAt(q>.24?2:7,q>.12?0:-1,0,0,dir);ctx.restore()
      return true
    }
    if(!['upper','kick','air','blast','slam'].includes(kind)&&!(a?.junmanCharge>=0))return false
    const u=clamp(progress),style=kind==='upper'?'upper':kind==='blast'?'blast':'kick'
    const strong=kind==='kick'||kind==='slam',weight=strong?1:style==='upper'?1.12:kind==='air'?.65:.55+.35*power
    const force=Math.sin(Math.PI*clamp(u*1.25))
    const contact=a?.hit?.size>0||a?.attack?.hit?.size>0
    // U is an immediate attack on keydown. Only a sub-frame coiled pose, never a charge loop.
    const wind=u<(style==='upper'?.025:.10)&&!contact
    const pose=style==='upper'?(wind?2:11):style==='blast'?13:(u<.10?2:u>.78?10:12)
    const special=style==='upper'?(wind?1:u<.84?2:-1):
      kind==='slam'?(u<.10?4:u<.88?5:-1):
      style==='kick'?(u<.10?0:u<.82?3:-1):-1
    ctx.save()
    if(u>(style==='upper'?.015:.12)&&u<.85){
      const count=style==='upper'?4:3
      for(let i=count;i>=1;i--){
        ctx.globalAlpha=.077*(count+1-i)*weight*(1-u)
        const off=style==='upper'?i*6:i*23
        poseAt(pose,special,x-dir*off,y+(style==='upper'?i*29:kind==='slam'?-i*21:0),dir)
      }
    }
    ctx.restore()
    if(kind==='slam')drawSlamTrail(ctx,x,y,dir,u)
    ctx.save();ctx.translate(x,y)
    if(style==='upper')ctx.scale(1-.07*force,1+.16*force)
    else if(kind==='slam'){ctx.rotate(dir*(wind?-.15:.11*(1-u)));ctx.scale(1-.06*force,1+.14*force)}
    else ctx.transform(1+.15*force,0,dir*-.06*force,1-.045*force,0,0)
    poseAt(pose,special,0,0,dir);ctx.restore()
    if(u>(style==='upper'?0:.09)&&u<.9){
      ctx.save();ctx.translate(x,y-80);ctx.scale(dir,1);ctx.lineCap='round'
      ctx.globalAlpha=(1-u)*.9*weight;ctx.strokeStyle=style==='upper'?'#9ef5ff':strong?'#ffd253':'#80ddff';ctx.lineWidth=24*weight
      ctx.beginPath()
      if(style==='upper'){ctx.moveTo(15,61);ctx.bezierCurveTo(72,48,123,-44,52,-150)}
      else if(kind==='slam'){ctx.moveTo(6,-86);ctx.bezierCurveTo(60,-70,95,5,54,120)}
      else if(style==='blast'){ctx.moveTo(15,0);ctx.lineTo(105+u*90,0)}
      else{ctx.moveTo(-10,40);ctx.quadraticCurveTo(102,54,143,-27)}
      ctx.stroke()
      if(style==='upper'){ctx.globalAlpha=(1-u)*.22;ctx.strokeStyle='#2acbe9';ctx.lineWidth=46;ctx.stroke();ctx.globalAlpha=(1-u)*.92}
      ctx.strokeStyle='#fff9e3';ctx.lineWidth=5*weight
      ctx.stroke()
      ctx.globalAlpha*=(1-u)
      ctx.lineWidth=3;ctx.strokeStyle=style==='upper'?'#9feaff':'#fff4be'
      if(style==='upper'&&u<.50){
        // A fan emanates from the actual rising fist, then dissolves along its path.
        const originY=-52-u*44
        for(let j=0;j<7;j++){
          const dx=(j-3)*14,dy=-45-Math.abs(j-3)*8
          ctx.beginPath();ctx.moveTo(44+dx*.25,originY);ctx.lineTo(44+dx,originY+dy*(.7+u));ctx.stroke()
        }
      }
      for(let j=0;j<5;j++){
        ctx.beginPath()
        if(style==='upper'){ctx.moveTo(24+j*14,35-u*30);ctx.lineTo(29+j*13,-96-j*8)}
        else if(kind==='slam'){ctx.moveTo(13+j*15,-88);ctx.lineTo(43+j*14,85+u*30)}
        else{ctx.moveTo(-48-j*16,-18+j*12);ctx.lineTo(98+j*7,-28+j*12)}
        ctx.stroke()
      }
      ctx.restore()
    }
    return true
  }
  function tilt(e,arena=false){
    if(e.junmanFieldFlight){const f=e.junmanFieldFlight;return Math.sign(f.to-f.from||1)*.45*Math.sin(Math.PI*clamp(f.t/f.life))}
    if(e.junmanFlight){
      const f=e.junmanFlight,u=clamp(f.t/f.life)
      return Math.sign(f.to-f.from||1)*.23*Math.sin(Math.PI*u)
    }
    if(!e.junmanAir)return 0
    const height=arena?e.z:Math.max(0,e.floor-e.y),v=arena?e.vz:-e.vy
    const strength=clamp(height/70),dir=e.junmanAirDir||1
    return dir*strength*(e.junmanAir==='slam'?.50:e.junmanAir==='kick'?.44: .32*Math.cos(v/880*Math.PI))
  }
  function tumble(ctx,e,x,y,arena=false){
    if(!e.junmanAir&&!e.junmanFieldFlight)return
    const height=arena?e.z:Math.max(0,e.floor-e.y)
    const t=clamp(height/80),slam=e.junmanAir==='slam'
    ctx.translate(x,y-e.h*.48);ctx.rotate(tilt(e,arena))
    ctx.scale(1-t*(slam?.08:.05),1+t*(slam?.1:.06))
    ctx.translate(-x,-y+e.h*.48)
  }
  function drawGroundRing(ctx,x,y,u,power){
    const r=(22+145*clamp(u))*power
    ctx.save();ctx.translate(x,y);ctx.lineCap='round'
    ctx.globalAlpha=(1-u)**1.1
    ctx.strokeStyle='#ffe284';ctx.lineWidth=6*(1-u)+1
    ctx.beginPath();ctx.ellipse(0,0,r,r*.20,0,0,tau);ctx.stroke()
    ctx.strokeStyle='#fff7d9';ctx.lineWidth=2.5
    ctx.beginPath();ctx.ellipse(0,0,r*.74,r*.14,0,0,tau);ctx.stroke()
    if(power>=1){ctx.strokeStyle='#ffbb58';ctx.lineWidth=3.5;ctx.globalAlpha=(1-u)*.65;ctx.beginPath();ctx.ellipse(0,0,r*1.22,r*.25,0,0,tau);ctx.stroke()}
    // Deterministic radial dust; it is cosmetic and never enters collision.
    ctx.fillStyle='#e2c4a0'
    for(let i=0;i<12;i++){
      const a=i*tau/12,v=(.52+((i*7)%5)*.13)
      ctx.globalAlpha=(1-u)*.62
      ctx.beginPath();ctx.ellipse(Math.cos(a)*r*v,Math.sin(a)*r*.15-Math.sin(u*Math.PI)*18*v,
        (7+5*u)*power,(3+3*u)*power,0,0,tau);ctx.fill()
    }
    ctx.restore()
  }
  // Pure presentation. Coalesce only nearly coincident foot/target impacts;
  // the true target landing is always centered on the actual AOE origin.
  const SLAM_FX_LIFE=.78
  function queueSlam(list,x,y,heavy,arena=false){
    const existing=list.find(f=>(arena?['junman-crack','junman-foot'].includes(f.kind):f.junmanCrack||f.junmanFoot)&&
      Math.abs(f.x-x)<=28&&Math.abs(f.y-y)<=14&&(arena?f.life-f.t:f.age)<.18)
    if(existing&&!heavy&&(arena?existing.kind==='junman-crack':existing.junmanCrack))return
    const data=arena?{kind:heavy?'junman-crack':'junman-foot',x,y,life:SLAM_FX_LIFE,t:SLAM_FX_LIFE,vx:0,vy:0}:
      {x,y,junmanCrack:heavy,junmanFoot:!heavy,age:0,end:SLAM_FX_LIFE}
    if(existing)Object.assign(existing,data)
    else list.push(data)
  }
  function heroLanded(hero,emit){
    if(!hero.junmanLanding)return false
    hero.junmanLanding=false;emit();return true
  }
  function drawCrack(ctx,x,y,u,heavy=true){
    u=clamp(u)
    const r=heavy?SLAM_RADIUS:78,fade=(1-u)**.46,depth=heavy?34:24
    const hot=heavy?'#ffca53':'#b9f5ff',core=heavy?'#fff5bc':'#effdff'
    const wave=r*(.36+.64*(1-(1-Math.min(1,u*3))**3))
    ctx.save();ctx.translate(x,y);ctx.lineCap='round';ctx.lineJoin='round'
    // Deep, dark cracks with bright molten edges persist for the full effect.
    ctx.globalAlpha=fade*.9;ctx.fillStyle=heavy?'#2c182e55':'#102a3e55'
    ctx.beginPath();ctx.ellipse(0,0,r,depth,0,0,tau);ctx.fill()
    for(let i=0;i<9;i++){
      const a=i*tau/9+.19,dx=Math.cos(a)*r,dy=Math.sin(a)*depth,bend=(i%2?1:-1)*9
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(dx*.29,dy*.32+bend);ctx.lineTo(dx*.62,dy*.68-bend*.7);ctx.lineTo(dx,dy)
      ctx.strokeStyle='#20182b';ctx.lineWidth=heavy?11:8;ctx.stroke()
      ctx.strokeStyle=hot;ctx.lineWidth=heavy?4.7:3.4;ctx.stroke()
      ctx.beginPath();ctx.moveTo(dx*.29,dy*.32+bend);ctx.lineTo(dx*.59+Math.sin(a)*13,dy*.51-bend*1.8)
      ctx.strokeStyle='#231b32';ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle=core;ctx.lineWidth=2;ctx.stroke()
    }
    // Ring never exceeds the actual AOE radius; the smaller cyan ring denotes foot-only FX.
    ctx.globalAlpha=fade;ctx.strokeStyle='#2b2031';ctx.lineWidth=heavy?13:10
    ctx.beginPath();ctx.ellipse(0,-4,wave,depth*(wave/r),0,0,tau);ctx.stroke()
    ctx.strokeStyle=hot;ctx.lineWidth=heavy?8:6;ctx.stroke()
    ctx.strokeStyle=core;ctx.lineWidth=3;ctx.stroke()
    ctx.globalAlpha=fade*.70;ctx.beginPath();ctx.ellipse(0,-3,wave*.79,depth*.62*(wave/r),0,0,tau);ctx.stroke()
    // Side plumes leave the center / fighter readable. Dust and rocks follow deterministic arcs.
    for(let i=0;i<16;i++){
      const a=i*tau/16,spread=.24+.72*u,s=Math.cos(a),z=Math.sin(a)
      const px=s*r*spread,base=z*depth*.86,peak=(heavy?82:59)*(0.65+(i%4)*.13)
      const rise=Math.sin(Math.PI*Math.min(1,u*1.12))*peak
      if(Math.abs(s)>.38){
        ctx.globalAlpha=fade*.48;ctx.fillStyle=heavy?'#f7d39b':'#c7eced'
        ctx.beginPath();ctx.ellipse(px,base-rise*.72,9+13*u,11+15*u,.32*s,0,tau);ctx.fill()
        ctx.globalAlpha=fade*.7;ctx.strokeStyle=hot;ctx.lineWidth=2
        ctx.beginPath();ctx.moveTo(px*.78,base);ctx.quadraticCurveTo(px,base-rise*.52,px+s*13,base-rise);ctx.stroke()
      }
      ctx.globalAlpha=fade;ctx.fillStyle=heavy?'#ba8055':'#8bb5bf';ctx.strokeStyle='#2e2031';ctx.lineWidth=2.8
      const py=base-rise*.88
      ctx.beginPath();ctx.moveTo(px-7,py+4);ctx.lineTo(px-5,py-7);ctx.lineTo(px+8,py-4);ctx.lineTo(px+11,py+6);ctx.closePath();ctx.fill();ctx.stroke()
      ctx.strokeStyle=core;ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(px-5,py-6);ctx.lineTo(px+7,py-4);ctx.stroke()
    }
    ctx.restore()
  }
  function drawSlamTrail(ctx,x,y,dir,u){
    const f=(1-u)**.55
    if(!(f>0)||u>.91)return
    ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.lineCap='round'
    for(let j=0;j<3;j++){
      const d=34+j*14,l=118+18*j
      ctx.globalAlpha=f*(.74-j*.14)
      ctx.beginPath();ctx.moveTo(-d-14,-l);ctx.bezierCurveTo(-d-24,-l*.62,-d-7,-30,-d,-2)
      ctx.strokeStyle='#302140';ctx.lineWidth=14-j*2;ctx.stroke()
      ctx.strokeStyle='#ffd45a';ctx.lineWidth=9-j*2;ctx.stroke()
      ctx.strokeStyle='#fff9d7';ctx.lineWidth=3;ctx.stroke()
      ctx.beginPath();ctx.moveTo(d+12,-l+10);ctx.bezierCurveTo(d+28,-l*.57,d+4,-30,d,-3)
      ctx.strokeStyle='#36253d';ctx.lineWidth=13-j*2;ctx.stroke()
      ctx.strokeStyle='#ffe278';ctx.lineWidth=8-j*2;ctx.stroke()
      ctx.strokeStyle='#ffffec';ctx.lineWidth=3;ctx.stroke()
      ctx.beginPath();ctx.moveTo(d-9,-17);ctx.lineTo(d,-2);ctx.lineTo(d+12,-15);ctx.stroke()
    }
    ctx.restore()
  }
  return Object.freeze({type,active,upperTarget,SLAM_RADIUS,splash,drawCrack,queueSlam,heroLanded,cancelPending,FIELD_DAMAGE,FIELD_STUN,FIELD_WIND,FIELD_CHARGE,FIELD_PULL,fieldPower,beginFieldCharge,releasePull,gather,drawPullMark,fieldSpec,fieldFront,launchField,tickField,drawFieldAura,launch,landed,bossLaunch,cancelBoss,tickBoss,render,drawGroundRing,tilt,tumble})
})()
