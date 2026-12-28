// 菌街：共享实时战斗 + 热带雨林怪物训练场。Boss 留待下一阶段。
const W=1280,H=720,floor=518
const p=level.player,hero=level.run.hero,character=level.character,knight=kit.style==='blade',counter=kit.counter==='tooth'
const face=({maigei:'maigei','lengmian-junman':'hero','qiao-bu-re':'qiao','xiao-cheng-xu':'xiao'})[hero]
const slash=kit.ultimate,fieldDuration=slash.arena
const art={}
let ready=false,muted=false,audio
const canvas=document.createElement('canvas')
canvas.width=W;canvas.height=H
canvas.setAttribute('aria-label','菌街：A D 或左右键移动，空格跳跃，J 普攻，U I O 技能，K 大招，P 暂停')
level.root.replaceChildren(canvas)
const ctx=canvas.getContext('2d')
const style=document.createElement('style')
style.textContent='body{overflow:hidden;background:#0d211c;touch-action:none;user-select:none;-webkit-user-select:none}#game{padding:0}canvas{position:fixed;left:50%;top:50%;width:min(100vw,177.77778dvh);transform:translate(-50%,-50%);touch-action:none}@media(orientation:portrait){canvas{width:min(100dvh,177.77778vw);transform:translate(-50%,-50%) rotate(90deg)}}'
document.head.append(style)
const ink='#0c1025',cream='#fff6df',gold='#ffdb58',mint='#63f7cc',red='#ff5758'
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),abs=Math.abs,sign=v=>v<0?-1:1,TAU=Math.PI*2
const TYPES=Object.freeze({
 belly:{name:'大肚蘑菇',hp:72,h:122,speed:96,range:265,wind:.68,cd:2.4,damage:10,col:'#ec9053',cap:'#e86942'},
 umbrella:{name:'菌汤伞菇',hp:58,h:142,speed:75,range:425,wind:.85,cd:2.8,damage:9,col:'#f5d792',cap:'#ca694a'},
 illusion:{name:'致幻菌菇',hp:64,h:128,speed:82,range:380,wind:.72,cd:3.2,damage:6,col:'#bfa4f4',cap:'#9264e8'},
 enoki:{name:'金针菇',hp:66,h:151,speed:110,range:105,wind:.55,cd:1.75,damage:8,col:'#f7e7b4',cap:'#e6ab47'},
 sprout:{name:'小金针菇',hp:19,h:72,speed:145,range:72,wind:.4,cd:1.9,damage:4,col:'#fcebc7',cap:'#ecbc55'},
 giant:{name:'巨型菇',hp:180,h:208,speed:62,range:200,wind:1.13,cd:3.0,damage:17,col:'#f2b686',cap:'#b34851',elite:true},
 fusion:{name:'蘑菇融合体',hp:155,h:184,speed:82,range:420,wind:.82,cd:2.7,damage:12,col:'#bdcc91',cap:'#6fa372',elite:true}
})
const waves=[
 {name:'雨林入口',tip:'大肚蘑菇冲撞前会鼓肚，伞菇抛出菌汤，跳起来躲！',group:[['belly',735],['umbrella',1060]]},
 {name:'孢子栈道',tip:'紫色孢子命中后，左右操作倒置 5 秒；金针菇死后分裂三只。',group:[['illusion',675],['enoki',1030]]},
 {name:'巨菌聚落',tip:'巨型菇砸地、融合体交替喷汤与冲击；躲过预警后反击。',group:[['giant',665],['fusion',990],['belly',1170]]}
]
const TOTAL=waves.reduce((n,w)=>n+w.group.reduce((s,[kind])=>s+1+(kind==='enoki'?3:0),0),0)
const me={x:180,z:0,vz:0,dx:0,dir:1,jumps:0,stun:0,immune:0}
let wave=0,foes=[],shots=[],hazards=[],fx=[],orbs=[],food=[],time=0,confused=0,paused=false,ended=false,playable=false,started=false,between=0,hexPaused=!!Hex.pending(),last=0,shake=0
let nextId=1
const inputs=new Map(),held=key=>[...inputs.values()].includes(key)
const rawAxis=()=>Number(held('right'))-Number(held('left'))
const axis=()=>rawAxis()*(confused>0?-1:1)
const alive=()=>foes.filter(e=>e.hp>0)
function lift(a,dt){a.vz-=1840*dt;a.z=Math.max(0,a.z+a.vz*dt);if(!a.z){a.vz=0;a.jumps=0}a.x=clamp(a.x+a.dx*dt,56,W-56);a.dx*=Math.exp(-8*dt)}
function effect(kind,x,y,color,life,extras={}){fx.push({kind,x,y,color,life,t:life,...extras})}
function pop(x,y,text,color=cream){effect('text',clamp(x,70,W-70),Math.max(150,y),color,.85,{text})}
function burst(x,y,color,count=10){for(let i=0;i<count;i++){const a=TAU*i/count+time,v=90+(i%5)*40;effect('spark',x,y,color,.4,{vx:Math.cos(a)*v,vy:Math.sin(a)*v})}}
function ripple(x,y,color,radius){effect('ring',x,y,color,.37,{radius})}
function sound(hz,end,len=.1,shape='sine',gain=.055){
  if(!audio||muted||audio.state!=='running')return
  const o=audio.createOscillator(), g=audio.createGain(), t=audio.currentTime
  o.type=shape
  o.frequency.setValueAtTime(hz,t)
  o.frequency.exponentialRampToValueAtTime(end,t+len)
  g.gain.setValueAtTime(gain,t)
  g.gain.exponentialRampToValueAtTime(.0001,t+len)
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t+len)
}

function quake(n){shake=Math.max(shake,n)}
const deck=createBladeDeck(()=>preview&&knight&&!started&&!paused&&!ended&&ready,resetInputs,()=>skills)
const {selectedCards,has,bookKey,bookClick,toggleBook}=deck
const skills=level.skills.realtime({level,me,axis,held,has,lift,hit,stagger,alive,floor,width:W,
 get foes(){return foes},get boss(){return null},get interrupted(){return ended||paused||hexPaused},
 walkSpeed:()=>Hex.speed(350),maxHealth:e=>e.max,
 events:{pop,burst,effect,sound,ripple,quake,field:()=>ripple(me.x,floor-me.z-70,mint,340)},colors:{mint,gold,cream}})
const {sword,flashCooldown}=skills
const {drawBook,drawHero,bladeEffect}=createBladeView({ctx,art,me,skills,deck,floor,fighterFrame,
 get time(){return time},get started(){return started},get boss(){return null}})
