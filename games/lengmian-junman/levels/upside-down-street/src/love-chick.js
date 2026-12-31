// One source of truth for both the aura and the waving pose.
function loveWaving(e){
  return e.type===3&&e.hp>0&&!e.dying&&e.spawn<=0&&!e.stun&&
    e.y>=e.floor-1&&e.vy>=0&&e.lovePhase==='wave'
}
function refreshLoveBuffs(){
  const flags=enemies.filter(loveWaving)
  for(const e of enemies)e.buff=e.hp>0&&!e.dying&&e.spawn<=0&&flags.some(flag=>flag!==e)
}
function restLoveChick(e){
  e.lovePhase='rest';e.loveTime=e.rest
}
function tickLoveChick(e,dt,road){
  e.rushFrom=null
  if(e.hp<=0||e.dying)return
  e.x=clamp(e.x,road[0]+44,road[1]-44)
  e.lovePhase??='rest'
  e.loveTime??=e.rest
  if(e.stun>0||e.y<e.floor-1||e.vy<0){restLoveChick(e);return}
  e.loveTime=max(0,e.loveTime-dt)
  if(e.lovePhase==='rest'){
    e.dir=sign(hero.x-e.x)
    if(!e.loveTime){
      e.lovePhase='wave';e.loveTime=e.wind
      rollEnemyCrit(e)
      // Lock the lane for the whole tell: no homing through a dodge.
      e.rushEnd=clamp(e.x+e.dir*e.reach,road[0]+44,road[1]-44)
    }
  }else if(e.lovePhase==='wave'){
    if(!e.loveTime){
      e.lovePhase='rush';e.loveTime=e.reach/e.speed;e.rushHit=false
      announceEnemyCrit(e)
      sfx('dash',.9)
    }
  }else if(e.lovePhase==='rush'){
    const from=e.x,remaining=(e.rushEnd-e.x)*e.dir
    e.x+=e.dir*min(e.speed*dt,max(0,remaining))
    e.rushFrom=from
    if(!e.loveTime||(e.rushEnd-e.x)*e.dir<=.01)restLoveChick(e)
  }
  e.x=clamp(e.x,road[0]+44,road[1]-44)
}
function hitLoveRush(e){
  // Evaluate only after every flag's phase and all buffs have been updated.
  if(e.rushFrom==null||e.rushHit)return
  if(hero.x>=min(e.rushFrom,e.x)-42&&hero.x<=max(e.rushFrom,e.x)+42&&
     hero.y>e.y-88&&hero.y-122<e.y){
    e.rushHit=true
    damage(Math.round(enemyPower(e)*(e.buff?1.5:1)),e.dir,false,e)
  }
}

// Approved V4 idle/wave/death and V5 horizontal-flag rush; no repainting.
function drawLoveChick(e){
  const sp=spawnPose(e.spawn),wave=loveWaving(e),rush=e.lovePhase==='rush'
  const x=e.x-e.dir*90*(1-sp.drop),y=e.y-(1-sp.drop)*(e.y+e.h+30)
  oval(e.x,e.floor,42*sp.sh,7*sp.sh,'#100d316b')
  spawnBurst(e.x,e.floor,sp,yellow)
  c.save()
  const bob=wave?abs(sin(clock*(field&&run.hero!=='lengmian-junman'?2:10)))*3:0
  move(x,y-bob,(wave?sin(clock*10)*.025:0)+JunmanImpact.tilt(e),-e.dir*sp.sx,sp.sy)
  if(e.flash)c.filter='brightness(3)'
  if(wave||e.buff){c.shadowColor=yellow;c.shadowBlur=wave?10:15}
  // The front toe ends at source y=512; anchor it to the floor, not the lower
  // flag hem. -dir mirrors the left-facing source into the charge direction.
  if(rush)c.drawImage(art.loveChick,0,512,1172,615,-175,-107,246,129)
  else c.drawImage(art.loveChick,wave?512:0,0,512,512,-100,-200,200,200)
  end();c.restore()
  if(sp.t<.9)return
  const top=e.y-(rush?126:209)
  rect(e.x-43,top-3,86,11,ink);rect(e.x-41,top,82*e.hp/e.max,5,yellow)
  text(e.name+(e.buff?' ↑':''),e.x,top-19,17,yellow,5)
  if(wave){
    const f=1-e.loveTime/e.wind
    rect(e.x-41,top+12,82,6,ink);rect(e.x-41,top+12,82*f,6,yellow)
    text('摇旗蓄力',e.x,top-43,16,yellow,4)
    const end=e.rushEnd
    line([e.x,e.floor-3,end,e.floor-3],'#ffcb6888',5)
    chevron(end,e.floor-10,yellow,.6*e.dir)
  }else if(rush){
    text('为爱冲锋',e.x,top-43,16,'#ffacbd',4)
    for(let i=0;i<3;i++)line([e.x-e.dir*(55+i*13),e.y-30-i*18,
      e.x-e.dir*(92+i*13),e.y-30-i*18],'#ffe0afaa',3)
  }
}
function drawLoveDeath(d,x,y,p){
  c.save()
  oval(x,d.floor,53,7,'#100d316b')
  move(x,y-p.hop*10,0,-d.dir,1)
  if(d.age<.075)c.filter='brightness(3)'
  c.drawImage(art.loveChick,1024,0,512,512,-112,-224,224,224)
  end();c.restore()
}
