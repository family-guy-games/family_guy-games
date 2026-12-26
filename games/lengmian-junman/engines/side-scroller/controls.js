function skill(key,x,y,w,binding,name,col){
  if(key==='back'&&!sword())name=fighter.trait
  if(key==='back'&&sword()){
    if(!engaged){key='book';binding='H';name='海克斯'}
    else if(skills.comboPrompt()){
      [key,name]=skills.comboPrompt()
      binding=name[0]
      name=name.slice(2)
      if(key==='lasso')col='#ff856e'
    }
    else name='捆绑'
  }
  const pressed=held.has(key),cd=hero.cd[key==='back'?'lasso':key]
  const off=key==='step'?!hero.steps:cd>0||key==='back'&&!teeth||
    key==='field'&&(field||hero.energy<100||skills.sword?.boost||skills.move?.type==='dragon')
  hit(x-w/2,y-(touch?64:46),w,touch?128:92,key)
  move(x,y+(pressed?4:0),0,1,touch?1.32:1)
  ribbon(-w/2+3,-29,w-7,70,ink)
  ribbon(-w/2+3,-36,w-7,70,off?'#5b536c':col)
  const t=key==='field'?field||skills.sword?.boost:cd
  if(key==='field')name=sword()?fighter.skills.labels.field:hero.energy===100?'力场就绪':'力场 '+hero.energy+'%'
  const desc=off&&t?t.toFixed(1):name
  text(desc,0,touch?0:8,touch?23:21,off?white:ink,0,w-26)
  if(!touch){
    ribbon(-26,-46,52,26,ink)
    text(key==='back'&&!sword()&&run.hero!=='lengmian-junman'?'被动':binding,0,-33,16,white)
  }
  if(key==='step')for(let i=0;i<2;i++)oval(28+i*13,-25,5,5,i<hero.steps?mint:'#5b536c',ink,2)
  end()
}
function drawControls(){
  const g=c.createLinearGradient(0,575,0,720)
  g.addColorStop(0,'#0b092000');g.addColorStop(1,'#100822ef')
  rect(0,575,1280,145,g)
  if(sword()&&skills.sword.boost)text('攻防 +30%  '+skills.sword.boost.toFixed(1)+'s',230,158,22,mint,5)
  if(sword()&&skills.chargedSword)text('剑心 +'+(skills.has('edge')?8:6),230,187,21,yellow,5)
  if(touch){
    for(const [x,key,dir] of [[86,'left',-1],[222,'right',1]]){
      move(x,626,0,dir,1)
      oval(0,0,58,58,held.has(key)?mint:'#171329db',white,4)
      chevron(0,0,white,1.45);end();hit(x-68,538,136,182,key)
    }
    skill('jump',1197,638,127,'','跳跃',mint)
    skill('attack',1059,638,147,'','普攻',yellow)
    skill('step',920,638,127,'',fighter.skills.labels.step,'#79e9ff')
    skill('kick',790,638,127,'',fighter.skills.labels.kick,'#ffc06a')
    skill('punch',660,638,127,'',fighter.skills.labels.punch,'#ffe191')
    skill('field',530,638,127,'','力场','#ff86b4')
    if(teeth||fighter.skills.passive!=='tooth')skill('back',400,638,127,'','回牙',mint)
  }else{
    const opts=[['left','A','←',white],['right','D','→',white],['jump','空格','跳跃',white],['attack','J','普攻',yellow],['punch','U',fighter.skills.labels.punch,'#ffdd90'],['kick','I',fighter.skills.labels.kick,'#ffbf69'],['step','O',fighter.skills.labels.step,'#85edff']]
    opts.push(['back','F','回牙',mint])
    opts.push(['field','K','力场','#ff89ad'])
    const gap=124,start=144
    opts.forEach(([key,binding,name,col],i)=>skill(key,start+i*gap,657,123,binding,name,col))
  }
}
function playerGuide(hint){
  if(sword())return [
    'J 三段剑斩 · F 受击后拉回攻击者并鞭击，冷却 5 秒',
    'U 连刺每段命中回 1 血，末刺接 I 拔刀斩加速蓄力',
    'I 蓄力扩大斩击范围，接 O 穿身斩 · O 接 U 回身追刺',
    'O 一闪获得剑心 · 开战前 H 试装海克斯',
    'K '+skills.slash.name+' 眩晕 '+skills.slash.stun+' 秒，攻防 +30% 期间不攒能',
    hint
  ]
  const lines=[
    touch?'左侧移动，点两次跳跃可二段跳，按住普攻连击':'A / D 移动　空格二段跳　按住 J 连击　F 回牙',
    touch?'被击退时点回牙，瞬移回原地打出上勾拳':'U 冲拳　I 蓄踢　O 顺身两段　K 动漫力场',
    '冲拳起跳 → 接蓄踢，打出凌空飞踢',
    '按住蓄踢加速 → 按冲拳，打出范围冲击波',
    '命中攒能，轻击 +5，重击 +'+fighter.skills.heavyEnergy+'，满 100 可开力场',
    hint
  ]
  if(fighter.skills.passive!=='tooth'){
    lines[0]=lines[0].split('　F')[0]
    lines[1]=touch?fighter.desc:'U 冲拳　I 蓄踢　O 顺身　K 力场'
    lines[2]=fighter.trait+' · '+fighter.desc
  }
  return lines
}