const boss=null, totalFoes=TOTAL
function createFoe(kind,x,index=0){const t=TYPES[kind];return {...t,kind,id:nextId++,max:t.hp,x,z:0,vz:0,dx:0,dir:-1,state:'walk',left:0,duration:1,cd:.8+index*.35,blink:0,phase:index*1.8,attacks:0,dead:false}}
function spawn(index){wave=index;shots=[];hazards=[];foes=waves[index].group.map(([k,x],i)=>createFoe(k,x,i));confused=0;between=0;skills.clearLinks();Object.assign(me,{x:180,z:0,vz:0,dx:0,dir:1,stun:0,immune:.55,jumps:0});pop(640,177,waves[index].name,gold)}
function state(e,type,seconds){e.state=type;e.left=e.duration=seconds}
function stagger(e,duration){if(!e.hp)return;e.dx=0;state(e,'dizzy',Math.max(duration,e.state==='dizzy'?e.left:0));e.cd=.45}
function kill(e){if(e.dead)return;e.dead=true
 // Visual-only exit keeps the defeated silhouette readable until the particles open.
 // Children and kills are created exactly where the original gameplay creates them.
 effect('fungus-exit',e.x,floor-e.z,e.cap,.29,{kindName:e.kind,dir:e.dir,h:e.h,pose:monsterPose(e),split:e.kind==='enoki'})
 burst(e.x,floor-e.z-e.h*.6,e.cap,22);ripple(e.x,floor-e.z-30,e.col,80)
 if(Hex.shouldDrop(!!e.elite))orbs.push({x:e.x,z:28})
 if(e.elite)food.push({x:e.x,z:24,kind:'heal'})
 if(e.kind==='enoki'){
   // The parent counts once through level.hit; each child is a genuinely new target with its own HP.
   for(let i=0;i<3;i++){const s=createFoe('sprout',clamp(e.x+(i-1)*74,65,W-65),i);s.z=20;s.vz=325+i*30;s.dx=(i-1)*100;s.spawnGuard=.45
     s.birthFrom=e.x;s.birthTime=time
     effect('split-stream',e.x,floor-e.h*.42,e.cap,.38,{to:s.x,dir:i-1})
     state(s,'recover',.55);foes.push(s)}
   pop(e.x,floor-e.h-28,'分裂 ×3',gold)
 }
}
function hit(e,a){if(!e.hp||e.dead||ended||e.spawnGuard>0)return;const before=e.hp;if(!skills.connect(a,e))return
 pop(e.x,floor-e.z-e.h-8,String(before-e.hp),a.heavy?gold:cream);burst(e.x,floor-e.z-e.h*.5,e.col,a.heavy?13:6)
 if(!e.hp){kill(e);return}
 e.blink=.12;e.recoil=.18;e.recoilDir=a.dir||1
 if(a.type==='dragon'){stagger(e,kit.ultimate.stun);return}
 if(a.heavy&&!e.elite)stagger(e,.31)
 if(e.state!=='rush'){e.dx=a.dir*(a.heavy?165:74);if(a.launch&&!e.elite)e.vz=235}
 if(a.heavy)quake(4)
}
function hurt(amount,dir,source,kind='melee',reverse=false){
 if(ended||p.hp<=0||me.immune>0||debug?.invincible)return false
 skills.remember(dir);const d=Hex.taken(skills.defend(amount),kind);p.hp=Math.max(0,p.hp-d)
 if(skills.provoke(source))pop(me.x,floor-me.z-185,'F 发怒！',red)
 me.dx=dir*270;me.stun=.22;me.immune=.78;skills.interrupt()
 pop(me.x,floor-me.z-164,'−'+d,red);burst(me.x,floor-me.z-63,red,12);quake(5)
 effect('fungus-hit',me.x,floor-me.z-73,reverse?'#dda5ff':source?.col||red,.24,{dir,r:reverse?56:40})
 if(reverse&&p.hp>0){confused=5;effect('spore-puff',me.x,floor-me.z-105,'#d8aaff',.46,{r:70,dir});pop(me.x,floor-me.z-205,'致幻！左右倒置 5 秒','#e6a5ff')}
 return true
}
function fire(e,type){
 const x=e.x+e.dir*35,z=e.h*.68
 effect(type==='soup'?'soup-fan':'spore-puff',x,floor-z,type==='soup'?'#ffe297':'#e3a2ff',type==='soup'?.25:.33,{dir:e.dir,r:e.h*.55})
 if(type==='soup'){
   const t=.75,tx=clamp(e.target,55,W-55)
   for(let i=-1;i<=1;i++){const target=clamp(tx+i*53,45,W-45);shots.push({type,x,z,vx:(target-x)/t,vz:(240*t*t-z)/t,life:t+.12,source:e,col:'#ffe297'})}
 }else shots.push({type:'spore',x,z,vx:e.dir*340,vz:0,life:1.5,source:e,col:'#e3a2ff'})
}
function attackKind(e){
 if(e.kind==='belly')return 'rush'
 if(e.kind==='umbrella')return 'soup'
 if(e.kind==='illusion')return 'spore'
 if(e.kind==='giant')return 'slam'
 if(e.kind==='fusion')return e.attacks%2?'rush':'soup'
 return 'jab'
}
function beginAttack(e){e.attack=attackKind(e);e.target=me.x;e.dir=sign(me.x-e.x);e.attacks++;state(e,'wind',e.wind)}
function enemyStep(e,dt){
 if(!e.hp||e.dead)return
 e.blink=Math.max(0,e.blink-dt);e.recoil=Math.max(0,(e.recoil||0)-dt);e.spawnGuard=Math.max(0,(e.spawnGuard||0)-dt);e.cd=Math.max(0,e.cd-dt)
 e.x=clamp(e.x+e.dx*dt,52,W-52);e.dx*=Math.exp(-8*dt)
 const wasAir=e.z>0
 e.vz-=1400*dt;e.z=Math.max(0,e.z+e.vz*dt);if(!e.z)e.vz=0
 if(wasAir&&!e.z&&e.birthFrom!==undefined)effect('foot-dust',e.x,floor,e.col,.28,{dir:e.dir,r:28})
 if(e.state==='dizzy'||e.state==='recover'){if((e.left-=dt)<=0)state(e,'walk',0);return}
 if(e.state==='wind'){
   if((e.left-=dt)>0)return
   if(e.attack==='rush'){e.hitOnce=false;effect('rush-start',e.x,floor,e.col,.26,{dir:e.dir,r:56});state(e,'rush',.53)}
   else if(e.attack==='soup'||e.attack==='spore'){fire(e,e.attack);state(e,'recover',.72);e.cd=e.cd||2.2}
   else if(e.attack==='slam'){hazards.push({type:'slam',x:e.x,r:210,left:.25,source:e});state(e,'recover',.96);e.cd=2.5}
   else{effect('jab-slash',e.x+e.dir*e.range*.56,floor-e.h*.53,e.col,.22,{dir:e.dir,r:e.range*.7})
     if(abs(me.x-e.x)<e.range+26&&me.z<e.h*.62)hurt(e.damage,sign(me.x-e.x),e);state(e,'recover',.48);e.cd=1.65}
   return
 }
 if(e.state==='rush'){
   e.x=clamp(e.x+e.dir*(e.kind==='fusion'?525:465)*dt,52,W-52)
   if(!e.hitOnce&&abs(e.x-me.x)<(e.kind==='fusion'?104:82)&&me.z<e.h*.7){e.hitOnce=true;hurt(e.damage,e.dir,e)}
   if((e.left-=dt)<=0||e.x<=52||e.x>=W-52){state(e,'recover',.8);e.cd=2.1;effect('foot-dust',e.x,floor,e.col,.35,{dir:e.dir,r:70});ripple(e.x,floor-15,e.col,65)}
   return
 }
 if(e.caught)return
 const d=me.x-e.x;if(abs(d)>15)e.dir=sign(d)
 if(abs(d)<e.range&&e.cd<=0)beginAttack(e)
 else if(abs(d)>Math.min(e.range*.68,190))e.x=clamp(e.x+e.dir*e.speed*dt,52,W-52)
}
function projectiles(dt){
 for(const s of shots){
  if(s.used)continue;s.x+=s.vx*dt;s.z+=s.vz*dt;s.life-=dt
  if(s.type==='soup')s.vz-=480*dt
  if(abs(s.x-me.x)<35&&s.z>=me.z+12&&s.z<me.z+121){
    if(hurt(s.source.damage,sign(s.vx),s.source,'ranged',s.type==='spore')){
      effect(s.type==='spore'?'spore-puff':'soup-fan',s.x,floor-s.z,s.col,.3,{dir:sign(s.vx),r:35});s.used=true
    }
  }
  if(s.type==='soup'&&s.z<=0&&!s.used){s.used=true;hazards.push({type:'soup',x:s.x,r:53,left:.32,source:s.source})
    effect('soup-splash',s.x,floor,s.col,.39,{r:53});burst(s.x,floor-6,s.col,9)}
  if(s.life<=0||s.x<0||s.x>W)s.used=true
  if(p.hp<=0)break
 }
 shots=shots.filter(s=>!s.used)
 if(p.hp<=0)return
 for(const h of hazards){if((h.left-=dt)>0)continue;h.used=true
  if(abs(h.x-me.x)<h.r&&me.z<(h.type==='slam'?63:35))hurt(h.source.damage,sign(me.x-h.x),h.source,h.type==='soup'?'ranged':'melee')
  ripple(h.x,floor-5,h.type==='slam'?'#e6ae75':'#ffe296',h.r);burst(h.x,floor-10,h.type==='slam'?'#b59268':'#ffe296',15)
  if(h.type==='slam'){effect('slam-wave',h.x,floor,'#e6ae75',.34,{r:h.r});quake(7)}
  if(p.hp<=0)break
 }
 hazards=hazards.filter(h=>!h.used)
}
function resume(){resetInputs();skills.interrupt();skills.clearLinks();Object.assign(me,{dx:0,vz:0,stun:0,immune:2});confused=0;ended=false;last=performance.now();requestAnimationFrame(frame)}
function die(){if(p.hp>0||ended)return false;ended=true;resetInputs();level.lose(resume);return true}
Hex.onChange(e=>{if(!e.cancelled){Object.assign(p,Adventure.stats(run,level.kills));p.hp=Math.min(p.maxHp,p.hp+(e.card?.heal||0));pop(me.x,floor-me.z-170,e.card?.name||'海克斯生效',mint)}hexPaused=false;resetInputs()})
function update(dt){
 if(paused||ended||hexPaused||deck.book||!started)return
 time+=dt;shake=Math.max(0,shake-42*dt)
 fx=fx.filter(f=>(f.t-=dt)>0)
 if(die())return
 if(between>0){between=Math.max(0,between-dt);if(!between){if(wave===waves.length-1){ended=true;level.win()}else spawn(wave+1)}return}
 // Freeze timers when paused; the inversion affects physical walking input, not knockback.
 skills.field=Math.max(0,skills.field-dt)
 skills.tick(dt*(skills.field?2:1))
 confused=confused>dt+1e-9?confused-dt:0
 foes=alive()
 for(const e of foes){
   const previous=e.x
   enemyStep(e,dt*(skills.field?.2:1))
   e.travelling=e.state==='walk'&&abs(e.x-previous)>.05
   if(e.travelling){
     const before=e.gait||0;e.gait=before+abs(e.x-previous)*.13
     if(!e.z&&Math.floor(e.gait/Math.PI)!==Math.floor(before/Math.PI))
       effect('foot-dust',e.x-e.dir*e.h*.13,floor,e.col,.21,{dir:e.dir,r:e.elite?22:13})
   }
   if(p.hp<=0)break
 }
 if(die())return
 projectiles(dt*(skills.field?.2:1));if(die())return
 for(let i=0;i<foes.length;i++)for(let j=i+1;j<foes.length;j++){
   const a=foes[i],b=foes[j],dist=abs(a.x-b.x),gap=(a.h+b.h)*.25
   if(dist<gap&&a.state==='walk'&&b.state==='walk'){const push=(gap-dist)*dt*2*sign(a.x-b.x);a.x=clamp(a.x+push,52,W-52);b.x=clamp(b.x-push,52,W-52)}
 }
 for(const o of orbs){if(abs(o.x-me.x)<Hex.pickupRadius(52)&&me.z<125&&Hex.open()){o.used=true;hexPaused=true;resetInputs();break}}
 orbs=orbs.filter(o=>!o.used);if(hexPaused)return
 for(const f of food){if(abs(f.x-me.x)<Hex.pickupRadius(52)&&me.z<125){f.used=true;const gain=Math.min(p.maxHp-p.hp,25+Hex.fruitHeal());p.hp+=gain;pop(me.x,floor-me.z-165,'+'+gain,mint)}}food=food.filter(f=>!f.used)
 if(!foes.length&&!shots.length&&!hazards.length&&!orbs.length){confused=0;between=1.15;skills.interrupt();pop(640,185,wave===waves.length-1?'菌街小怪训练完成！':'区域清空',mint)}
}
// Input: physical keys and touch pads share the same raw axis, so hallucination affects both.
const bindings={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',
  KeyJ:'jab',KeyU:'punch',KeyI:'kick',KeyO:'step',KeyF:knight?'lasso':'tooth',KeyK:'field',Escape:'pause',KeyP:'pause',KeyM:'mute',KeyL:'exit',KeyR:'retry'}
