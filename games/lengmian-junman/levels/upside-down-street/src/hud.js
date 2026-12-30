function hit(x,y,w,h,key){
  buttons.push({x,y,w,h,key})
}
function ribbon(x,y,w,h,bg,edge=ink){
  poly([x+10,y,x+w,y,x+w-10,y+h,x,y+h],bg,edge,4)
}
function status(){
  bladeStatus()
  const p=hero
  move(25,22)
  ribbon(45,4,298,84,ink)
  ribbon(61,39,267,22,'#4e3253')
  if(p.hp)ribbon(61,39,267*p.hp/p.maxHp,22,p.hp<30?red:mint,null)
  ribbon(62,67,242,12,'#4b3852')
  if(field||p.energy)ribbon(62,67,242*(field?field/Combat.ultimateDuration(p,kit.ultimate.duration):p.energy/100),12,field?'#73eaff':yellow,null)
  // Keep the name and level in separate top-row slots; HP belongs on its bar.
  text(fighter.name,110,21,20,white,0,112,'left')
  text('Lv.'+p.level,309,21,18,yellow,0,77,'right')
  text(p.hp+' / '+p.maxHp,211,50,16,white,3,160,'center')
  star(56,47,66,13,yellow,ink,4)
  oval(56,47,50,50,'#ff9a33',ink,5);c.clip()
  const [x,y,w]=fighter.crop
  c.drawImage(art.portrait,x,y,w,w,5,-3,102,102);end()
  if(field||p.haste)text(field?(run.hero==='lengmian-junman'&&hero.fieldCharge?'蓄拳 '+hero.fieldCharge.time.toFixed(1)+' / 1.1s':(run.hero==='lengmian-junman'&&!hero.fieldBurstUsed?'按住K聚力 ':'力场 ')+field.toFixed(1)+'s'):'加速  '+hero.haste.toFixed(1)+'s',234,127,22,field?mint:yellow,6)
  if(p.poison){
    // Sit below bladeStatus()'s hints (y<=183) so the two never cover each other.
    ribbon(61,196,242,44,ink)
    ribbon(61,224,242*p.poison/berryPoison,10,'#9be15d',null)
    text('中毒  '+p.poison.toFixed(1)+'s',72,213,20,'#9be15d',0,210,'left')
  }
  if(p.eggPoison){
    const y=p.poison?248:196
    ribbon(61,y,242,44,ink)
    ribbon(61,y+28,242*min(1,p.eggPoison/stinkDuration),10,'#b7e36b',null)
    text('臭蛋中毒  '+p.eggPoison.toFixed(1)+'s',72,y+17,20,'#b7e36b',0,220,'left')
  }
  if(boss)bossStatus()
  else{
    move(928,24)
    ribbon(0,0,244,61,ink,white)
    text(String(chapter).padStart(2,'0'),38,25,32,yellow)
    text(chapter===1?'倒悬街区':'小怪试炼',145,23,25,white)
    for(let i=0;i<4;i++)ribbon(19+i*52,44,50,9,i<stage||i===stage&&cleared?mint:i===stage?yellow:'#685672',null)
    end()
  }
  oval(416,55,28,28,ink,white,3)
  poly([398,49,405,49,414,41,414,69,405,61,398,61],white)
  if(muted){
    line([421,49,432,61],red,4);line([432,49,421,61],red,4)
  }else{
    line([421,49,424,55,421,61],mint,3)
    line([427,44,433,55,427,66],mint,3)
  }
  hit(377,16,78,78,'mute')
  oval(1220,55,30,30,ink,white,3)
  for(const x of [1209,1223])rect(x,44,7,22,white)
  hit(1179,16,82,82,'pause')
  if(started&&!boss){
    const msg=cleared?(stage===3?'挑战首领  ›':'跳过断桥  ›'):enemies.some(e=>e.buff)?'纯爱鼓舞  伤害 +50%':'清除小怪  '+(roads[stage][4].length-enemies.length)+' / '+roads[stage][4].length
    text(msg,1045,111,20,cleared?mint:yellow,6)
  }
  if(started)text('海克斯 '+Hex.activeCount()+
    (Hex.keptCount()?'　永久 '+Hex.keptCount():'')+
    (Hex.luck()?'　幸运 '+Hex.luck():'')+
    (Hex.dice()?'　重抽 '+Hex.dice():'')+Hex.stackText(),632,91,18,mint,5)
}
function skill(key,x,y,w,binding,name,col){
  if(key==='back'&&canEquip()){key='book';binding='H';name='海克斯'}
  const pressed=held.has(key),cd=hero.cd[key==='back'&&sword()?'lasso':key]
  const off=key==='step'?!hero.steps:cd>0||key==='back'&&!(sword()?blade.anger:Hex.canTooth(hero,teeth))||key==='field'&&!(run.hero==='lengmian-junman'&&field&&!hero.fieldBurstUsed)&&(field||hero.energy<100||sword()&&blade.sword.boost)
  // 靠近发球并按住普攻 0.8 秒后，普攻键显示「拾取」和到 1.5 秒确认的进度条。
  const pick=key==='attack'?pickupFeedback():null
  hit(x-w/2,y-(touch?64:46),w,touch?128:92,key)
  const t=key==='field'?(sword()?blade.sword.boost:field):cd
  if(key==='field')name=sword()?kit.ultimate.name:hero.fieldCharge?'蓄拳':run.hero==='lengmian-junman'&&field&&!hero.fieldBurstUsed?'爆拳':hero.energy===100?'力场就绪':'力场 '+hero.energy+'%'
  const desc=pick?'拾取':key==='field'&&hero.fieldCharge?'蓄拳':off&&t?t.toFixed(1):name
  // Match the arena levels' comic-disc desktop controls. Leave the existing
  // input rectangles and mobile ribbons unchanged.
  if(!touch){
    const r=39,edge='#0c1025',labelColor=off&&!pick?'#9c9dbc':edge
    const colors={left:'#8caaff',right:'#8caaff',jump:'#7bddd9',attack:'#ffdb58',punch:'#83d9ff',kick:'#ffa061',step:mint,back:sword()?mint:'#fff6df',book:'#dac6ff',field:sword()?mint:'#c49bff'}
    move(x,y+(pressed?4:0))
    if(!pressed)oval(0,5,r+1,r+1,edge,edge,3)
    oval(0,0,r,r,off?'#33364d':colors[key]||col,edge,4)
    oval(0,0,r-5,r-5,pressed?'#fff7de':off?'#191f3a':'#ffffff20',off?'#565875':'#fff7e1ab',2)
    if(key==='left'||key==='right'){
      const d=key==='left'?-1:1
      poly([13*d,-9,-8*d,-24,-8*d,7],labelColor)
      text(binding,0,20,17,labelColor)
    }else{
      text(desc,0,pick&&!pick.instant?-11:-10,String(desc).length>=5?15:String(desc).length>=3?17:22,labelColor,0,69)
      if(pick&&!pick.instant){
        rect(-27,9,54,8,edge);rect(-27,9,54*pick.progress,8,yellow)
      }else{
        const letter=key==='back'&&!sword()&&run.hero!=='lengmian-junman'?'被动':binding
        const kw=letter.length>1?46:28
        c.beginPath();if(c.roundRect)c.roundRect(-kw/2,6,kw,20,5);else c.rect(-kw/2,6,kw,20);c.fillStyle=off?'#323953':edge;c.fill()
        text(letter,0,16,14,off?'#b9bed5':'#fff6df')
      }
      const maxCd=Combat.cooldown(hero)[key]
      const progress=key==='field'&&!field&&!blade?.sword?.boost&&hero.energy>0?hero.energy/100:cd>0&&maxCd?1-cd/maxCd:0
      if(progress>0){
        c.beginPath();c.arc(0,0,r-4,-PI/2,-PI/2+PI*2*Math.min(1,progress))
        c.strokeStyle=key==='field'?'#ffdb58':'#fff6df';c.lineWidth=3;c.stroke()
      }
      if(key==='step')for(let i=0;i<2;i++)oval(18+i*10,-27,4,4,i<hero.steps?mint:'#393557',edge,2)
      if((key==='field'||key==='back')&&!off)oval(0,0,r+3,r+3,null,'#ffdb58',2)
    }
    end()
    return
  }
  move(x,y+(pressed?4:0),0,1,touch?1.32:1)
  ribbon(-w/2+3,-29,w-7,70,ink)
  ribbon(-w/2+3,-36,w-7,70,off?'#5b536c':col)
  text(desc,0,pick&&!pick.instant?-9:0,pick?22:23,off&&!pick?white:ink,0,w-26)
  if(pick&&!pick.instant){
    rect(-w/2+20,9,w-40,10,ink)
    rect(-w/2+23,11,(w-46)*pick.progress,6,yellow)
  }
  if(key==='step')for(let i=0;i<2;i++)oval(28+i*13,-25,5,5,i<hero.steps?mint:'#5b536c',ink,2)
  end()
}
function controls(){
  const g=c.createLinearGradient(0,575,0,720)
  g.addColorStop(0,'#0b092000');g.addColorStop(1,'#100822ef')
  rect(0,575,1280,145,g)
  if(touch){
    for(const [x,key,dir] of [[86,'left',-1],[222,'right',1]]){
      move(x,626,0,dir,1)
      oval(0,0,58,58,held.has(key)?mint:'#171329db',white,4)
      chevron(0,0,white,1.45);end();hit(x-68,538,136,182,key)
    }
    skill('jump',1197,638,127,'','跳跃',mint)
    skill('attack',1059,638,147,'','普攻',yellow)
    skill('step',920,638,127,'',kit.step.name,'#79e9ff')
    skill('kick',790,638,127,'',kit.kick.name,'#ffc06a')
    skill('punch',660,638,127,'',kit.punch.name,'#ffe191')
    skill('field',530,638,127,'','力场','#ff86b4')
    if(sword()?canEquip()||blade.anger:Hex.canTooth(hero,teeth))skill('back',400,638,127,'',sword()?'捆绑':'回牙',mint)
  }else{
    const opts=[['left','A','←',white],['right','D','→',white],['jump','空格','跳跃',white],['attack','J','普攻',yellow],['punch','U',kit.punch.name,'#ffdd90'],['kick','I',kit.kick.name,'#ffbf69'],['step','O',kit.step.name,'#85edff']]
    if(kit.counter)opts.push(['back','F',sword()?'捆绑':'回牙',mint])
    opts.push(['field','K','力场','#ff89ad'])
    const gap=kit.counter?124:140,start=kit.counter?144:160
    opts.forEach(([key,binding,name,col],i)=>skill(key,start+i*gap,657,123,binding,name,col))
  }
  if(boss)return
  if(!started){
    move(454,424,-.06)
    ribbon(-127,-25,241,48,white)
    text(touch?'向右走，按住普攻':'D 前进  ·  按住 J 连击',-9,0,21,ink,0,197)
    for(let i=0;i<2;i++)chevron(134+22*i+sin(clock*6)*4,0,yellow)
    end()
  }else if(cleared&&stage<3&&hero.x>roads[stage][1]-355&&hero.ground){
    text(touch?'跳过断桥  ›':'空格跳过断桥  ›',roads[stage][1]-cam+80,roads[stage][2]-105,22,mint,6)
  }else if(!cleared&&hero.x>roads[stage][1]-125){
    text('消灭剩余小怪',1050,160,23,white,6)
  }
}
function modal(){
  const pause=mode==='pause',won=mode==='won'
  rect(0,0,1280,720,'#150c2dae')
  ribbon(293,115,694,474,white)
  move(640,126,-.03)
  ribbon(-242,-38,484,86,yellow)
  text(pause?'战斗暂停':won?'街区突破！':'这次没笑到最后',0,4,45,ink)
  end()
  if(pause){
    const lines=[
      touch?'左侧移动，点两次跳跃可二段跳，按住普攻连击':'A / D 移动　空格二段跳　按住 J 连击　F 回牙',
      touch?'被击退时点回牙，瞬移回原地打出上勾拳':(run.hero==='lengmian-junman'?'U 上勾拳　I 蓄踢　O 顺身两段　K 加速 / 爆拳':'U 冲拳　I 蓄踢　O 顺身两段　K 动漫力场'),
      (run.hero==='lengmian-junman'?'U 上勾拳后按 I 直接下砸，不用蓄力':'冲拳起跳 → 接蓄踢，打出凌空飞踢'),
      (run.hero==='lengmian-junman'?'独立长按 I 满蓄击飞，蓄力按 U 冲击波':'按住蓄踢加速 → 按冲拳，打出范围冲击波'),
      run.hero==='lengmian-junman'?'K 满能攻移速+50%，再长按 K 吸怪，松手/满蓄爆拳':'命中攒能，轻击 +5，重击 +10，满 100 可开力场',
      boss?'躲过俯冲，落地反击。跳过激光或绕到背后。':'纯爱雏鸡摇旗时强化同伴，蓄力后直线冲锋；跳跃躲避'
    ]
    if(sword()){
      lines[0]=touch?'左侧移动，点两次跳跃可二段跳，按住普攻连斩':'A / D 移动　空格二段跳　按住 J 三段剑斩'
      lines[1]='U 连刺每刺首次命中回 '+kit.punch.healPerThrust+' 血，末刺接 I 拔刀预蓄 35%'
      lines[2]='I 蓄力接 O 穿身斩，一闪穿敌接 U 回身追刺'
      lines[3]='一闪后下一剑 +6，受击发怒按 F 牛仔捆绑'
      lines[4]='K 侬撒宁啊！眩晕 1.5 秒，攻防 +30% 持续 5 秒'
    }else if(run.hero!=='lengmian-junman'){
      lines[0]=lines[0].split('　F')[0]
      lines[1]=touch?fighter.desc:'U 冲拳　I 蓄踢　O 顺身　K 力场'
      lines[2]=fighter.trait+' · '+fighter.desc
    }
    if(run.hero==='xiao-cheng-xu')lines[4]='命中攒能，轻击 +5，重击 +15，满 100 可开力场'
    lines.forEach((s,i)=>text(s,640,223+i*43,23,ink,0,621))
  }else{
    boy(640,373,won?15:2)
    text('倒悬街区　 /　击败 '+kills+' 个敌人　 /　用时 '+Math.floor(elapsed)+' 秒',640,422,24,ink)
  }
  function choice(x,key,title,color){
    const y=key==='levels'||key==='mini'?640:526
    ribbon(x-120,y-33,240,65,color)
    text(title,x,y,26,ink)
    hit(x-120,y-35,240,70,key)
  }
  if(mode==='lost'&&canPlayMini)text(Adventure.reviveText(run),640,463,22,ink)
  const bonus=mode==='lost'&&canRevive()
  if(bonus)choice(496,'mini',touch?'玩小游戏变强':'玩小游戏变强 [G]',mint)
  if(!practice)choice(bonus?775:640,'levels',preview?'返回调试 [L]':'返回菜单 [L]',yellow)
  const retry=boss&&!won
  if(pause||retry)choice(496,'reset','从头开始','#ddd5f0')
  choice(pause||retry?775:640,'accept',pause?'继续战斗':retry?'重战凶鸡':'再来一局',mint)
}
function frame(){
  SceneMusic.sync(mode!=='play'||hexPaused||Training.paused()||!!deck?.book,!!boss)
  c.setTransform(canvas.width/1280,0,0,canvas.height/720,0,0)
  c.lineJoin=c.lineCap='round'
  buttons=[]
  if(deck?.book)return bladeView.drawBook()
  scene();status()
  if(mode==='play'){controls();Hex.drawExitGuide(c,hexOrbs,hero.x,cam,o=>o.y,clock)}
  else if(mode==='dying')buttons=[]
  else {buttons=[];modal()}
  SceneMusic.draw(c);hit(377,92,78,66,'music')
}
const chapter=Number.isInteger(+practice)&&+practice>=1&&+practice<=healthPercent.length?+practice:1
reset(practice==='boss')
let playable=false,running=false
function runGame(){
  if(running)return
  running=playable=true
  onresize=resize;resize();frame();requestAnimationFrame(loop)
}
addEventListener('message',e=>{if(e.data?.type==='go')runGame()})
Promise.all(assets).then(()=>{
  onresize=resize;resize();frame()
  return prepareSound()
}).then(()=>{
  reportLoading('预热音效')
  finishLoading()
  if(parent===window)runGame()
})
