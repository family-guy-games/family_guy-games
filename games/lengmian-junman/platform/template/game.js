// 回合制示例。每回合推进 1.5 秒，角色动作与即时战斗使用同一套规则。
const waves=[['矿虫',60],['铁甲虫',85],['矿虫',65],['矿井守卫',160]]
const {player:p,character,root}=level
const body={x:300,z:0,dir:1,vz:0,dx:0,immune:0,stun:0,jumps:0}
let enemy,turn=0,paused=false,holding=false
const skills=level.skills({
  body,left:50,right:1230,floor:514,
  get foes(){return enemy.hp?[enemy]:[]},
  axis:()=>0,held:key=>key==='jab'&&holding,
  lift(me){me.z=me.vz=me.dx=0},
  restrain(e,duration){e.stun=duration},
  react(e,a,bar,stun){e.stun=Math.max(e.stun,stun)}
})
function node(tag,text,parent=root){
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
}
function spawn(){
  const [name,hp]=waves[level.kills]
  enemy={name,hp,max:hp,x:390,z:0,h:110,stun:0}
  turn=0
}
const status=node('div','')
const target=node('strong','')
const hint=node('div','')
const actions=node('div','')
const moves={j:'jab',u:'punch',i:'kick',o:'step',f:'special',k:'field'}
const buttons={}
for(const [key,slot] of Object.entries(moves)){
  buttons[key]=node('button',key.toUpperCase()+' '+skills.definition.labels[slot],actions)
  buttons[key].onclick=()=>act(key)
}
const tools=node('div','')
const pause=node('button','暂停',tools)
node('button','退出',tools).onclick=level.exit
function draw(){
  status.textContent=character.name+' Lv.'+p.level+' · 生命 '+p.hp+'/'+p.maxHp+' · 能量 '+p.energy+' / 100'
  target.textContent=enemy.name+' · 生命 '+enemy.hp
  hint.textContent=paused?'暂停中':skills.field?'力场生效中':turn===2?'敌人即将反击！':'再行动 '+(3-turn)+' 次敌人将反击'
  pause.textContent=paused?'继续':'暂停'
  for(const [key,slot] of Object.entries(moves)){
    buttons[key].disabled=paused||(slot==='step'?!skills.steps:p.cd[slot]>0)||
      key==='f'&&!(skills.tooth||skills.anger)||key==='k'&&(p.energy<100||!!skills.field||!!skills.sword.boost)
  }
}
function act(key){
  if(!buttons[key]||buttons[key].disabled)return
  body.x=300;body.dir=1;enemy.x=390
  skills.press(key==='f'?skills.definition.passive:moves[key])
  if(skills.field&&key==='k')return draw()
  for(let i=0;i<180;i++){
    holding=key==='j'&&i<54
    if(key==='i'&&i===127)skills.release('kick')
    skills.tick(1/120)
    if(i===24&&turn===2&&enemy.hp&&!enemy.stun&&!skills.field)skills.hurt(14,-1,enemy)
    enemy.stun=Math.max(0,enemy.stun-1/120)
  }
  turn=(turn+1)%3
  if(p.hp<=0)return level.lose()
  if(!enemy.hp){
    if(level.kills===waves.length)return level.win()
    spawn()
  }
  draw()
}
pause.onclick=()=>{paused=!paused;draw()}
onblur=()=>{paused=true;draw()}
onkeydown=e=>{
  if(e.repeat)return
  if(e.key==='Escape')pause.click()
  else act(e.key.toLowerCase())
}
spawn()
draw()