const touch=navigator.maxTouchPoints>0
// 手机沿用正式关卡的中心点和触控宽度，桌面保留原来的圆形按键。
const pads=touch?[
  ['left',86,626,136],['right',222,626,136],
  ['field',530,638,127,'K',knight?slash.name:'力场','#ff86b4'],
  ['punch',660,638,127,'U',kit.punch.name,'#ffe191'],
  ['kick',790,638,127,'I',kit.kick.name,'#ffc06a'],
  ['step',920,638,127,'O',kit.step.name,'#79e9ff'],
  ['jab',1059,638,147,'J','普攻',gold],
  ['jump',1197,638,127,'空格','跳跃',mint]
]:[
  ['left',78,641,53,'A','左','#8caaff'],['right',202,641,53,'D','右','#8caaff'],
  ['jump',335,641,53,'空格','跳跃','#7bddd9'],
  ['field',651,642,53,'K',knight?slash.name:'力场',knight?mint:'#c49bff'],
  ['punch',783,641,53,'U',kit.punch.name,'#83d9ff'],
  ['kick',912,641,53,'I',kit.kick.name,'#ffa061'],
  ['step',1040,641,53,'O',kit.step.name,mint],
  ['jab',1190,628,69,'J',knight?'剑斩':'连击',gold]
]
if(knight)pads.push(['book',...(touch?[400,638,127]:[491,641,53]),'H','海克斯','#dac6ff'])
if(counter)pads.push(['tooth',...(touch?[400,638,127]:[501,643,45]),'F','回牙',cream])
const topKeys=touch?[['mute',416,55,39],['pause',1220,55,41]]:[['mute',1153,51,30],['pause',1230,51,30]]
function resetInputs(){
  inputs.clear()
  skills.charge=null
  skills.running=false
}
function pause(on){
  paused=on
  resetInputs()
}
function press(id,key){
  if(!playable||!ready||ended||hexPaused||!key||inputs.has(id))return
  if(!audio&&window.AudioContext)audio=new AudioContext()
  if(audio?.state==='suspended')audio.resume().catch(()=>{})
  if(key==='book'){toggleBook();return}
  if(key==='mute'){muted=!muted;return}
  if(key==='pause'){pause(!paused);return}
  if(paused){
    if(key==='exit'){ended=true;level.exit()}else if(key==='retry'){ended=true;level.restart()}
    return
  }
  if(key==='exit')return
  if(between){
    if(['left','right','jab'].includes(key))inputs.set(id,key)
    return
  }
  if((key==='lasso'&&!skills.anger)||(key==='tooth'&&!skills.tooth)||(key==='field'&&p.energy<100))return
  if(held(key)){inputs.set(id,key);return}
  inputs.set(id,key)
  started=true
  skills.press(key)
}
function release(id,cancel=false){
  const key=inputs.get(id)
  inputs.delete(id)
  if(key==='kick'&&!held('kick')&&skills.charge){
    if(cancel)skills.charge=null
    else skills.release()
  }
}
function point(ev){
  const rect=canvas.getBoundingClientRect()
  const u=(ev.clientX-rect.left)/rect.width,v=(ev.clientY-rect.top)/rect.height
  return rect.width<rect.height?[v*W,(1-u)*H]:[u*W,v*H]
}
// The follow-up prompt uses the same inputs as the skill buttons, including hold/release for I.
function comboPrompt(){
  if(!knight||!started||between)return
  if(skills.anger)return ['lasso','F 牛仔捆绑',1]
  if(me.stun)return
  if(skills.charge&&skills.steps)return ['step','O 穿身斩',Math.min(1,skills.charge.time/skills.charge.duration)]
  if(skills.move&&skills.move.type!=='jab'&&skills.move.type!=='thrust'&&!(skills.move.type==='flash'&&skills.move.crossed))return
  if(sword.ou&&!p.cd.punch&&skills.move?.type!=='thrust')
    return ['punch','U 回身追刺',sword.ou/(has('ouTime')?1.68:1.18)]
  if(sword.ui&&!p.cd.kick&&skills.move?.type!=='flash')
    return ['kick','I 借势拔刀',sword.ui/(has('uiTime')?1.55:1.05)]
}
function padAt(ev){
  const [x,y]=point(ev)
  if(paused&&y>474&&y<558&&Math.abs(x-640)<280)return x>640?'pause':'exit'
  if(paused&&y>555&&y<592&&x>735&&x<930)return 'retry'
  for(const [key,cx,cy,r] of topKeys){
    if(touch){
      const top=16
      if(x>=cx-r&&x<cx+r&&y>=top&&y<top+2*r)return key
    }else if(Math.hypot(x-cx,y-cy)<r+8)return key
  }
  if(paused)return
  for(const [key,cx,cy,size] of pads){
    const dx=x-cx,dy=y-cy
    if(touch){
      if(dx< -size/2||dx>=size/2)continue
      if(key==='left'||key==='right'){if(y<538||y>=720)continue}
      else if(dy< -64||dy>=64)continue
    }else if(key==='book'&&(started||!preview)){
      if(Math.abs(dx)>=83||Math.abs(dy)>=39)continue
    }else if(Math.hypot(dx,dy)>=size+8)continue
    return key==='book'&&(started||!preview)?comboPrompt()?.[0]:key
  }
}
canvas.addEventListener('pointerdown',ev=>{
  if(!playable)return
  ev.preventDefault()
  canvas.setPointerCapture(ev.pointerId)
  if(deck.book){bookClick(...point(ev));return}
  press(ev.pointerId,padAt(ev))
})
canvas.addEventListener('pointermove',ev=>{
  const key=inputs.get(ev.pointerId)
  if(key!=='left'&&key!=='right')return
  const next=padAt(ev)
  if(next==='left'||next==='right')inputs.set(ev.pointerId,next)
})
canvas.addEventListener('pointerup',ev=>release(ev.pointerId))
for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,ev=>release(ev.pointerId,true))
canvas.addEventListener('contextmenu',ev=>ev.preventDefault())
addEventListener('keydown',ev=>{
  if(!playable)return
  if(ev.ctrlKey||ev.metaKey||ev.altKey)return
  if(deck.book||ev.code==='KeyH'&&knight){
    ev.preventDefault()
    if(!ev.repeat)deck.book?bookKey(ev.code):toggleBook()
    return
  }
  if(!bindings[ev.code])return
  ev.preventDefault()
  if(!ev.repeat)press(ev.code,bindings[ev.code])
})
addEventListener('keyup',ev=>release(ev.code))
function suspend(){
  if(hexPaused)return
  if(started&&!ended)pause(true)
  else resetInputs()
}
addEventListener('blur',suspend)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
addEventListener('orientationchange',resetInputs)

