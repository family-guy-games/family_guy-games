const c=ctx,ink='#18132b',white='#fff9e8',cream='#fff6df',yellow='#ffe047',mint='#63ffcb',red='#ff4265'
const SPAWN_TIME=.46,DEATH_TIME=.62
function easeOutCubic(t){t=clamp(t,0,1);return 1-(1-t)**3}
function easeOutBack(t){t=clamp(t,0,1);const k=2.70158;return 1+(k+1)*(t-1)**3+k*(t-1)**2}
function spawnPose(spawn){
  const t=clamp(1-spawn/SPAWN_TIME,0,1)
  const fall=clamp((t-.14)/.54,0,1),drop=fall*fall
  const land=clamp((t-.68)/.32,0,1),q=sin(clamp(land/.55,0,1)*PI)
  const st=fall*(1-clamp(land/.25,0,1))
  return {t,drop,land,q,st,sx:1+.13*q-.05*st,sy:1-.12*q+.07*st,sh:.35+.65*drop}
}
function spawnBurst(x,floor,sp,tint){
  if(sp.t>=1)return
  if(sp.land<=0){
    c.save();c.globalAlpha=.35+.65*sp.drop
    oval(x,floor,58-24*sp.drop,10-4*sp.drop,null,tint,3)
    c.restore()
    return
  }
  const d=sp.land,k=easeOutCubic(d)
  c.save();c.globalAlpha=(1-d)*(1-d)
  oval(x,floor,34+52*k,7+10*k,null,tint,3)
  for(const s of [-1,1]){
    oval(x+s*(26+58*d),floor-4-d*4,11-d*5,7-d*3,'#fff3d6')
    oval(x+s*(10+40*d),floor-10-d*5,7-d*3,5-d*2,'#fff3d6')
  }
  c.restore()
}
function move(x,y,r=0,s=1,v=s){c.save();c.translate(x,y);c.rotate(r);c.scale(s,v)}
function end(){c.restore()}
function paint(fill,stroke,w=3){
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function poly(pts,f,s,w,closed=true){
  c.beginPath();c.moveTo(pts[0],pts[1])
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  if(closed)c.closePath()
  paint(f,s,w)
}
function line(pts,s,w){poly(pts,null,s,w,false)}
function oval(x,y,a,b,f,s,w){c.beginPath();c.ellipse(x,y,a,b,0,0,PI*2);paint(f,s,w)}
function rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
function text(v,x,y,size,f=white,w=0,limit=900,align='center',stroke=ink){
  c.font='1000 '+size+'px "Heiti SC","STHeiti","PingFang SC","Microsoft YaHei",system-ui,sans-serif'
  c.textAlign=align;c.textBaseline='middle'
  if(w){c.lineWidth=w;c.strokeStyle=stroke;c.strokeText(v,x,y,limit)}
  c.fillStyle=f;c.fillText(v,x,y,limit)
  c.strokeStyle=f;c.lineWidth=size*.021;c.strokeText(v,x,y,limit)
}
function star(x,y,r,n,f,s,w=2){
  const v=[]
  for(let i=0;i<n*2;i++){
    const a=i*PI/n,l=i%2?r*.37:r
    v.push(x+sin(a)*l,y-cos(a)*l)
  }
  poly(v,f,s,w)
}
function chevron(x,y,color,scale=1){
  move(x,y,0,scale)
  poly([-11,-17,0,-17,14,0,0,17,-11,17,2,0],color,ink,3);end()
}
// Frame bounds and foot anchors in the two original transparent atlases.
const frames=[
  [94,7,155,306],[370,20,205,293],[667,80,226,233],[988,6,212,300],
  [21,325,270,290],[378,330,196,285],[652,332,261,283],[1016,329,189,286],
  [43,639,256,291],[370,642,224,288],[647,636,269,294],[997,622,185,308],
  [34,946,263,249],[318,955,305,243],[650,950,273,295],[987,941,218,304]
]
const enemyFrames=[
  [26,18,363,379],[398,51,330,347],[753,0,429,397],[1233,4,307,394],[1574,4,409,394],
  [0,430,391,337],[395,456,318,312],[709,432,519,336],[1153,451,379,317],[1515,437,468,331]
]
function boy(x,y,n,dir=1){
  const [u,v,w,h]=frames[n],s=.546
  // 麦给图集默认朝左，左右移动时要按 facing 再翻一次。
  move(x,y,0,(run.hero==='maigei'?-dir:dir)*s,s)
  if(run.hero==='lengmian-junman')c.drawImage(art.hero,u,v,w,h,-w/2,-h+7,w,h)
  else if(run.hero==='maigei'){
    const pose=Math.max(0,Math.min(15,n|0))
    c.drawImage(art.maigei,(pose%4)*256,Math.floor(pose/4)*256,256,256,-88,-170,176,176)
  }else{
    // Shared pose timing, distinct silhouettes for the two prototype fighters.
    const flower=run.hero==='qiao-bu-re',coat=flower?'#30283b':'#576fdc'
    const stride=n>=4&&n<=7?sin(n*PI/2)*46:n===3?32:12
    const kick=n===12?118:0,reach=[8,9,10,11,13].includes(n)?94:0
    for(const side of [-1,1]){
      const foot=side*(stride+18)+(side>0?kick:0),top=side>0?-kick*.7:0
      line([side*18,-106,foot,top-12],ink,39)
      line([side*18,-106,foot,top-12],flower?'#657991':'#38304b',31)
      oval(foot+6,top-10,26,12,white,ink,4)
    }
    oval(0,-139,51,61,coat,ink,5)
    for(const side of [-1,1]){
      const dx=side>0?58+reach:-48,dy=n===11?-254:-128-reach*.45
      line([side*34,-164,dx,dy],ink,34);line([side*34,-164,dx,dy],coat,25)
      oval(dx,dy,18,18,'#ffdaa6',ink,4)
    }
    const [cx,cy,size]=fighter.crop
    c.save();oval(0,-229,62,62,white,ink,7);c.clip()
    c.drawImage(art.portrait,cx,cy,size,size,-62,-291,124,124);c.restore()
  }
  end()
}
function city(){
  c.drawImage(art.sky,-cam*880/4270,0,2160,720)
  const ditch=c.createLinearGradient(0,525,0,720)
  ditch.addColorStop(0,'#49372500');ditch.addColorStop(1,'#30251fe6')
  rect(0,525,1280,195,ditch)
  if(boss)rect(0,0,1280,720,boss.rage?"#8f361c30":"#75462516")
  if(field&&run.hero!=='lengmian-junman'){
    const g=c.createRadialGradient(hero.x-cam,hero.y-83,25,hero.x-cam,hero.y-83,894)
    g.addColorStop(0,'#8935e751');g.addColorStop(1,'#111142ec')
    rect(0,0,1280,720,g)
    for(let i=0;i<58;i++){
      move(hero.x-cam,hero.y-83,i*2.4)
      poly([248+120*sin(clock*5+i),0,1400,-14,1400,7],i%2?'#4cfaff6b':'#fff6bd5e')
      end()
    }
  }
}
// Decorative farm furniture is drawn behind actors and never enters floors.
function farmNest(x,y,s=1){
  move(x,y,0,s)
  oval(0,0,38,13,'#98663c','#60442e',3)
  for(const [dx,dy] of [[-17,-10],[1,-15],[18,-9]])oval(dx,dy,10,14,'#f7e9c3','#a58a60',2)
  poly([-38,-4,-29,12,27,12,38,-4],'#bf914f','#79562f',3)
  for(let i=-25;i<30;i+=11)line([i,0,i+9,8],'#edc775',2)
  end()
}
function farmHay(x,y,s=1){
  move(x,y,0,s)
  poly([-56,0,-52,-53,-30,-80,26,-78,51,-48,58,0],'#c7a251','#86643c',3)
  for(let i=-35;i<42;i+=13)line([i,-53,i-7,-8],'#e5c478',3)
  line([-49,-29,50,-29],'#92653e',5)
  end()
}
function farmFlag(x,y,dir=1){
  move(x,y,0,dir,1)
  line([0,0,0,-268],'#694c34',8)
  oval(0,-274,7,7,'#c8a063','#624630',2)
  const wave=sin(clock*2+x)*5
  poly([6,-253,94,-253+wave,80,-215+wave,94,-174+wave,6,-179],'#924e3d','#693c30',3)
  line([13,-245,79,-245+wave],'#d3aa66',3)
  // A quiet egg-and-wheat crest, deliberately unlike luminous pickups.
  oval(43,-215,12,18,'#d7b577')
  line([24,-196,20,-219,26,-231],'#c49c5d',2)
  line([62,-196,68,-219,62,-231],'#c49c5d',2)
  end()
}
function farmYard(x,y,w,zone){
  c.save()
  // Low fence and nesting boxes sit behind the true walking edge.
  const left=x+26+max(0,Math.floor((cam-x-26)/96))*96,right=min(x+w-26,cam+1340)
  for(let u=left;u<right;u+=96){
    const span=min(91,x+w-20-u)
    rect(u,y-68,span,7,'#b68d58');rect(u,y-38,span,7,'#b68d58')
    poly([u,y-16,u,y-91,u+6,y-100,u+12,y-91,u+12,y-16],'#ac7b48','#725035',2)
  }
  const center=x+w*.49
  if(center>cam-400&&center<cam+1640){
    move(center,y-12,0,.66)
    const wide=zone===1?190:146,roof=zone===2?'#b58c46':'#92533e'
    rect(-wide,-142,wide*2,134,'#c8995c')
    for(let u=-wide+16;u<wide;u+=32)line([u,-140,u,-10],'#aa7b48',2)
    line([-wide,-12,wide,-12],'#795637',8)
    poly([-wide-22,-143,-wide+10,-182,wide-10,-182,wide+22,-143],roof,'#674935',4)
    line([-wide-20,-140,wide+20,-140],'#dfb379',5)
    if(zone===2){
      farmHay(-60,-10,.82);farmHay(60,-10,.7)
      rect(-wide,-62,wide*2,10,'#8c603a')
    }else{
      for(const u of [-wide*.53,wide*.53]){
        rect(u-42,-118,84,93,'#77533c')
        poly([u-49,-118,u,-141,u+49,-118],'#ac7847','#795436',3)
        farmNest(u,-31,.86)
      }
    }
    end()
  }
  if(zone===0){farmHay(x+95,y-17,.85);farmNest(x+350,y-20,.72)}
  else if(zone===1){farmNest(x+340,y-21,.8);farmNest(x+w-150,y-22,.7)}
  else if(zone===2){farmHay(x+120,y-20,1.1);farmHay(x+w-120,y-20,.9)}
  else {farmFlag(arenaLeft+65,y-21);farmFlag(arenaLeft+1215,y-21,-1)}
  c.restore()
}
function farmSurface(x,y,w,raised,court=false){
  // Fixed-scale texture tiles: short ledges must not squash a whole long slab.
  const sy=raised?192:0,h=raised?64:192,scale=raised?.75:1,tile=512*scale
  for(let dx=0;dx<w;dx+=tile){
    const width=min(tile,w-dx)
    c.drawImage(art.road,0,sy,width/scale,h,x+dx,y,width,h*scale)
  }
  if(court){
    rect(x,y,w,34,'#b8a07a')
    rect(x,y+26,w,8,'#8b7252')
    for(let dx=0;dx<w;dx+=108){
      const width=min(108,w-dx)
      line([x+dx,y+8,x+dx,y+27],'#715d46',2)
      line([x+dx+6,y+11,x+dx+width-6,y+11],'#cfb88f',2)
    }
  }
  // The top stroke is exactly the collision y; nothing suggests a second floor.
  rect(x,y-3,w,6,'#f4d595')
  line([x,y+5,x+w,y+5],'#67482d',3)
  line([x,y+1,x,y+(raised?44:192)],'#63442e',4)
  line([x+w,y+1,x+w,y+(raised?44:192)],'#63442e',4)
  if(raised){
    for(const u of [.12,.88]){
      line([x+w*u,y+7,x+w*u,y+43],'#e3c28b',5)
      line([x+w*u-4,y+11,x+w*u+4,y+11],'#785a39',2)
    }
  }
}
function landscape(){
  for(let i=0;i<roads.length;i++){
    const [x,right,y]=roads[i]
    if(right<cam-40||x>cam+1320||boss&&i!==3)continue
    farmYard(x,y,right-x,i)
  }
  for(const [x,y,w,i] of floors){
    if(boss&&y!==arenaY)continue
    if(x>cam+1290||x+w<cam-10)continue
    const raised=y!==roads[i][2]
    farmSurface(x,y,w,raised,!raised&&i===3)
    if(!raised){
      // Solid timber direction boards retain the clear/uncleared color cue.
      if(i<3){
        const X=x+w-56,open=i<stage||cleared&&stage===i
        rect(X-5,y-109,10,107,'#765036')
        move(X,y-93,-.07)
        poly([-40,-22,16,-22,42,0,16,22,-40,22],'#8a5b35',ink,4)
        line([-31,-15,13,-15,31,0,13,15,-31,15],open?mint:'#f2cf83',2)
        chevron(-16,0,open?mint:yellow,.7);chevron(3,0,open?mint:yellow,.7);end()
      }
    }
  }
  for(const f of fruit){
    if(f.used||f.x>cam+1360||f.x<cam-80)continue
    move(f.x,f.y+sin(clock*4)*6)
    if(f.kind==='energy'){
      c.shadowColor='#7ad9ff';c.shadowBlur=22
      star(0,0,32+3*sin(clock*7),8,'#8fe0ff77')
      c.shadowBlur=0
      oval(0,0,23,23,'#0d2b4e',ink,3)
      poly([4,-18,-10,2,-1,2,-5,18,10,-1,1,-1],'#9fe8ff',ink,2)
    }else if(f.kind==='dice'){
      c.shadowColor=mint;c.shadowBlur=20
      star(0,0,36+2*sin(clock*5),4,'#63ffcb66')
      c.shadowBlur=0
      rect(-21,-21,42,42,cream)
      c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(-21,-21,42,42)
      for(const [px,py] of [[-10,-10],[10,-10],[0,0],[-10,10],[10,10]])oval(px,py,4,4,ink)
    }else{
      const big=f.kind==='big',fill=f.kind==='speed'?yellow:red
      star(0,0,(big?47:37)+3*sin(clock*5),big?12:9,big?'#ffe36ac0':'#fff8a7b5')
      oval(-6,1,big?17:14,big?21:18,fill,ink,3);oval(7,1,big?17:14,big?21:18,fill,ink,3)
      rect(big?-10:-8,big?-1:-13,big?20:16,big?37:29,fill)
      line([-2,-10,4,-27],ink,4)
      oval(10,-22,big?11:10,big?6:5,mint,ink,2);oval(-9,-6,4,5,white)
      if(big)text('+',0,6,24,white,4)
      star(21,-16,7,4,white)
    }
    end()
  }
  if(cam>3960&&!boss){
    move(5400,413)
    for(const dx of [-70,70]){
      rect(dx-8,-83,16,200,'#795235')
      rect(dx-12,96,24,21,'#a98b64')
    }
    poly([-99,-79,-74,-113,74,-113,99,-79],'#884733','#4c3428',4)
    line([-96,-77,96,-77],'#d8ac65',6)
    rect(-58,-65,116,34,'#65452e')
    text('鸡汁斗界',0,-48,19,'#f2d39a')
    if(!cleared)line([-62,46,62,46],'#ceae70',6)
    oval(0,6,44,29,'#6e5039',cleared?mint:'#ceb27b',3)
    text(cleared?'首领':'封印',0,6,23,white,3)
    end()
  }
}
// Pip spots for 1 to 9 on the dots and bamboo suits, in tile-relative units.
const pipSpots=[[[0,0]],[[0,-.5],[0,.5]],[[-.55,-.6],[0,0],[.55,.6]],
  [[-.45,-.5],[.45,-.5],[-.45,.5],[.45,.5]],[[-.5,-.6],[.5,-.6],[0,0],[-.5,.6],[.5,.6]],
  [[-.45,-.62],[.45,-.62],[-.45,0],[.45,0],[-.45,.62],[.45,.62]],
  [[-.55,-.72],[0,-.5],[.55,-.28],[-.45,.22],[.45,.22],[-.45,.72],[.45,.72]],
  [[-.45,-.75],[.45,-.75],[-.45,-.25],[.45,-.25],[-.45,.25],[.45,.25],[-.45,.75],[.45,.75]],
  [[-.6,-.65],[0,-.65],[.6,-.65],[-.6,0],[0,0],[.6,0],[-.6,.65],[0,.65],[.6,.65]]]
const numerals='一二三四五六七八九',honors='东南西北中发白'
function slab(w,h,r,f,s,lw){
  const x=-w/2,y=-h/2
  c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r)
  c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h)
  c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y)
  paint(f,s,lw)
}
// Tiles 0-8 are characters, 9-17 bamboo, 18-26 dots, then winds, red, green and white dragons.
function mahjong(n,w,h){
  move(0,5);slab(w,h,6,'#2f9e57',ink,3);end()
  slab(w,h,6,'#fff6dc',ink,3)
  const suit=Math.floor(n/9),rank=n%9
  if(suit===0){
    text(numerals[rank],0,-h*.2,h*.36,'#1d2a6b')
    text('万',0,h*.21,h*.36,'#e0263f')
  }else if(suit<3){
    const size=w*(rank<3?.13:rank<6?.1:.08)
    for(const [u,v] of pipSpots[rank]){
      const px=u*w*.3,py=v*h*.33,hot=!u&&!v
      if(suit===1){
        if(!rank){oval(0,2,w*.1,h*.3,'#1f9d55',ink,2);oval(0,-h*.27,w*.1,w*.1,'#e0263f',ink,2)}
        else oval(px,py,size*.55,h*.085,hot?'#e0263f':'#1f9d55',ink,1.5)
      }else if(!rank){
        oval(0,0,w*.32,w*.32,'#2b5fd9',ink,2);oval(0,0,w*.19,w*.19,'#e0263f');oval(0,0,w*.07,w*.07,white)
      }else{
        oval(px,py,size,size,hot?'#e0263f':'#2b5fd9',ink,1.5);oval(px,py,size*.4,size*.4,white)
      }
    }
  }else if(n===33)slab(w*.62,h*.68,3,null,'#2b5fd9',2.5)
  else text(honors[n-27],0,1,h*.5,n===31?'#e0263f':n===32?'#169a4a':'#1d2a6b')
}
function berryThrowing(e){return e.type===berryType&&(e.prep>0||e.swing>0)}
// Living berries scowl, dying ones look sweet, then turn furious for the last berryWarn seconds.
function berryPoop(e){return e.form===1&&!e.dying}
const monsterKinds=['boxer','gunner','roach','chick','hen']
function berryPose(e){
  if(e.dying>berryWarn)return 'sweet'
  if(e.dying>0)return e.dying>.17?'raise':'smash'
  return e.prep>0?'charge':e.swing>0?'throw':'idle'
}
function monsterPose(e,dead=false){
  if(e.type===berryType)return (e.form?'berry-sick':'berry')+'-'+(dead?'burst':berryPose(e))
  const kind=monsterKinds[e.type]
  if(!kind)return null
  if(dead)return kind+'-defeated'
  if(e.type===4&&e.hp>0&&e.bloodRage>0&&!(e.spawn>0)){
    return 'hen-rage-'+(e.rain?'rain':e.swing>0?'attack':'idle')
  }
  if(e.type===2&&e.flight?.phase==='air')return 'roach-fly'
  const attack=e.swing>0||e.type===3&&sin(clock*5)>0
  if(gunnerWeak(e))return attack?'gunner-weak-attack':'gunner-weak'
  return kind+'-'+(attack?'attack':'idle')
}
function spriteTileFace(n,face,dir){
  const [a,b,d]=face
  c.save()
  c.transform((b[0]-a[0])/64,(b[1]-a[1])/64,(d[0]-a[0])/88,(d[1]-a[1])/88,a[0],a[1])
  c.translate(32,44)
  // The body can face either way; a tile face must remain readable, never mirrored.
  c.scale(-dir,1);mahjong(n,64,88)
  c.restore()
}
const boxerDrawScale=1.2
function monsterSprite(key,h,dir=-1,tile=0){
  const boxerPose={'boxer-idle':0,'boxer-attack':1,'boxer-defeated':2}[key]
  if(boxerPose!==undefined){
    // V6 shares anatomical scale across poses; combat reach is authored in species.
    const s=h/540*boxerDrawScale
    c.save();c.scale(-dir*s,s)
    c.drawImage(art.boxer,boxerPose*1024,0,1024,704,-512,-656,1024,704)
    c.restore()
    return
  }
  const f=monsterFrames[key]
  if(!f)return
  const [x,y,w,l]=f.rect,[ax,ay]=f.anchor,s=h/f.body
  c.save();c.scale(-dir*s,s);c.translate(-ax,-ay)
  c.drawImage(art[f.atlas],x,y,w,l,0,0,w,l)
  if(f.face)spriteTileFace(tile,f.face,dir)
  c.restore()
}
function henRaisedSword(h,dir){
  const f=monsterFrames['hen-attack'],[x,y,w,l]=f.rect,[ax,ay]=f.anchor,s=h/f.body
  c.save();c.scale(-dir*s,s);c.translate(-ax,-ay)
  // Rotate the accepted hand/sword about the shoulder; keep the body planted.
  c.drawImage(art.hen,x+142,y,w-142,l,142,0,w-142,l)
  c.translate(145,90);c.rotate(PI/2)
  c.drawImage(art.hen,x,y,142,l,-145,-90,142,l)
  c.restore()
}
function henBloodAura(e){
  const {x,y,dir}=e,pulse=.7+.3*sin(clock*18)
  c.save()
  oval(x,e.floor-2,65,12,'#ff254936','#ff4566',3)
  // Flame ribbons behind the rage silhouette; keep the white body readable.
  for(let i=0;i<7;i++){
    const dx=(i-3)*19,lift=80+55*(.5+.5*sin(clock*13+i*2))
    poly([x+dx-13,y-8,x+dx-25-dir*18,y-lift*.5,x+dx-8-dir*25,y-lift,
      x+dx+7,y-lift*.44,x+dx+14,y-8],i%2?'#ff315455':'#ff774e66')
  }
  if(!e.stun)for(let i=0;i<3;i++){
    const sy=y-50-i*23
    line([x-dir*(58+i*13),sy,x-dir*(96+i*17),sy-5],'#ffb0bd99',3)
  }
  // The new artwork carries the angry expression; embers stay outside its face.
  c.globalAlpha=pulse
  for(let i=0;i<5;i++){
    const rise=(clock*72+i*31)%155,side=i%2?1:-1
    oval(x+side*(53+8*sin(clock*6+i)),y-rise,2,4,'#ff9578')
  }
  c.restore()
}
function henSwordTrail(key,h,dir){
  const f=monsterFrames[key]
  if(!f?.blade)return
  const [x,y]=f.rect,[ax,ay]=f.anchor,[bx,by,bw,bh]=f.blade,s=h/f.body
  for(let i=2;i>0;i--){
    c.save();c.globalAlpha=.32/i;c.translate(-dir*i*13,-i*5)
    c.scale(-dir*s,s);c.translate(-ax,-ay)
    c.drawImage(art.hen,x+bx,y+by,bw,bh,bx,by,bw,bh)
    c.restore()
  }
}
function drawEggBurst(f){
  const t=f.age/f.end,color=f.stink?'#a6cd58':'#ffd24c'
  c.save();c.globalAlpha=1-t
  oval(f.x,f.y,12+42*t,7+15*t,color)
  for(let i=0;i<8;i++){
    const angle=i*PI/4+.3,r=12+55*t,x=f.x+cos(angle)*r,y=f.y+sin(angle)*r+36*t*t
    move(x,y,angle+t*3)
    poly([-6,-4,5,-6,8,3,0,6,-6,2],i%2?'#fff7d8':color,'#9b7955',1.5)
    end()
  }
  c.restore()
}
function roachFootShadow(key,h,dir){
  const f=monsterFrames[key]
  if(!f?.feet)return
  const [ax,ay]=f.anchor,s=h/f.body
  // Separate contact patches follow the two planted claws, including mirroring
  // and the takeoff/landing squash. Airborne poses have no contact shadow.
  for(const [x,y,r] of f.feet)oval(-dir*(x-ax)*s,(y-ay)*s,r*s,3,'#10091db3')
}
function berry(e){
  const {x,y,h,dir}=e,sp=spawnPose(e.spawn),cute=e.dying>berryWarn,poop=berryPoop(e)
  oval(x,e.floor,46*sp.sh,7*sp.sh,'#100d316b')
  spawnBurst(x,e.floor,sp,mint)
  const bob=e.dying&&e.dying<=berryWarn?0:abs(sin(clock*(field&&run.hero!=='lengmian-junman'?2:7)+x*.01))*2
  move(x-dir*90*(1-sp.drop),y-(1-sp.drop)*(y+h+30)-bob,JunmanImpact.tilt(e),sp.sx,sp.sy)
  if(e.flash)c.filter='brightness(2)'
  if(e.buff){c.shadowColor=yellow;c.shadowBlur=15}
  monsterSprite(monsterPose(e),h,dir,e.dying?e.tile:e.throwTile)
  end()
  if(sp.t<.9)return
  if(poop){
    const bx=x+dir*70
    oval(bx,y-207,54,20,'#fff3fbee','#9a6a4a',3)
    oval(x+dir*28,y-184,6,6,'#fff3fbee','#9a6a4a',2)
    text('想拉屎',bx,y-206,16,'#7a4a2a')
  }
  if(cute){
    const by=y-165-sin(clock*4)*4
    oval(x,by,53,18,'#fff3fbee','#ff8cc8',3)
    text('香香软软',x,by+1,15,'#ff4fa6')
  }
  if(e.dying)return
  const top=y-h-21
  rect(x-43,top-3,86,11,ink);rect(x-41,top,82*e.hp/e.max,5,red)
  text(e.name+(e.buff?' ↑':''),x,top-19,17,e.buff?yellow:white,5)
}
function monsters(){
  for(const e of enemies){
    const ready=spawnPose(e.spawn).t>=1
    if(e.rain&&ready){
      const power=1-e.rain.t/henRainWind
      for(const dx of [-136,-68,0,68,136]){
        targetRing(e.rain.x+dx,25,power,e.rain.y)
        line([e.rain.x+dx,e.rain.y-300,e.rain.x+dx,e.rain.y-14],'#b7e7ff66',2)
      }
    }
    if(loveWaving(e)&&ready){
      oval(e.x,e.y-8,60,12,'#ffde391c','#ffe57d99',2)
    }
    if(e.dying&&e.dying<=berryWarn)targetRing(e.x,e.radius,1-e.dying/berryWarn,e.floor)
    const flight=e.type===2&&e.flight
    if(ready&&flight?.kind==='slam'&&!flight.cancelled&&flight.phase!=='land'){
      targetRing(flight.impactX,roachSlamRadius,flight.phase==='takeoff'?1-flight.t/roachSlamWind:1,flight.y)
      text('飞跃砸地',flight.impactX,flight.y-28,21,'#ffad48',5)
    }
    // The current melee attacks and ranged throws have no ground range strip.
    if(!e.prep||!ready||[0,1,2,4,berryType].includes(e.type))continue
    const power=1-e.prep/e.wind
    c.save()
    move(e.x,e.y,0,e.dir,1)
    const l=e.reach
    poly([-15,0,l,0,l-7,-19,-9,-19],'#ff0a414d',red,2)
    rect(0,-13,l*power,9,'#ff2245');end()
    c.restore()
  }
  for(const e of enemies){
    const {x,y,h,type}=e
    JunmanImpact.drawPullMark(c,e,x,y,clock)
    if(type===berryType){berry(e);continue}
    if(type===3){drawLoveChick(e);continue}
    const attacking=e.swing>0||type===3&&sin(clock*5)>0
    const idx=type+(attacking?5:0),[a,b,w,l]=enemyFrames[idx]
    const s=h/enemyFrames[type][3]
    const sp=spawnPose(e.spawn)
    const raging=type===4&&e.hp>0&&e.bloodRage>0&&sp.t>=1
    oval(x,e.floor,(type===2?66:48)*sp.sh,7*sp.sh,'#100d316b')
    spawnBurst(x,e.floor,sp,type===3?yellow:mint)
    if(raging)henBloodAura(e)
    const grounded=y===e.floor&&!e.flight&&!e.prep&&!e.swing&&!e.rain&&!e.stun
    const bob=sin(clock*(field&&run.hero!=='lengmian-junman'?1:6)+type)
    // Breathing squash keeps both feet on the floor while the head gently bobs.
    const breathe=grounded&&(type===2||type===4)?1-abs(bob)*.018:1
    const xDraw=x-e.dir*90*(1-sp.drop),yDraw=y-(1-sp.drop)*(y+h+30)
    c.save()
    move(xDraw,yDraw-(type===2||type===4?0:abs(bob)*3),e.dir*.16*sp.st+JunmanImpact.tilt(e),sp.sx/breathe,sp.sy*breathe)
    if(raging){
      // The authored rage poses already lean/crouch; keep their anatomy intact.
      c.shadowColor='#ff234a';c.shadowBlur=9+2*sin(clock*18)
    }
    const key=monsterPose(e)
    if(key){
      const squash=e.flight?.phase==='takeoff'?.88:e.flight?.phase==='land'?.92:1
      c.scale(1/squash,squash)
      if(type===2&&y===e.floor&&sp.t>=1)roachFootShadow(key,h,e.dir)
    }
    if(e.flash)c.filter='brightness(3)'
    if(e.buff&&!raging){c.shadowColor=yellow;c.shadowBlur=15}
    if(key){
      // Entry animation and foot anchors apply equally to every approved pose.
      if(e.rain&&!raging)henRaisedSword(h,e.dir)
      else {
        if(raging&&e.swing)henSwordTrail(key,h,e.dir)
        monsterSprite(key,h,e.dir)
      }
    }else{
    c.scale(-e.dir*s,s)
    // Keep weapons in their cells where the flag and hammer interlock.
    if(idx===7)poly([0,-l,w-84,-l,w-84,-l+93,w-5,-47,w,0,0,0].map((v,i)=>i%2?v:v-w/2),null)
    if(idx===8)poly([-w/2,-l,w/2,-l,w/2-22,0,-w/2+82,0,-w/2+65,-116,-w/2,-225],null)
    if(idx===9)poly([-w/2,-l,w/2,-l,w/2,0,-w/2+34,0,-w/2+29,-108,-w/2,-159],null)
    if(idx>=7)c.clip()
    c.drawImage(art.foes,a,b,w,l,-w/2,-l+3,w,l)
    }
    end()
    c.restore()
    if(sp.t<.9)continue
    const bar=type===4?134:type===2?109:82
    // Leave headroom for the slightly taller normalized punching pose.
    const flying=type===2&&e.flight?.phase==='air'?monsterFrames['roach-fly']:null
    const visibleHeight=flying?h*flying.rect[3]/flying.body:h*(type===0?boxerDrawScale*1.04:raging?1.26:1)
    const top=y-visibleHeight-21
    if(raging){
      text('血怒 '+e.bloodRage.toFixed(1)+'s',x,top-49,23,'#ff7894',5)
      rect(x-bar/2,top+12,bar,5,ink)
      rect(x-bar/2,top+12,bar*e.bloodRage/henBloodRageDuration,5,'#ff3454')
    }
    rect(x-bar/2-2,top-3,bar+4,11,ink)
    rect(x-bar/2,top,bar*e.hp/e.max,5,type===3?yellow:red)
    text(e.name+(gunnerWeak(e)?' · 虚弱':'')+(e.buff?' ↑':''),x,top-19,17,e.buff||type===3?yellow:white,5)
    if(e.rain)text('剑气雨',x,top-(raging?83:52),25,'#bfeaff',5)
    if(e.buff){
      for(let i=0;i<3;i++){
        const py=y-(clock*68+i*34)%105
        line([x-33+i*24,py+6,x-26+i*24,py,x-19+i*24,py+6],yellow,3)
      }
    }
  }
  for(const s of shots){
    if(s.kind==='swordRain'){
      move(s.x,s.y)
      c.shadowColor='#bfeaff';c.shadowBlur=12
      poly([0,20,-7,-8,-3,-55,3,-55,7,-8],'#e9faff','#8acfff',2)
      line([-12,-38,12,-38],'#ffde83',3);end();continue
    }
    if(s.g){
      move(s.x,s.y,s.spin)
      if(s.critical){c.shadowColor='#ffb653';c.shadowBlur=12}
      mahjong(s.tile??0,23,31);end()
      continue
    }
    move(s.x,s.y,Math.atan2(s.vy,s.vx))
    c.globalAlpha=.45
    poly([-42,0,-10,-9,-10,9],s.kind==='stinkEgg'?'#b7e36b':'#fff2c2')
    c.globalAlpha=1
    const key=s.kind==='stinkEgg'?'stink-egg':'egg'
    c.translate(0,13);monsterSprite(key,26,-1)
    end()
  }
}

