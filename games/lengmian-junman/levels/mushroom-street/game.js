// 菌街：复用公共实时战斗，独立善良值与两阶段菌菇审判者。
const W=1280,H=720,floor=518
const p=level.player,hero=level.run.hero,character=level.character,knight=kit.style==='blade',counter=kit.counter==='tooth'
const face=({maigei:'maigei','lengmian-junman':'hero','qiao-bu-re':'qiao','xiao-cheng-xu':'xiao'})[hero]
const slash=kit.ultimate,fieldDuration=slash.arena
const art={}
let ready=false,muted=SceneMusic.sfxMuted,audio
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
 belly:{name:'大肚蘑菇',hp:260,h:122,speed:99,range:265,wind:.68,cd:2.4,damage:7,col:'#ec9053',cap:'#e86942'},
 umbrella:{name:'菌汤伞菇',hp:210,h:142,speed:78,range:425,wind:.85,cd:2.8,damage:6,col:'#f5d792',cap:'#ca694a'},
 illusion:{name:'致幻菌菇',hp:225,h:128,speed:84,range:380,wind:.72,cd:3.2,damage:4,col:'#bfa4f4',cap:'#9264e8'},
 enoki:{name:'金针菇',hp:235,h:151,speed:110,range:105,wind:.55,cd:1.75,damage:5,col:'#f7e7b4',cap:'#e6ab47'},
 sprout:{name:'小金针菇',hp:54,h:72,speed:145,range:72,wind:.4,cd:1.9,damage:3,col:'#fcebc7',cap:'#ecbc55'},
 giant:{name:'巨型菇',hp:650,h:208,speed:65,range:200,wind:1.13,cd:3.0,damage:12,col:'#f2b686',cap:'#b34851',elite:true},
 fusion:{name:'蘑菇融合体',hp:570,h:184,speed:84,range:420,wind:.82,cd:2.7,damage:8,col:'#bdcc91',cap:'#6fa372',elite:true}
})
// Each visible cap represents one concealed group. Actual enemies do not enter
// the shared target list until they finish emerging; no hidden hit or XP.
const BURROW=Object.freeze({radius:155,rise:.58,stagger:.22,recovery:.72,maxWind:2})
const waves=[
 {name:'雨林入口',entry:180,tip:'接近地上的蘑菇，隐藏菌群才会破土。',groups:[
  {x:590,members:[['belly',-72],['umbrella',76]]},
  {x:1040,members:[['belly',-76],['umbrella',72]]}]},
 {name:'孢子栈道',entry:570,tip:'两侧菌群可分别引出；致幻左右倒置 5 秒。',groups:[
  {x:245,members:[['enoki',-78],['belly',78]]},
  {x:1030,members:[['illusion',-80],['umbrella',80]]}]},
 {name:'巨菌聚落',entry:635,tip:'三个菌群错峰出土，精英重砸需跳跃躲避。',groups:[
  {x:220,members:[['fusion',-72],['umbrella',74]]},
  {x:865,members:[['belly',-68],['illusion',70]]},
  {x:1120,members:[['giant',-62],['belly',70]]}]}
]
const TOTAL=waves.reduce((n,w)=>n+w.groups.reduce((sum,g)=>sum+g.members.reduce((k,[kind])=>k+1+(kind==='enoki'?3:0),0),0),0)
const me={x:180,z:0,vz:0,dx:0,dir:1,jumps:0,stun:0,immune:0}
let wave=0,foes=[],burrows=[],shots=[],hazards=[],puddles=[],fx=[],orbs=[],food=[],time=0,confused=0,paused=false,ended=false,playable=false,started=false,between=0,hexPaused=!!Hex.pending(),last=0,shake=0,haste=0
// Training is supplied by the trusted main runtime. Keep old standalone
// branch compilers usable while adapting to the shared reward contract.
const training=typeof Training==='undefined'?null:Training
const rewardLocked=()=>hexPaused||!!training?.paused()
const orbHoldTime=Hex.HOLD_TIME??1.5,orbShowTime=Hex.SHOW_TIME??.8
let nextId=1
const inputs=new Map(),held=key=>[...inputs.values()].includes(key)
const rawAxis=()=>Number(held('right'))-Number(held('left'))
const axis=()=>cryActive()?(abs(boss.x-me.x)>tauntReach()?-tauntSide():0):rawAxis()*(confused>0?-1:1)
const alive=()=>foes.filter(e=>e.hp>0)
// Match the shared realtime J reach, including the next combo's front advance,
// actual role/card range, elite allowance and the vertical contact window.
function foeInReach(){
 const basic=skills.normalInfo(),dir=skills.aimDir()
 return foes.some(e=>{
   if(!e||!(e.hp>0)||e.dead||e.spawnGuard>0)return false
   const extra=e===boss&&boss.bar===2?99:e.elite?32:0
   const d=(e.x-me.x)*dir,back=Math.max(0,basic.rear+extra-(basic.backLoss||0))
   return d<=basic.reach+extra+(basic.advance||0)&&d>=-back&&me.z<e.z+e.h+12&&e.z<me.z+155
 })
}
function clearOrbHold(){for(const o of orbs)o.hold=0}
function orbNear(o){return !o.used&&abs(o.x-me.x)<52}
function pickupOrb(){
 if(!started||paused||ended||rewardLocked()||deck.book||(between&&boss?.hp>0)||film||bossLocked())return null
 // Cry can move the body without a physical direction key, even on the first
 // forced step after reaching overlap. Never convert that combat input to pickup.
 if(cryActive()||axis()||me.z!==0||me.vz!==0||me.stun>0||abs(me.dx)>=1)return null
 if(skills.move||skills.charge||skills.fieldCharge||foeInReach())return null
 return orbs.find(orbNear)||null
}
const quickPickupReady=()=>!burrows.length&&!foes.length&&!shots.length&&!hazards.length&&(!boss||boss.hp<=0&&between>0)
function quickPickupOrb(){return quickPickupReady()?pickupOrb():null}
function pickupFeedback(){
 const orb=pickupOrb()
 if(!orb)return null
 if(Hex.pickupUi)return Hex.pickupUi(orb,quickPickupReady())
 if(quickPickupReady())return {instant:true,progress:1}
 const hold=orb.hold||0
 if(hold<orbShowTime)return null
 return {progress:Hex.holdUi?.(hold)??clamp((hold-orbShowTime)/(orbHoldTime-orbShowTime),0,1)}
}
function lift(a,dt){a.vz-=1840*dt;a.z=Math.max(0,a.z+a.vz*dt);if(!a.z){a.vz=0;a.jumps=0;if(a===me)JunmanImpact.heroLanded(a,()=>{JunmanImpact.queueSlam(fx,a.x,floor-6,false,true);quake(7)})}a.x=clamp(a.x+a.dx*dt,56,W-56);a.dx*=Math.exp(-8*dt)}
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

// Use the same shared #51 signature event and painter as Heat City.
function showHexSignature(signature,x,y,power=false){
 if(!signature)return
 effect('signature',x,y,signature.color,.44+signature.tier*.05,{signature,power})
 if(signature.lead)pop(x,y-74,signature.name,signature.accent)
 if(signature.pops)signature.pops.forEach((text,i)=>pop(x,y-104-i*24,text,signature.accent))
}
level.onHexHit?.((event,target,action)=>{
 if(!event||!target)return
 showHexSignature(event.signature,target.x-(action?.dir||1)*24,floor-target.z-(target.h||110)*.55,!!(action?.heavy??action?.damage>=22))
 if(event.detonate)pop(target.x,floor-target.z-(target.h||110)*.55-70,'万牙归宗 '+event.detonate,yellow)
 if(event.stunTarget&&target.hp>0)stagger(target,event.stunTarget)
 if(event.stunAll)hexStunAll(event.stunAll)
})
function quake(n){shake=Math.max(shake,n)}
// A short, deterministic impact kick is independent of the existing damage shake.
// It decays on the simulation clock and never changes collision coordinates.
const impactCam={life:0,left:0,power:0}
function impactKick(power,life=.18){
 if(power>=impactCam.power||!impactCam.left)Object.assign(impactCam,{power,life,left:life})
}
const bossFxKind=kind=>kind.startsWith('boss-')||kind==='guard-spark'||kind==='execution-blast'
function bossFx(kind,x,y,color,life,extra={}){
 // Visual events are bounded; all visual particles are generated procedurally from
 // elapsed time and index, never gameplay RNG or per-particle timers.
 if(fx.filter(f=>bossFxKind(f.kind)).length>=28){
   const first=fx.findIndex(f=>bossFxKind(f.kind));if(first>=0)fx.splice(first,1)
 }
 effect(kind,x,y,color,life,extra)
}
const deck=createBladeDeck(()=>preview&&knight&&!started&&!paused&&!ended&&ready,resetInputs,()=>skills)
const {selectedCards,has,bookKey,bookClick,toggleBook}=deck
const skills=level.skills.realtime({level,me,axis,held,has,lift,hit,stagger,alive,floor,width:W,pickupBlocking:()=>!!pickupOrb(),
 get foes(){return foes},get boss(){return boss},get interrupted(){return ended||paused||rewardLocked()||bossLocked()},
 walkSpeed:()=>Hex.speed(350*(haste>0?460/365:1)*movementScale()),maxHealth:e=>e.max,
 events:{pop,burst,effect,sound,ripple,quake,field:()=>ripple(me.x,floor-me.z-70,mint,340)},colors:{mint,gold,cream}})
const {sword,flashCooldown}=skills
const {drawBook,drawHero,bladeEffect}=createBladeView({ctx,art,me,skills,deck,floor,fighterFrame,
 get time(){return time},get started(){return started},get boss(){return boss}})