// ===== Illustrated production art: independent environment and pose atlases =====
const bgNames=['rainforest','spore-boardwalk','giant-grove']
const artNames=[...bgNames,'mushrooms',face,...(knight?['maigei-skills','maigei-slash','azure-dragon']:[])]
async function loadArt(){
 let done=0
 if(parent!==window)parent.postMessage({type:'progress',value:0,label:'加载菌街美术'},'*')
 await Promise.all(artNames.map(async name=>{
   const img=new Image();img.src=skillArt[name]??level.assets[name+'.webp'];await img.decode()
   art[name]=img
   if(parent!==window)parent.postMessage({type:'progress',value:++done/artNames.length,label:'加载雨林与角色 '+done+'/'+artNames.length},'*')
 }))
}
// Source rectangles in the artist's proportional contact-sheet coordinates.
// The anchor denotes body centre, not the centre of the soup or sword effect.
const mushrooms={
 belly:[[22,0,194,151,108],[235,0,436,151,329]],
 umbrella:[[462,0,635,151,548],[667,0,900,151,745]],
 illusion:[[14,151,195,302,104],[228,151,450,302,310]],
 enoki:[[466,151,626,302,540],[671,151,855,302,755]],
 sprout:[[60,302,143,451,99],[260,302,368,451,315]],
 giant:[[447,302,629,451,536],[669,302,873,451,769],[673,451,900,600,782]],
 fusion:[[0,451,207,600,104],[207,451,413,600,306],[413,451,673,600,511]]
}
function fungusSprite(img,frame,baseW,baseH,height){
 const [x1,y1,x2,y2,anchor]=frame,sx=img.width/baseW,sy=img.height/baseH
 const sw=(x2-x1)*sx,sh=(y2-y1)*sy,dw=height*sw/sh
 ctx.drawImage(img,x1*sx,y1*sy,sw,sh,-(anchor-x1)/(x2-x1)*dw,-height,dw,height)
}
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
function arc(x,y,r,ratio,color,width=4){
  ctx.beginPath()
  ctx.arc(x,y,r,-Math.PI/2,TAU*clamp(ratio,0,1)-Math.PI/2)
  paint('',color,width)
}
function gradient(y,h,colors){
  const fill=ctx.createLinearGradient(0,y,0,y+h)
  colors.forEach(([stop,color])=>fill.addColorStop(stop,color))
  return fill
}
function line(x,y,x2,y2,c,width=3){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.lineCap='round';ctx.stroke()}
function sprite(sheet,frame,x,y,height,dir,anchor=.5){
  const [sx,sy,sw,sh]=frame
  const width=sw*height/sh
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(dir,1)
  ctx.drawImage(art[sheet],sx,sy,sw,sh,-width*anchor,-height,width,height)
  ctx.restore()
}

const greenFrames=[
  [94,7,155,306],[370,20,205,293],[667,80,226,233],[988,6,212,300],
  [21,325,270,290],[378,330,196,285],[652,332,261,283],[1016,329,189,286],
  [43,639,256,291],[370,642,224,288],[647,636,269,294],[997,622,185,308],
  [34,946,263,249],[318,955,305,243],[650,950,273,295],[987,941,218,304]
]
const guestFrames={
  qiao:[[77,6,281,436],[493,10,319,430],[938,10,340,430],[1450,0,252,444],
        [59,456,345,423],[494,451,354,429],[899,456,416,424],[1406,449,309,433]],
  xiao:[[66,10,295,430],[492,12,345,428],[946,12,336,430],[1433,4,277,437],
        [36,469,373,409],[497,466,350,411],[897,469,429,410],[1386,468,359,409]]
}
function fighterFrame(pose,x,y,dir,bob){
  if(face==='hero'){
    const frame=greenFrames[pose]
    sprite(face,frame,x,y,frame[3]*.566+bob,dir,pose===8 ? .34 : pose===10 ? .4 : .5)
  }else{
    const i=[0,0,0,3,1,2,1,2,4,6,5,3,5,6,7,3][pose]
    const frame=guestFrames[face][i]
    sprite(face,frame,x,y,frame[3]*.399+bob,dir,i===4 ? .36 : .5)
  }
}

