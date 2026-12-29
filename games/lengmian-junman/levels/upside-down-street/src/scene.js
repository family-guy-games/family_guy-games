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
  c.font='1000 '+size+'px "PingFang SC","Microsoft YaHei",system-ui,sans-serif'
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
// Approved V3, independent from foes.png. Source rect followed by body/foot pivot.
const dalilangFrames=[
  [18,18,708,661,436,661],[818,18,720,589,513,556],
  [18,818,764,711,396,711],[818,818,741,430,396,430]
]
function dalilangSprite(pose,x,y,h,dir,sx=1,sy=1){
  const [u,v,w,l,px,py]=dalilangFrames[pose],s=h/661
  move(x,y,0,-dir*s*sx,s*sy)
  c.drawImage(art.dalilang,u,v,w,l,-px,-py,w,l)
  end()
}
function dalilang(e){
  const sp=spawnPose(e.spawn),f=e.flight
  const air=e.y<e.floor||f?.phase==='air'
  const pose=air?2:e.swing>0?1:0
  const crouch=f?.phase==='takeoff'?.1*(1-f.t/.22):f?.phase==='land'?.08*f.t/.18:0
  oval(e.x,e.floor,48*sp.sh*(air?.7:1),7*sp.sh,'#100d316b')
  spawnBurst(e.x,e.floor,sp,mint)
  c.save()
  if(e.flash)c.filter='brightness(3)'
  if(e.buff){c.shadowColor=yellow;c.shadowBlur=15}
  dalilangSprite(pose,e.x-e.dir*90*(1-sp.drop),e.y-(1-sp.drop)*(e.y+e.h+30),e.h,e.dir,sp.sx*(1+crouch),sp.sy*(1-crouch))
  c.restore()
}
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
  if(boss)rect(0,0,1280,720,boss.rage?"#840c3752":"#3a12632e")
  if(field){
    const g=c.createRadialGradient(hero.x-cam,hero.y-83,25,hero.x-cam,hero.y-83,894)
    g.addColorStop(0,'#8935e751');g.addColorStop(1,'#111142ec')
    rect(0,0,1280,720,g)
    for(let i=0;i<58;i++){
      move(hero.x-cam,hero.y-83,i*2.4)
      poly([248+120*sin(clock*5+i),0,1400,-14,1400,7],i%2?'#4cfaff6b':'#fff6bd5e')
      end()
    }
  }
  // A slower layer of overhead wires, poles and floating panels.
  for(let i=0;i<6;i++){
    const x=94+i*750-cam*.61
    if(x< -780||x>1330)continue
    const y=393+sin(i*4)*40,z=393+sin((i+1)*4)*40
    move(x,y);c.globalAlpha=.68
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(0,6+j*9);c.quadraticCurveTo(290,118+j*43,750,z-y+9*j)
      paint(null,'#583269',2)
    }
    rect(-5,-15,10,319,'#422854')
    for(let j=0;j<2;j++){
      rect(-30,3+j*23,60,6,'#4a275b')
      for(const k of [-22,22])rect(k,-6+j*23,5,10,'#522b56')
    }
    end()
  }
  for(let i=0;i<27;i++){
    const x=((i*281-cam*.48-clock*(10+i%4*7))%1430+1430)%1430-70
    const y=67+(i*159)%453+22*sin(i+clock)
    move(x,y,clock*.24+i,1+cos(i+clock*.4)*.3)
    if(i%4===1){
      poly([-12,-5,9,-10,16,6,-5,10],white,'#965384',1.4)
      poly([-8,-3,7,-7,11,2,-3,6],'#ba78bd')
    }else star(0,0,3+i%6,4,white)
    end()
  }
}
function landscape(){
  for(const [x,y,w,i] of floors){
    if(boss&&y!==arenaY)continue
    if(x>cam+1290||x+w<cam-10)continue
    if(y===roads[i][2]){
      c.drawImage(art.road,0,150,1774,315,x,y-28,w,194)
      // High contrast safety sign at each broken edge.
      if(i<3){
        const X=x+w-56
        rect(X-4,y-109,8,101,ink)
        move(X,y-93,-.07)
        poly([-40,-22,16,-22,42,0,16,22,-40,22],i<stage||cleared&&stage===i?mint:yellow,ink,4)
        chevron(-16,0,ink,.7);chevron(3,0,ink,.7);end()
      }
    }else{
      c.drawImage(art.road,0,650,1774,232,x,y-10,w,70)
      for(const u of [.19,.81])oval(x+u*w,y+38,7,9+sin(28*clock)*4,'#fff19eb0')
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
    for(let i=0;i<5;i++){
      c.shadowBlur=20;c.shadowColor=mint
      oval(0,0,73-i*8,115-i*10,'#211441',i%2?ink:cleared?mint:'#907587',5)
    }
    c.shadowBlur=0
    text(cleared?'首领':'封印',0,0,25,white,4)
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
function berry(e){
  const {x,y,dir}=e,warn=e.dying&&e.dying<=berryWarn?1-e.dying/berryWarn:0
  const cute=e.dying>berryWarn,angry=e.dying>0&&!cute,poop=berryPoop(e)
  const smash=warn>.72?(warn-.72)/.28:0,lift=angry?min(1,warn/.5):0
  const stride=angry?0:sin(clock*(field?2:11)+x*.01),holding=poop&&!e.dying
  oval(x,e.floor,46,7,'#100d316b')
  move(x,y-abs(stride)*3+(holding?sin(clock*18)*1.5:0),0,dir,1)
  if(e.flash)c.filter='brightness(3)'
  if(e.buff){c.shadowColor=yellow;c.shadowBlur=15}
  // Holding it: feet turn inward and the knees press together.
  for(const side of [-1,1])oval(side*(holding?8:16)+stride*side*4,-6,13,7,'#1c1f4f',ink,3)
  const g=c.createRadialGradient(-12,-62,6,0,-46,48)
  g.addColorStop(0,angry?'#b46cff':'#7189ff')
  g.addColorStop(1,angry?'#43106e':'#26308e')
  oval(0,-46+smash*8,42+smash*9,40-smash*11,g,ink,5)
  oval(-16,-64,12,7,'#ffffff3d')
  star(0,-84+smash*14,13,5,'#1b1f57',ink,3)
  if(cute){
    for(const ex of [-4,20]){oval(ex,-52,9,10,ink);oval(ex-3,-56,3.5,3.5,white);oval(ex+3,-48,1.8,1.8,white)}
    oval(-16,-36,8,4.5,'#ff8fc4aa');oval(34,-36,8,4.5,'#ff8fc4aa')
    c.beginPath();c.arc(4,-34,4,0,PI);c.moveTo(16,-34);c.arc(12,-34,4,0,PI);paint(null,ink,3)
  }else if(holding){
    // Watery eyes, raised inner brows and a bitten lip.
    for(const ex of [-4,20]){oval(ex,-49,9,10,white,ink,2.5);oval(ex+1,-47,4.5,5.5,ink);oval(ex-1,-51,2,2,white)}
    line([-16,-58,4,-68],ink,5);line([32,-58,12,-68],ink,5)
    c.beginPath();c.arc(8,-22,10,PI*1.05,PI*1.95);paint(null,ink,4)
    oval(-16,-35,9,5,'#ff8fc488');oval(34,-35,9,5,'#ff8fc488')
  }else{
    const lid=angry?6:5
    for(const ex of [-4,20]){oval(ex,-49,8,7,white,ink,2.5);oval(ex+2,-48,angry?2.2:3.5,angry?2.2:4,ink)}
    line([-16,-64-lid,4,-55],ink,lid);line([32,-64-lid,12,-55],ink,lid)
    if(angry){
      oval(8,-27,11,8,'#5a0b23',ink,3);rect(1,-34,14,4,white)
      for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])line([-26+a*3,-74+b*8,-26+a*3,-74+b*3,-26+a*8,-74+b*3],red,3.5)
    }else{c.beginPath();c.arc(8,-24,9,PI*1.15,PI*1.85);paint(null,ink,4)}
  }
  if(poop){
    // Sweat, a trembling pose and the same thought bubble explain the form.
    for(const side of [-1,1]){
      oval(side*37,-82,6,10,'#b9ecff',ink,2);oval(side*37,-74,4,5,'#b9ecff')
      line([side*54,-54,side*44,-66,side*54,-78], '#c99b63',3)
    }
    for(const side of [-1,1])line([side*27,-73,side*27+5,-73],ink,3)
  }
  const tileY=angry?-100-68*lift+118*smash*smash:-100
  if(angry)for(const side of [-1,1])line([side*34,-58,side*20,tileY+20],ink,7)
  else if(cute)for(const side of [-1,1])line([side*36,-46,side*54,-62+sin(clock*8+side)*6],ink,7)
  else if(berryThrowing(e)){
    // Wind up with the tile above the head, then swing the hand forward on release.
    const prep=e.prep>0,hx=prep?-52:64,hy=prep?-100:-32
    line([36,-44,hx,hy],ink,7)
    oval(hx,hy,7,7,'#1c1f4f')
    line([-36,-46,-48,prep?-38:-62],ink,7)
    oval(-48,prep?-38:-62,7,7,'#1c1f4f')
    if(prep){move(hx,hy-20,clock*4);slab(18,24,4,'#2f9e57',ink,3);end()}
    else if(e.swing>.12){
      c.globalAlpha=(e.swing-.12)/.18
      line([12,-86,66,-38], '#b9ecff',3)
      line([26,-96,72,-50], '#b9ecff',2)
      c.globalAlpha=1
    }
  }else if(holding){
    line([36,-44,24,-28],ink,7);line([-36,-46,-24,-28],ink,7)
    oval(26,-26,7,7,'#1c1f4f');oval(-26,-26,7,7,'#1c1f4f')
  }else{
    line([36,-44,50,-30],ink,7)
    line([-36,-46,-50,-30],ink,7)
  }
  move(0,tileY,angry?smash*2.4:-.15,dir,1);mahjong(e.tile,36,46);end()
  end()
  if(poop){
    // The thought bubble makes the form readable before it explodes.
    const bx=x+dir*56
    oval(bx,y-150,54,20,'#fff3fbee','#9a6a4a',3)
    oval(x+dir*20,y-132,6,6,'#fff3fbee','#9a6a4a',2)
    text('想拉屎',bx,y-149,16,'#7a4a2a')
  }
  if(cute){
    for(let i=0;i<2;i++){
      const t=(clock*.8+i*.5)%1,bx=x+(i?36:-34)+sin(clock*3+i*2)*8,by=y-140-t*78
      c.globalAlpha=min(1,(1-t)*2.5)
      oval(bx,by,50,17,'#fff3fbee','#ff8cc8',3);oval(bx+(i?-44:44),by+20,6,6,'#fff3fbcc','#ff8cc8',2)
      text('香香软软',bx,by+1,15,'#ff4fa6')
      c.globalAlpha=1
    }
  }
  if(e.dying)return
  const top=y-e.h-21
  rect(x-43,top-3,86,11,ink);rect(x-41,top,82*e.hp/e.max,5,red)
  text(e.name+(poop?' · 想拉屎':'')+(e.buff?' ↑':''),x,top-19,17,e.buff?yellow:white,5)
  if(e.prep)text('!',x,top-52,38,yellow,6)
}
function monsters(){
  for(const e of enemies){
    const ready=spawnPose(e.spawn).t>=1
    if(e.type===3&&ready){
      const x=e.x,y=e.y-44
      c.save()
      oval(x,y+36,479,31,'#ffde391c','#ffe57d99',2)
      for(const m of enemies.filter(v=>v.buff)){
        c.setLineDash([12,10]);c.lineDashOffset=-clock*43
        line([x,y,m.x,m.y-m.h*.4],yellow,3);c.setLineDash([])
      }
      c.restore()
    }
    if(e.dying&&e.dying<=berryWarn)targetRing(e.x,e.radius,1-e.dying/berryWarn,e.floor)
    if(!e.prep||!ready)continue
    const power=1-e.prep/e.wind
    c.save()
    if(e.type===1){
      c.setLineDash([8,8])
      line([e.x,e.y-55,hero.x,hero.y-60],'#ff254f',2+power*3);c.setLineDash([])
    }else if(e.type===berryType){
      const sx=e.x+e.dir*24,sy=e.y-78,tx=hero.x,ty=hero.y-50
      c.setLineDash([8,8]);c.beginPath();c.moveTo(sx,sy)
      c.quadraticCurveTo((sx+tx)/2,min(sy,ty)-150,tx,ty);paint(null,'#3ee07acc',2+power*3);c.setLineDash([])
      oval(hero.x,hero.y-1,30,6,null,'#3ee07a',3)
    }else{
      move(e.x,e.y,0,e.dir,1)
      const l=e.reach
      poly([-15,0,l,0,l-7,-19,-9,-19],'#ff0a414d',red,2)
      rect(0,-13,l*power,9,'#ff2245');end()
    }
    c.restore()
  }
  for(const e of enemies){
    const {x,y,h,type}=e
    if(type===berryType){berry(e);continue}
    const attacking=e.swing>0||type===3&&sin(clock*5)>0
    const idx=type+(attacking?5:0),[a,b,w,l]=enemyFrames[idx]
    const s=h/enemyFrames[type][3]
    const sp=spawnPose(e.spawn)
    if(type!==2){
      oval(x,e.floor,48*sp.sh,7*sp.sh,'#100d316b')
      spawnBurst(x,e.floor,sp,type===3?yellow:mint)
    }
    const bob=sin(clock*(field?1:6)+type)
    const xDraw=x-e.dir*90*(1-sp.drop),yDraw=y-(1-sp.drop)*(y+h+30)
    if(type===2){
      dalilang(e)
    }else{
      c.save()
      move(xDraw,yDraw-abs(bob)*3,e.dir*.16*sp.st,-e.dir*s*sp.sx,s*sp.sy)
      if(e.flash)c.filter='brightness(3)'
      if(e.buff){c.shadowColor=yellow;c.shadowBlur=15}
      // Keep weapons in their cells where the flag and hammer interlock.
      if(idx===7)poly([0,-l,w-84,-l,w-84,-l+93,w-5,-47,w,0,0,0].map((v,i)=>i%2?v:v-w/2),null)
      if(idx===8)poly([-w/2,-l,w/2,-l,w/2-22,0,-w/2+82,0,-w/2+65,-116,-w/2,-225],null)
      if(idx===9)poly([-w/2,-l,w/2,-l,w/2,0,-w/2+34,0,-w/2+29,-108,-w/2,-159],null)
      if(idx>=7)c.clip()
      c.drawImage(art.foes,a,b,w,l,-w/2,-l+3,w,l)
      end()
      c.restore()
    }
    if(sp.t<.9)continue
    const bar=type===4?134:type===2?109:82
    const top=y-h-21
    rect(x-bar/2-2,top-3,bar+4,11,ink)
    rect(x-bar/2,top,bar*e.hp/e.max,5,type===3?yellow:red)
    if(type>=2||e.buff)text(e.name+(e.buff?' ↑':''),x,top-19,17,e.buff||type===3?yellow:white,5)
    if(e.prep)text('!',x,top-(type>=2||e.buff?52:27),38,yellow,6)
    if(e.buff){
      for(let i=0;i<3;i++){
        const py=y-(clock*68+i*34)%105
        line([x-33+i*24,py+6,x-26+i*24,py,x-19+i*24,py+6],yellow,3)
      }
    }
  }
  for(const s of shots){
    if(s.g){
      move(s.x,s.y,s.spin);slab(20,26,4,'#2f9e57',ink,3);slab(13,18,3,'#5fe08c');end()
      continue
    }
    move(s.x,s.y,Math.atan2(s.vy,s.vx))
    poly([-66,0,0,-11,0,11],'#81ffffb0')
    oval(0,0,16,12,'#16d1ef',ink,4);star(0,0,11,5,white);end()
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
    if(d.type===2){
      const fall=easeOutCubic(clamp(d.age/.3,0,1)),fade=clamp((d.age-.6)/.3,0,1)
      const x=d.x+d.dir*26*fall,y=d.y+(d.floor-d.y)*fall
      c.save();c.globalAlpha=1-fade
      if(d.age<.075)c.filter='brightness(3.2)'
      dalilangSprite(3,x,y,d.h,d.facing)
      c.restore()
      continue
    }
    const p=deathPose(d)
    const x0=d.x+d.dir*(easeOutCubic(p.fly)*(d.hard?104:64)+(d.hard?18:10)*easeOutCubic(p.ground))
    const y=d.y-p.hop*(d.hard?64:42)-p.bounce*(d.hard?15:9)
    const rot=d.dir*(p.fly*(d.hard?1.6:1)+p.ground*(d.hard?.35:.2))
    const sx=1+.1*p.land-.04*p.hop,sy=1-.1*p.land+.05*p.hop
    if(p.ground>0&&p.ground<1){
      c.save();c.globalAlpha=(1-p.ground)*(1-p.ground)*.9
      for(const s of [-1,1])for(let i=0;i<2;i++)oval(x0+s*(20+i*18+42*p.ground),d.floor-4-6*p.ground-i*3,(9-i*2)*(1-p.ground*.5),(7-i)*(1-p.ground*.5),'#fff3d6',ink,2)
      oval(x0,d.floor,30+46*easeOutCubic(p.ground),6+8*easeOutCubic(p.ground),null,d.hard?yellow:white,3)
      c.restore()
    }
    deathCloud(x0,d.y-d.h*.5-10*p.poof,d.h*.34+10,p.poof)
    if(p.t>=.82)continue
    const [a,b,w,l]=enemyFrames[d.idx],s=d.h/enemyFrames[d.type][3]
    c.save()
    oval(x0,d.floor,48*(1-p.hop*.5-p.bounce*.3),7*(1-p.hop*.4),'#100d316b')
    c.translate(x0,y-d.h*.5);c.rotate(rot);c.scale(-d.dir*s*sx,s*sy);c.translate(0,l/2)
    if(d.age<.075)c.filter='brightness(3.2)'
    if(d.idx===7)poly([0,-l,w-84,-l,w-84,-l+93,w-5,-47,w,0,0,0].map((v,i)=>i%2?v:v-w/2),null)
    if(d.idx===8)poly([-w/2,-l,w/2,-l,w/2-22,0,-w/2+82,0,-w/2+65,-116,-w/2,-225],null)
    if(d.idx===9)poly([-w/2,-l,w/2,-l,w/2,0,-w/2+34,0,-w/2+29,-108,-w/2,-159],null)
    if(d.idx>=7)c.clip()
    c.drawImage(art.foes,a,b,w,l,-w/2,-l+3,w,l)
    end()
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
  const pose=p.stun?14:a?a.pose:!p.ground?3:p.move?4+Math.floor(clock*(field?28:14))%4:!started?0:1
  if(p.ground)oval(p.x,p.y,57,8,'#190d2685')
  if(sword())return bladeView.drawHero()
  c.save()
  if(p.charge===1||field){c.shadowColor=field?mint:yellow;c.shadowBlur=22}
  if(p.charge===1)c.filter='sepia(1) saturate(4) brightness(1.4)'
  if(p.inv&&sin(clock*37)>0)c.globalAlpha=.57
  boy(p.x,p.y,pose,p.dir)
  c.restore()
  const fieldEnd=Combat.ultimateDuration(hero,kit.ultimate.duration)
  if(field>fieldEnd-.28){
    move(p.x+26*p.dir,p.y-105)
    star(0,0,58*(field-(fieldEnd-.28))/.28,4,white,mint,2);end()
  }
  if(p.charge){
    rect(p.x-47,p.y-183,94,13,ink);rect(p.x-44,p.y-180,p.charge*88,7,yellow)
  }
  if(a){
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
  drawFighter()
  for(const f of fx){
    const v=f.age/f.end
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
