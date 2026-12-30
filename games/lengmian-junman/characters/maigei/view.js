function createBladeView(world){
  const TAU=Math.PI*2,W=1280,H=720
  const {ctx,art,me,skills,deck}=world
  const {sword,drawRadius}=skills
  const knight=kit.style==='blade',slash=kit.ultimate
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),sign=x=>x<0?-1:1
  const ink='#0c1025',cream='#fff6df',gold='#ffdb58',mint='#63f7cc',red='#ff5758'
  function rect(x,y,w,h,color,r=0,border='',width=2){
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    paint(color,border,width)
  }
  function paint(fill,line,width){
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke()}
  }
  function oval(x,y,rx,ry,color,border='',width=2){
    ctx.beginPath()
    ctx.ellipse(x,y,rx,ry,0,0,TAU)
    paint(color,border,width)
  }
  function path(points,color,line='',width=2){
    ctx.beginPath()
    for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
    if(color)ctx.closePath()
    paint(color,line,width)
  }
  function label(text,x,y,size,color=cream,align='center',outline=0){
    ctx.font='900 '+size+'px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
    ctx.textAlign=align
    ctx.textBaseline='middle'
    if(outline){ctx.strokeStyle=ink;ctx.lineWidth=outline;ctx.strokeText(text,x,y)}
    ctx.fillStyle=color
    ctx.fillText(text,x,y)
  }
  function sprite(sheet,frame,x,y,height,dir,anchor=.5){
    const [sx,sy,sw,sh]=frame
    const width=sw*height/sh
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(dir,1)
    ctx.drawImage(art[sheet],sx,sy,sw,sh,-width*anchor,-height,width,height)
    ctx.restore()
  }
  // Display-only sampling; never move the real actor or change hit timing.
  const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)}
  const pulse=u=>Math.sin(clamp(u,0,1)*Math.PI)
  const ground=()=>world.grounded??me.z<=.5
  let motion=null
  function sampleMotion(){
    const t=world.time,g=ground()
    if(!motion||t<motion.t||Math.abs(me.x-motion.x)>180||t-motion.t>.5){
      motion={t,x:me.x,g,dist:0,run:0,land:-1,turn:-1,dir:me.dir}
      return motion
    }
    const dt=Math.max(0,t-motion.t),dx=Math.abs(me.x-motion.x)
    if(g&&!motion.g)motion.land=t
    if(me.dir!==motion.dir){motion.turn=t;motion.dir=me.dir}
    // Actual travelled distance, not a global clock. No sprint in place.
    const moving=skills.running&&g&&dx>.05
    if(moving)motion.dist=(motion.dist+dx)%180
    if(dt)motion.run+=(Number(moving)-motion.run)*(1-Math.exp(-dt*19))
    Object.assign(motion,{t,x:me.x,g})
    return motion
  }
  // Foot-pivoted shear keeps the source sprite and floor contact intact.
  function bodyTransform(x,y,d,m,draw){
    ctx.save()
    ctx.translate(x+d*(m.ahead||0),y-(m.lift||0))
    ctx.transform(m.sx??1,0,-d*(m.lean||0),m.sy??1,0,0)
    draw()
    ctx.restore()
  }
  function knightFrame(pose,x,y,d,m={}){
    bodyTransform(x,y,d,m,()=>sprite('maigei',
      [pose%4*256,Math.floor(pose/4)*256,256,256],0,185*5/256,185,-d))
  }
  function fighterFrame(pose,x,y,dir,bob){
    if(knight){
      sprite('maigei',[pose%4*256,Math.floor(pose/4)*256,256,256],x,y,185+bob,-dir)
    }else world.fighterFrame(pose,x,y,dir,bob)
  }

  const swordFrames=[
    [25,128,483,407,145,.46],[517,118,722,417,151,.57],
    [20,710,626,487,157,.57],[737,602,484,611,202,.29]
  ]
  const moonFrames=[
    [10,203,593,366,132,.55],[746,25,508,506,200,.25],
    [3,637,537,557,198,.56],[584,798,654,440,147,.56]
  ]
  // Effective alpha bottoms measured from the approved original atlas.
  const weaponBottom={'maigei-skills':[402,412,482,607],'maigei-slash':[360,502,552,432]}
  function weapon(sheet,frame,x,y,d,m={}){
    const [sx,sy,w,h,height,anchor]=frame
    const index=(sheet==='maigei-skills'?swordFrames:moonFrames).indexOf(frame)
    const gap=h-(weaponBottom[sheet]?.[index]??h)
    bodyTransform(x,y,d,m,()=>sprite(sheet,[sx,sy,w,h],0,height*gap/h,height,-d,anchor))
  }
  function dragonArt(a,x,y){
    const camera=world.camera||0
    const t=a.t,d=a.dir
    const u=clamp((t-.235)/.168,0,1)
    const down=clamp((t-slash.peak)/(slash.impact-slash.peak),0,1)
    if(t>.369){
      const amount=clamp((t-.369)/.16,0,1)
      const opacity=amount*clamp((a.life-t)/.165,0,1)
      const width=(366+down*96)*(.68+amount*.32)
      const cx=clamp(x+d*(161+(a.reach*.55-161)*down),camera+width*.5,camera+W-width*.5)
      const cy=138+down*61
      ctx.save()
      ctx.globalAlpha=opacity
      ctx.translate(cx,cy)
      ctx.scale(d,1)
      ctx.shadowBlur=18
      ctx.shadowColor='#0fc7cb'
      ctx.drawImage(art['azure-dragon'],-width/2,0,width,width*2/3)
      ctx.restore()
      if(down>0){
        ctx.save()
        ctx.translate(x,world.floor-27)
        ctx.scale(d,1)
        ctx.globalAlpha=opacity
        for(const [i,color] of [mint,cream,gold].entries()){
          ctx.beginPath()
          ctx.moveTo(-72,-333)
          ctx.quadraticCurveTo(173,-375,a.reach-i*14,-355+369*down)
          ctx.quadraticCurveTo(167,-328+i*13,-72,-333)
          paint(color,'',1)
        }
        ctx.restore()
      }
    }
    if(t<slash.rise){
      const wind=smooth(t/slash.rise)
      weapon('maigei-skills',swordFrames[0],x,y,d,{lean:-.06*wind,sy:1-.075*wind,sx:1+.045*wind})
    }else if(t<.357){
      const rise=smooth((t-slash.rise)/(.357-slash.rise))
      weapon('maigei-skills',swordFrames[3],x,y,d,{lean:-.06*(1-rise),sy:1+.035*rise})
    }else if(!a.landed){
      weapon('maigei-slash',moonFrames[t<.491?1:2],x,y,d,{lean:.055*down,sy:1+.035*down})
    }else{
      const recover=smooth((t-slash.impact)/(a.life-slash.impact))
      weapon('maigei-slash',moonFrames[3],x,y,d,{lean:.045*(1-recover),sx:1+.055*(1-recover),sy:1-.09*(1-recover)})
    }
    if(t>=slash.rise&&t<.462){
      // Light streams from the rim into the raised sword, then the blade changes.
      const f=clamp((t-slash.rise)/.245,0,1)
      const hx=x-d*95,hy=y-177
      ctx.save()
      ctx.shadowColor=mint
      ctx.shadowBlur=20
      path([x-d*25,y-145,x-d*126,y-193],'',mint,5+u*6)
      for(let i=0;i<22;i++){
        const a=i*2.4+t*2,dist=(1-f)*(55+(i%6)*20)
        const vx=Math.cos(a),vy=Math.sin(a)
        path([hx+dist*vx,hy+dist*vy,hx+(dist+19)*vx,hy+(dist+19)*vy],'',i%3?mint:gold,3)
      }
      const r=(5+u*24)*(t>.37?Math.max(0,(.462-t)/.092):1)
      oval(hx,hy,r,r,cream)
      ctx.restore()
    }
    if(world.boss?.stun&&world.boss.bar===2)return
    const tx=camera+clamp(x-camera+((d>0?W-x+camera:x-camera)>294?205:-290)*d,world.boss?.memory?918:482,W-153)
    rect(tx-136,110,272,48,'#092535ed',14,gold,2)
    label(slash.name,tx,135,26,mint,'center',3)
  }
  // Glasses anchors in each 256px atlas cell (run, sword strikes, shout).
  const angryEyes={run:[66,66,-.19],8:[108,81,-.16],9:[113,78,-.15],10:[109,70,-.13],14:[98,51,-.24]}
  function angryPose(x,y,dir,pose,whip=false){
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(-dir*185/256,185/256)
    ctx.translate(-128,-256)
    ctx.save()
    if(whip){
      // Keep the gauntlet, leaving the sword outside the whip pose.
      path([0,0,256,0,256,256,0,256,0,186,82,148,71,108,0,108],'')
      ctx.clip()
    }
    ctx.shadowColor='#ff3318'
    ctx.shadowBlur=10
    ctx.drawImage(art.maigei,pose%4*256,Math.floor(pose/4)*256,256,256,0,0,256,256)
    ctx.restore()
    // Expression follows the tilt of the glasses in each pose.
    const [ex,ey,tilt]=angryEyes[pose]||angryEyes.run
    ctx.translate(ex,ey)
    ctx.rotate(tilt)
    oval(2,-3,31,19,'#eb311957')
    for(const side of [-1,1]){
      ctx.save()
      ctx.scale(side,1)
      path([2,-6,28,-11,25,5,6,7],'#9d151f',ink,2)
      path([4,-3,24,-8,20,2,9,3],'#fff6a0')
      path([2,-5,14,-16,34,-18,19,-12,6,-2],'#321423')
      ctx.restore()
    }
    if(pose!==14)path([-7,18,8,15,17,19,1,25],cream,'#4a151d',2)
    ctx.translate(39,-29+Math.sin(world.time*16)*2)
    for(let i=0;i<4;i++){
      ctx.rotate(Math.PI/2)
      const vein=[2,-14,4,-5,14,-3]
      path(vein,'',cream,8)
      path(vein,'','#ed1927',4)
    }
    ctx.restore()
  }
  function drawLasso(a,x,y){
    const e=a.target,dir=sign(e.x-x)
    const cast=clamp(a.t/.1,0,1),pull=clamp((a.t-.1)/.23,0,1)
    const recoil=clamp((a.t-.39)/.13,0,1)
    const drive=cast*12-10*pull+10*Math.sin(recoil*Math.PI)
    const body=x+dir*drive
    const extended=a.t>.035&&recoil<.8
    angryPose(body,y,dir,extended?10:14,extended)
    const hand=body+dir*(extended?34:44),hy=y-(extended?96:95)
    const dx=e.x-hand,dy=(e.y??world.floor-e.z)-(e.h??142)*.54-hy
    const length=Math.hypot(dx,dy)*(1-(1-cast)**2)*(1-recoil)
    if(length<1)return
    ctx.save()
    ctx.translate(hand,hy)
    ctx.rotate(Math.atan2(dy,dx))
    // A taut leather lash with a bright cutting edge, running from the fist to the attacker.
    const grip=Math.min(22,length*.3)
    const width=a.cracked?7:4
    path([0,-width,grip,-width,length,-1,length,1,grip,width,0,width],'#bc3020',ink,4)
    path([grip,-2,length,0,grip,1],'#ffd267')
    rect(-4,-5,grip+4,10,'#442135',3,ink,2)
    for(const at of [0,grip-3])rect(at,-5,3,10,gold)
    for(let i=grip+6;i<length-6;i+=13){
      const h=width*(1-i/length)
      path([i-2,-h,i+2,h],'','#662330',2)
    }
    const snap=a.cracked?1-recoil:1-pull
    if(snap>0)for(const side of [-1,1]){
      const offset=side*(8+9*(1-snap))
      const start=length*(side>0 ? .31:.05)
      path([start,offset,length,offset,start+length*.14,offset+side*4*snap],cream)
    }
    if(a.cracked||cast>.96&&pull<.28){
      const size=a.cracked?47*(1-recoil):24
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4+.24
        ctx.save()
        ctx.translate(length,0)
        ctx.rotate(angle)
        path([0,-6,size*(i%2 ? .6:1),0,0,6],i%2?cream:gold)
        ctx.restore()
      }
      oval(length,0,8,8,cream)
    }
    ctx.restore()
  }
  function swordArt(){
    const {move:a,charge}=skills
    const x=me.x,y=world.floor-me.z,d=a?.dir??me.dir
    if(a?.type==='lasso')return drawLasso(a,x,y)
    if(a?.type==='dragon'){dragonArt(a,x,y);return}
    let pose=0,m={}
    if(charge){
      const u=clamp(charge.time/charge.duration,0,1)
      const radius=drawRadius(u,charge.follow),color=u===1?gold:mint
      m={lean:-.045*u,sy:1-.075*u,sx:1+.045*u,ahead:-5*u}
      oval(x,y-82,radius,radius,color+'15',color,3)
      oval(x,y-4,radius,14,color+'33',color,2)
      rect(x-56,y-172,112,13,ink,6)
      rect(x-53,y-169,106*u,7,u===1?gold:mint,4)
      ctx.shadowColor=gold
      ctx.shadowBlur=22*u
    }else if(a.type==='thrust'){
      // An extend/retract envelope per real thrust; bonus count and spacing
      // are read from the existing executor, not reimplemented here.
      const since=a.index?a.t-kit.punch.start-(a.index-1)*a.spacing:0
      const interval=a.index===a.count?.105:a.spacing
      const drive=a.index?1-smooth(since/interval):0
      pose=a.index&&since<interval*.63?1:0
      const wind=a.index?0:smooth(a.t/kit.punch.start)
      m={lean:.075*drive-.035*wind,ahead:8*drive-4*wind,sx:1+.035*drive,sy:1-.025*wind}
    }else if(a.type==='draw'){
      const cut=a.cut?smooth((a.t-.08)/(a.life-.08)):0
      const wind=a.cut?0:smooth(a.t/.08)
      const snap=a.cut?1-cut:0
      pose=a.cut&&cut<.83?2:0
      m={ahead:7*snap-4*wind,lean:.065*snap-.045*wind,sx:1+.04*snap,sy:1-.035*wind-.025*snap}
    }else if(a.type==='flash'){
      const u=a.released?clamp((a.t-a.wind)/a.travel,0,1):0
      const rest=a.released?smooth((a.t-a.wind-a.travel)/.108):0
      const wind=a.released?0:smooth(a.t/a.wind)
      pose=a.released?(a.crossed?2:1):0
      m={lean:a.released?.085*(1-rest):-.045*wind,sy:1-.045*wind-.025*(1-rest)*Number(a.released),ahead:5*Number(a.released)*(1-rest)}
      if(a.released&&rest<1){
        ctx.save()
        ctx.globalAlpha*=1-rest
        for(let i=0;i<5;i++){
          const h=y-64-i*9
          path([a.from,h,x+d*(73+i*5),h-8],'',i===2?cream:'#6eeaffb9',i===2?6:2)
        }
        ctx.globalAlpha*=.24*(1-u*.45)
        weapon('maigei-skills',swordFrames[0],a.from,y,d)
        ctx.restore()
      }
    }
    weapon('maigei-skills',swordFrames[pose],x,y,d,m)
    if(!pose)label('✦',x-14*d,y-63,charge?24+14*Math.sin(world.time*16):26,gold)
  }
  function bladeEffect(f,ratio){
    if(f.kind==='stab'){
      const tip=f.x+f.dir*f.reach
      path([f.x,f.y-6*ratio,tip,f.y,f.x,f.y+6*ratio],f.color,cream,1)
    }
    if(f.kind==='circle'){
      ctx.save()
      ctx.translate(f.x,f.y)
      ctx.shadowBlur=18
      ctx.shadowColor=f.color
      const r=f.radius*(1-.4*ratio**4)
      oval(0,0,r,r,f.color+'17',f.color,3)
      for(let i=0;i<3;i++){
        const a=i*TAU/3+ratio*4
        ctx.beginPath()
        ctx.arc(0,0,r,a,a+1.83)
        ctx.arc(0,0,r*(1-.13*ratio),a+1.83,a,true)
        paint(i===0?cream:f.color,'',0)
      }
      oval(0,15,r,47,'',cream,5*ratio)
      ctx.restore()
    }
  }

  function drawKnightBase(state){
    const {move:a,anger,running}=skills
    const {x,z,dir,stun}=me,y=world.floor-z,t=world.time
    const g=state.g,d=a?.dir??dir
    let pose=1,m={}
    const land=state.land>=0?1-smooth((t-state.land)/.15):0
    const turn=state.turn>=0?1-smooth((t-state.turn)/.11):0
    if(stun){
      pose=14
      m={lean:-.065,sx:1.025,sy:.945}
    }else if(a){
      // Existing three poses and active window; the last quarter is recovery.
      const u=clamp(a.t/a.life,0,1)
      const drive=pulse(clamp(u/.77,0,1))*.8+(u<.24?.2:0)
      pose=u>.83?8:a.pose
      m={lean:.065*drive,ahead:7*drive,sx:1+.025*drive,sy:1-.035*drive}
    }else if(!g){
      const vz=me.vz||0
      pose=Math.abs(vz)<230?3:2
      m={lean:running?.04:0,sy:1+.025*clamp(vz/850,-1,1)}
    }else if(state.run>.13){
      // The four authored run cells share a stretched stride. Interleave
      // the real knee-up and folded-leg passing poses, at distance-based speed.
      const phase=state.dist/180,i=Math.floor(phase*8)%8
      const cycle=[4,5,2,3,6,7,2,3]
      pose=anger?4+i%4:cycle[i]
      const step=phase*2%1,lift=pose===3?5*pulse(step):0
      m={lean:.025*state.run,ahead:2*state.run,lift,sx:1+.025*pulse(step),sy:1-.035*pulse(step)}
      if(pose!==3&&state.run>.55){
        ctx.save();ctx.globalAlpha*=.18*state.run
        for(let k=0;k<2;k++)
          path([x-d*(31+k*17),y-4-k*3,x-d*(65+k*21),y-2-k*3],'',cream,1.5)
        ctx.restore()
      }
    }else{
      const breath=Math.sin(t*4.6)
      pose=1
      m={lean:-.012*turn,sy:1+breath*.012,sx:1-breath*.006}
    }
    if(g&&land&&!a&&!stun){
      m.sy=(m.sy??1)*(1-.07*land);m.sx=(m.sx??1)*(1+.04*land)
    }
    ctx.save()
    ctx.globalAlpha*=me.immune>0&&Math.sin(t*36)>0?.62:1
    ctx.shadowBlur=sword.boost?23:5
    ctx.shadowColor=sword.boost?mint:'#ffdbae'
    if(anger)bodyTransform(x,y,d,m,()=>angryPose(0,0,d,pose))
    else knightFrame(pose,x,y,d,m)
    ctx.restore()
    if(a){
      const progress=clamp(a.t/a.life,0,1)
      ctx.save()
      ctx.translate(x,y-85);ctx.scale(d,1)
      ctx.globalAlpha*=(1-progress)*Math.min(1,.4+progress*10)
      for(let n=0;n<2;n++){
        ctx.beginPath()
        const start=-1+progress*1.1+n*.25
        ctx.arc(34,0,a.reach*.65-n*12,start,start+1.16)
        paint('',n?cream:'#9beaff',n?3:7)
      }
      ctx.restore()
    }
    if(!world.started){
      const ty=y-204+Math.sin(t*4)*4
      label('1P',x,ty-13,20,mint,'center',6)
      path([x-10,ty,x+10,ty,x,ty+10],mint,ink,2)
    }
  }

  function drawHero(){
    const {move,charge,anger,tooth,running,field}=skills
    const {x,z,dir}=me,y=world.floor-z
    const state=knight?sampleMotion():null
    if(anger){
      const d=sign(anger.x-x)
      for(let i=-2;i<=2;i++){
        const u=(world.time*1.9+i*.23+1)%1
        const sx=x+i*22,sy=y-14-150*u
        path([sx-5,sy,sx+4,sy,sx-d*12,sy-32*(1-u)],i%2?red:gold)
      }
      if(!charge&&!move&&!running&&(knight?state.g:!z)){
        angryPose(x+Math.sin(world.time*59)*1.6,y,d,14)
        return
      }
    }
    if(knight&&(charge||move&&move.type!=='jab')){
      ctx.save()
      swordArt()
      ctx.restore()
      return
    }
    if(knight){drawKnightBase(state);return}
    const pose=me.stun?14:move?move.pose:z>0?(knight?5:3):running?4+Math.floor(world.time*(field&&typeof run!=='undefined'&&run.hero==='lengmian-junman'?18:12))%4:1
    const power=charge?Math.min(charge.time/1.05,1):0
    if(tooth){
      const tx=tooth.x, ty=world.floor-tooth.z-125+Math.sin(world.time*7)*5
      oval(tx,ty,28,28,'#ffcb413a',gold,3)
      rect(tx-18,ty-9,36,20,cream,[4,4,12,12],ink,3)
      path([tx,ty-8,tx,ty+8],'',ink,2)
    }
    if(field&&typeof run!=='undefined'&&run.hero==='lengmian-junman')JunmanImpact.drawFieldAura(ctx,x,y,world.time,!skills.fieldSpent)
    ctx.save()
    if(move?.type==='step'||field&&running){
      for(let i=3;i>0;i--){
        ctx.globalAlpha=.1*(4-i)
        fighterFrame(pose,x-i*28*dir,y,dir,0)
      }
    }
    ctx.globalAlpha=me.immune>0&&Math.sin(world.time*36)>0 ? .62 : 1
    ctx.shadowBlur=power===1||field||sword.boost?23:5
    ctx.shadowColor=power===1?gold:field||sword.boost?mint:'#ffdbae'
    const enhanced=typeof run!=='undefined'&&run.hero==='lengmian-junman'&&
      JunmanImpact.render(ctx,x,y,dir,power,move,move?move.t/move.life:0,world.time,
        (pose,x,y,dir)=>fighterFrame(pose,x,y,dir,0),art['junman-poses'],skills.fieldCharge)
    if(!enhanced){
      if(anger)angryPose(x,y,dir,pose)
      else fighterFrame(pose,x,y,dir,pose===1?Math.sin(world.time*4)*2:0)
    }
    ctx.restore()
    if(power){
      rect(x-48,y-193,96,12,ink,5)
      rect(x-45,y-190,90*power,6,gold,3)
    }
    if(move&&move.type!=='step'&&!enhanced){
      const progress=move.t/move.life
      ctx.save()
      ctx.translate(x,y-85)
      ctx.scale(move.dir,1)
      ctx.globalAlpha=1-progress
      for(let n=0;n<2;n++){
        ctx.beginPath()
        const start=-1+progress*1.1+n*.25
        ctx.arc(34,0,move.reach*.65-n*12,start,start+1.16)
        paint('',n?cream:knight?'#9beaff':gold,n?3:7)
      }
      ctx.restore()
    }
    if(!world.started){
      const ty=y-204+Math.sin(world.time*4)*4
      label('1P',x,ty-13,20,mint,'center',6)
      path([x-10,ty,x+10,ty,x,ty+10],mint,ink,2)
    }
  }
  function drawBook(){
    const colors=['#bbd8ff',gold,'#efbaff']
    const {groups,groupIndex,gradeIndex,bookCards,has,selectedCards}=deck
    rect(0,0,W,H,'#090c21')
    label('麦给  /  海克斯试装',50,61,34,cream,'left')
    label('105 张专属技能卡   ·   最多带两张   ·   仅本次试玩',1222,63,20,mint,'right')
    groups.forEach((name,i)=>{
      rect(49+i*169,112,156,57,i===groupIndex?mint:'#222e49',13)
      label(name,127+i*169,141,23,i===groupIndex?ink:cream)
    })
    rarities.forEach((name,i)=>{
      rect(49+i*180,188,166,50,i===gradeIndex?colors[i]:ink,12,colors[i])
      label(name,132+i*180,214,21,i===gradeIndex?ink:colors[i])
    })
    label('← → 切技能    ↑ ↓ 切品质    1–5 选卡或撤下',1220,214,18,'#bac9e5','right')
    const artFrames=[1,0,1,2,0,3,2]
    bookCards().forEach(([id,unlock,name,desc],i)=>{
      const x=49+i*237,cx=x+111,active=has(id),col=active?mint:colors[gradeIndex]
      rect(x,262,222,297,active?'#153e42':'#1b233e',18,col,active?5:2)
      rect(x+9,272,204,102,col,12)
      const pose=(artFrames[groupIndex]+i)%4
      if(groupIndex===5&&i===4){
        const dragon=art['azure-dragon']
        sprite('azure-dragon',[0,0,dragon.width,dragon.height],cx,371,94,1)
      }else if(groupIndex===5||i===4){
        sprite('maigei-slash',moonFrames[pose],cx,371,94,1)
      }else sprite('maigei-skills',swordFrames[pose],cx,371,94,1)
      rect(x+15,280,33,32,ink,8)
      label(i+1,x+31,297,18,col)
      label(name,cx,401,23,col)
      const lines=desc.match(/.{1,10}/gu)
      lines.forEach((line,n)=>label(line,cx,438+n*24,18,cream))
      label(active?'已装备  ✓':'第 '+unlock+' 关后可抽',cx,536,16,active?mint:'#a8b6d6')
    })
    const picked=Object.values(swordCards).flat().filter(([key])=>has(key)).map(c=>c[2])
    label('已选 '+picked.length+' / 2',52,617,23,mint,'left')
    label(picked.join('  ＋  ')||'空位可保留',189,617,23,cream,'left')
    label('可跨进度试装，不写入冒险存档。选满后可点原卡撤下。',52,661,17,'#adbfdb','left')
    rect(756,595,175,69,'#273252',16)
    label('清空',843,631,23)
    rect(960,595,262,69,mint,16)
    label('确定  ·  返回战场',1091,631,23,ink)
  }
  return {drawHero,drawBook,bladeEffect}
}