function background(){
 const im=art[bgNames[wave]]
 // Position the horizontal path under the shared floor line. Each region uses
 // its own illustrated environment and the same collision/ground coordinates.
 if(im)ctx.drawImage(im,0,-45,W,H)
 else rect(0,0,W,H,'#17352d')
 // Gentle atmospheric motes in the empty midground, never hide silhouettes.
 for(let i=0;i<36;i++){
   const x=(i*137+Math.sin(time*.38+i)*23+W)%W,y=115+(i*73+time*(7+i%4)*3)%385
   ctx.save();ctx.globalAlpha=.27+Math.sin(time*1.8+i)*.13
   oval(x,y,1.5+i%3*.55,1.5+i%3*.55,wave===1?'#cfc0ff':'#fff0ae');ctx.restore()
 }
}
// Sprite articulation is purely visual: original pixels are sliced at the hips,
// then each foot alternates plant / swing. Walk phase comes from actual distance,
// not the wall clock, and does not advance while stopped or under a modal.
const fungusRig={
 belly:[.79,108,8,5],umbrella:[.69,547,11,9],illusion:[.76,103,9,7],
 enoki:[.76,538,9,6],sprout:[.68,98,8,6],giant:[.76,536,10,5],fusion:[.74,104,12,7]
}
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
function monsterPose(e){
 const u=e.duration?1-clamp(e.left/e.duration,0,1):0
 if(e.kind==='giant'){
   if(e.state==='wind'&&u>.22)return 1
   if(e.state==='recover'&&e.attack==='slam'&&u<.59)return 2
   return 0
 }
 if(e.kind==='fusion'){
   if(e.state==='rush'||e.state==='wind'&&e.attack==='rush'&&u>.26)return 1
   if(e.attack==='soup'&&e.state==='recover'&&u<.35)return 2
   return 0
 }
 if(e.kind==='belly')return e.state==='rush'||e.state==='wind'&&u>.17||e.state==='recover'&&e.attack==='rush'&&u<.17?1:0
 if(e.kind==='umbrella'||e.kind==='illusion')return e.state==='recover'&&u<.4&&e.attack?1:0
 if(e.kind==='enoki'||e.kind==='sprout')return e.state==='wind'&&u>.58||e.state==='recover'&&(u<.27||e.birthTime!==undefined&&time-e.birthTime<.36)?1:0
 return 0
}
function drawFungusRig(e,frame,pose,gait,walk,wind,u){
 const img=art.mushrooms
 if(!img)return
 const [x1,y1,x2,y2,anchor]=frame,unit=e.h/(y2-y1),sx=img.width/900,sy=img.height/600
 const [hip,legSplit,stride,lift]=fungusRig[e.kind]
 // Destination coordinates are generated from the atlas-cell baseline.
 const part=(x,y,w,h,shiftX,dy0,dy1,extra=0)=>{
   if(w<=0||h<=0)return
   ctx.drawImage(img,x*sx,y*sy,w*sx,h*sy,(x-anchor)*unit+shiftX,(y-y2)*unit+dy0,w*unit+extra,h*unit+dy1-dy0+.35)
 }
 const lean=walk?Math.sin(gait)*e.h*.028:wind?-ease(u)*e.h*.036:Math.sin(time*2.8+e.phase)*e.h*.006
 const capBob=walk?-Math.abs(Math.sin(gait))*e.h*.027:wind?Math.sin(u*Math.PI)*e.h*.035:Math.sin(time*2.8+e.phase)*e.h*.008
 // True independent leg offsets apply only to each idle atlas pose's original feet.
 // Attack poses already have a separate artist-drawn silhouette.
 if(pose===0&&walk&&!e.z){
   const cut=y1+(y2-y1)*hip,split=clamp(legSplit,x1+1,x2-1),ranges=[[x1,split],[split,x2]]
   for(let foot=0;foot<2;foot++){
     const phase=gait+foot*Math.PI,forward=Math.sin(phase),air=Math.max(0,Math.cos(phase))
     const strideX=forward*stride*e.h/135,raise=air*lift*e.h/135
     for(let i=0;i<5;i++){
       const t0=i/5,t1=(i+1)/5,from=cut+(y2-cut)*t0,to=cut+(y2-cut)*t1
       const [a,b]=ranges[foot]
       part(a,from,b-a,to-from,strideX*ease((t0+t1)/2),-raise*ease(t0),-raise*ease(t1))
     }
   }
   // Lower body stays attached to the two leg roots; cap and shoulders lag the step.
   for(let i=0;i<12;i++){
     const t0=i/12,t1=(i+1)/12,from=y1+(cut-y1)*t0,to=y1+(cut-y1)*t1+(.35/unit)
     const bend=t=>ease(1-t)
     part(x1,from,x2-x1,to-from,lean*bend((t0+t1)/2),capBob*bend(t0),capBob*bend(t1))
   }
 }else{
   // Idle, wind-up, and recovery keep feet fixed and move the cap/upper body.
   // Short slices stretch the upper body continuously without lifting the entire sprite.
   for(let i=0;i<18;i++){
     const t0=i/18,t1=(i+1)/18,from=y1+(y2-y1)*t0,to=Math.min(y2,y1+(y2-y1)*t1+.35/unit),bend=t=>ease(1-t)
     part(x1,from,x2-x1,to-from,lean*bend((t0+t1)/2),capBob*bend(t0),capBob*bend(t1))
   }
 }
}
function windMotif(e,x,y,u){
 if(e.attack==='rush'){
   // Ground dust and pressure strokes intensify from slow anticipation to full charge.
   for(let i=0;i<3;i++){const q=(u*2+i/3)%1,sz=11+q*24
     oval(x-e.dir*(e.h*.29+q*28),floor-4,sz,4+q*5,'rgba(236,194,137,'+(.08+.27*(1-q)*u)+')')
   }
 }else if(e.attack==='soup'){
   // Ladle glint / steamy droplets gather near the caster; physical splash only on release.
   const cx=x+e.dir*e.h*.33,cy=y-e.h*.61
   for(let i=0;i<4;i++){const a=time*4+i*TAU/4,r=9+u*16
     oval(cx+Math.cos(a)*r,cy+Math.sin(a)*r*.65,2+u*2,3+u*1.5,'#ffefa2','#b17e41',1)
   }
   arc(cx,cy,14+u*15,u,'#fff0af',2)
 }else if(e.attack==='spore'){
   const cx=x+e.dir*e.h*.32,cy=y-e.h*.68
   const r=6+u*14
   oval(cx,cy,r,r,'#a463d948','#d9a9ff',2)
   for(let i=0;i<3;i++){const a=time*8+i*TAU/3;oval(cx+Math.cos(a)*(r+7),cy+Math.sin(a)*(r+7),2.5,2.5,'#e3b8ff')}
 }else if(e.attack==='slam'){
   // Raised fists gather a warm rim light; the actual ground shock comes from the hazard.
   ctx.save();ctx.globalAlpha=.15+u*.35
   oval(x-e.h*.26,y-e.h*.79,12+u*8,9+u*6,'#fcb76a','#ffe0a1',2)
   oval(x+e.h*.24,y-e.h*.8,12+u*8,9+u*6,'#fcb76a','#ffe0a1',2)
   ctx.restore()
 }else if(e.attack==='jab'){
   const cx=x+e.dir*e.h*.34,cy=y-e.h*.52
   ctx.save();ctx.globalAlpha=.15+u*.4
   line(cx-e.dir*12,cy,cx+e.dir*(10+18*u),cy-8,'#ffe29a',2.3)
   ctx.restore()
 }
}
function mushroom(e){
 const walk=e.state==='walk'&&e.travelling,wind=e.state==='wind',rush=e.state==='rush'
 const progress=e.duration?1-clamp(e.left/e.duration,0,1):0
 const gait=e.gait||0,pose=monsterPose(e),frame=mushrooms[e.kind][pose]
 const recover=e.state==='recover',settle=recover?Math.sin(progress*Math.PI)*(1-progress):0
 const birth=e.birthTime!==undefined?ease((time-e.birthTime)/.18):1
 const x=e.birthFrom!==undefined?e.birthFrom+(e.x-e.birthFrom)*birth:e.x
 const y=floor-e.z,react=(e.recoil||0)/.18
 const stretch=wind&&e.attack==='rush'?1+ease(progress)*.17:rush?1.13:1+settle*.055
 const squash=wind&&e.attack==='slam'?1-ease(progress)*.09:rush?.94:1-.06*settle
 // Shadows remain on actual ground while feet swing. Split children interpolate
 // only during their existing invulnerable birth window; no collision moves.
 oval(x,floor+3,Math.max(17,e.h*.32)*(1-e.z*.0012),7+e.h*.018,'#11282099')
 if(rush&&art.mushrooms){
   for(let i=3;i>0;i--){ctx.save();ctx.globalAlpha=.075*(4-i);ctx.translate(x-e.dir*i*21,y);ctx.scale(e.dir*stretch,.94);fungusSprite(art.mushrooms,frame,900,600,e.h);ctx.restore()}
   for(let i=0;i<3;i++){const a=((time*8+i*.35)%1);line(x-e.dir*(e.h*.32+48*a),y-7-i*9,x-e.dir*(e.h*.42+75*a),y-7-i*9,'rgba(255,228,180,'+(.44*(1-a))+')',3)}
 }
 ctx.save();ctx.translate(x+(e.recoilDir||0)*react*5,y);ctx.scale(e.dir*stretch,squash)
 if(wind)ctx.rotate(e.attack==='rush'?-.065*ease(progress):-.035*ease(progress))
 if(recover&&progress<.32)ctx.rotate(.07*(1-progress/.32))
 if(react>0)ctx.rotate(.06*react*(e.recoilDir||1)*e.dir)
 if(e.spawnGuard>0)ctx.globalAlpha=.72+.28*birth
 else if(e.blink)ctx.globalAlpha=.82+.18*Math.abs(Math.cos(e.blink*46))
 if(e.state==='dizzy')ctx.rotate(Math.sin(time*18)*.065)
 drawFungusRig(e,frame,pose,gait,walk,wind,progress)
 ctx.restore()
 if(wind)windMotif(e,x,y,progress)
 if(e.state==='dizzy'){
   for(let i=0;i<3;i++){const a=time*6+i*TAU/3;label('★',x+Math.cos(a)*26,y-e.h-42+Math.sin(a)*6,16,gold)}
 }
 const yy=floor-e.z-e.h-22,w=e.elite?104:76
 label(e.name+(e.elite?'  ◆':''),x,yy-16,e.elite?17:14,e.elite?gold:cream,'center',4)
 rect(x-w/2,yy,w,8,'#10271f',3);rect(x-w/2+1,yy+1,Math.max(0,(w-2)*e.hp/e.max),6,e.elite?'#ff986f':'#a6e39d',3)
}
function warning(e){
 if(e.state!=='wind')return
 const col=e.attack==='spore'?'#e3a2ff':'#ffad72',u=clamp(1-e.left/e.duration,0,1)
 ctx.save();ctx.globalAlpha=.24+.25*u
 if(e.attack==='rush'){
  const speed=e.kind==='fusion'?525:465,r=e.kind==='fusion'?104:82,landing=clamp(e.x+e.dir*speed*.53,52,W-52)
  const a=clamp(Math.min(e.x,landing)-r,0,W),b=clamp(Math.max(e.x,landing)+r,0,W)
  rect(a,floor-14,b-a,15,col,5)
  ctx.globalAlpha=.72
  line(a,floor+1,b,floor+1,col,2.5)
  // Repeating chevrons show the locked direction even at the screen boundary.
  for(let xx=a+17;xx<b-8;xx+=44){path([xx-e.dir*7,floor-11,xx+e.dir*6,floor-6,xx-e.dir*7,floor-1],'','#ffe3a2',2)}
 }else if(e.attack==='slam'){
  oval(e.x,floor,210,22,col,col,2);ctx.globalAlpha=.83
  oval(e.x,floor,210,22,'',col,3);oval(e.x,floor,210*u,22*u,'',col,2)
 }else if(e.attack==='soup'){
  // Each of the three droplets is telegraphed over its physical landing radius.
  for(const i of [-1,0,1]){const tx=clamp(e.target+i*53,45,W-45);oval(tx,floor,53,13,col,col,1.5)}
 }else if(e.attack==='spore'){
  const yy=floor-e.h*.68
  line(e.x,yy,e.x+e.dir*380,yy,col,12)
  ctx.globalAlpha=.65;ctx.setLineDash([8,9]);line(e.x,yy,e.x+e.dir*380,yy,'#edcdff',2);ctx.setLineDash([])
 }else oval(e.x,floor,e.range+26,14,col,col,2)
 ctx.restore()
 const y=floor-e.z-e.h-61
 label(({rush:'菌包冲击',soup:'菌汤泼洒',spore:'致幻孢子',slam:'重菌砸地',jab:'扎刺'})[e.attack],e.x,y,18,col,'center',4)
 rect(e.x-27,y+12,54,4,'#15221b',2)
 rect(e.x-27,y+12,54*u,4,col,2)
}
function hud(){
  // Portrait, health and energy share the native character and campaign stats.
  rect(46,17,332,86,'#0c122bee',23,'#3b4160',3)
  const [sx,sy,w]={
    hero:[105,9,122],maigei:[62,0,142],qiao:[100,10,225],xiao:[122,15,220]
  }[face]
  oval(65,60,47,47,character.color,ink,6)
  ctx.save()
  oval(65,60,40,40,ink)
  ctx.clip()
  ctx.drawImage(art[face],sx,sy,w,w,25,20,80,80)
  ctx.restore()
  label(character.name,124,38,23,cream,'left')
  label('Lv.'+p.level,353,38,18,gold,'right')
  rect(124,54,231,20,'#54283e',6)
  rect(124,54,231*p.hp/p.maxHp,20,mint,6)
  label(p.hp+' / '+p.maxHp,239,64,15,cream,'center',3)
  rect(124,81,231,10,'#3c3850',5)
  if(p.energy||skills.field)rect(124,81,231*(skills.field?skills.field/fieldDuration:p.energy/100),10,skills.field?'#bc93ff':gold,5)
  for(let i=1;i<5;i++)rect(124+231*i/5,81,2,10,ink)
  {
    ctx.save()
    ctx.translate(640,0)
    path([-147,-8,147,-8,126,70,102,86,-102,86,-126,70],'#0c1026ef',ink,5)
    path([-140,-5,-120,66,-100,79,100,79,120,66,140,-5],'','#ffac53',3)
    label('菌 街',-41,30,28,gold)
    label((wave+1)+' / '+waves.length+' 波',62,31,18,cream)
    for(let i=0;i<waves.length;i++)rect(-90+i*46,56,41,7,i<=wave?i===wave?gold:mint:'#404263',3)
    ctx.restore()
  }
  label('海克斯 '+Hex.activeCount()+
    (Hex.keptCount()?'　永久 '+Hex.keptCount():'')+
    (Hex.luck()?'　幸运 '+Hex.luck():'')+
    (Hex.dice()?'　重抽 '+Hex.dice():''),640,103,17,mint,'center',4)
  rect(938,23,164,56,'#0e142eee',18,'#595070',2)
  label('击倒',978,50,19,cream)
  label(level.kills+' / '+totalFoes,1047,50,23,gold)
  for(const [type,x,y] of topKeys){
    if(touch)oval(x,y,28,28,ink,cream,3)
    else oval(x,y,29,29,'#0e142eee','#827894',2)
    if(type==='pause'){
      if(paused)path([x-8,y-11,x+11,y,x-8,y+11],cream)
      else for(const offset of [-9,3])rect(x+offset,y-11,6,22,cream,2)
    }else{
      path([x-16,y-5,x-10,y-5,x-2,y-12,x-2,y+12,x-10,y+5,x-16,y+5],cream)
      if(muted){
        path([x+5,y-6,x+15,y+6],'',red,3)
        path([x+15,y-6,x+5,y+6],'',red,3)
      }else for(let i=0;i<2;i++){
        ctx.beginPath()
        ctx.arc(x-1,y,9+i*7,-.8,.8)
        paint('',cream,3)
      }
    }
  }
  if(sword.boost>0){
    rect(34,111,300,40,'#091f32f0',10,mint)
    label('攻击 +30%  防御 +30%   '+sword.boost.toFixed(1)+' 秒',184,129,19,mint)
    rect(43,144,282*sword.boost/sword.maxBoost,4,mint,2)
  }
  if(p.cd.lasso){
    const y=sword.boost?159:111
    rect(211,y,167,33,'#161836f0',10)
    label('捆绑冷却 '+p.cd.lasso.toFixed(1)+'s',294,y+16,18,cream)
  }
  if(skills.field||skills.chargedSword||skills.tooth||skills.anger){
    const effect=skills.anger?'发怒！  F 捆绑':skills.field?'动漫力场  '+skills.field.toFixed(1)+' s':skills.chargedSword?'剑心  +'+(has('edge')?8:6):'回牙  '+skills.tooth.life.toFixed(1)+' s'
    const top=sword.boost?159:111
    rect(34,top,173,33,'#161836f0',10)
    label(effect,121,top+16,18,skills.anger?'#ff856e':skills.field?'#daaaff':gold)
  }

  if(confused>0){
    rect(462,124,356,43,'#38175ce8',11,'#d9abff',2)
    label('致幻！左右倒置 '+(Math.ceil(confused*10-1e-9)/10).toFixed(1)+'s',640,143,22,'#f0cdff')
    rect(477,158,326*confused/5,4,'#dfa5ff',2)
  }
}
function touchButton([key,x,y,w,,name,color]){
  const on=held(key)
  if(key==='left'||key==='right'){
    oval(x,y,58,58,on?mint:'#171329db',cream,4)
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(key==='left'?-1.45:1.45,1.45)
    path([-11,-17,0,-17,14,0,0,17,-11,17,2,0],cream,ink,3)
    ctx.restore()
    return
  }
  if(key==='tooth'&&!skills.tooth)return
  const prompt=key==='book'&&(started||!preview)?comboPrompt():null
  if(key==='book'&&(started||!preview)&&!prompt)return
  const wait=key==='field'?skills.field||sword.boost:key==='step'&&skills.steps?0:p.cd[key]
  const off=wait>0||key==='field'&&(p.energy<100||skills.move?.type==='dragon')
  const text=off?cream:ink
  ctx.save()
  ctx.translate(x,y+(on?4:0))
  ctx.scale(1,1.32)
  const left=-w/2+3,right=left+w-7
  function ribbon(top,fill){
    path([left+10,top,right,top,right-10,top+70,left,top+70],fill,ink,4)
  }
  ribbon(-29,ink)
  ribbon(-36,skills.anger&&key==='book'?'#ff856e':prompt?mint:off?'#5b536c':color)
  if(prompt){
    label(prompt[1].slice(2),0,-5,22,ink)
    rect(-43,15,86,5,ink,2)
    rect(-43,15,86*prompt[2],5,gold,2)
  }else if(key==='field'&&!wait){
    label(name,knight?4:0,-10,knight?16:21,text)
    label(p.energy===100?'就绪':p.energy+'%',0,14,16,text)
  }else label(wait?wait.toFixed(1):name,0,0,23,text)
  if(key==='step')for(let i=0;i<2;i++)oval(28+i*13,-25,5,5,i<skills.steps?mint:'#393557',ink,2)
  ctx.restore()
}
function controls(){
  if(touch){
    rect(0,575,W,145,gradient(575,145,[[0,'#0b092000'],[1,'#100822ef']]))
    for(const pad of pads)touchButton(pad)
  }else desktopButtons()
  const tip=!started?'按 A / D 或点方向键开打　·　按住 J 连击　·　P 暂停查看招式':
    !foes.length&&orbs.length?'本区已清场！靠近发光海克斯球继续。':waves[wave].tip
  ctx.font='900 19px "Microsoft YaHei", system-ui'
  const hint=knight&&preview&&!started?(touch?'点海克斯试装  ':'H 海克斯试装  ')+selectedCards.size+
    (touch?'/2　·　方向键开战　·　暂停查看连招':'/2　·　方向键开战　·　P 查看连招'):tip
  const width=ctx.measureText(hint).width+62
  rect(631-width/2,536,width,38,'#0c1025ee',18,'#52435d',2)
  label(hint,631,555,19,started?cream:gold)
}
function desktopButtons(){
  const cds=Combat.cooldown(p)
  cds.step=flashCooldown()
  for(const [key,x,cy,r,letter,name,color] of pads){
    if(key==='book'&&(started||!preview)){
      const prompt=comboPrompt()
      if(prompt){
        const [,title,progress]=prompt
        rect(x-82,cy-34,164,68,'#102637',16,mint)
        label(title,x,cy-6,21,mint)
        rect(x-63,cy+15,126,5,'#3e5775',3)
        rect(x-63,cy+15,126*progress,5,skills.charge?gold:mint,3)
      }
      continue
    }
    const on=held(key), y=cy+(on?5:0)
    const disabled=key==='tooth' ? !skills.tooth :
      key==='field' ? p.energy<100||!!skills.field||!!sword.boost||skills.move?.type==='dragon' :
      key==='step' ? !skills.steps : p.cd[key]>0
    const wait=p.cd[key]||0
    const fill=disabled?'#33364d':color
    if(!on)oval(x,y+5,r+2,r+2,ink,ink,4)
    oval(x,y,r,r,fill,ink,4)
    oval(x,y,r-6,r-6,on?'#fff7de':disabled?'#191f3a':'#ffffff20',disabled?'#565875':'#fff7e1ab',2)
    const text=disabled?'#9c9dbc':ink
    if(key==='left'||key==='right'){
      const d=key==='left'?-1:1
      path([x+17*d,y-9,x-9*d,y-27,x-9*d,y+9],text)
      label(letter,x,y+23,18,text)
      continue
    }
    const show=key==='field'&&(skills.field||sword.boost) ? Math.ceil(skills.field||sword.boost)+'s' :
      wait&&(key!=='step'||!skills.steps) ? wait.toFixed(1) : name
    label(show,x,y-10,show.length>=5?17:r>60?31:r<50?21:show.length===3?21:24,text)
    const keyWidth=letter.length>1?48:31
    rect(x-keyWidth/2,y+8,keyWidth,24,disabled?'#323953':ink,6)
    label(letter,x,y+20,16,disabled?'#b9bed5':cream)
    if(wait)arc(x,y,r-4,1-wait/cds[key],cream)
    if(key==='field'&&sword.boost)arc(x,y,r-4,sword.boost/sword.maxBoost,mint)
    else if(key==='field'&&p.energy>0&&!skills.field)arc(x,y,r-4,p.energy/100,gold)
    if(key==='step')for(let i=0;i<2;i++)oval(x+31+i*14,y-40,7,7,i<skills.steps?mint:'#393557',ink,3)
    if((key==='field'&&!disabled)||(key==='tooth'&&skills.tooth))
      oval(x,y,r+3+2*Math.sin(time*8),r+3+2*Math.sin(time*8),'',gold,4)
  }
}
function overlay(){
  if(paused){
    rect(0,0,W,H,'#060a20c9')
    rect(295,114,690,486,'#161932',30,gold,4)
    label('菌街  ·  已暂停',640,169,35,gold)
    const list=knight?[
      ['F','受击发怒，牛仔捆绑拉回攻击者抽一鞭，冷却 5 秒'],
      ['U → I','连刺每刺首次命中回 '+kit.punch.healPerThrust+' 血，末刺接拔刀自带 '+(has('uiPower')?55:35)+'% 蓄力'],
      ['I → O','蓄力按 O 穿身斩，消耗两招冷却'],
      ['O → U','一闪穿过敌人后，按 U 回身追刺'],
      ['K',slash.name+'眩晕 '+slash.stun+' 秒，攻防 +30% 持续 '+(has('kTime')?'5.4':'5')+' 秒'],
      ['剑心','一闪后下一剑伤害 +'+(has('edge')?8:6)+'，大招增益期间不攒能']
    ]:[
      ['A / D','左右移动，空格或 W 二段跳'],
      ['J / O','按住连续攻击，顺身可穿过敌人'],
      ['U / I','冲拳命中后在空中按 I 接飞踢'],
      ['I → U','按住 I 蓄力，松手出招，蓄力时按 U 震开敌群'],
      ['K','能量满时开启 '+fieldDuration+' 秒力场，减速敌人'],
      [character.trait,character.desc]
    ]
    list.forEach(([key,desc],i)=>{
      label(key,355,232+i*39,20,mint,'left')
      label(desc,465,232+i*39,20,cream,'left')
    })
    rect(360,482,260,64,'#343958',16)
    rect(660,482,260,64,gold,16)
    label('L  返回菜单',490,514,23)
    label('P  继续战斗',790,514,23,ink)
    label('M  音效开关',540,571,16,'#bfb8d9')
    label('R  重试本关',826,571,16,'#bfb8d9')
  }else if(between){
    rect(395,194,490,128,'#0c1025ea',25,gold,3)
    const last=wave===waves.length-1
    label(last?'菌街  ·  清场！':'第 '+(wave+1)+' 波清场',640,238,36,gold)
    label(last?'击倒 '+level.kills+'  /  '+TOTAL:'准备下一波',640,285,21)
  }
}
function drawHexOrbs(){
  for(const orb of orbs){
    const x=orb.x,y=floor-orb.z-Math.sin(time*4+(orb.phase||0))*7
    ctx.save()
    ctx.shadowColor=mint;ctx.shadowBlur=24
    oval(x,y,43,43,'#63ffcb33',mint,3)
    ctx.shadowBlur=0
    path([x,y-29,x+25,y-15,x+25,y+15,x,y+29,x-25,y+15,x-25,y-15],cream,ink,4)
    path([x,y-19,x+16,y-10,x+16,y+10,x,y+19,x-16,y+10,x-16,y-10],mint,ink,2)
    label('?',x,y+1,24,ink)
    ctx.restore()
  }
}