let boss=null,film=0,pool=0,poolOrigin=W/2
const totalFoes=TOTAL+1
function createFoe(kind,x,index=0){const t=TYPES[kind],hp=Difficulty.health(t.hp,!!t.elite);return {...t,kind,id:nextId++,hp,max:hp,damage:Difficulty.hit(t.damage),x,z:0,vz:0,dx:0,dir:-1,state:'walk',left:0,duration:1,cd:.8+index*.35,blink:0,phase:index*1.8,attacks:0,dead:false}}
function spawn(index){
  Hex.clearExitGuide()
  skills.cancelFieldCharge()
 clearOrbHold()
 wave=index;shots=[];hazards=[];puddles=[];foes=[];food=[{kind:"speed",x:[325,490,580][index],z:32}]
 const area=waves[index]
 burrows=area.groups.map(({x,members},id)=>({x,id,triggered:false,age:0,members:members.map(([kind,offset],j)=>({
   kind,x:clamp(x+offset,86,W-86),delay:j*BURROW.stagger,added:false,begun:false
 }))}))
 confused=0;between=0;skills.clearLinks()
 Object.assign(me,{x:area.entry,z:0,vz:0,dx:0,dir:1,stun:0,immune:.65,jumps:0})
 pop(640,177,area.name,gold)
}
function stepBurrows(dt){
 for(const group of burrows){
   if(!group.triggered){
     if(abs(me.x-group.x)>BURROW.radius)continue
     group.triggered=true;group.age=0
     pop(group.x,floor-98,'菌群苏醒！',gold)
     effect('spore-puff',group.x,floor-18,'#e1cc87',.58,{r:70,dir:sign(me.x-group.x)})
   }
   group.age+=dt
   for(const [i,m] of group.members.entries()){
     const age=group.age-m.delay
     if(m.added||age<0)continue
     if(!m.begun){
       m.begun=true;burst(m.x,floor-13,TYPES[m.kind].cap,10)
       effect('foot-dust',m.x,floor,TYPES[m.kind].col,.44,{r:68,dir:sign(me.x-m.x)})
       effect('spore-puff',m.x,floor-12,TYPES[m.kind].col,.45,{r:48,dir:sign(me.x-m.x)})
     }
     if(age<BURROW.rise)continue
     m.added=true
     const e=createFoe(m.kind,m.x,i)
     e.dir=sign(me.x-e.x);e.cd=BURROW.recovery+i*.47
     state(e,'recover',BURROW.recovery+i*.18)
     foes.push(e)
     ripple(e.x,floor-9,e.col,52)
   }
 }
 burrows=burrows.filter(g=>g.members.some(m=>!m.added))
}
function state(e,type,seconds){e.state=type;e.left=e.duration=seconds;if(type==='cry'){e.crySide=0;clearOrbHold()}}
function stagger(e,duration){if(!e.hp||e===boss&&bossLocked())return;e.dx=0;state(e,'dizzy',Math.max(duration,e.state==='dizzy'?e.left:0));e.cd=.45}
function hexFieldActive(){return skills.field>0||!!(knight&&(sword.boost>0||skills.move?.type==='dragon'))}
function hexReward(ev){
 if(ev.fieldPlus)skills.field+=ev.fieldPlus
 if(ev.heal)pop(me.x,floor-me.z-160,'+'+ev.heal,mint)
 if(ev.bloom)pop(me.x,floor-me.z-205,'百花齐放 · 盛放！',gold)
}
function kill(e){if(e.dead)return;e.dead=true
 hexReward(Hex.kill(p,{inField:hexFieldActive()}))
 Combat.sync(p,level.kills)
 // Visual-only exit keeps the defeated silhouette readable until the particles open.
 // Children and kills are created exactly where the original gameplay creates them.
 effect('fungus-exit',e.x,floor-e.z,e.cap,.29,{kindName:e.kind,dir:e.dir,h:e.h,pose:monsterPose(e),split:e.kind==='enoki'})
 burst(e.x,floor-e.z-e.h*.6,e.cap,22);ripple(e.x,floor-e.z-30,e.col,80)
 if(Hex.shouldDrop(!!e.elite)){
   orbs.push({x:e.x,z:28,hold:0})
   Hex.notifyDrop()
 }
 if(e.elite){food.push({x:e.x,z:24,kind:'heal'});if(Hex.rollsDrop('dice'))food.push({x:clamp(e.x+32,56,W-56),z:24,kind:'dice'})}
 if(e.kind==='enoki'){
   // The parent counts once through level.hit; each child is a genuinely new target with its own HP.
   for(let i=0;i<3;i++){const s=createFoe('sprout',clamp(e.x+(i-1)*74,65,W-65),i);s.z=20;s.vz=325+i*30;s.dx=(i-1)*100;s.spawnGuard=.45
     s.birthFrom=e.x;s.birthTime=time
     effect('split-stream',e.x,floor-e.h*.42,e.cap,.38,{to:s.x,dir:i-1})
     state(s,'recover',.55);foes.push(s)}
   pop(e.x,floor-e.h-28,'分裂 ×3',gold)
 }
}
function slamSplash(origin,amount){
 if(ended||paused||film||between||p.hp<=0||rewardLocked()||bossLocked())return
 JunmanImpact.splash(origin,amount,foes,true,t=>!film&&!ended&&!bossLocked()&&foes.includes(t),(t,n)=>{
  const before=t.hp,oldBar=t.bar,block=t===boss&&t.state==='block'
  const damage=block?Combat.damage(n,BALANCE.blockScale):n
  if(!level.secondaryHit(t,damage,hexFieldActive()))return
  pop(t.x,floor-t.z-t.h-20,String(oldBar!==t.bar?before:before-t.hp),block?'#9de7ff':gold)
  if(t===boss){t.lastHitDamage=oldBar!==t.bar?before:before-t.hp;onBossHit(oldBar,{type:'splash',dir:sign(t.x-origin.x),heavy:false},block);return}
  if(!t.hp)kill(t);else t.blink=.12
 })
}
function hit(e,a){
  if(a.junmanImpact==='slam'&&a.junmanTarget!==e||a.junmanFieldBurst&&!JunmanImpact.fieldFront(a,e))return
 if(!foes.includes(e)||!e.hp||e.dead||ended||rewardLocked()||e.spawnGuard>0||bossLocked())return
 const before=e.hp,oldBar=e.bar,oldKills=level.kills,baseAttack=p.attack,block=e===boss&&e.state==='block'
 // The shared hit and sword pipeline still owns damage, energy, growth and dedup.
 // Scoped multipliers apply to this hit only; never overwrite stat growth on a kill.
 let connected=false
 try{
   p.attack=baseAttack*(mercy.poisoned?.85:1)*(block?BALANCE.blockScale:1)
   connected=skills.connect(a,e)
 }finally{if(!connected)p.attack=baseAttack;else Object.assign(p,Adventure.stats(run,level.kills))}
 if(!connected)return
 if(p.hexFieldPlus||p.hexBloom){hexReward({fieldPlus:p.hexFieldPlus,bloom:p.hexBloom});p.hexFieldPlus=0;p.hexBloom=false}
 recordOffense()
 pop(e.x,floor-e.z-e.h-8,String(oldBar!==e.bar?before:before-e.hp),block?'#9de7ff':a.heavy?gold:cream)
 burst(e.x,floor-e.z-e.h*.5,block?'#9de7ff':e.col,a.heavy?13:6)
 if(e===boss){boss.lastHitDamage=oldBar!==e.bar?before:before-e.hp;onBossHit(oldBar,a,block);return}
 if(!e.hp){kill(e);if(rewardLocked())clearOrbHold();return}
 e.blink=.12;e.recoil=.18;e.recoilDir=a.dir||1
 if(a.type==='dragon'){stagger(e,kit.ultimate.stun);return}
 if(!e.elite&&e.state!=='rush'&&a.junmanFieldBurst&&JunmanImpact.launchField(e,a,clamp(a.fieldEdge,61,W-61),true)){
   stagger(e,.42);quake(11);burst(e.x,floor-e.z-e.h*.5,'#a8faff',28);ripple(e.x,floor-e.z-70,'#8ef4ff',140);return
 }
 if(!e.elite&&e.state!=='rush'&&!e.travelling&&JunmanImpact.active(a)){
   stagger(e,.82)
   if(JunmanImpact.launch(e,a,a.dir,true,before-e.hp)){
     quake(8);burst(e.x,floor-e.z-e.h*.5,'#ffe88c',20);ripple(e.x,floor-e.z-70,'#fff1c7',108)
     pop(e.x,floor-e.z-e.h-40,a.junmanImpact==='upper'?'挑飞！':a.junmanImpact==='slam'?'下劈！':'击飞！',gold)
   }
   return
 }
 if(a.heavy&&!e.elite)stagger(e,.31)
 if(e.state!=='rush'){e.dx=a.dir*(a.heavy?165:74);if(a.launch&&!e.elite)e.vz=235}
 if(a.heavy)quake(4)
}
function hurt(amount,dir,source,kind='melee',reverse=false){
 if(ended||p.hp<=0||me.immune>0||debug?.invincible)return false
 clearOrbHold()
 skills.remember(dir);const impact=Hex.hurt(p,Hex.taken(skills.defend(amount),kind),{inField:hexFieldActive(),kind})
 const d=impact.damage
 if(impact.crown)hexDamageNearest(impact.crown)
 if(impact.absorbed)pop(me.x,floor-me.z-150,'护盾 -'+impact.absorbed,'#9fe8ff')
 p.hp=Math.max(impact.saved?1:0,p.hp-d)
 if(skills.provoke(source))pop(me.x,floor-me.z-185,'F 发怒！',red)
 me.dx=dir*270;me.stun=.22;me.immune=impact.saved?1.6:.78;skills.interrupt()
 pop(me.x,floor-me.z-164,'−'+d,red);burst(me.x,floor-me.z-63,red,12);quake(5)
 effect('fungus-hit',me.x,floor-me.z-73,reverse?'#dda5ff':source?.col||red,.24,{dir,r:reverse?56:40})
 if(source===boss&&boss?.bar===1&&boss.venom>0&&p.hp>0){mercy.weapon=5;pop(me.x,floor-me.z-205,'刀毒 5 秒','#cdeaa0')}
 if(reverse&&p.hp>0){confused=5;effect('spore-puff',me.x,floor-me.z-105,'#d8aaff',.46,{r:70,dir});pop(me.x,floor-me.z-205,'致幻！左右倒置 5 秒','#e6a5ff')}
 return true
}
function hexDamageNearest(amount){
 if(!(amount>0))return
 const e=alive().filter(t=>!t.spawnGuard&&!t.dead).sort((a,b)=>abs(a.x-me.x)-abs(b.x-me.x))[0]
 if(!e)return
 if(e===boss){if(!bossLocked())e.hp=Math.max(1,e.hp-amount);return}
 e.hp=Math.max(0,e.hp-amount)
 pop(e.x,floor-e.z-e.h-12,'荆棘 ×'+amount,'#ff9fb0')
 if(!e.hp&&level.defeat(e,hexFieldActive()))kill(e)
}
function hexStunAll(t){
 if(!(t>0))return
 quake(12);ripple(me.x,floor-8,'#ffe047',140)
 for(const e of foes)if(e.hp>0&&e!==boss)stagger(e,t)
}
function hexTick(dt){
 const standing=me.z===0&&axis()===0&&me.stun<=0&&!skills.move&&!skills.charge&&!skills.running
 const hx=Hex.tick(p,dt,{inField:hexFieldActive(),canField:!hexFieldActive()&&p.energy>=100,standing})
 if(hx.heal)pop(me.x,floor-me.z-164,'+'+hx.heal,mint)
 if(hx.pops)for(const text of hx.pops)pop(me.x,floor-me.z-190,text,mint)
 if(hx.stunAll)hexStunAll(hx.stunAll)
 if(hx.openField&&!hexFieldActive()&&p.energy>=100)skills.press('field')
 if(hx.auto){
   const target=alive().filter(e=>!e.spawnGuard&&!e.dead).sort((a,b)=>abs(a.x-me.x)-abs(b.x-me.x))[0]
   if(target){
     const strength=Math.max(1,Math.round(14/(p.attack||1)))
     const a={type:'auto',dir:sign(target.x-me.x),reach:9999,radial:true,life:.12,t:0,heavy:true,speed:0,base:strength,attack:level.attack(strength,0)}
     a.attack.type='auto';a.attack.heavy=true
     hit(target,a)
   }
 }
 for(const echo of hx.echoes){
   const e=echo.target
   if(e&&foes.includes(e)&&e!==boss&&!e.dead&&e.hp<=0&&level.defeat(e,hexFieldActive()))kill(e)
   else if(e&&foes.includes(e)&&e.hp>0)pop(e.x,floor-e.z-e.h*.6-20,(echo.name||'残影')+' '+echo.amount,mint)
 }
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
 if(!e.hp||e.dead||e.junmanPull)return
 if(JunmanImpact.tickField(e,dt,stun=>{stagger(e,stun);quake(8);ripple(e.x,floor-8,'#a8faff',86);pop(e.x,floor-e.h-30,'眩晕 '+stun.toFixed(1)+'s',gold)}))return
 e.blink=Math.max(0,e.blink-dt);e.recoil=Math.max(0,(e.recoil||0)-dt);e.spawnGuard=Math.max(0,(e.spawnGuard||0)-dt);e.cd=Math.max(0,e.cd-dt)
 e.x=clamp(e.x+e.dx*dt,52,W-52);e.dx*=Math.exp(-8*dt)
 const wasAir=e.z>0
 e.vz-=1400*dt;e.z=Math.max(0,e.z+e.vz*dt);if(!e.z){e.vz=0;JunmanImpact.landed(e,(kind,amount)=>{const slam=kind==='slam';effect('foot-dust',e.x,floor,'#fff1c7',.3,{dir:e.dir,r:slam?80:30});ripple(e.x,floor-6,'#fff1c7',slam?118:54);if(slam){quake(9);pop(e.x,floor-46,'地裂！',gold);JunmanImpact.queueSlam(fx,e.x,floor-6,true,true);slamSplash(e,amount)}})}
 if(e.junmanAir&&e.z>0)return // Do not restart a windup while physically airborne.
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
 if(abs(d)<e.range&&e.cd<=0){
   if(foes.filter(f=>f!==e&&['wind','rush'].includes(f.state)).length<BURROW.maxWind)beginAttack(e)
   else e.cd=.19
 }
 else if(abs(d)>Math.min(e.range*.68,190))e.x=clamp(e.x+e.dir*e.speed*dt,52,W-52)
}
function projectiles(dt){
 for(const s of shots){
  if(s.used)continue;s.x+=s.vx*dt;s.z+=s.vz*dt;s.life-=dt
  if(s.type==='soup')s.vz-=480*dt
  if(abs(s.x-me.x)<35&&s.z>=me.z+12&&s.z<me.z+121&&Crouch.overlaps(s.z-me.z-(s.type==='spore'?16:7),me,held,!me.z&&me.vz<=0)){
    if(hurt(s.source.damage,sign(s.vx),s.source,'ranged',s.type==='spore')){
      effect(s.type==='spore'?'spore-puff':'soup-fan',s.x,floor-s.z,s.col,.3,{dir:sign(s.vx),r:35});s.used=true
    }
  }
  if(s.type==='soup'&&s.z<=0&&!s.used){s.used=true;hazards.push({type:'soup',x:s.x,r:53,left:.32,source:s.source})
    effect('soup-splash',s.x,floor,s.col,.39,{r:53});burst(s.x,floor-6,s.col,9)
    if(!boss){puddles.push({x:s.x,r:53,left:2.8});if(puddles.length>12)puddles.shift()}}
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
// ----- 菌街专属机制：善良值、菌毒、审判者 -----
// Numbers are isolated here for later real difficulty balancing.
const BALANCE=Object.freeze({mercyDrain:20,mercyRecovery:15,recoveryWait:1.5,drainWindow:.65,
  tauntDrain:40,poisonTick:2,purifyAt:30,sinDamageStep:.07,bossHealth:Difficulty.bars([760,1260]),
  blockScale:.18,chainHeight:54,chainSpeed:1180,poolTime:7})
const mercy={value:100,sins:0,poisoned:false,stacks:0,purify:0,weapon:0,drain:0,rest:0,tick:0}
// Fist O is primarily an evasive dash. A contact still renews the same
// effective-hit window via recordOffense; a pure dash does not delay recovery.
// 麦给's sword flash remains an active blade move even when it misses.
const isAttacking=()=>!!(skills.charge||held('jab')&&!pickupOrb()||skills.move&&(knight||skills.move.type!=='step'))
function resetMercy(){Object.assign(mercy,{value:100,sins:0,poisoned:false,stacks:0,purify:0,weapon:0,drain:0,rest:0,tick:0})}
// One full 100-point consumption starts the next gauge cycle immediately.
// Sin is permanent for this encounter; active poison stacks only clear via
// actual rest recovery. A new stack never restarts a running DoT interval.
function emptyMercy(){
 while(mercy.value<=1e-7){
   if(!mercy.poisoned&&!mercy.weapon)mercy.tick=1
   mercy.value=100+Math.min(0,mercy.value);mercy.sins++;mercy.stacks++
   mercy.poisoned=true;mercy.purify=0
   pop(me.x,floor-me.z-205,'善良耗尽！罪孽 ×'+mercy.sins+' · 菌毒 ×'+mercy.stacks,'#d6f28e')
   burst(me.x,floor-me.z-85,'#b5e965',18)
   sound(165,52,.4,'triangle')
 }
}
// Only effective hits renew the single drain window. The rate follows the
// boss's CURRENT cry state, even when part of a window crosses a state boundary.
const cryActive=()=>!!(boss?.bar===1&&boss.hp>0&&boss.state==='cry'&&!boss.stun&&!film)
// Atlas alpha extents at actual draw scale (35% alpha threshold):
// crying boss forward max 74.38px; player stop/walk forward max 69.62,
// 84.55, 66.23, 66.83 respectively. Reserve >=12px visual separation,
// including the widest walking frame; all values fit real base jab reach
// (162px fist/183px blade against this elite). Attack limbs/weapon FX may
// visually touch the target, but the character centers never cross.
const TAUNT_REACH=Object.freeze({'lengmian-junman':158,maigei:172,'qiao-bu-re':154,'xiao-cheng-xu':155})
const tauntReach=()=>TAUNT_REACH[hero]??158
function tauntSide(){
 if(!boss.crySide){
   // On exact overlap use the open side of the arena (or the boss's own
   // facing in the central region). Once picked, preserve it until cry ends.
   const delta=me.x-boss.x,reach=tauntReach()
   boss.crySide=abs(delta)>.01?sign(delta):boss.x<=56+reach?1:boss.x>=W-56-reach?-1:boss.dir
 }
 return boss.crySide
}
function stepTaunt(dt,from,walkScale){
 const side=tauntSide(),reach=tauntReach(),step=Hex.speed(350*(haste>0?460/365:1)*walkScale)*dt
 // At a wall the shorter side has no room for its full visual gap. Gently
 // make space by moving the crying boss inward; don't teleport or swap sides.
 const bossSafe=clamp(boss.x,side<0?56+reach:85,side>0?W-56-reach:W-85)
 boss.x+=clamp(bossSafe-boss.x,-step,step)
 const target=clamp(boss.x+side*reach,56,W-56)
 const travel=clamp(target-from,-step,step)
 me.x=clamp(from+travel,56,W-56);me.dx=0;me.dir=-side;boss.dir=side
 if(abs(travel)>.001&&!skills.move&&!skills.charge)skills.running=true
}

function recordOffense(){
 mercy.drain=BALANCE.drainWindow;mercy.rest=BALANCE.recoveryWait
 // Net actual rest, not the automatic gauge refill, determines purification.
 // Renewed effective offense restarts that purification effort.
 mercy.purify=0
}
function tickMercy(dt){
 if(isAttacking())mercy.rest=BALANCE.recoveryWait
 else mercy.rest=Math.max(0,mercy.rest-dt)
 const active=Math.min(dt,mercy.drain);mercy.drain=Math.max(0,mercy.drain-dt)
 if(active){
   mercy.value-=(cryActive()?BALANCE.tauntDrain:BALANCE.mercyDrain)*active;emptyMercy()
 }else if(!mercy.rest){
   mercy.value=Math.min(100,mercy.value+BALANCE.mercyRecovery*dt)
   if(mercy.poisoned)mercy.purify=Math.min(BALANCE.purifyAt,mercy.purify+BALANCE.mercyRecovery*dt)
 }
 if(mercy.poisoned&&mercy.purify>=BALANCE.purifyAt-1e-7){
   mercy.poisoned=false;mercy.stacks=0;mercy.purify=0;pop(me.x,floor-me.z-206,'菌毒解除',mint)
 }
 // A threshold-crossing P2 judge gets priority over this frame's poison
 // tick, so even a low-health player enters the execution rather than
 // suddenly dying to ordinary DoT on that same simulation step.
 if(boss?.bar===2&&boss.hp>0&&mercy.sins>=5)return
 mercy.weapon=Math.max(0,mercy.weapon-dt)
 if(!mercy.poisoned&&!mercy.weapon){mercy.tick=1;return}
 // Blade poison keeps its old shared clock/floor: alone it deals 2 HP/s;
 // overlapping guilt poison does not add an extra blade tick or stack.
 mercy.tick-=dt
 if(mercy.tick<=1e-9){
   mercy.tick+=1
   const damage=BALANCE.poisonTick*Math.max(mercy.stacks,mercy.weapon>0?1:0)
   if(!debug?.invincible){p.hp=Math.max(0,p.hp-damage);pop(me.x,floor-me.z-168,'−'+damage+' 菌毒','#d3ef8f')}
   effect('spore-puff',me.x,floor-me.z-80,'#aedc76',.33,{r:42,dir:1})
 }
}
// Only ordinary P2 blade attacks scale with permanent sins; toxin layers,
// P1 damage, fixed max-HP chain barrage and soup remain separate.
const judgmentBonus=()=>Math.min(4,mercy.sins)*BALANCE.sinDamageStep
const bladeDamage=(e,base)=>Math.round(Difficulty.bossHit(base)*(e.bar===2?1+judgmentBonus():1))
const bossName=()=>boss?.bar===2?'菌菇审判者':'善良的菌菇'
const bossLocked=()=>film>0||!!(boss&&['pull','barrage','executePull','executeRaise','executeSlash'].includes(boss.state))
const inSoup=()=>pool>0&&me.z<24
const inPuddle=()=>me.z<24&&puddles.some(zone=>abs(me.x-zone.x)<zone.r)
const movementScale=()=>inSoup()?.7:inPuddle()?.85:1
function clearAction(){
 resetInputs();skills.interrupt();skills.move=skills.charge=null;skills.clearLinks();skills.tooth=null
 me.dx=me.vz=me.stun=0
}
function startBoss(revive=false){
 Hex.clearExitGuide()
 clearAction();between=film=pool=0;shots=[];hazards=[];puddles=[];orbs=[];food=[];burrows=[];confused=0
 fx=fx.filter(f=>!bossFxKind(f.kind));impactCam.left=impactCam.power=0
 wave=waves.length
 boss=Object.assign(level.boss(...BALANCE.bossHealth),{kind:'boss',max:BALANCE.bossHealth[0],h:170,
   x:926,z:0,vz:0,dx:0,dir:-1,elite:true,col:'#debb7b',name:'善良的菌菇',state:'walk',
   left:0,duration:1,cd:1.1,blink:0,stun:0,venom:0,attacks:0,chainCount:0,chainDodges:0,chainHits:0,
   guardHits:0,lastGuardDamage:0,dead:false})
 foes=[boss]
 Object.assign(me,{x:205,z:0,vz:0,dx:0,dir:1,jumps:0,stun:0,immune:revive?2:.6})
 // Small checkpoint recovery follows the previous arena's convention; no free healing
 // on each phase. Revive already restored the shared full-health cap.
 if(revive){skills.field=0;sword.boost=0;skills.chargedSword=false}
 if(!revive){const gain=Math.min(30,p.maxHp-p.hp);p.hp+=gain;if(gain)pop(me.x,floor-185,'+'+gain+' 备战',mint)}
 pop(640,174,'善良的菌菇 · 第一阶段',gold)
}
function onBossHit(oldBar,a,block){
 if(block){
   boss.guardHits++;boss.lastGuardDamage=boss.lastHitDamage||0
   bossFx('guard-spark',boss.x+boss.dir*95,floor-boss.h*.49,'#83f2ff',.38,{dir:boss.dir,r:90});impactKick(5,.11);sound(655,340,.1,'triangle')
   if(a.type==='dragon'&&boss.hp>0)stagger(boss,kit.ultimate.stun)
   if(boss.hp>0)return
 }
 if(boss.bar!==oldBar){
   film=2.8;pool=0;boss.venom=0;clearAction();boss.z=0;boss.state='transform'
   boss.max=BALANCE.bossHealth[1];shots=[];hazards=[];foes=[boss];bossFx('boss-transform',boss.x,floor,'#dc76fa',2.8,{r:210});sound(130,35,.6,'sawtooth',.07);return
 }
 if(!boss.hp){
   boss.dead=true;clearAction();pool=0;between=1.9
   state(boss,'dead',1.9);burst(boss.x,floor-boss.h*.53,'#f4de83',34);ripple(boss.x,floor-14,gold,250);bossFx('boss-death',boss.x,floor-75,'#fff0a4',.85,{r:240,dir:boss.dir});quake(9)
   pop(640,175,'审判结束！',gold);return
 }
 boss.blink=.14
 if(a.type==='dragon'&&!bossLocked()){boss.z=0;stagger(boss,kit.ultimate.stun)}
 if(a.heavy)quake(4)
 bossFx('boss-hit-spark',boss.x+sign(me.x-boss.x)*boss.h*.27,floor-boss.z-boss.h*.52,boss.bar===2?'#f8cf7d':'#f4d6a4',.24,{r:a.heavy?86:50,dir:a.dir})
}
function stepFilm(dt){
 const was=film;film=Math.max(0,film-dt)
 if(Math.floor((2.8-was)/.53)!==Math.floor((2.8-film)/.53)){impactKick(7,.13);sound(125,55,.22,'triangle',.09)}
 if(was>1.05&&film<=1.05){
   boss.h=330;boss.col='#c5db83';boss.x=clamp(boss.x,190,W-190);boss.dir=sign(me.x-boss.x);impactKick(19,.24)
   burst(boss.x,floor-boss.h*.5,'#d4ca80',32);ripple(boss.x,floor-8,'#cbea7b',210);bossFx('boss-growth',boss.x,floor,'#ffedb1',.96,{r:330})
 }
 if(!film){state(boss,'walk',0);boss.attacks=0;boss.cd=.7;me.immune=.7;if(mercy.sins>=5)beginExecution()}
}
function recoverBoss(e,seconds=.72){state(e,'recover',seconds);e.cd=seconds+.55}
function beginBossAttack(e,kind){
 e.attack=kind;e.target=me.x;e.dir=sign(me.x-e.x);e.hitOnce=false
 const wind={slash:e.bar===1?.56:.66,jump:.68,cry:.32,poison:.85,thrust:.72,block:.28,chain:1.08,soup:1.12}[kind]
 state(e,'wind',wind)
 if(kind==='chain'){e.chainCount++;e.chainStart=e.x+e.dir*50;e.chainX=e.chainStart;e.chainEnd=e.dir>0?W-48:48;pop(e.x,floor-e.h-14,'良知审判 · 跳跃！','#efcafa')}
 else if(kind==='cry')pop(e.x,floor-e.h-25,'你忍心打我吗？','#f3d1dd')
 else if(kind==='poison')pop(e.x,floor-e.h-25,'嘿嘿嘿……','#d1e48d')
}
function nextBossAttack(e){
 // Intentional alternating patterns so players can learn the dodge windows.
 const order=e.bar===1?['slash','jump','cry','poison','slash','jump']:['chain','slash','block','thrust','soup','slash','chain']
 return order[e.attacks++%order.length]
}
function attackRelease(e){
 const d=e.dir,kind=e.attack,r=e.bar===1?150:245
 if(kind==='slash'){
   bossFx('boss-slash',e.x,floor-e.h*.48,e.bar===2?'#c888ff':'#ffbf6a',.36,{dir:d,r,phase:e.bar,venom:e.venom>0})
   if((me.x-e.x)*d>=-48&&abs(me.x-e.x)<r&&me.z<e.h*.72){if(hurt(bladeDamage(e,e.bar===1?13:18),d,e)){bossFx('boss-hit-spark',me.x,floor-me.z-77,'#ffc67d',.34,{r:e.bar===2?100:65,dir:d});impactKick(e.bar===2?10:6,.14)}}
   sound(210,45,.2,'triangle');recoverBoss(e,.68)
 }else if(kind==='jump'){e.from=e.x;e.dest=clamp(e.target,85,W-85);state(e,'leap',.7);effect('foot-dust',e.x,floor,e.col,.3,{r:55,dir:d})}
 else if(kind==='cry'){state(e,'cry',2.3);pop(me.x,floor-me.z-190,'被嘲讽：攻击消耗善良 ×2','#eac7ff')}
 else if(kind==='poison'){e.venom=11;state(e,'lick',.47);bossFx('boss-poison',e.x+d*52,floor-e.h*.63,'#b8f36d',.65,{dir:d,r:78});sound(200,550,.26)}
 else if(kind==='thrust'){state(e,'thrust',.49);sound(370,90,.24,'triangle');effect('rush-start',e.x,floor,e.col,.32,{dir:d,r:110});bossFx('boss-thrust-launch',e.x,floor-120,'#edc9ff',.38,{dir:d,r:180})}
 else if(kind==='block'){state(e,'block',1.8)}
 else if(kind==='chain'){state(e,'chain',.98);bossFx('boss-chain-launch',e.chainStart,floor-39,'#d58aff',.34,{dir:d,r:95});sound(165,80,.55,'triangle')}
 else if(kind==='soup'){
   poolOrigin=e.x+e.dir*38;pool=BALANCE.poolTime;state(e,'groundSword',.7);impactKick(13,.19);ripple(e.x,floor-5,'#dcba70',W*.65);burst(e.x,floor,'#d0ef73',30);bossFx('boss-soup-impact',e.x+e.dir*38,floor,'#e5f59c',.85,{dir:d,r:260,origin:e.x})
   pop(640,245,'菌汤地狱！ 移速 −30%',gold);sound(151,37,.46,'sawtooth',.06)
 }
}
function attachChain(e){
 e.chainHits++;e.pullFrom=me.x;e.pullZ=me.z;clearAction();state(e,'pull',.55);bossFx('boss-chain-hit',me.x,floor-me.z-55,'#d796ff',.38,{dir:e.dir,r:117});impactKick(11,.17)
 pop(640,224,'良知锁链命中！','#f0b2ff')
}
function beginExecution(){
 if(!boss||boss.bar!==2||boss.hp<=0||bossLocked())return
 clearAction();pool=0;boss.z=0;boss.dir=sign(me.x-boss.x);boss.pullFrom=me.x;boss.pullZ=me.z
 fx=fx.filter(f=>!(bossFxKind(f.kind)||f.kind==='ring'||f.kind==='text'&&f.text?.includes('菌汤')))
 impactCam.left=impactCam.power=0
 boss.executionTarget=clamp(boss.x+boss.dir*110,75,W-75);state(boss,'executePull',.65)
 pop(640,240,'罪孽 ×5 · 审判降临',red);bossFx('boss-execute-start',boss.executionTarget,floor-115,'#c887ff',.43,{dir:boss.dir,r:115});sound(130,35,.44,'sawtooth',.075);impactKick(6,.13)
}
function captive(x,z=0){Object.assign(me,{x,z,dx:0,vz:0,jumps:0,stun:0});me.dir=sign(boss.x-me.x)}
function bossStep(dt){
 const e=boss;if(!e||e.hp<=0)return
 e.blink=Math.max(0,e.blink-dt);e.venom=Math.max(0,e.venom-dt);e.cd=Math.max(0,e.cd-dt)
 const u=()=>1-clamp(e.left/e.duration,0,1)
 if(['pull','barrage','executePull','executeRaise','executeSlash'].includes(e.state)){
   me.immune=Math.max(0,me.immune-dt);e.left=Math.max(0,e.left-dt)
   if(e.state==='pull'){
     const t=ease(u());captive(e.pullFrom+(W/2-e.pullFrom)*t,e.pullZ*(1-t)+Math.sin(t*Math.PI)*32)
     if(!e.left){e.barrageHits=0;state(e,'barrage',3.12)}
   }else if(e.state==='barrage'){
     captive(W/2)
     const elapsed=e.duration-e.left
     const due=elapsed>=2.77?3:elapsed>=1.81?2:elapsed>=.85?1:0
     if(due>e.barrageHits){e.barrageHits++;hurt(Math.round(p.maxHp*.1),e.barrageHits%2?1:-1,e,'ranged');impactKick(9,.12);bossFx('boss-barrage-impact',me.x,floor-85,'#ff89d9',.4,{r:120,dir:e.barrageHits%2?1:-1,index:e.barrageHits});burst(me.x,floor-67,'#f6ace6',15);sound(280,52,.14,'triangle')}
     if(!e.left){me.immune=Math.max(me.immune,.6);recoverBoss(e,.85)}
   }else if(e.state==='executePull'){
     const t=ease(u());captive(e.pullFrom+(e.executionTarget-e.pullFrom)*t,e.pullZ*(1-t)+Math.sin(Math.PI*t)*65)
     if(!e.left)state(e,'executeRaise',.75)
   }else if(e.state==='executeRaise'){
     captive(e.executionTarget)
     if(!e.left){state(e,'executeSlash',.68);bossFx('execution-blast',e.executionTarget,floor,'#ffcdad',.68,{r:295,dir:e.dir});impactKick(24,.21);sound(185,28,.45,'sawtooth',.1)}
   }else{
     captive(e.executionTarget)
     // Visible finishing slash is held momentarily before the shared loss UI.
     if(!e.left){if(debug?.invincible){resetMercy();recoverBoss(e,1)}else{p.hp=0}}
   }
   return
 }
 // Shared 麦给 F applies target.stun for bosses rather than calling stagger.
 // Do not let an in-flight boss attack fire while the shared lasso drags it.
 if(e.stun>0){
   e.stun=Math.max(0,e.stun-dt);e.dx=e.vz=0;e.state='dizzy';e.attack=null;e.left=e.stun
   if(!e.stun)recoverBoss(e,.25)
   return
 }
 if(e.state==='wind'){
   e.left=Math.max(0,e.left-dt);if(!e.left)attackRelease(e);return
 }
 if(e.state==='leap'){
   e.left=Math.max(0,e.left-dt);const t=u();e.x=e.from+(e.dest-e.from)*ease(t);e.z=Math.sin(t*Math.PI)*180
   if(!e.left){
     e.z=0;if(abs(me.x-e.x)<145&&me.z<62)hurt(Difficulty.bossHit(17),sign(me.x-e.x),e)
     bossFx('boss-jump-impact',e.x,floor,'#ffce7a',.54,{r:145,dir:e.dir});impactKick(12,.18);recoverBoss(e,.8)
   }return
 }
 if(e.state==='thrust'){
   e.x=clamp(e.x+e.dir*645*dt,100,W-100)
   if(!e.hitOnce&&abs(me.x-e.x)<174&&(me.x-e.x)*e.dir>=-60&&me.z<100){e.hitOnce=true;if(hurt(bladeDamage(e,20),e.dir,e)){bossFx('boss-hit-spark',me.x,floor-me.z-73,'#f0b3ff',.32,{r:115,dir:e.dir});impactKick(12,.16)}}
   e.left=Math.max(0,e.left-dt);if(!e.left||e.x===100||e.x===W-100){effect('foot-dust',e.x,floor,e.col,.3,{r:110,dir:e.dir});recoverBoss(e,.75)}return
 }
 if(e.state==='chain'){
   const old=e.chainX;e.chainX=clamp(old+e.dir*BALANCE.chainSpeed*dt,48,W-48)
   const from=Math.min(old,e.chainX)-15,to=Math.max(old,e.chainX)+15
   if(from<=me.x&&to>=me.x&&!e.hitOnce){
     e.hitOnce=true
     if(me.z<=BALANCE.chainHeight){attachChain(e);return}
     e.chainDodges++;pop(me.x,floor-me.z-185,'跳跃躲过！',mint)
   }
   e.left=Math.max(0,e.left-dt)
   if(!e.left||e.chainX===e.chainEnd)recoverBoss(e,.88)
   return
 }
 if(e.state==='block'||e.state==='cry'||e.state==='lick'||e.state==='groundSword'||e.state==='recover'||e.state==='dizzy'){
   e.left=Math.max(0,e.left-dt)
   if(!e.left){state(e,'walk',0);e.cd=Math.max(.35,e.cd)}
   return
 }
 if(e.caught)return
 const distance=me.x-e.x;if(abs(distance)>24)e.dir=sign(distance)
 if(e.cd<=0){
   const kind=nextBossAttack(e)
   if(kind==='slash'&&abs(distance)>(e.bar===1?170:265)){
     // Close the gap before committing a targeted melee attack without consuming this slot.
     e.attacks--;e.x=clamp(e.x+e.dir*(e.bar===1?136:108)*dt,85,W-85)
   }else beginBossAttack(e,kind)
 }else if(abs(distance)>(e.bar===1?145:260))e.x=clamp(e.x+e.dir*(e.bar===1?130:98)*dt,85,W-85)
}

function resume(){
 if(run.hero==='lengmian-junman'){JunmanImpact.cancelPending(foes);skills.field=0}
 resetInputs();skills.interrupt();skills.clearLinks();Object.assign(me,{dx:0,vz:0,stun:0,immune:2});confused=0;ended=false;hexPaused=!!Hex.pending();last=performance.now()
 if(boss&&boss.hp>0){resetMercy();startBoss(true)}
 requestAnimationFrame(frame)
}
function die(){if(p.hp>0||ended)return false;ended=true;resetInputs();level.lose(resume);return true}
Hex.onChange(e=>{if(!e.cancelled){Object.assign(p,Adventure.stats(run,level.kills));p.hp=Math.min(p.maxHp,p.hp+(e.card?.heal||0));if(e.card)showHexSignature(Hex.signatureProfile(e.card),me.x,floor-me.z-95,true);pop(me.x,floor-me.z-170,e.card?.name||'海克斯生效',mint)}hexPaused=false;resetInputs()})
training?.onChange(e=>{
 // #46 resolves upgrades automatically in the host; preserve active input
 // while clearing any partial hold and immediately syncing new numeric stats.
 clearOrbHold()
 if(!e.cancelled){Object.assign(p,Adventure.stats(run,level.kills));pop(me.x,floor-me.z-170,'技能升级',mint)}
})
function updateOrbPickup(dt){
 for(const o of orbs){
   const near=pickupOrb()===o
   if(near&&!quickPickupReady()&&held('jab'))o.hold=(o.hold||0)+dt
   else o.hold=0
   if(near&&o.hold>=orbHoldTime-1e-9&&Hex.open()){o.used=true;hexPaused=true;resetInputs();break}
 }
 orbs=orbs.filter(o=>!o.used)
}
function update(dt){
 if(paused||ended||rewardLocked()||deck.book)return
 Crouch.tick(me,dt,held,!me.z&&me.vz<=0&&!film&&!bossLocked(),skills)
 if(!started)return
 time+=dt;shake=Math.max(0,shake-42*dt);impactCam.left=Math.max(0,impactCam.left-dt);if(!impactCam.left)impactCam.power=0
 fx=fx.filter(f=>(f.t-=dt)>0)
 if(die())return
 if(between>0){
   if(Hex.exitGate(orbs)){
     me.stun=Math.max(0,me.stun-dt);const dir=axis()
     skills.running=!!dir&&!me.stun
     if(skills.running){me.dir=dir;me.x+=dir*Hex.speed(368)*dt}
     lift(me,dt);updateOrbPickup(dt);return
   }
   between=Math.max(0,between-dt);if(!between){
   if(boss?.hp===0){ended=true;level.win()}
   else if(wave===waves.length-1)startBoss()
   else spawn(wave+1)
 }return}
 if(film>0){stepFilm(dt);return}
 if(boss?.hp>0&&bossLocked()){bossStep(dt);die();return}
 tickMercy(dt);if(die())return
 if(boss?.bar===2&&mercy.sins>=5){beginExecution();return}
 haste=Math.max(0,haste-dt)
 hexTick(dt);if(die()||rewardLocked()||film||between||bossLocked())return
 pool=Math.max(0,pool-dt)
 puddles=puddles.filter(zone=>(zone.left-=dt)>0)
 // Freeze timers when paused; the inversion affects physical walking input, not knockback.
 skills.field=Math.max(0,skills.field-dt)
 const chargedWalk=skills.charge,walkFrom=me.x,walkScale=movementScale(),cryBefore=cryActive()
 if(cryBefore)tauntSide()
 skills.tick(dt*(skills.field&&run.hero!=='lengmian-junman'?2:1))
 if(walkScale!==1&&chargedWalk&&skills.charge===chargedWalk)me.x=walkFrom+(me.x-walkFrom)*walkScale
 // Taunt owns horizontal travel only; shared attacks/cooldowns/jumps still tick.
 // Clip travel to the real-time walk step and melee gap, including dash/charge.
 // No teleport, passive attack, or opposite-key escape; if interrupted, input
 // is immediately normal again on the next simulation step.
 if(cryBefore&&cryActive())stepTaunt(dt,walkFrom,walkScale)
 if(rewardLocked()||film||between||bossLocked())return
 if(boss?.bar===2&&mercy.sins>=5){beginExecution();return}
 confused=confused>dt+1e-9?confused-dt:0
 foes=alive()
 if(!boss)stepBurrows(dt)
 for(const e of foes){
   const previous=e.x
   if(e===boss)bossStep(dt*(skills.field&&run.hero!=='lengmian-junman'?.2:1));else enemyStep(e,dt*(skills.field&&run.hero!=='lengmian-junman'?.2:1))
   e.travelling=e.state==='walk'&&abs(e.x-previous)>.05
   if(e.travelling&&e!==boss){
     const before=e.gait||0;e.gait=before+abs(e.x-previous)*.13
     if(!e.z&&Math.floor(e.gait/Math.PI)!==Math.floor(before/Math.PI))
       effect('foot-dust',e.x-e.dir*e.h*.13,floor,e.col,.21,{dir:e.dir,r:e.elite?22:13})
   }
   if(p.hp<=0||rewardLocked()||film||bossLocked()||between)break
 }
 if(die()||rewardLocked()||film||bossLocked()||between)return
 projectiles(dt*(skills.field&&run.hero!=='lengmian-junman'?.2:1));if(die()||rewardLocked())return
 for(let i=0;i<foes.length;i++)for(let j=i+1;j<foes.length;j++){
   const a=foes[i],b=foes[j],dist=abs(a.x-b.x),gap=(a.h+b.h)*.25
   if(dist<gap&&a.state==='walk'&&b.state==='walk'){const push=(gap-dist)*dt*2*sign(a.x-b.x);a.x=clamp(a.x+push,52,W-52);b.x=clamp(b.x-push,52,W-52)}
 }
 updateOrbPickup(dt);if(rewardLocked())return
 for(const f of food){
   if(abs(f.x-me.x)>=Hex.pickupRadius(52)||me.z>=Hex.pickupRadius(125))continue
   if(f.kind==='dice'&&Hex.dice()>=Hex.MAX_DICE)continue
   f.used=true
   if(f.kind==='speed'){haste=6+Hex.speedFruit();pop(me.x,floor-me.z-165,'加速！',mint)}
   else if(f.kind==='dice'){parent.postMessage({type:'hex-pickup',item:'dice'},'*');pop(me.x,floor-me.z-165,'重抽骰 +1',mint)}
   else{const gain=Math.min(p.maxHp-p.hp,25+Hex.fruitHeal());p.hp+=gain;pop(me.x,floor-me.z-165,'+'+gain,mint)}
 }food=food.filter(f=>!f.used)
 if(!boss&&!burrows.length&&!foes.length&&!shots.length&&!hazards.length){
   if(Hex.exitGate(orbs))return
   confused=0;between=1.15;skills.interrupt();pop(640,185,wave===waves.length-1?'审判者即将现身！':'区域清空',mint)
 }
}
// Input: physical keys and touch pads share the same raw axis, so hallucination affects both.
const bindings={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowDown:'crouch',KeyS:'crouch',ArrowUp:'jump',KeyW:'jump',Space:'jump',
  KeyN:'music',KeyJ:'jab',KeyU:'punch',KeyI:'kick',KeyO:'step',KeyF:knight?'lasso':'tooth',KeyK:'field',Escape:'pause',KeyP:'pause',KeyM:'mute',KeyL:'exit',KeyR:'retry'}
const touch=phonePad||navigator.maxTouchPoints>0
// 手机原触控位置与宽度保持不变；桌面沿用第一关斜边长条顺序。
const pads=touch?[
  Disc.pad('field',knight?slash.name:'力场','#ff86b4'),
  Disc.pad('punch',kit.punch.name,'#ffe191'),
  Disc.pad('kick',kit.kick.name,'#ffc06a'),
  Disc.pad('step',kit.step.name,'#79e9ff'),
  Disc.pad('jab','普攻',gold),
  Disc.pad('jump','跳跃',mint),
  Disc.pad(knight?'book':'tooth',knight?'捆绑':'回牙',cream)
]:(()=>{
  const opts=[['left','A','←','#fff9e8'],['right','D','→','#fff9e8'],['jump','空格','跳跃','#fff9e8'],['jab','J','普攻','#ffe047'],['punch','U',kit.punch.name,'#ffdd90'],['kick','I',kit.kick.name,'#ffbf69'],['step','O',kit.step.name,'#85edff']]
  if(knight||counter)opts.push([knight?'book':'tooth','F',knight?'捆绑':'回牙','#63ffcb'])
  opts.push(['field','K','力场','#ff89ad'])
  const gap=knight||counter?124:140,start=knight||counter?144:160
  return opts.map(([key,letter,name,color],i)=>[key,start+i*gap,657,123,letter,name,color])
})()
const topKeys=touch?[['mute',416,55,39],['pause',1220,55,41],['music',416,125,34]]:[['mute',1153,51,30],['pause',1230,51,30],['music',416,125,34]]
function resetInputs(){
  inputs.clear();Crouch.reset(me)
  clearOrbHold()
  skills.charge=null
  me.junmanUpperReady=false
  if(skills.move)delete skills.move.slamQueued
  skills.cancelFieldCharge()
  skills.running=false
}
function pause(on){
  paused=on
  resetInputs()
}
function press(id,key){
  if(!playable||!ready||ended||rewardLocked()||!key||inputs.has(id))return
  if(!audio&&window.AudioContext)audio=new AudioContext()
  if(audio?.state==='suspended')audio.resume().catch(()=>{})
  if(key==='book'){toggleBook();return}
  if(key==='music'){SceneMusic.toggle();return}
  if(key==='mute'){muted=!muted;SceneMusic.setSfx(!muted);return}
  if(key==='pause'){pause(!paused);return}
  if(paused){
    if(key==='exit'){ended=true;level.exit()}else if(key==='retry'){ended=true;level.restart()}
    return
  }
  if(key==='exit'||bossLocked()||film)return
  if(key==='jab'&&!held('jab')){
    const orb=quickPickupOrb()
    if(orb){if(Hex.open()){orb.used=true;orbs=orbs.filter(o=>!o.used);hexPaused=true;resetInputs()}return}
  }
  if(between){
    if(['left','right','jab'].includes(key)||(!film&&['neutral','crouch'].includes(key)))inputs.set(id,key)
    return
  }
  if((key==='lasso'&&!skills.anger)||(key==='tooth'&&!Hex.canTooth(p,skills.tooth))||(key==='field'&&p.energy<100&&!(run.hero==='lengmian-junman'&&skills.field&&!skills.fieldSpent)))return
  if(held(key)){inputs.set(id,key);return}
  inputs.set(id,key)
  if(['neutral','crouch'].includes(key))return
  started=true
  if(key==='jab'){
    if(pickupOrb())return
    clearOrbHold()
  }else clearOrbHold()
  if(!['neutral','crouch'].includes(key))skills.press(key)
}
function release(id,cancel=false){
  const key=inputs.get(id)
  inputs.delete(id);if(key==='crouch'&&!held('crouch'))Crouch.reset(me)
  if(key==='jab'&&!held('jab'))clearOrbHold()
  if(rewardLocked())return
  if(key==='field'&&!held('field')&&skills.fieldCharge){if(cancel)skills.cancelFieldCharge();else skills.releaseField()}
  if(key==='kick'&&cancel&&!held('kick')&&skills.move)delete skills.move.slamQueued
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
      const top=key==='music'?cy-r:16
      if(x>=cx-r&&x<cx+r&&y>=top&&y<top+2*r)return key
    }else if(Math.hypot(x-cx,y-cy)<r+8)return key
  }
  if(paused)return
  if(touch&&Disc.wheel(x,y))return Disc.direction(x,y)
  for(const [key,cx,cy,size] of pads){
    const dx=x-cx,dy=y-cy
    if(touch){
      if(!Disc.inside(key,x,y))continue
    }else if(dx< -size/2||dx>=size/2||dy< -46||dy>=46)continue
    return key==='book'&&(started||!preview)?comboPrompt()?.[0]:key
  }
}
canvas.addEventListener('pointerdown',ev=>{
  if(!playable||rewardLocked())return
  ev.preventDefault()
  canvas.setPointerCapture(ev.pointerId)
  if(deck.book){bookClick(...point(ev));return}
  press(ev.pointerId,padAt(ev))
})
canvas.addEventListener('pointermove',ev=>{
  const key=inputs.get(ev.pointerId)
  if(key==='jab'&&padAt(ev)!=='jab'){release(ev.pointerId,true);return}
  if(!['left','right','neutral','crouch'].includes(key))return
  const next=touch?Disc.direction(...point(ev)):padAt(ev)
  if(next!==key&&['left','right','neutral','crouch'].includes(next)){clearOrbHold();release(ev.pointerId,true);press(ev.pointerId,next)}
})
canvas.addEventListener('pointerup',ev=>release(ev.pointerId))
for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,ev=>release(ev.pointerId,true))
canvas.addEventListener('contextmenu',ev=>ev.preventDefault())
addEventListener('keydown',ev=>{
  if(!playable||rewardLocked())return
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
  if(rewardLocked()){resetInputs();return}
  if(started&&!ended)pause(true)
  else resetInputs()
}
addEventListener('blur',suspend)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
addEventListener('orientationchange',resetInputs)

// ===== Illustrated production art: independent environment and pose atlases =====
const bgNames=['rainforest','spore-boardwalk','giant-grove']
const artNames=[...bgNames,'mushrooms','boss-p1','boss-p2',face,...(knight?['maigei-skills','maigei-slash','azure-dragon']:skillArt['junman-poses']?['junman-poses']:[])]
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
 const im=art[bgNames[Math.min(wave,waves.length-1)]]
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
 // Three regions retain their illustrated backdrops and each adds a distinct atmospheric motif.
 // Keep the animated effects dim, behind all players/enemies, never overlapping inputs.
 ctx.save()
 if(wave===1){
   for(let i=0;i<8;i++){
     const x=(i*191+time*22)%W,y=438+Math.sin(time*.7+i)*20
     oval(x,y,90+10*Math.sin(i+time*.35),9,'#bea0ff12')
   }
 }else if(wave>=2){
   for(let i=0;i<9;i++){
     const x=(i*163+Math.sin(time*.42+i)*25+W)%W,y=235+(i*73+time*12)%215
     oval(x,y,3.5+i%3,2.1,'#f6dc8b33')
     if(i%3===0)oval(x,y,17,10,'#f3d87b13')
   }
 }else{
   for(let i=0;i<5;i++){
     const x=110+i*254+Math.sin(time*.32+i)*21
     path([x,120,x+40,120,x+155,485,x+98,485],'#e8e2a50b')
   }
 }
 ctx.restore()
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
function drawBurrows(){
 // A static in-world mushroom with the same palette and outlines as the sprites.
 // During emergence the existing artwork rises from below the actual floor;
 // no face, floating name or HP is visible before proximity activation.
 for(const g of burrows){
   if(!g.triggered){
     const x=g.x,y=floor,sg=wave*3+g.id
     const colors=[['#ffca83','#d76b39','#793b29'],['#e4b097','#c65d49','#74362d'],
       ['#c8a4f2','#8b60b0','#47366a'],['#f6d49e','#bd7948','#70452d'],
       ['#cfbe89','#9c875a','#514b3c']]
     const [light,mid,dark]=colors[sg%colors.length]
     ctx.save();ctx.translate(x,y);ctx.scale(1+(sg%3)*.09,1+(sg%2)*.08)
     oval(0,3,51,9,'#10271d85')
     // Ink-edged, mottled stem with ground roots rather than a flat icon.
     const stem=ctx.createLinearGradient(-13,0,13,0)
     stem.addColorStop(0,'#71553e');stem.addColorStop(.38,'#dbbf8f');stem.addColorStop(.67,'#f8dfb0');stem.addColorStop(1,'#8e6845')
     ctx.beginPath();ctx.moveTo(-13,-39);ctx.bezierCurveTo(-9,-24,-9,-12,-18,-2);ctx.quadraticCurveTo(-3,4,16,-1);ctx.bezierCurveTo(7,-16,9,-26,12,-39);ctx.closePath()
     ctx.fillStyle=stem;ctx.fill();ctx.strokeStyle='#4e392c';ctx.lineWidth=2.5;ctx.stroke()
     for(let j=0;j<6;j++){const xx=-9+j*3.7;line(xx,-31,xx*(1.2+(.1*(j%2))),-4,'#84624772',1)}
     oval(-10,-1,11,3,'#82674b78');oval(13,1,11,3,'#71553e70')
     const cap=ctx.createLinearGradient(-25,-79,21,-28)
     cap.addColorStop(0,light);cap.addColorStop(.25,mid);cap.addColorStop(.78,mid);cap.addColorStop(1,dark)
     ctx.beginPath();ctx.moveTo(-49,-35);ctx.bezierCurveTo(-50,-61,-24,-86,-3,-86)
     ctx.bezierCurveTo(23,-85,48,-61,47,-35);ctx.quadraticCurveTo(27,-25,1,-29);ctx.quadraticCurveTo(-24,-25,-49,-35)
     ctx.closePath();ctx.fillStyle=cap;ctx.fill();ctx.strokeStyle='#50382b';ctx.lineWidth=3;ctx.stroke()
     ctx.save();ctx.clip()
     // Deterministic dry-brush flecks and subtle ridges follow the dome.
     for(let j=0;j<43;j++){const xx=Math.sin(j*17.3+sg*.8)*46,yy=-35-(j*19%49);oval(xx,yy,1+j%3*.65,.6+j%2*.45,j%4===0?'#fff0b977':'#4c302f35')}
     for(let j=0;j<7;j++){const xx=-37+j*12;line(xx,-52,xx*1.25,-36,'#57382c45',1.4)}
     for(const [xx,yy,rx,ry] of [[-20,-67,11,6],[10,-75,7,4],[27,-52,9,5],[-34,-46,5,3],[-2,-49,4,3]]){
       oval(xx,yy,rx,ry,'#ad765b7a');oval(xx-1,yy-1,rx*.85,ry*.65,'#ffe4b4b8','#fff2d45a',1)
     }
     ctx.restore()
     const gills=ctx.createLinearGradient(0,-43,0,-26);gills.addColorStop(0,'#74503a');gills.addColorStop(.6,'#dfb88b');gills.addColorStop(1,'#f1cda5')
     oval(-1,-35,46,7,gills,'#654432',2)
     for(let j=0;j<19;j++){const xx=-43+j*4.7;line(xx,-35+Math.sin(j*Math.PI/18)*4,xx*.25,-32,'#8a62485c',1)}
     line(-36,-42,-20,-39,'#ffe4b7aa',2);ctx.restore()
     continue
   }
   for(const m of g.members){
     if(m.added||!m.begun)continue
     const t=clamp((g.age-m.delay)/BURROW.rise,0,1),h=TYPES[m.kind].h,offset=h*(1-ease(t))
     oval(m.x,floor+2,h*.30,7,'#10281d80')
     ctx.save();ctx.beginPath();ctx.rect(0,0,W,floor);ctx.clip();ctx.translate(m.x,floor+offset);ctx.scale(sign(me.x-m.x),1)
     if(art.mushrooms)fungusSprite(art.mushrooms,mushrooms[m.kind][0],900,600,h)
     ctx.restore()
     // Broken soil remains anchored at ground level.
     for(let j=0;j<7;j++){
       const q=j/6,dx=(q-.5)*(35+70*t),y=floor-Math.sin(t*Math.PI)*(12+j%3*8)
       oval(m.x+dx,y,3+j%3,2+j%2,'#a27c4d')
     }
   }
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
 JunmanImpact.drawPullMark(ctx,e,x,y,time)
 const stretch=wind&&e.attack==='rush'?1+ease(progress)*.17:rush?1.13:1+settle*.055
 const squash=wind&&e.attack==='slam'?1-ease(progress)*.09:rush?.94:1-.06*settle
 // Shadows remain on actual ground while feet swing. Split children interpolate
 // only during their existing invulnerable birth window; no collision moves.
 oval(x,floor+3,Math.max(17,e.h*.32)*(1-e.z*.0012),7+e.h*.018,'#11282099')
 if(rush&&art.mushrooms){
   for(let i=3;i>0;i--){ctx.save();ctx.globalAlpha=.075*(4-i);ctx.translate(x-e.dir*i*21,y);ctx.scale(e.dir*stretch,.94);fungusSprite(art.mushrooms,frame,900,600,e.h);ctx.restore()}
   for(let i=0;i<3;i++){const a=((time*8+i*.35)%1);line(x-e.dir*(e.h*.32+48*a),y-7-i*9,x-e.dir*(e.h*.42+75*a),y-7-i*9,'rgba(255,228,180,'+(.44*(1-a))+')',3)}
 }
 ctx.save();JunmanImpact.tumble(ctx,e,x,y,true);ctx.translate(x+(e.recoilDir||0)*react*5,y);ctx.scale(e.dir*stretch,squash)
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
// Atlas rows are packed to alpha WebP, with per-frame ground anchors.
// Artwork faces left. Draw using one constant per-phase scale, not a stretch-to-box.
const bossAtlas={
  1:{
    idle:{"x":114,"y":4,"w":211,"h":357,"anchorX":106,"anchorY":352},
    attackWindup:{"x":472,"y":63,"w":228,"h":298,"anchorX":128,"anchorY":292},
    attack:{"x":776,"y":66,"w":360,"h":295,"anchorX":196,"anchorY":289},
    jumpWindup:{"x":1233,"y":75,"w":234,"h":286,"anchorX":127,"anchorY":280},
    jump:{"x":76,"y":460,"w":264,"h":286,"anchorX":144,"anchorY":269},
    fakeCry:{"x":469,"y":405,"w":248,"h":331,"anchorX":131,"anchorY":325},
    taunt:{"x":821,"y":408,"w":284,"h":328,"anchorX":159,"anchorY":322},
    poisonWindup:{"x":1232,"y":404,"w":251,"h":332,"anchorX":128,"anchorY":326},
    poison:{"x":89,"y":768,"w":261,"h":343,"anchorX":131,"anchorY":337},
    hurt:{"x":472,"y":771,"w":269,"h":340,"anchorX":128,"anchorY":334},
    dead:{"x":826,"y":821,"w":290,"h":290,"anchorX":154,"anchorY":284},
    idleAlt:{"x":1253,"y":760,"w":209,"h":351,"anchorX":107,"anchorY":345}
  },
  2:{
    idle:{"x":202,"y":20,"w":204,"h":430,"anchorX":100,"anchorY":420},
    attackWindup:{"x":697,"y":21,"w":285,"h":426,"anchorX":125,"anchorY":419},
    attack:{"x":1092,"y":24,"w":367,"h":424,"anchorX":250,"anchorY":416},
    thrustWindup:{"x":1696,"y":42,"w":337,"h":406,"anchorX":166,"anchorY":398},
    thrust:{"x":4,"y":500,"w":500,"h":408,"anchorX":312,"anchorY":400},
    block:{"x":614,"y":479,"w":343,"h":428,"anchorX":208,"anchorY":421},
    chainWindup:{"x":1238,"y":473,"w":207,"h":434,"anchorX":104,"anchorY":427},
    chain:{"x":1676,"y":474,"w":295,"h":433,"anchorX":186,"anchorY":426},
    groundSword:{"x":204,"y":938,"w":201,"h":429,"anchorX":98,"anchorY":422},
    executePoint:{"x":533,"y":941,"w":416,"h":426,"anchorX":289,"anchorY":419},
    executeRaise:{"x":1173,"y":954,"w":311,"h":413,"anchorX":169,"anchorY":406},
    executeSlash:{"x":1595,"y":975,"w":421,"h":393,"anchorX":267,"anchorY":385},
    hurt:{"x":160,"y":1414,"w":282,"h":412,"anchorX":142,"anchorY":406},
    dead:{"x":547,"y":1494,"w":425,"h":333,"anchorX":275,"anchorY":326}
  }
}
function bossPose(e){
 if(film>1.05)return 'dead'
 if(e.state==='dead')return 'dead'
 if(e.state==='transform')return 'idle'
 if(e.state==='wind')return ({slash:'attackWindup',jump:'jumpWindup',cry:'fakeCry',poison:'poisonWindup',thrust:'thrustWindup',block:'block',chain:'chainWindup',soup:'groundSword'})[e.attack]||'idle'
 if(e.state==='block')return 'block'
 if(e.state==='cry')return Math.sin(time*6)>0?'fakeCry':'taunt'
 if(e.state==='lick')return 'poison'
 if(e.state==='leap')return 'jump'
 if(e.state==='thrust')return 'thrust'
 if(['chain','pull','barrage'].includes(e.state))return 'chain'
 if(e.state==='groundSword')return 'groundSword'
 if(e.state==='executePull')return 'executePoint'
 if(e.state==='executeRaise')return 'executeRaise'
 if(e.state==='executeSlash')return 'executeSlash'
 if(e.state==='dizzy'||e.blink>0)return 'hurt'
 if(e.state==='recover'&&e.left>e.duration*.52)return ({slash:'attack',thrust:'thrust',jump:'jump'})[e.attack]||'idle'
 if(e.bar===1&&e.state==='walk'&&Math.sin(time*7)>.15)return 'idleAlt'
 return 'idle'
}
// VFX V2: local bloom, beveled edges and kinetic trails, driven only by the
// simulation's event coordinates and clocks. Procedural particles use bounded
// loops and deterministic indices, so visual polish cannot consume Hex RNG.
function glowStroke(draw,color,width,alpha=1,core='#fff4d5'){
 ctx.save();const opacity=ctx.globalAlpha*alpha
 ctx.beginPath();draw()
 ctx.globalAlpha=opacity*.18;ctx.strokeStyle=color;ctx.lineWidth=width*2.7;ctx.stroke()
 ctx.globalAlpha=opacity*.58;ctx.strokeStyle=color;ctx.lineWidth=width*1.55;ctx.stroke()
 ctx.globalAlpha=opacity;ctx.strokeStyle=core;ctx.lineWidth=Math.max(1.5,width*.42);ctx.stroke()
 ctx.restore()
}
function localBloom(x,y,r,color,alpha=1){
 if(r<=0||alpha<=0)return
 ctx.save();ctx.globalAlpha*=alpha;ctx.globalCompositeOperation='screen'
 const g=ctx.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#fff5df');g.addColorStop(.17,color);g.addColorStop(.52,color+'62');g.addColorStop(1,color+'00')
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore()
}
function flare(x,y,size,color,rotation=0,alpha=1){
 ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.globalAlpha*=alpha
 path([-size,0,-size*.15,-size*.14,0,-size*.72,size*.14,-size*.14,size,0,size*.14,size*.14,0,size*.72,-size*.14,size*.14],color)
 path([-size*.55,0,0,-size*.34,size*.55,0,0,size*.34],'#fff9e6');ctx.restore()
}
function radialShards(x,y,r,u,color,count=18,vertical=1,dir=0){
 // One analytic debris batch, rather than separate particle objects.
 for(let i=0;i<count;i++){
   const a=i*TAU/count+.07*(i%4),v=.52+(i%7)*.085
   const distance=r*(.16+.92*u)*v
   const xx=x+Math.cos(a)*distance+dir*27*u
   const yy=y+Math.sin(a)*distance*vertical-18*u*(1-u)
   const len=(5+(i%5)*4)*(1-.63*u),dx=Math.cos(a)*len,dy=Math.sin(a)*len
   const col=i%3===0?'#fff4d0':i%3===1?color:'#f9ac73'
   path([xx-dx*.5,yy-dy*.5,xx+dx*1.5,yy+dy*1.5,xx+dy*.45,yy-dx*.45],col)
 }
}
function dirtShards(x,y,r,u,color,count=16){
 for(let i=0;i<count;i++){
   const direction=i%2?1:-1,frac=(i+1)/count
   const xx=x+direction*r*u*(.35+frac*.8),yy=y-Math.sin(Math.PI*u*.86)*(25+(i%5)*18)
   const s=(5+(i%4)*2)*(1-.54*u)*(r>220?1.45:1)
   path([xx-s,yy+3,xx+s*.25,yy-s,xx+s,yy+s*.3,xx,yy+s*.9],i%3?'#624235':color,'#f8d89c',1)
   if(i%3===0)oval(xx+direction*8,yy+10,3.5,3.5,'#f0e8a1')
 }
}
function groundCracks(x,y,r,u,hot='#f6d999'){
 ctx.save();const size=r*(.38+.62*ease(clamp(u*2.5,0,1)))
 for(let i=-3;i<=3;i++){
   if(i===0)continue
   const end=x+i*size/3,mid=x+(end-x)*.44,y1=y-4+(i%2?4:0),y2=y+2+Math.abs(i)*5
   const draw=()=>{ctx.moveTo(x,y-2);ctx.lineTo(mid,y1);ctx.lineTo(mid+(end-x)*.13,y2-5);ctx.lineTo(end,y2);ctx.moveTo(mid,y1);ctx.lineTo(mid+(end-x)*.23,y1-11)}
   ctx.beginPath();draw();ctx.strokeStyle='#1d171d';ctx.lineWidth=7;ctx.stroke()
   ctx.globalAlpha*=.8;ctx.beginPath();draw();ctx.strokeStyle=hot;ctx.lineWidth=2.4;ctx.stroke();ctx.globalAlpha/=.8
 }
 ctx.restore()
}
function shockRing(x,y,r,u,color,alpha=1){
 ctx.save();ctx.globalAlpha*=alpha
 const radius=r*(.24+.96*u),ry=13+26*u
 oval(x,y,radius,ry,'',color+'44',21*(1-.67*u))
 oval(x,y,radius,ry,'',color,6*(1-.65*u))
 oval(x,y,radius,ry,'','#fff9d4',1.7)
 ctx.restore()
}
function swordCrescent(x,y,dir,r,h,phase,u,color,venom){
 ctx.save();ctx.translate(x,y);ctx.scale(dir,1)
 const reach=r*(.62+.36*ease(clamp(u*2,0,1))),height=h*(.72+.38*u)
 // Distinct tapered crescent angled across the attack lane, not a full circle.
 const start=-1.15+u*.25,end=1.26+u*.24
 ctx.beginPath()
 ctx.ellipse(0,0,reach,height,-.16,start,end)
 ctx.ellipse(0,0,reach*.74,height*.66,-.16,end,start,true);ctx.closePath()
 const g=ctx.createLinearGradient(8,-height,reach,height)
 g.addColorStop(0,phase===2?'#d183ff02':'#ff9b3400');g.addColorStop(.28,venom?'#8df29f':'#d7b1ff')
 g.addColorStop(.53,'#fffce3');g.addColorStop(.77,phase===2?'#ffd46b':'#ffb447');g.addColorStop(1,'#ffbf3c00')
 ctx.fillStyle=g;ctx.fill()
 glowStroke(()=>ctx.ellipse(0,0,reach,height,-.16,start,end),phase===2?'#ba72ff':'#ffad57',phase===2?14:9,.8,'#ffedc1')
 const tipX=reach*Math.cos(end),tipY=height*Math.sin(end)
 flare(tipX,tipY,phase===2?27:17,'#ffe5a3',.35,1-u)
 for(let i=0;i<6;i++){const a=start+(end-start)*(i/6),xx=reach*Math.cos(a),yy=height*Math.sin(a)
   line(xx*.78,yy*.78,xx+13*u,yy+8*u,phase===2?'#d0a0f6':'#ffeea5',2.6)}
 ctx.restore()
}
function bossFlashFX(f,ratio,u){
 const {x,y}=f,r=f.r||100,d=f.dir||1,alpha=Math.min(1,ratio*1.7)
 ctx.save();ctx.globalAlpha*=alpha
 switch(f.kind){
 case 'boss-slash':
   localBloom(x+d*r*.55,y,r*.58,f.venom?'#91fa8e':f.color,.42*(1-u))
   swordCrescent(x,y,d,r,f.phase===2?137:83,f.phase,u,f.color,f.venom)
   radialShards(x+d*r*.76,y+16,r*.64,u,f.color,f.phase===2?17:12,.65,d)
   break
 case 'boss-hit-spark':
 case 'boss-chain-hit':
 case 'boss-barrage-impact':
   localBloom(x,y,r,f.color,.66*(1-u));flare(x,y,r*.47*(1-.55*u),f.color,.4+u,1-u)
   radialShards(x,y,r,u,f.color,f.kind==='boss-barrage-impact'?22:15,.84,d)
   if(f.kind!=='boss-hit-spark')shockRing(x,y,r*.68,u,f.color,.65)
   break
 case 'guard-spark': {
   localBloom(x,y,r,f.color,.65*(1-u))
   glowStroke(()=>ctx.ellipse(x,y,52+u*28,82+u*40,0,-Math.PI*.64,Math.PI*.64,d<0),'#80efff',11,.85,'#fff7d6')
   flare(x,y,r*.48*(1-u*.4),'#a5fbff',.4)
   radialShards(x,y,r,u,'#86f4ff',21,.8,-d)
   break
 }
 case 'boss-jump-impact':
   localBloom(x,y-19,r*.65,'#e9ae65',.48*(1-u))
   groundCracks(x,y,r,u,'#d6a36d');shockRing(x,y,r,.43+.57*u,'#ffe2a2',.85);dirtShards(x,y,r,Math.min(1,u*1.65+.11),'#f4c37c',20)
   for(let i=0;i<9;i++){const q=(i-4)/4,xx=x+q*r*u,yy=y-15-Math.abs(q)*28*u
     oval(xx,yy,15+42*u,10+9*u,'#bd885a50')}
   break
 case 'boss-thrust-launch':
   localBloom(x+d*75,y,r*.65,'#c685ff',.4*(1-u))
   for(let i=0;i<9;i++){const yy=y-62+i*13;glowStroke(()=>{ctx.moveTo(x-d*(r*.6+85*u),yy);ctx.lineTo(x+d*(r*.5+u*55),yy+15)},'#c68fff',4,.66*(1-u),'#ffe6b0')}
   break
 case 'boss-chain-launch':
 case 'boss-execute-start':
   localBloom(x,y,r,'#cb8aff',.52*(1-u));flare(x,y,r*.46,'#ffddaa',.3+u)
   radialShards(x,y,r,u,'#dc8dff',18,.72,d)
   break
 case 'boss-poison':
   localBloom(x,y,r,'#91ee71',.34*(1-u))
   for(let i=0;i<11;i++){
     const a=i*TAU/11+u*1.3,xx=x+Math.cos(a)*r*u*.8,yy=y+Math.sin(a)*r*u*.6-20*u
     glowStroke(()=>{ctx.moveTo(xx-6*d,yy-4);ctx.lineTo(xx+7*d,yy+3)},i%2?'#a6ff71':'#b67aff',3,.7,'#f1ffad')
     oval(xx,yy,3.6,5.8,i%2?'#bafd74':'#c298ff')
   }break
 case 'boss-soup-impact':
   localBloom(x,y-12,160,'#e4eb81',.43*(1-u));shockRing(x,y,r,u,'#fceb8c',.75)
   for(let i=0;i<22;i++){let a=i*TAU/22,xx=x+Math.cos(a)*r*u*.83,yy=y-8-Math.sin(Math.PI*u)*(25+i%5*12)
     oval(xx,yy,7+i%3,3+i%4,'#d5bc57','#fff1a7',2);line(xx-3,yy-5,xx+1,yy-12,'#ffeab9',1.8)}
   break
 case 'boss-growth':
 case 'boss-death':
   localBloom(x,y-100,r,'#ffdda1',.42*(1-u));shockRing(x,y,r,u,'#f7d896',.85)
   radialShards(x,y-88,r,u,'#c8ff9a',26,.82)
   for(let i=0;i<6;i++){const a=i*TAU/6+u*.7,xx=x+Math.cos(a)*r*.2;glowStroke(()=>{ctx.moveTo(xx,y);ctx.quadraticCurveTo(xx+Math.sin(a)*48,y-150,xx+Math.cos(a)*40,y-325)},'#e7c985',8,.4*(1-u),'#fff2c6')}
   break
 case 'execution-blast': {
   // Sword trajectory passes from above the enemy's shoulder to the captive's
   // ground contact. Outer colored crescent + hot inner edge + expanding floor shock.
   localBloom(x,y-87,r*.87,'#e69aff',.53*(1-u));localBloom(x+d*38,y-20,r*.52,'#ffcd75',.66*(1-u))
   ctx.save();ctx.translate(x,y);ctx.scale(d,1)
   const g=ctx.createLinearGradient(-105,-320,70,6)
   g.addColorStop(0,'#c17aff00');g.addColorStop(.24,'#bc76ff');g.addColorStop(.55,'#faf0ff');g.addColorStop(.78,'#fffac8');g.addColorStop(1,'#ffad50')
   ctx.beginPath();ctx.moveTo(-130,-305);ctx.bezierCurveTo(-28,-285,94,-151,109,2);ctx.quadraticCurveTo(57,19,34,2)
   ctx.bezierCurveTo(39,-116,-46,-240,-130,-305);ctx.closePath();ctx.fillStyle=g;ctx.fill()
   glowStroke(()=>{ctx.moveTo(-113,-291);ctx.bezierCurveTo(-28,-246,48,-131,70,0)},'#c080ff',20*(1-.52*u),.9,'#fff9d9')
   glowStroke(()=>{ctx.moveTo(-75,-300);ctx.quadraticCurveTo(34,-165,83,-12)},'#ffe0a0',8,.8,'#fffce3')
   flare(66,-1,61*(1-.56*u),'#ffe1a0',.24)
   ctx.restore()
   if(u<.55){
     const hot=clamp((.55-u)/.55,0,1),cx=x+d*47,cy=y-19
     ctx.save();ctx.globalAlpha*=hot*.86
     const points=[]
     for(let i=0;i<24;i++){const a=i*TAU/24,rr=(i%2?23:77+(i%5)*8)*(1+.18*u);points.push(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*.68)}
     path(points,'#ffc46b88','#fff4bc',2)
     flare(cx,cy,48*(.6+.4*hot),'#fff5c9',.44,hot)
     for(let i=0;i<11;i++){const a=Math.PI+i*Math.PI/10,from=20,to=101+(i%3)*23
       glowStroke(()=>{ctx.moveTo(cx+Math.cos(a)*from,cy+Math.sin(a)*from*.65);ctx.lineTo(cx+Math.cos(a)*to,cy+Math.sin(a)*to*.72)},i%2?'#f6b46c':'#cda0ff',3.2,.7,'#fff7d3')}
     ctx.restore()
   }
   const spread=ease(clamp(u*2.4,0,1))
   groundCracks(x+d*55,y+1,r,u,'#ffdc9c')
   shockRing(x+d*28,y+1,r,spread,'#ffd28a',.9);shockRing(x+d*25,y+4,r*.82,clamp(spread+.15,0,1),'#ca8dff',.55)
   radialShards(x+d*30,y-50,r,spread,'#e9a1ff',32,.67,d)
   dirtShards(x+d*45,y,r,Math.min(1,spread+.06),'#ffcf7f',20)
   for(let i=-3;i<=3;i++){const q=i/3,xx=x+q*r*u;oval(xx,y-12-Math.abs(q)*17*u,21+44*u,8+17*u,'#c69b6b50')}
   break
 }
 }
 ctx.restore()
}
// Permanent sin is visualised behind the judge, independently of attack warnings.
// Four steady, increasingly bright ornamental gold/violet rings, behind the sprite.
// The deterministic moving motes do not consume gameplay randomness.
function judgmentAura(e){
 if(e.bar!==2||e.hp<=0||e.state==='dead'||film>1.05)return
 const sins=mercy.sins,n=Math.min(4,sins)
 if(!n)return
 const x=e.x,y=floor-e.z-e.h*.54,executing=sins>=5
 ctx.save()
 // A broad coloured backlight makes the ring readable even in the busy forest.
 localBloom(x,y,172+n*21,'#b276ff',.17+n*.105+n*n*.017)
 localBloom(x,y,120+n*16,'#efbd61',.065+n*.045+n*n*.01)
 for(let i=0;i<n;i++){
   const rx=115+i*17,ry=85+i*12,twist=Math.sin(time*.6+i*.7)*.045
   const goldRing=i%2===0,col=goldRing?'#ffbd42':'#b36aff',core=goldRing?'#fff3bd':'#f4dfff'
   const draw=()=>ctx.ellipse(x,y,rx,ry,twist,0,TAU)
   glowStroke(draw,col,5+n*1.13,.75+n*.055,core)
   // Continuous brighter edge with a diffuse local halo.
   ctx.save()
   ctx.shadowBlur=12+n*3;ctx.shadowColor=col;ctx.globalAlpha=.72+n*.055
   ctx.beginPath();draw();ctx.strokeStyle=col;ctx.lineWidth=2.5+n*.7;ctx.stroke()
   ctx.shadowBlur=0;ctx.strokeStyle=core;ctx.lineWidth=1.3+n*.2;ctx.stroke();ctx.restore()
   // Large bright diamond markers rotate with a slow, stable orbit.
   const a=time*.48+i*1.72
   for(let k=0;k<4;k++){
     const t=a+k*TAU/4,xx=x+Math.cos(t)*rx,yy=y+Math.sin(t)*ry
     ctx.save();ctx.globalAlpha=.8+n*.04;ctx.shadowColor=col;ctx.shadowBlur=8+n*2
     path([xx,yy-7-n,xx+4+n*.6,yy,xx,yy+7+n,xx-4-n*.6,yy],core,col,1.7);ctx.restore()
   }
 }
 // Orbiting outer sparks add a legible moving edge, more at higher sin.
 const rx=124+(n-1)*17,ry=94+(n-1)*12
 for(let k=0;k<6+n*4;k++){
   const t=k*TAU/(6+n*4)-time*.35,xx=x+Math.cos(t)*rx,yy=y+Math.sin(t)*ry
   const col=k%2?'#e0a8ff':'#ffe09a'
   ctx.save();ctx.globalAlpha=.45+n*.10;ctx.shadowColor=col;ctx.shadowBlur=5+n*2
   line(xx,yy,xx-Math.sin(t)*(3+n),yy+Math.cos(t)*(3+n),col,2+n*.15);ctx.restore()
 }
 if(executing){localBloom(x,y,220,'#d5a3ff',.26);glowStroke(()=>ctx.ellipse(x,y,189,139,0,0,TAU),'#f7d38a',7,.95,'#fff3c6')}
 ctx.restore()
}
function bossStageAura(){
 if(!boss)return
 const e=boss
 judgmentAura(e)
 if(film>0){
   const elapsed=2.8-film,charge=clamp(elapsed/1.75,0,1),r=100+100*charge
   localBloom(e.x,floor-e.h*.44,r,'#a878e9',.31+.12*charge)
   for(let i=0;i<15;i++){
     const a=i*TAU/15+elapsed*2.4,rr=r*(1-.38*charge)
     const x=e.x+Math.cos(a)*rr,y=floor-e.h*.42+Math.sin(a)*rr*.64
     line(x,y,x+Math.cos(a+.2)*18,y+Math.sin(a+.2)*13,i%2?'#c4ff9a':'#deb0f9',2)
     oval(x,y,i%3+2,i%3+2,'#efdf9e')
   }
   shockRing(e.x,floor-2,165,charge,'#b19df7',.65)
 }else if(e.state==='executeRaise'||e.state==='executeSlash'||e.state==='executePull'){
   const q=e.state==='executeRaise'?ease(1-e.left/e.duration):1
   const g=ctx.createRadialGradient(e.executionTarget,floor-25,20,e.executionTarget,floor-25,255)
   g.addColorStop(0,'#9a56c72c');g.addColorStop(.55,'#44204b22');g.addColorStop(1,'#190b2600')
   ctx.fillStyle=g;ctx.fillRect(e.executionTarget-255,floor-280,510,410)
   ctx.save();ctx.globalAlpha=.5+.3*q
   shockRing(e.executionTarget,floor-3,95,.5+q*.25,'#bf8cfb',.8)
   ctx.restore()
 }
}

function bossSpriteSpec(e){
 // phase one is visible only during the explicitly authored pre-growth segment;
 // every later action takes its pose from phase two's actual atlas. The same
 // selector is used by the renderer and the isolated browser audit.
 const phase=film>1.05?1:e.bar,atlas=bossAtlas[phase],requested=bossPose(e),pose=atlas[requested]?requested:'idle'
 return {phase,pose,asset:'boss-p'+phase,frame:atlas[pose],sc:e.h/atlas.idle.anchorY,dir:e.dir,flipX:-e.dir}
}
function bossBody(e){
 const {phase,asset,frame,sc,flipX}=bossSpriteSpec(e),img=art[asset]
 const y=floor-e.z,bob=e.state==='walk'?Math.sin(time*7)*2:0
 if(e.state==='thrust'){
   const progress=1-e.left/e.duration
   for(let i=3;i>=1;i--){
     ctx.save();ctx.translate(e.x-e.dir*i*30*Math.min(1,progress*4),y);ctx.scale(flipX,1)
     ctx.globalAlpha=.12+(3-i)*.065
     ctx.drawImage(img,frame.x,frame.y,frame.w,frame.h,-frame.anchorX*sc,-frame.anchorY*sc,frame.w*sc,frame.h*sc);ctx.restore()
   }
 }
 oval(e.x,floor+3,phase===1?55:103,11,'#081d1999')
 ctx.save();ctx.translate(e.x,y+bob);ctx.scale(flipX,1)
 if(e.state==='dead')ctx.globalAlpha=Math.max(.1,(between||0)/1.9)
 if(e.blink)ctx.filter='brightness(1.5)'
 ctx.drawImage(img,frame.x,frame.y,frame.w,frame.h,-frame.anchorX*sc,-frame.anchorY*sc,frame.w*sc,frame.h*sc)
 ctx.restore()
 if(e.venom>0&&e.bar===1){
   const licking=e.state==='lick'||e.state==='wind'&&e.attack==='poison',dx=e.dir
   const hx=e.x+dx*(licking?23:38),hy=y-e.h*(licking?.58:.43),tx=hx+dx*(licking?43:34),ty=hy-(licking?43:17)
   glowStroke(()=>{ctx.moveTo(hx,hy);ctx.quadraticCurveTo(hx+dx*9,hy-12,tx,ty)},'#aaf879',licking?10:4,licking?.83:.55,'#edffc3')
   for(let i=0;i<4;i++){const q=(time*2.5+i*.25)%1;oval(hx+(tx-hx)*q+Math.sin(q*7)*2,hy+(ty-hy)*q+Math.sin(q*Math.PI)*8,licking?4.1:2.4,licking?6:3.6,i%2?'#bf8dff':'#b8f976')}
 }
 if(e.state==='cry'){
   const rise=(1-e.left/e.duration)
   for(let i=0;i<5;i++){const q=(time*2.7+i*.19)%1,x=e.x+e.dir*(22+i*7+q*13),yy=y-e.h*.63+q*57
     oval(x,yy,3.3+q*2.5,6+q*5,'#7bcaff','#e5fbff',1.3);oval(x-1,yy-2,1.3,2.2,'#efffff')}
   if(rise<.25)flare(e.x+e.dir*30,y-e.h*.66,14,'#bbe6ff',.4,.75)
   // Soft spores flow from the captive player toward the crying boss.
   for(let i=0;i<8;i++){const q=(time*1.6+i/8)%1,x=me.x+(e.x-me.x)*q,yy=floor-me.z-27+(me.z-24)*q+Math.sin(q*Math.PI*2+i)*6
     oval(x,yy,2.4+q*1.6,2.2,'#efcafa','#fff3e5',.8)}

 }
 if(e.state==='block'){
   const x=e.x+e.dir*96,cy=y-e.h*.46
   ctx.save();ctx.translate(x,cy);ctx.scale(e.dir,1)
   // A faceted magical shield with a translucent interior; never covers the body.
   const g=ctx.createRadialGradient(7,-10,10,17,0,e.h*.42)
   g.addColorStop(0,'#9bd7ff15');g.addColorStop(.72,'#63dafa24');g.addColorStop(1,'#c1ecff83')
   ctx.beginPath();ctx.moveTo(-12,-e.h*.37);ctx.quadraticCurveTo(76,-e.h*.25,51,0)
   ctx.quadraticCurveTo(68,e.h*.25,-12,e.h*.37);ctx.quadraticCurveTo(15,0,-12,-e.h*.37);ctx.closePath();ctx.fillStyle=g;ctx.fill()
   glowStroke(()=>{ctx.moveTo(-10,-e.h*.37);ctx.quadraticCurveTo(78,-e.h*.25,51,0);ctx.quadraticCurveTo(68,e.h*.25,-10,e.h*.37)},'#77e6ff',12,.9,'#ebffff')
   for(let i=0;i<4;i++){const a=-1.1+i*.73,q=time*.6+i,xx=22+Math.cos(a)*30,yy=Math.sin(a)*e.h*.28
     ctx.save();ctx.translate(xx,yy);ctx.rotate(q*.23);path([0,-12,9,0,0,12,-9,0],'','#a5f5ff',2);line(-4,0,4,0,'#fff1b2',2);ctx.restore()}
   ctx.restore()
 }
}
function bossWarning(e){
 if(e.state!=='wind')return
 const u=ease(1-clamp(e.left/e.duration,0,1)),kind=e.attack,d=e.dir
 ctx.save();ctx.globalAlpha=.27+.3*u
 if(kind==='chain'){
   const end=d>0?W-48:48
   const a=Math.min(e.chainStart,end),b=Math.max(e.chainStart,end)
   rect(a,floor-BALANCE.chainHeight,b-a,31,'#9b2d79',8)
   glowStroke(()=>{ctx.moveTo(e.chainStart,floor-39);ctx.lineTo(end,floor-39)},'#f052b4',7+u*9,.85,'#ffd5e4')
   for(let x=a+14;x<b-12;x+=52){const q=(time*3+x/140)%1
     ctx.globalAlpha=.42+.42*q;path([x-9*d,floor-50,x+8*d,floor-39,x-9*d,floor-28],'','#fbd4fc',2.6)}
   localBloom(e.chainStart,floor-39,43+u*24,'#d689ff',.52)
 }else if(kind==='jump'){
   const x=clamp(e.target,85,W-85);oval(x,floor-2,145,17,'#f3a44d','#fff0ac',3)
   shockRing(x,floor-2,120,u*.65,'#ffdd92',.8)
 }
 else if(kind==='slash')oval(e.x+d*60,floor-2,e.bar===1?130:210,18,'#f1a16d','#fff0ac',3)
 else if(kind==='thrust'){
   const target=clamp(e.x+d*645*.49,100,W-100)
   rect(Math.min(e.x,target)-110,floor-21,abs(target-e.x)+220,20,'#ff9c63',5)
 }else if(kind==='soup'){rect(0,floor-15,W,19,'#bccc64',8)}
 else{oval(e.x,floor-e.h*.62,64+u*26,38+u*14,'#c9d86f24','#ddf384',3)}
 ctx.restore()
 const words={slash:'挥斩',jump:'跳斩',cry:'装可怜',poison:'涂毒',thrust:'冲刺戳刺',block:'格挡',chain:'良知审判：跳跃躲避！',soup:'菌汤地狱'}
 const y=Math.max(177,floor-e.z-e.h-35)
 label(words[kind],clamp(e.x,170,W-170),y,20,kind==='chain'?'#f9c7ff':gold,'center',4)
 rect(e.x-40,y+13,80,5,ink,3);rect(e.x-40,y+13,80*u,5,gold,3)
}
function drawChain(x1,y1,x2,y2,color='#c58aff',head=false){
 ctx.save()
 const length=Math.hypot(x2-x1,y2-y1),a=Math.atan2(y2-y1,x2-x1),n=Math.max(1,Math.min(62,Math.ceil(length/22)))
 // Dark center plus a charged purple halo. The centrally aligned interaction line
 // remains the actual chain height; bevels are only visual.
 glowStroke(()=>{ctx.moveTo(x1,y1);ctx.lineTo(x2,y2)},color,13,.56,'#8f65ac')
 for(let parity=0;parity<2;parity++){
   ctx.beginPath()
   for(let i=parity;i<=n;i+=2){
     const q=i/n,x=x1+(x2-x1)*q,y=y1+(y2-y1)*q
     ctx.moveTo(x+Math.cos(a)*12.6,y+Math.sin(a)*12.6);ctx.ellipse(x,y,12.6,parity?4.7:9.3,a,0,TAU)
   }
   ctx.lineWidth=9.5;ctx.strokeStyle='#291c3e';ctx.stroke()
   ctx.lineWidth=5.1;ctx.strokeStyle=parity?'#bb83d9':'#9b71c4';ctx.stroke()
   ctx.lineWidth=2.3;ctx.strokeStyle=parity?'#ffe4ff':'#f1beff';ctx.stroke()
 }
 if(head){
   localBloom(x2,y2,48,color,.65)
   ctx.save();ctx.translate(x2,y2);ctx.rotate(a)
   path([-18,-9,-5,-18,17,-11,24,0,17,11,-5,18,-18,9],'#9057ba','#f9e2ff',3.5)
   flare(8,0,19,'#f1bdff',0,.94);ctx.restore()
   for(let i=1;i<=4;i++)line(x2-Math.cos(a)*i*14,y2-Math.sin(a)*i*14-8,x2-Math.cos(a)*(i*14+20),y2-Math.sin(a)*(i*14+20)-10,'#e0afff',2)
 }
 ctx.restore()
}
function magicPrison(x,y,u=1){
 ctx.save()
 for(let i=0;i<3;i++){
   const cy=y-34-i*35,r=40+i*4
   ctx.globalAlpha=.28+.17*u;oval(x,cy,r+5,12,'#b392fd26','#bb68eb',9)
   ctx.globalAlpha=.85;oval(x,cy,r,11,'','#e1b7ff',2.5)
   const a=time*4+i*1.7,px=x+Math.cos(a)*r,py=cy+Math.sin(a)*11
   flare(px,py,7,'#edceff',a,.85)
 }
 ctx.globalAlpha=.72;oval(x,y-3,62,12,'#aa80f84d','#f1c3ff',3);ctx.restore()
}
function bossWorldFX(){
 if(!boss)return
 const e=boss,u=1-clamp(e.left/e.duration,0,1),d=e.dir
 if(e.state==='thrust'){
   const y=floor-e.h*.45,x=e.x
   for(let i=0;i<7;i++){const yy=y-65+i*18;glowStroke(()=>{ctx.moveTo(x-d*(86+i*9),yy);ctx.lineTo(x+d*(i%2?194:160),yy+8)},'#c98aff',3.4,.42,'#ffe8b8')}
   glowStroke(()=>{ctx.moveTo(x+d*55,y);ctx.lineTo(x+d*205,y-6)},'#a768f6',12,.8,'#fff6d9')
   localBloom(x+d*190,y-6,63,'#d49eff',.3);flare(x+d*205,y-6,20,'#ffdcaa',.2)
 }
 if(e.state==='chain'){
   glowStroke(()=>{ctx.moveTo(e.x+d*55,floor-e.h*.34);ctx.quadraticCurveTo(e.chainStart+d*20,floor-76,e.chainStart,floor-39)},'#ac74e2',8,.58,'#ffceff')
   drawChain(e.chainStart,floor-39,e.chainX,floor-39,'#cc8cff',true)
 }
 if(e.state==='pull'){
   drawChain(e.x+d*38,floor-53,me.x,floor-me.z-56,'#cc8cff',true)
   const travel=me.x-e.pullFrom
   for(let i=0;i<6;i++){let y=floor-me.z-29-i*12,x=e.pullFrom+travel*.63
     glowStroke(()=>{ctx.moveTo(x-Math.sign(travel)*35,y);ctx.lineTo(me.x-Math.sign(travel)*12,y+6)},'#e4b7fb',4,.54,'#fff1ca')}
   magicPrison(me.x,floor-me.z,.55)
 }
 if(e.state==='barrage'){
   drawChain(W/2-95,floor+2,W/2-30,floor-me.z-58,'#bd90ff');drawChain(W/2+95,floor+2,W/2+30,floor-me.z-58,'#bd90ff')
   magicPrison(me.x,floor-me.z,.8)
   const t=e.duration-e.left
   for(let i=0;i<3;i++){
     const delay=i*.96,local=t-delay
     if(local>1.12)continue
     const travel=ease(clamp((local-.44)/.41,0,1)),startX=[245,1120,640][i],startY=[235,230,192][i]
     const x=startX+(640-startX)*travel,y=startY+Math.sin(time*3.5+i)*5*(1-travel)+(floor-85-startY)*travel
     const angle=Math.atan2(floor-85-startY,640-startX),dx=Math.cos(angle),dy=Math.sin(angle)
     ctx.save();ctx.globalAlpha=local<0?.76:local>.85?clamp((1.12-local)/.27,0,1):1
     if(local>=0&&local<.44){
       ctx.setLineDash([8,10]);line(x,y+16,640,floor-65,'#f0b7ff',3);ctx.setLineDash([])
     }
     if(local>=.44&&local<.85){
       ctx.save();ctx.translate(x,y);ctx.rotate(angle)
       const tailGlow=ctx.createLinearGradient(-150,0,0,0)
       tailGlow.addColorStop(0,'#db70ee00');tailGlow.addColorStop(.76,'#c58cf070');tailGlow.addColorStop(1,'#ffdbedbc')
       ctx.beginPath();ctx.moveTo(-150,0);ctx.quadraticCurveTo(-50,-26,11,-15);ctx.lineTo(22,0);ctx.lineTo(11,15);ctx.quadraticCurveTo(-50,26,-150,0);ctx.closePath();ctx.fillStyle=tailGlow;ctx.fill();ctx.restore()
       for(let j=0;j<7;j++){let off=(j-3)*8,tail=40+(j%3)*24
         glowStroke(()=>{ctx.moveTo(x-dx*tail-dy*off,y-dy*tail+dx*off);ctx.lineTo(x-dy*off,y+dx*off)},j%2?'#f98bcc':'#b882f1',5,.7,'#fff0c9')}
     }
     // Words are the projectile: a crystalline aura travels with the typography.
     // Not a GUI panel; its light and motion follow the exact countdown/path.
     localBloom(x,y,local>=.44?96:74,'#df75d1',.38)
     ctx.save();ctx.translate(x,y)
     const span=local>=.44?110:93
     // Organic bolt envelope: curved, tapered energy tongues instead of a
     // rectangular dialog-like plate. The glyph itself carries the hit.
     ctx.beginPath();ctx.moveTo(-span-14,-4);ctx.quadraticCurveTo(-span*.78,-37,-span*.31,-25)
     ctx.quadraticCurveTo(5,-41,span*.43,-25);ctx.quadraticCurveTo(span*.82,-34,span+14,-2)
     ctx.quadraticCurveTo(span*.72,37,span*.29,25);ctx.quadraticCurveTo(-5,41,-span*.38,25)
     ctx.quadraticCurveTo(-span*.83,34,-span-14,-4);ctx.closePath()
     const bolt=ctx.createLinearGradient(0,-35,0,35);bolt.addColorStop(0,'#bf77e92b');bolt.addColorStop(.53,'#612d8aaa');bolt.addColorStop(1,'#e078c12b')
     ctx.fillStyle=bolt;ctx.fill();ctx.strokeStyle='#d59fff';ctx.lineWidth=2.3;ctx.stroke()
     glowStroke(()=>{ctx.moveTo(-span*.86,-10);ctx.quadraticCurveTo(-span*.26,-41,span*.84,-12);ctx.moveTo(-span*.83,13);ctx.quadraticCurveTo(span*.2,43,span*.88,5)},'#f48fd4',3.4,.7,'#fff1d7')
     ctx.shadowColor='#ff7dd6';ctx.shadowBlur=13;label('你不善良',0,0,local>=.44?41:35,'#fff0e8','center',6);ctx.restore()
     flare(x+dx*span*.8,y+dy*10,local>=.44?16:8,'#ffe4d2',angle,.8)
     ctx.restore()
   }
 }
 if(e.state==='executePull'){
   const to=e.executionTarget,yy=floor-me.z-75,sourceY=floor-e.pullZ-76
   // The old player position supplies the trailing strands. Both strands and
   // streaks converge to the sword's front endpoint as the real captive moves.
   const start=e.pullFrom,end=to,distance=end-start
   localBloom(end,floor-115,112,'#b780ff',.38)
   for(let i=0;i<7;i++){
     const off=(i-3)*13,phase=time*12+i*.76
     glowStroke(()=>{ctx.moveTo(start,sourceY+off);ctx.bezierCurveTo(start+distance*.27,sourceY+Math.sin(phase)*55+off,end-distance*.34,yy-Math.cos(phase)*65-off*.4,end, floor-113)},i%2?'#ab7bff':'#d6a5ef',6,.52+u*.18,i%2?'#e8caff':'#f9e4ba')
   }
   for(let i=0;i<18;i++){
     const q=(time*2.7+i/18)%1,x=start+distance*q,y=sourceY+(floor-113-sourceY)*q+Math.sin(q*TAU*2+i*.5)*55*(1-q)
     const size=3+q*4
     path([x-Math.sign(distance)*16,y-3,x+Math.sign(distance)*7,y,x-Math.sign(distance)*10,y+4],i%2?'#be8df7':'#e1ed9c')
     if(i%4===0)flare(x,y,size,'#fbe0ff',q,.8)
   }
   magicPrison(me.x,floor-me.z,.66)
   flare(end,floor-113,26+u*15,'#e8c6ff',time*.8,.9)
 }
 if(e.state==='executeRaise'||e.state==='executeSlash'){
   magicPrison(me.x,floor-me.z,1)
   if(e.state==='executeRaise'){
     const tipX=e.x+d*145,tipY=floor-e.h*.94,hx=e.x-d*20,hy=floor-e.h*.91
     glowStroke(()=>{ctx.moveTo(hx,hy);ctx.lineTo(tipX,tipY)},'#c179ff',13+u*15,.82,'#fff2c6')
     localBloom(tipX,tipY,86+u*45,'#c989ff',.41+u*.16);flare(tipX,tipY,30+u*18,'#f5deff',.3+u*.2)
     for(let i=0;i<12;i++){const q=(time*2.1+i/12)%1,x=hx+(tipX-hx)*q,y=hy+(tipY-hy)*q+Math.sin(q*Math.PI*2+i)*13
       line(x-d*12,y+4,x,y,'#ffe9b7',2.5);oval(x,y,2.5+i%3,2.5,'#ebbdff')}
     glowStroke(()=>{ctx.moveTo(tipX,tipY+12);ctx.quadraticCurveTo(tipX-18*d,tipY+58,me.x,floor-115)},'#d284f7',4,.46,'#ffddb3')
   }
 }
}

function drawSoup(){
 for(const z of puddles){
   ctx.save();ctx.globalAlpha=Math.min(.8,z.left/.4)
   oval(z.x,floor-2,z.r,11,'#d8b06288','#f9d689',2)
   for(let i=0;i<5;i++){
     const x=z.x+(i-2)*16,y=floor-3+Math.sin(i+time*3)*3
     oval(x,y,6+Math.sin(time*4+i)*2,2.5,'#f9e4a3')
     if(i%2===0)oval(x,y-9-(time*9+i)%12,2.8,3.1,'#edce82')
   }ctx.restore()
 }
 if(!pool)return
 ctx.save()
 const fade=Math.min(1,pool/.65),age=BALANCE.poolTime-pool
 ctx.globalAlpha=.88*fade
 // Entire lane is active immediately as before; the dense rippling front is
 // rendered above this already-visible warning-colored base, not a fake safe area.
 const g=ctx.createLinearGradient(0,floor-20,0,floor+23)
 g.addColorStop(0,'#f9ee9e');g.addColorStop(.23,'#dcb64f');g.addColorStop(.75,'#97843b');g.addColorStop(1,'#615826')
 ctx.beginPath();ctx.moveTo(0,floor-15)
 for(let i=0;i<=12;i++)ctx.lineTo(i*W/12,floor-17+Math.sin(i*1.7+time*3)*5)
 ctx.lineTo(W,floor+21);ctx.lineTo(0,floor+21);ctx.closePath();ctx.fillStyle=g;ctx.fill();ctx.strokeStyle='#fff2b3';ctx.lineWidth=3;ctx.stroke()
 for(let i=0;i<23;i++){
   const x=(i*67+time*14)%W,y=floor-1+Math.sin(i*2.1+time*2)*8,rx=9+(i%5)*2+Math.sin(time*4+i)*2
   oval(x,y,rx,4.6,'#f2d777','#9d7a35',2);oval(x-3,y-2,rx*.38,1.7,'#fff5ca')
   if(i%3===0){let q=(time*.95+i*.17)%1,yy=y-13-q*18;oval(x+Math.sin(q*4)*4,yy,3.3+q*3,3.8+q*2,'#d7f79d','#fff2ad',1)}
 }
 if(age<1){
   const pr=ease(clamp(age/.68,0,1)),front=Math.max(poolOrigin,W-poolOrigin)*pr
   ctx.globalAlpha=.72*(1-pr)
   shockRing(poolOrigin,floor-3,Math.max(10,front),.4,'#fff9b2',.9)
   for(const d of [-1,1]){const x=clamp(poolOrigin+d*front,0,W);localBloom(x,floor-3,68,'#edc45c',.4);for(let i=0;i<7;i++){const xx=x-d*i*9;oval(xx,floor-8-Math.sin(i*.6)*12,8,4,'#ffe7a3')}}
 }
 ctx.restore()
}
function bossFilm(){
 if(!film)return
 const elapsed=2.8-film,n=Math.min(4,Math.floor(elapsed/.53)+1)
 // Preserve the HUD and both silhouettes. Darken only the battlefield with a
 // soft side-to-side vignette; each single glyph occupies space away from the boss.
 const g=ctx.createLinearGradient(0,108,0,549)
 g.addColorStop(0,'#16092315');g.addColorStop(.24,'#250e3559');g.addColorStop(.75,'#180d2865');g.addColorStop(1,'#170b2430')
 rect(0,108,W,442,g)
 const glyphs=['你','不','善','良'],from=boss.x>W/2?145:490,step=177
 for(let i=0;i<n;i++){
   const since=elapsed-i*.53,u=clamp(since/.16,0,1),strike=Math.max(0,1-since/.34)
   const size=96+39*strike*strike,x=from+i*step,y=246+(i%2)*18
   ctx.save();ctx.globalAlpha=u
   if(strike){localBloom(x,y,96+55*strike,'#ec7357',.46*strike);radialShards(x,y,125,1-strike,'#f5bd96',12,.56)}
   ctx.save();ctx.shadowColor='#c6365d';ctx.shadowBlur=22
   label(glyphs[i]+'！',x+4,y+7,size,'#c56672','center',12)
   ctx.shadowColor='#ffac75';ctx.shadowBlur=15;label(glyphs[i]+'！',x,y,size,'#fff5d9','center',8);ctx.restore()
   ctx.restore()
 }
 if(film<1.05){const center=boss.x>W/2?450:840;localBloom(center,407,130,'#f9aa5f',.17);label('菌菇审判者',center,410,39,gold,'center',7)}
}
function bossHUD(){
 const x=917,y=92,w=321
 const judgeHint=boss?.bar===2&&mercy.sins>0
 rect(x,y,w,(mercy.poisoned?86:66)+(judgeHint?19:0),'#141e29e9',12,mercy.poisoned?'#b9e569':'#beac77',2)
 label('善良值 '+Math.ceil(mercy.value)+' / 100',x+13,y+17,18,cream,'left')
 label('罪孽 ×'+mercy.sins,x+w-14,y+17,20,mercy.sins>=4?red:gold,'right')
 rect(x+12,y+34,w-24,11,'#312541',4)
 rect(x+12,y+34,(w-24)*mercy.value/100,11,mercy.poisoned?'#b5e46b':'#71efd0',4)
 const desc=mercy.poisoned?'菌毒 ×'+mercy.stacks+' · 每秒 −'+(mercy.stacks*BALANCE.poisonTick)+'HP · 攻击 −15%':cryActive()?'被嘲讽 · 攻击消耗善良 ×2':mercy.weapon>0?'刀毒 '+Math.ceil(mercy.weapon)+' 秒':inSoup()?'菌汤 · 移速 −30%':inPuddle()?'菌汤 · 移速 −15%':mercy.rest>0?'停止攻击后恢复':'善良逐渐恢复'
 label(desc,x+w/2,y+54,14,mercy.poisoned?'#d7ef96':cryActive()?'#efcafa':cream)
 if(mercy.poisoned)label(cryActive()?'被嘲讽 · 攻击消耗善良 ×2':'停手净化 '+Math.floor(mercy.purify)+' / '+BALANCE.purifyAt,x+w/2,y+73,14,cryActive()?'#efcafa':cream)
 if(judgeHint)label(mercy.sins>=5?'罪孽 ×5 · 审判处决':'审判剑伤 +'+Math.round(judgmentBonus()*100)+'% · 锁链不变',x+w/2,y+(mercy.poisoned?92:72),14,'#efd195')
 if(!boss)return
 const bx=392,by=128,bw=490
 rect(bx-11,by-12,bw+22,52,'#141527f0',13,'#c4aa70',2)
 label(bossName()+' · '+(boss.bar===1?'一阶段':'二阶段'),bx+bw/2,by+2,18,gold,'center',3)
 rect(bx,by+17,bw,13,'#442b36',4);rect(bx,by+17,bw*boss.hp/boss.max,13,boss.bar===1?'#f2bd74':'#df5c77',4)
 label(boss.hp+' / '+boss.max,bx+bw/2,by+23,12,cream,'center',2)
 if(pool)label('菌汤 '+pool.toFixed(1)+'s · 移速 −30%',640,by+56,17,'#f6e49c','center',4)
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
  if(p.shield>0)label('护盾 '+Math.ceil(p.shield),124,108,15,'#9fe8ff','left',3)
  rect(124,81,231,10,'#3c3850',5)
  if(p.energy||skills.field)rect(124,81,231*(skills.field?skills.field/fieldDuration:p.energy/100),10,skills.field?'#bc93ff':gold,5)
  for(let i=1;i<5;i++)rect(124+231*i/5,81,2,10,ink)
  {
    ctx.save()
    ctx.translate(640,0)
    path([-147,-8,147,-8,126,70,102,86,-102,86,-126,70],'#0c1026ef',ink,5)
    path([-140,-5,-120,66,-100,79,100,79,120,66,140,-5],'','#ffac53',3)
    label('菌 街',-41,30,28,gold)
    label(boss?'首领战':(wave+1)+' / '+waves.length+' 波',62,31,18,cream)
    for(let i=0;i<waves.length;i++)rect(-90+i*46,56,41,7,i<=wave?i===wave?gold:mint:'#404263',3)
    ctx.restore()
  }
  label('海克斯 '+Hex.activeCount()+
    (Hex.keptCount()?'　永久 '+Hex.keptCount():'')+
    (Hex.luck()?'　幸运 '+Hex.luck():'')+
    (Hex.dice()?'　重抽 '+Hex.dice():'')+Hex.stackText(),640,103,17,mint,'center',4)
  rect(938,23,164,56,'#0e142eee',18,'#595070',2)
  label('击倒',978,50,19,cream)
  label(level.kills+' / '+totalFoes,1047,50,23,gold)
  for(const [type,x,y] of topKeys){
    if(type==='music'){SceneMusic.draw(ctx,x,y);continue}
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
    const effect=skills.anger?'发怒！  F 捆绑':skills.field?(skills.fieldCharge?'蓄拳 '+skills.fieldCharge.time.toFixed(1)+' / 1.1s':(run.hero==='lengmian-junman'&&!skills.fieldSpent?'按住K聚力 ':'动漫力场 ')+skills.field.toFixed(1)+' s'):skills.chargedSword?'剑心  +'+(has('edge')?8:6):'回牙  '+skills.tooth.life.toFixed(1)+' s'
    const top=sword.boost?159:111
    rect(34,top,173,33,'#161836f0',10)
    label(effect,121,top+16,18,skills.anger?'#ff856e':skills.field?'#daaaff':gold)
  }

  bossHUD()
  if(confused>0){
    rect(462,124,356,43,'#38175ce8',11,'#d9abff',2)
    label('致幻！左右倒置 '+(Math.ceil(confused*10-1e-9)/10).toFixed(1)+'s',640,143,22,'#f0cdff')
    rect(477,158,326*confused/5,4,'#dfa5ff',2)
  }
}
function touchButton([key,x,y,w,,name,color]){
  const prompt=key==='book'&&(started||!preview)?comboPrompt():null
  const bookReady=key==='book'&&!started&&preview
  const pick=key==='jab'?pickupFeedback():null
  const wait=key==='field'?skills.field||sword.boost:key==='step'&&skills.steps?0:p.cd[key]
  const second=key==='field'&&run.hero==='lengmian-junman'&&skills.field&&!skills.fieldSpent
  const off=key==='book'?!bookReady&&!prompt:key==='tooth'?!Hex.canTooth(p,skills.tooth):key==='step'?!skills.steps:!second&&(wait>0||key==='field'&&(p.energy<100||skills.move?.type==='dragon'))
  const caption=pick?'拾取':prompt?prompt[1].slice(2):bookReady?'海克斯':key==='field'?skills.fieldCharge?'蓄拳':second?'爆拳':p.energy+'%':off&&wait?wait.toFixed(1):''
  Disc.button(ctx,key==='book'&&!bookReady?'lasso':key,{color,off,on:held(prompt?.[0]||key),caption,progress:pick&&!pick.instant?pick.progress:prompt?prompt[2]:null,blade:knight})
}
function controls(){
  if(touch){
    rect(0,575,W,145,gradient(575,145,[[0,'#0b092000'],[1,'#100822ef']]))
    Disc.disc(ctx,held)
    for(const pad of pads)touchButton(pad)
  }else desktopButtons()
  const tip=!started?'按 A / D 或点方向键开打　·　按住 J 连击　·　P 暂停查看招式':
    !foes.length&&orbs.length?'场上仍有海克斯法球':!boss&&burrows.length&&!foes.length?'靠近地面菌帽 '+(burrows[0].x<me.x?'←':'→')+' 触发隐藏菌群':boss?'停止攻击可恢复善良；良知锁链须跳跃躲开。':waves[wave].tip
  ctx.font='900 19px "Microsoft YaHei", system-ui'
  const hint=knight&&preview&&!started?(touch?'点海克斯试装  ':'H 海克斯试装  ')+selectedCards.size+
    (touch?'/2　·　方向键开战　·　暂停查看连招':'/2　·　方向键开战　·　P 查看连招'):tip
  const width=ctx.measureText(hint).width+62
  rect(631-width/2,536,width,38,'#0c1025ee',18,'#52435d',2)
  label(hint,631,555,19,started?cream:gold)
}
function desktopButtons(){
  // Same dimensions, baseline, shape, palette and key cap as level 1.
  // Book/F is the existing blade-deck or contextual combo input, not a
  // replacement key; its actionable prompt and progress remain visible.
  const edge='#18132b',white='#fff9e8',yellow='#ffe047'
  rect(0,575,W,145,gradient(575,145,[[0,'#0b092000'],[1,'#100822ef']]))
  for(const [key,x,cy,w,binding,name,color] of pads){
    const prompt=key==='book'&&(started||!preview)?comboPrompt():null
    const bookReady=key==='book'&&!started&&preview
    const disabled=key==='book'?!bookReady&&!prompt:key==='tooth'?!Hex.canTooth(p,skills.tooth):
      key==='field'?!(run.hero==='lengmian-junman'&&skills.field&&!skills.fieldSpent)&&(p.energy<100||!!skills.field||!!sword.boost||skills.move?.type==='dragon'):
      key==='step'?!skills.steps:p.cd[key]>0
    const wait=key==='field'?skills.field||sword.boost:p.cd[key]
    const pick=key==='jab'?pickupFeedback():null
    const show=pick?'拾取':prompt?prompt[1].slice(2):bookReady?'海克斯':
      key==='field'?(knight?slash.name:skills.fieldCharge?'蓄拳':run.hero==='lengmian-junman'&&skills.field&&!skills.fieldSpent?'爆拳':p.energy===100?'力场就绪':'力场 '+p.energy+'%'):
      disabled&&wait?wait.toFixed(1):name
    const desc=key==='field'&&!skills.fieldCharge&&disabled&&wait?(skills.field||sword.boost).toFixed(1):show
    const on=held(prompt?.[0]||key),left=-w/2+3
    ctx.save();ctx.translate(x,cy+(on?4:0))
    const ribbon=(l,y,width,height,fill)=>path([l+10,y,l+width,y,l+width-10,y+height,l,y+height],fill,edge,4)
    const drawText=(val,y,size,fill,maxWidth=900)=>{
      ctx.font='1000 '+size+'px "Heiti SC","STHeiti","PingFang SC","Microsoft YaHei",system-ui,sans-serif'
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fill
      ctx.fillText(val,0,y,maxWidth)
      ctx.strokeStyle=fill;ctx.lineWidth=size*.021;ctx.strokeText(val,0,y,maxWidth)
    }
    ribbon(left,-29,w-7,70,edge)
    ribbon(left,-36,w-7,70,disabled?'#5b536c':color)
    const progress=pick&&!pick.instant?pick.progress:prompt?prompt[2]:null
    drawText(desc,progress!==null?-2:8,pick?22:21,disabled&&!pick?white:edge,w-26)
    if(progress!==null){rect(-w/2+20,13,w-40,10,edge);rect(-w/2+23,15,(w-46)*progress,6,yellow)}
    ribbon(-26,-46,52,26,edge)
    drawText(bookReady?'H':prompt?prompt[1].split(' ')[0]:binding,-33,16,white)
    if(key==='step')for(let i=0;i<2;i++)oval(28+i*13,-25,5,5,i<skills.steps?'#63ffcb':'#5b536c',edge,2)
    ctx.restore()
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
      ['U / I',run.hero==='lengmian-junman'?'上勾拳后按 I 直接下砸，不用蓄力':'冲拳命中后在空中按 I 接飞踢'],
      ['I → U',run.hero==='lengmian-junman'?'独立长按 I 满蓄击飞；蓄力按 U 冲击波':'按住 I 蓄力，松手出招，蓄力时按 U 震开敌群'],
      ['K',run.hero==='lengmian-junman'?'满能K攻移速+50%；再长按K吸怪，松手/满蓄爆拳':'能量满时开启 '+fieldDuration+' 秒力场，减速敌人'],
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
    const won=boss?.hp===0,last=wave===waves.length-1
    label(won?'菌街  ·  审判结束！':last?'菌街  ·  首领来临！':'第 '+(wave+1)+' 波清场',640,238,36,gold)
    label(won?'击倒 '+level.kills+'  /  '+totalFoes:last?'十只小怪已清空':'准备下一波',640,285,21)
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
    // Pickup progress only appears on the attack pad; the orb retains a faint ring.
    if(orbNear(orb)&&me.z<125)oval(x,y,54,54,'',cream+'66',4)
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
      const big=item.kind==='big',col=big||item.kind==='speed'?gold:red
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
// Local taunt tell around the player, not a world tint or hitbox. All phase
// offsets use the same frozen simulation clock as walking and the other FX.
const tauntVisible=()=>cryActive()&&!ended&&p.hp>0
function drawTauntPlayer(front){
 if(!tauntVisible())return
 const x=me.x,y=floor-me.z,cy=y-75,dir=sign(boss.x-x)
 ctx.save()
 if(!front){
   const pulse=.65+.35*Math.sin(time*8)
   oval(x,floor+1,49+pulse*7,11+pulse*3,'#e97ebc25','#eb92d5',2.5)
   ctx.globalAlpha=.62
   ctx.beginPath();ctx.ellipse(x,cy,59,75,-dir*.10,0,TAU)
   ctx.strokeStyle='#e879c4';ctx.lineWidth=3;ctx.shadowBlur=9;ctx.shadowColor='#f9a5ed';ctx.stroke()
 }else{
   // Outside the character silhouette, leave the head/face legible.
   for(let i=0;i<7;i++){const a=time*4.8+i*TAU/7,xx=x+Math.cos(a)*64,yy=cy+Math.sin(a)*76
     oval(xx,yy,3.5,4.6,i%2?'#f1a4e8':'#ffc6e3','#ffe7f5',1)}
   for(let i=0;i<3;i++){const q=(time*2.8+i/3)%1,xx=x+dir*(45+q*36),yy=y-31-i*8
     ctx.globalAlpha=(1-q)*.8
     line(xx-dir*15,yy,xx,yy,'#f6a4e2',2.1)
     path([xx-dir*6,yy-4,xx,yy,xx-dir*6,yy+4],'','#ffcfed',1.6)}
   ctx.globalAlpha=1
   const high=y-180<195,tx=clamp(x+(high?-dir*83:0),62,W-62),ty=high?Math.max(196,cy+2):y-180
   rect(tx-45,ty-13,90,26,'#50264ff0',8,'#ffa9eb',2)
   label('被嘲讽',tx,ty,16,'#ffe2f5','center',2)
 }
 ctx.restore()
}
function drawEntryWarning(){
 if(entryWarning<=0||paused||rewardLocked()||ended||wave!==0||boss)return
 // Narrow upper-center banner keeps health, goodness, skill controls and
 // horizontal movement/ground telegraphs unobstructed.
 const elapsed=ENTRY_WARNING_DURATION-entryWarning
 const opacity=Math.min(1,elapsed/.22,entryWarning/.5)
 ctx.save();ctx.globalAlpha=opacity
 const cx=640,cy=164,w=548,h=78,l=cx-w/2,r=cx+w/2,t=cy-h/2,b=cy+h/2
 const fill=ctx.createLinearGradient(l,t,r,b)
 fill.addColorStop(0,'#25183aee');fill.addColorStop(.5,'#401d52f5');fill.addColorStop(1,'#25183aee')
 const outline=()=>{ctx.moveTo(l+18,t);ctx.lineTo(r-18,t);ctx.lineTo(r,cy);ctx.lineTo(r-18,b);ctx.lineTo(l+18,b);ctx.lineTo(l,cy);ctx.closePath()}
 ctx.beginPath();outline();ctx.fillStyle=fill;ctx.fill()
 glowStroke(outline,'#bd81ff',4,.86,'#ffe0a5')
 for(const side of [-1,1]){
   const x=cx+side*(w/2-25)
   path([x,cy-14,x+9,cy,x,cy+14,x-9,cy],'#f9c66c','#fff0c1',1.5)
 }
 label('一旦罪孽深重，后果不堪设想！',cx,cy-12,29,'#fff0a4','center',3)
 label('连续攻击消耗善良，适时停手恢复',cx,cy+20,17,'#f1d9ff')
 ctx.restore()
}
function render(){
  SceneMusic.sync(paused||ended||hexPaused||Training.paused()||!!deck.book,!!boss)
 ctx.lineJoin=ctx.lineCap='round'
 if(deck.book){drawBook();return}
 ctx.save()
 const kick=impactCam.left?impactCam.power*Math.pow(impactCam.left/impactCam.life,2):0
 if(!paused&&(shake||kick))ctx.translate(Math.sin(time*99)*shake+Math.sin(time*124)*kick,Math.cos(time*76)*shake*.5+Math.cos(time*101)*kick*.45)
 background()
 rect(0,0,W,115,gradient(0,115,[[0,'#070f38a8'],[1,'#12123300']]))
 rect(0,550,W,170,gradient(550,170,[[0,'#10142d00'],[1,'#060c20ed']]))
 if(skills.field&&run.hero!=='lengmian-junman')rect(0,0,W,550,'#2d146f40')
 if(film||boss&&['executePull','executeRaise','executeSlash','barrage'].includes(boss.state))rect(0,115,W,433,'#170d302b')
 drawSoup();bossStageAura();drawBurrows()
 for(const e of foes)e===boss?bossWarning(e):warning(e)
 for(const h of hazards){
   const duration=h.type==='slam'?.25:.32,u=1-clamp(h.left/duration,0,1),col=h.type==='slam'?'#ffbd79':'#ffda77'
   oval(h.x,floor-2,h.r,13,'#ffdb763d',col,2.5);oval(h.x,floor-2,h.r*u,13*u,'',col,2)
 }
 for(const f of fx.filter(f=>f.kind==='fungus-exit'||f.kind==='foot-dust'||f.kind==='rush-start')){
   const ratio=f.t/f.life;ctx.save();ctx.globalAlpha=Math.min(1,ratio*2.6);fungusFx(f,ratio,1-ratio);ctx.restore()
 }
 for(const e of foes.filter(e=>e.hp>0||e===boss).sort((a,b)=>a.x-b.x))e===boss?bossBody(e):mushroom(e)
 drawHexOrbs();drawPickups()
 oval(me.x,floor+3,36,9,'#10251e99')
 if(skills.anger){const x=skills.anger.x,y=floor-skills.anger.z-skills.anger.h-56+Math.sin(time*8)*4;path([x-15,y,x+15,y,x,y+16],red,cream,3)}
 drawTauntPlayer(false)
 if(boss?.state==='executeSlash'){
   const fade=clamp(boss.left/.46,0,1);ctx.save();ctx.globalAlpha=fade;drawPlayerPose();ctx.restore()
   for(let i=0;i<16;i++){const u=1-boss.left/boss.duration;rect(me.x+Math.sin(i*13)*60*u-4,floor-20-i%6*20-Math.cos(i)*28*u,5+2*(i%3),5+2*(i%3),'#efd9b5')}
 }else drawPlayerPose()
 drawTauntPlayer(true)
 if(mercy.poisoned||mercy.weapon>0){for(let i=0;i<6;i++){const a=time*4+i*TAU/6;oval(me.x+Math.cos(a)*40,floor-me.z-70+Math.sin(a)*50,3.8,3.8,'#bce373')}}
 bossWorldFX()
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
   if(f.kind==='junman-crack'||f.kind==='junman-foot')JunmanImpact.drawCrack(ctx,f.x,f.y,u,f.kind==='junman-crack')
   else if(f.kind==='signature')Hex.drawSignature(ctx,f.signature,u,f.x,f.y,f.power)
   else if(f.kind==='stab'||f.kind==='circle')bladeEffect(f,ratio)
   else if(f.kind==='text')label(f.text,f.x,f.y-u*45,22,f.color,'center',5)
   else if(f.kind==='spark')oval(f.x+(f.vx||0)*u*.4,f.y+(f.vy||0)*u*.4,4*ratio+1,4*ratio+1,f.color)
   else if(f.kind==='ring')oval(f.x,f.y,(f.radius||65)*(.3+u),18+u*5,'',f.color,4)
   else if(bossFxKind(f.kind))bossFlashFX(f,ratio,u)
   else if(!['fungus-exit','foot-dust','rush-start'].includes(f.kind))fungusFx(f,ratio,u)
   ctx.restore()
 }
 ctx.restore();bossFilm();hud();controls();drawEntryWarning();if(!paused&&!ended&&!film)Hex.drawExitGuide(ctx,orbs,me.x,0,o=>floor-o.z,time);overlay()
}
// A presentation-only entrance cue: starts on the normal go event, including
// before the first key press. It does not influence simulation or input.
const ENTRY_WARNING_DURATION=3
let entryWarning=0
let running=false
function frame(now){const dt=clamp((now-last)/1000,0,.075);last=now
 if(!paused&&!rewardLocked()&&!deck.book)entryWarning=Math.max(0,entryWarning-dt)
 const n=Math.max(1,Math.ceil(dt*120));for(let i=0;i<n&&!ended;i++)update(dt/n);if(ended||shouldRenderFrame(now))render();if(!ended)requestAnimationFrame(frame)}
function runGame(){if(running)return;running=playable=true;entryWarning=ENTRY_WARNING_DURATION;last=performance.now();requestAnimationFrame(frame)}
// Debug-only introspection, no formal-save mutation. The local test uses actual controls.
if(preview)Object.defineProperty(window,'mushroomDebug',{value:Object.freeze({snapshot:()=>({wave,totalKills:totalFoes,burrows:burrows.map(g=>({x:g.x,triggered:g.triggered,age:g.age,members:g.members.map(m=>({...m}))})),started,paused,ended,confused,x:me.x,z:me.z,hp:p.hp,kills:level.kills,hexPaused,trainingPaused:!!training?.paused(),skill:p.skill,mercy:{...mercy},attack:p.attack,energy:p.energy,pool,puddles:puddles.map(z=>({...z})),movementScale:movementScale(),film,immune:me.immune,maxHP:p.maxHp,dir:me.dir,cd:{...p.cd},move:skills.move?.type,boss:boss&&{hp:boss.hp,max:boss.max,bar:boss.bar,state:boss.state,attack:boss.attack,left:boss.left,duration:boss.duration,dir:boss.dir,x:boss.x,z:boss.z,h:boss.h,chainX:boss.chainX,target:boss.target,chainCount:boss.chainCount,chainDodges:boss.chainDodges,chainHits:boss.chainHits,guardHits:boss.guardHits,lastGuardDamage:boss.lastGuardDamage,stun:boss.stun,venom:boss.venom,barrageHits:boss.barrageHits,pose:bossPose(boss),sprite:(()=>{const f=bossSpriteSpec(boss);return {phase:f.phase,pose:f.pose,asset:f.asset,dir:f.dir,flipX:f.flipX,frame:{...f.frame}}})()},orbs:orbs.map(o=>({x:o.x,hold:o.hold||0})),foes:foes.map(e=>({id:e.id,kind:e.kind,hp:e.hp,x:e.x,state:e.state,attack:e.attack,left:e.left,duration:e.duration,gait:e.gait||0,z:e.z,travelling:!!e.travelling,pose:e===boss?bossPose(e):monsterPose(e)})),fx:fx.map(f=>f.kind),vfx:{active:fx.filter(f=>bossFxKind(f.kind)).length,kick:impactCam.left,pose:boss&&bossPose(boss)},hazards:hazards.map(h=>({type:h.type,left:h.left})),shots:shots.map(s=>({type:s.type,x:s.x,z:s.z}))})})})
addEventListener('message',e=>{if(e.source===parent&&e.data?.type==='go'&&artNames.every(name=>art[name]))runGame()})
rect(0,0,W,H,'#15352a');label('菌街  ·  美术资源加载中',640,360,30,gold)
loadArt().then(()=>{
 spawn(0);ready=true;render()
 if(parent===window)runGame();else parent.postMessage({type:'ready'},'*')
}).catch(()=>{rect(0,0,W,H,'#15352a');label('菌街美术加载失败，请重试',640,360,28,cream);if(parent!==window)parent.postMessage({type:'error'},'*')})

function drawPlayerPose(){
  if(Disc.kneel(ctx,me,held,!me.z&&me.vz<=0,floor-me.z,time,skills.move,held('jab')&&pickupFeedback())){
    if(skills.field&&run.hero==='lengmian-junman')JunmanImpact.drawFieldAura(ctx,me.x,floor,time,!skills.fieldSpent)
    return
  }
  Disc.pose(ctx,held,me.x,floor-me.z,!me.z,drawHero)
}