function deathPose(d){
  const t=clamp(d.age/d.end,0,1)
  const fly=clamp(t/.52,0,1),hop=sin(fly*PI)
  const ground=clamp((t-.52)/.3,0,1),bounce=sin(ground*PI)
  const land=sin(clamp((t-.52)/.18,0,1)*PI)
  return {t,fly,hop,ground,bounce,land,poof:clamp((t-.68)/.32,0,1)}
}
let puffArt
function deathCloud(x,y,r,m){
  if(m<=0)return
  if(!puffArt){
    puffArt=document.createElement('canvas');puffArt.width=puffArt.height=240
    const g=puffArt.getContext('2d'),lobes=[[0,0,1],[-.78,-.12,.6],[.78,-.12,.6],[-.46,.4,.52],[.46,.4,.52],[0,-.52,.6]]
    for(const [fill,s] of [[ink,1],['#fff9e8',.82]]){
      g.fillStyle=fill
      for(const l of lobes){g.beginPath();g.arc(120+l[0]*72,120+l[1]*72,72*l[2]*s,0,PI*2);g.fill()}
    }
  }
  const grow=m<.5?easeOutBack(clamp(m/.5,0,1)):1,k=clamp((m-.5)/.5,0,1),s=r/72*(grow+k*k*.35)
  c.save();c.globalAlpha=1-k
  c.drawImage(puffArt,x-120*s,y-120*s-14*k,240*s,240*s)
  c.restore()
}
function drawDeaths(){
  for(const d of deaths){
    if(d.type===berryType){
      move(d.x,d.y);c.globalAlpha=1-clamp((d.age-.26)/.44,0,1)
      monsterSprite(monsterPose(d,true),d.h*1.45,d.dir);end()
      continue
    }
    if(d.type===3){
      const p=deathPose(d)
      const x=d.x+d.dir*(easeOutCubic(p.fly)*(d.hard?104:64)+(d.hard?18:10)*easeOutCubic(p.ground))
      const y=d.y-p.hop*(d.hard?64:42)-p.bounce*(d.hard?15:9)
      deathCloud(x,d.y-d.h*.5-10*p.poof,d.h*.34+10,p.poof)
      if(p.t<.82)drawLoveDeath(d,x,y,p)
      continue
    }
    const p=deathPose(d),key=monsterPose(d,true)
    const x=d.x+d.dir*easeOutCubic(p.fly)*(d.hard?58:32)
    // Its defeated artwork is already lying down. Slide on the floor; an air
    // defeat descends to it without adding another hop or tilting the contact.
    const hop=d.type===2?0:p.hop
    const y=d.y+(d.floor-d.y)*easeOutCubic(p.fly)-hop*(d.hard?36:24)
    oval(x,d.floor,d.type===2?82:46,7,'#100d316b')
    move(x,y,d.dir*.12*hop)
    c.globalAlpha=1-clamp((p.t-.65)/.35,0,1)
    if(d.age<.05)c.filter='brightness(2)'
    if(key)monsterSprite(key,d.h,-d.dir)
    else{
      const [a,b,w,l]=enemyFrames[d.idx],s=d.h/enemyFrames[d.type][3]
      c.scale(-d.dir*s,s);c.drawImage(art.foes,a,b,w,l,-w/2,-l+3,w,l)
    }
    end()
    deathCloud(x,d.floor-d.h*.3,d.h*.28,p.poof)
  }
}
function drawFighter(){
  const p=hero,a=p.act
  for(const g of ghosts){
    c.globalAlpha=.4*(1-(clock-g.t)/.17);boy(g.x,g.y,g.pose,g.dir)
  }
  c.globalAlpha=1
  if(teeth){
    move(teeth.x,teeth.y-114+sin(clock*9)*5)
    star(0,0,43,9,yellow,ink)
    c.beginPath();c.moveTo(-26,-7);c.quadraticCurveTo(0,6,26,-7);c.bezierCurveTo(21,28,-21,28,-26,-7)
    paint(white,ink,4)
    text(touch?'回牙':'F',0,-50,20,white,5);end()
  }
  const pose=p.stun?14:a?a.pose:!p.ground?3:p.move?4+Math.floor(clock*(field?(run.hero==='lengmian-junman'?21:28):14))%4:!started?0:1
  if(p.ground)oval(p.x,p.y,57,8,'#190d2685')
  if(Disc.kneel(c,p,k=>held.has(k),p.ground&&p.vy>=0,p.y,clock,a,held.has('attack')&&pickupFeedback())){
    if(field&&!sword())JunmanImpact.drawFieldAura(c,p.x,p.y,clock,!p.fieldBurstUsed)
    return
  }
  if(sword())return bladeView.drawHero()
  if(field&&run.hero==='lengmian-junman')JunmanImpact.drawFieldAura(c,p.x,p.y,clock,!p.fieldBurstUsed)
  c.save()
  if(p.charge===1||field){c.shadowColor=field?mint:yellow;c.shadowBlur=22}
  if(p.charge===1&&run.hero!=='lengmian-junman')c.filter='sepia(1) saturate(4) brightness(1.4)'
  if(p.inv&&sin(clock*37)>0)c.globalAlpha=.57
  const enhanced=run.hero==='lengmian-junman'&&JunmanImpact.render(c,p.x,p.y,p.dir,p.charge,a,
    a?1-a.left/a.time:0,clock,(pose,x,y,dir)=>boy(x,y,pose,dir),art['junman-poses'],p.fieldCharge)
  if(!enhanced)boy(p.x,p.y,pose,p.dir)
  c.restore()
  const fieldEnd=Combat.ultimateDuration(hero,kit.ultimate.duration)
  if(field>fieldEnd-.28){
    move(p.x+26*p.dir,p.y-105)
    star(0,0,58*(field-(fieldEnd-.28))/.28,4,white,mint,2);end()
  }
  if(p.charge){
    rect(p.x-47,p.y-183,94,13,ink);rect(p.x-44,p.y-180,p.charge*88,7,yellow)
  }
  if(a&&!enhanced){
    move(p.x,p.y-70,0,p.dir,1)
    const r=1-a.left/a.time
    if(a.type==='blast')oval(0,0,15+a.range*r,110*r,'#ffe16155',yellow,7)
    if(a.type!=='step'){
      c.beginPath();c.arc(9,1,79+30*r,-1.45+r,1.05+r)
      c.arc(9,1,72+26*r,1.05+r,-1.45+r,true)
      paint(field?mint:yellow,white,2)
    }
    end()
  }
}
function scene(){
  city()
  move(-cam+shake*sin(clock*177),shake*cos(clock*212))
  landscape()
  for(const orb of hexOrbs){
    move(orb.x,orb.y+sin(clock*5+orb.phase)*7)
    c.shadowColor=mint;c.shadowBlur=24
    poly([-29,-15,-8,-31,20,-23,30,5,8,29,-20,20],'#63ffcb55',mint,3)
    c.shadowBlur=0
    poly([-20,-10,-5,-22,14,-16,21,3,5,20,-14,14],'#fff6dc',ink,3)
    star(0,0,13,6,orb.x>hero.x?yellow:mint,ink,2)
    text('?',0,1,18,ink)
    // 拾取提示与进度改画在右下角普攻键上，球体旁只保留可拾取范围的淡圈，避免被人挡住。
    if(orb.y>=orb.floor&&abs(orb.x-hero.x)<56&&abs(orb.y-hero.y+66)<92){
      c.beginPath();c.arc(0,0,46,0,PI*2);paint(null,'#fff6df66',4)
    }
    end()
  }
  if(boss)drawBoss()
  else monsters()
  drawDeaths()
  Disc.pose(c,k=>held.has(k),hero.x,hero.y,hero.ground,drawFighter)
  for(const f of fx){
    const v=f.age/f.end
    if(f.eggBurst){drawEggBurst(f);continue}
    if(f.junmanCrack||f.junmanFoot){JunmanImpact.drawCrack(c,f.x,f.y,v,!!f.junmanCrack);continue}
    if(f.junmanRing){JunmanImpact.drawGroundRing(c,f.x,f.y,v,f.junmanRing);continue}
    if(f.bond){Hex.drawBondHex(c,f.bond,v,f.x,f.y,f.power);continue}
    if(f.signature){Hex.drawSignature(c,f.signature,v,f.x,f.y,f.power);continue}
    if(f.kind){bladeView.bladeEffect(f,1-v);continue}
    move(f.x,f.y-(f.text?67*v:0),-.11)
    c.globalAlpha=min(1,(1-v)*3)
    if(f.text)text(f.text,0,0,f.size*(1+.21*sin(v*PI*2)),f.color,6)
    else{
      star(0,0,f.r*(.55+v),10,f.color,ink,2)
      star(0,0,f.r*.6,7,white)
    }
    end()
  }
  end()
}