function drawPickups(){
  for(const item of food){
    const x=item.x,y=floor-item.z-Math.sin(time*4+(item.phase||0))*7
    ctx.save()
    if(item.kind==='energy'){
      ctx.shadowColor='#7ad9ff';ctx.shadowBlur=22
      oval(x,y,41,41,'#8fe0ff22','#8fe0ff',3)
      ctx.shadowBlur=0
      oval(x,y,25,25,'#0d2b4e',ink,4)
      path([x+5,y-20,x-11,y+2,x-1,y+2,x-6,y+20,x+11,y-1,x+1,y-1],'#9fe8ff',ink,2)
    }else if(item.kind==='dice'){
      ctx.shadowColor=mint;ctx.shadowBlur=22
      oval(x,y,41,41,'#63ffcb22',mint,3)
      ctx.shadowBlur=0
      rect(x-24,y-24,48,48,cream,10,ink,4)
      for(const [px,py] of [[-11,-11],[11,-11],[0,0],[-11,11],[11,11]])oval(x+px,y+py,4.5,4.5,ink)
    }else{
      const big=item.kind==='big',col=big?gold:red
      if(big){ctx.shadowColor=gold;ctx.shadowBlur=26}
      oval(x,y,big?46:38,big?46:38,big?'#ffe36a33':'#ffffff18',big?gold:'',big?3:0)
      ctx.shadowBlur=0
      oval(x-8,y+2,big?17:14,big?21:18,col,ink,3)
      oval(x+8,y+2,big?17:14,big?21:18,col,ink,3)
      rect(x-11,y-2,22,big?32:26,col,8)
      path([x-3,y-12,x+5,y-30],'',ink,4)
      oval(x+12,y-24,11,6,mint,ink,2)
      if(big)label('+',x,y+8,26,cream,'center',4)
    }
    ctx.restore()
  }
}

// Distinct release/impact FX use the same simulation clock as the attack.
// No gameplay damage, collision, energy, or recovery lives here.
function fungusFx(f,ratio,u){
 const dir=f.dir||1,r=f.r||40
 switch(f.kind){
 case 'foot-dust':
   for(let i=0;i<3;i++){
     const q=(i+1)/3,dx=-dir*r*u*q
     oval(f.x+dx,f.y-3-u*q*9,(5+r*.1)*(.55+u),3+u*4,'rgba(214,185,145,'+(.45*ratio)+')')
   }
   break
 case 'rush-start':
   for(let i=0;i<4;i++){const q=(i+1)/4;line(f.x-dir*(10+r*u*q),f.y-4-i*5,f.x-dir*(18+r*u*q+14*q),f.y-4-i*5,'#ffde9b',2.3)}
   oval(f.x-dir*r*u*.6,f.y-3,18+r*u*.4,6,'#f5d5a480')
   break
 case 'soup-fan':
   for(let i=0;i<5;i++){const a=(i-2)*.22,xx=f.x+dir*r*u*Math.cos(a),yy=f.y+r*u*Math.sin(a)-u*(1-u)*21
     oval(xx,yy,4+3*ratio,2+ratio*2,'#ffe297','#c58f3e',1);oval(xx-1.7,yy-1.3,1.7,1,'#fff7d4')}
   break
 case 'soup-splash':
   oval(f.x,f.y-1,r*(.45+.55*u),8+2*ratio,'#ffdc7555','#f6d071',2)
   for(let i=-3;i<=3;i++){const xx=f.x+i*r*.19*u,yy=f.y-Math.sin(Math.PI*u)*(12+Math.abs(i)*5)
     line(f.x+i*3,f.y,xx,yy,'#edc263',2+2*ratio);oval(xx,yy,3,2,'#fff0ac')}
   break
 case 'spore-puff':
   oval(f.x,f.y,r*(.27+.75*u),r*(.27+.75*u),'#bc77ff24','#dfa8ff',2+ratio*2)
   for(let i=0;i<6;i++){const a=i*TAU/6+u*2,xx=f.x+Math.cos(a)*r*u,yy=f.y+Math.sin(a)*r*u*.7
     oval(xx,yy,3+ratio*2,3+ratio*2,f.color);oval(xx-2,yy-2,1.3,1.3,'#f7e0ff')}
   break
 case 'slam-wave':
   // The flattened ring covers the real hit radius at the instant of release.
   oval(f.x,f.y,r*(.78+.22*u),13+u*10,'#fed6a330','#ffd092',2+ratio*4)
   for(let i=-4;i<=4;i++){
     const xx=f.x+i*r/4*(.4+.6*u),yy=f.y-Math.sin(Math.PI*u)*(10+8*(i%2===0))
     path([xx-4,f.y,xx,yy-6,xx+4,f.y],'#ffe5ab','#8b643e',1.5)
   }
   break
 case 'jab-slash':
   ctx.save();ctx.translate(f.x,f.y);ctx.scale(dir,1)
   ctx.beginPath();ctx.ellipse(0,0,r*(.4+.6*u),21,-.17,-1.1,1.2);ctx.strokeStyle='#fff0b9';ctx.lineWidth=2+5*ratio;ctx.stroke()
   line(-8,-5,r*.72*u,-13,f.color,2);ctx.restore()
   break
 case 'fungus-hit':
   for(let i=0;i<5;i++){const a=i*TAU/5+.2,dx=Math.cos(a)*r*u,dy=Math.sin(a)*r*u
     path([f.x+dx*.65,f.y+dy*.65,f.x+dx+dir*8,f.y+dy,f.x+dx*.9+dir*2,f.y+dy*.9-8],'#ffe7b5',f.color,2)
   }
   break
 case 'split-stream':
   // Separate curving golden ribbons connect the parent to the three child paths.
   {const target=f.to,xx=f.x+(target-f.x)*ease(u),yy=f.y+38*u-49*Math.sin(Math.PI*u)
   ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.quadraticCurveTo((f.x+xx)/2,f.y-28,xx,yy);ctx.strokeStyle='#ffe0a5';ctx.lineWidth=2+ratio*3;ctx.stroke()
   oval(xx,yy,4+ratio*2,3+ratio*2,'#fff0bc')}
   break
 case 'fungus-exit':
   if(art.mushrooms){
     ctx.save();ctx.translate(f.x,f.y+u*6);ctx.scale(f.dir*(1+.09*u),1-.23*u);ctx.globalAlpha*=ratio*.77
     fungusSprite(art.mushrooms,mushrooms[f.kindName][f.pose]||mushrooms[f.kindName][0],900,600,f.h)
     ctx.restore()
   }
   break
 }
}
function render(){
 ctx.lineJoin=ctx.lineCap='round'
 if(deck.book){drawBook();return}
 ctx.save();if(shake&&!paused)ctx.translate(Math.sin(time*99)*shake,Math.cos(time*76)*shake*.5)
 background()
 rect(0,0,W,115,gradient(0,115,[[0,'#070f38a8'],[1,'#12123300']]))
 rect(0,550,W,170,gradient(550,170,[[0,'#10142d00'],[1,'#060c20ed']]))
 if(skills.field)rect(0,0,W,550,'#2d146f40')
 for(const e of foes)warning(e)
 for(const h of hazards){
   const duration=h.type==='slam'?.25:.32,u=1-clamp(h.left/duration,0,1),col=h.type==='slam'?'#ffbd79':'#ffda77'
   oval(h.x,floor-2,h.r,13,'#ffdb763d',col,2.5);oval(h.x,floor-2,h.r*u,13*u,'',col,2)
 }
 for(const f of fx.filter(f=>f.kind==='fungus-exit'||f.kind==='foot-dust'||f.kind==='rush-start')){
   const ratio=f.t/f.life;ctx.save();ctx.globalAlpha=Math.min(1,ratio*2.6);fungusFx(f,ratio,1-ratio);ctx.restore()
 }
 for(const e of foes.filter(e=>e.hp>0).sort((a,b)=>a.x-b.x))mushroom(e)
 drawHexOrbs();drawPickups()
 oval(me.x,floor+3,36,9,'#10251e99')
 if(skills.anger){const x=skills.anger.x,y=floor-skills.anger.z-skills.anger.h-56+Math.sin(time*8)*4;path([x-15,y,x+15,y,x,y+16],red,cream,3)}
 drawHero()
 if(confused>0){
   oval(me.x,floor-me.z-191,29,11,'#d1aaff8a','#f0caff',2);label('⇆',me.x,floor-me.z-191,22,'#f1d2ff','center',3)
   for(let i=0;i<4;i++){const a=time*4+i*TAU/4;oval(me.x+Math.cos(a)*43,floor-me.z-151+Math.sin(a)*11,2.2,2.2,'#d8a9ff')}
 }
 for(const s of shots){
   const y=floor-s.z
   ctx.save();ctx.shadowBlur=s.type==='spore'?18:6;ctx.shadowColor=s.col
   if(s.type==='spore'){
     oval(s.x,y,16,16,'#8e4cb55b',s.col,2)
     oval(s.x,y,11,11,s.col,ink,2);oval(s.x-4,y-4,4,4,'#fff4ff')
     for(let i=0;i<3;i++){let a=time*7+i*TAU/3;oval(s.x+Math.cos(a)*18,y+Math.sin(a)*13,3,3,'#e7bcff')}
     for(let i=1;i<=4;i++){const xx=s.x-sign(s.vx)*i*9,yy=y+Math.sin(time*8-i*.9)*5;oval(xx,yy,5-i*.7,4-i*.5,'rgba(217,158,255,'+(.27-i*.045)+')')}
   }else{
     ctx.translate(s.x,y);ctx.rotate(Math.atan2(-s.vz,s.vx))
     oval(0,0,13,7,s.col,'#b9853e',2);oval(-4,-2,5,2,'#fff6c7')
     oval(-17,1,5,3,'#ffe7a2bb');oval(-25,-3,3,2,'#ffe7a266')
   }
   ctx.restore()
 }
 for(const f of fx){const ratio=f.t/f.life,u=1-ratio;ctx.save();ctx.globalAlpha=Math.min(1,ratio*2.6)
   if(f.kind==='stab'||f.kind==='circle')bladeEffect(f,ratio)
   else if(f.kind==='text')label(f.text,f.x,f.y-u*45,22,f.color,'center',5)
   else if(f.kind==='spark')oval(f.x+(f.vx||0)*u*.4,f.y+(f.vy||0)*u*.4,4*ratio+1,4*ratio+1,f.color)
   else if(f.kind==='ring')oval(f.x,f.y,(f.radius||65)*(.3+u),18+u*5,'',f.color,4)
   else if(!['fungus-exit','foot-dust','rush-start'].includes(f.kind))fungusFx(f,ratio,u)
   ctx.restore()
 }
 ctx.restore();hud();controls();overlay()
}
let running=false
function frame(now){const dt=clamp((now-last)/1000,0,.075);last=now;const n=Math.max(1,Math.ceil(dt*120));for(let i=0;i<n&&!ended;i++)update(dt/n);render();if(!ended)requestAnimationFrame(frame)}
function runGame(){if(running)return;running=playable=true;last=performance.now();requestAnimationFrame(frame)}
// Debug-only introspection, no formal-save mutation. The local test uses actual controls.
if(preview)Object.defineProperty(window,'mushroomDebug',{value:Object.freeze({snapshot:()=>({wave,started,paused,ended,confused,x:me.x,z:me.z,hp:p.hp,kills:level.kills,hexPaused,orbs:orbs.map(o=>({x:o.x})),foes:foes.map(e=>({id:e.id,kind:e.kind,hp:e.hp,x:e.x,state:e.state,attack:e.attack,left:e.left,duration:e.duration,gait:e.gait||0,z:e.z,travelling:!!e.travelling,pose:monsterPose(e)})),fx:fx.map(f=>f.kind),hazards:hazards.map(h=>({type:h.type,left:h.left})),shots:shots.map(s=>({type:s.type,x:s.x,z:s.z}))})})})
addEventListener('message',e=>{if(e.source===parent&&e.data?.type==='go'&&artNames.every(name=>art[name]))runGame()})
rect(0,0,W,H,'#15352a');label('菌街  ·  美术资源加载中',640,360,30,gold)
loadArt().then(()=>{
 spawn(0);ready=true;render()
 if(parent===window)runGame();else parent.postMessage({type:'ready'},'*')
}).catch(()=>{rect(0,0,W,H,'#15352a');label('菌街美术加载失败，请重试',640,360,28,cream);if(parent!==window)parent.postMessage({type:'error'},'*')})
