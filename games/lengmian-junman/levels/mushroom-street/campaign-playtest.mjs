// Temporary five-stage launcher using the exact shared current source.
// Test hooks only drive the same input controller and fixed simulation steps;
// no HP/position/kills/energy/skill mutation or artificial settlement.
import {chromium} from 'playwright-core'
import {catalog,launcher,wrap} from '../../platform/levels.mjs'
import {buildEntry} from '../upside-down-street/build.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const evidence=process.env.EVIDENCE_DIR||'/tmp/junman-five-campaign'
mkdirSync(evidence,{recursive:true})
const {meta,offline}=buildEntry(),all=catalog()
const levels=[wrap(meta,offline),...all.filter(l=>l.published)]
assert.deepEqual(levels.map(l=>l.id),['upside-down-street','carrot-rescue','next-stop','gold-coast','mushroom-street'])
assert.equal(levels.at(-1).published,true)
const sideHook=(name)=>`
const caHold=(...keys)=>{
 for(const k of [...held])if(!keys.includes(k)){held.delete(k);release(k)}
 for(const k of keys)if(!held.has(k)){held.add(k);press(k)}
}
const caTap=k=>{if(held.has(k)){held.delete(k);release(k)}held.add(k);press(k);held.delete(k);release(k)}
const caPath=${name==='upside-down-street'?'roads':name==='carrot-rescue'?'path':'roads'}
let caClock=0
const caTrace={damage:0,healing:0,growthHealing:0,cardOrOutside:0,by:{},phases:{},minHP:Infinity,lastHp:null,lastMax:null,lastPhase:null}
function caSample(hp,max,phase,outside=false){
 if(caTrace.lastHp!==null){const d=hp-caTrace.lastHp
   if(d<0){caTrace.damage-=d;caTrace.by[phase]=(caTrace.by[phase]||0)-d}
   else if(d>0){
    caTrace.healing+=d
    if(max>caTrace.lastMax)caTrace.growthHealing+=Math.min(d,max-caTrace.lastMax)
    if(outside)caTrace.cardOrOutside+=d
   }
 }
 caTrace.minHP=Math.min(caTrace.minHP,hp)
 if(phase!==caTrace.lastPhase){caTrace.phases[phase]=(caTrace.phases[phase]||0)+1;caTrace.lastPhase=phase}
 caTrace.lastHp=hp;caTrace.lastMax=max
}
const caPhase=()=>boss?'boss'+(boss.bar??(boss.rage?2:1))+':'+boss.phase:'wave'+stage
function caFeedPlan(){
 const dt=1/120, angles=[],powers=[]
 for(let n=-22;n<=22;n++)angles.push({n,v:Math.max(-1.35,Math.min(-.15,feed.aim+n*.08))})
 for(let n=-10;n<=10;n++)powers.push({n,v:Math.max(.28,Math.min(1,feed.power+n*.08))})
 let best=null
 for(const a of angles)for(const p of powers){
   const speed=420+380*p.v,vx=Math.cos(a.v)*speed
   let x=hero.x+36,y=hero.y-78,vy=Math.sin(a.v)*speed
   for(let i=1;i<241;i++){
     vy+=980*dt;x+=vx*dt;y+=vy*dt
     const t=clock+i*dt,hop=Math.max(0,Math.sin(t*2.7)),ax=path[2][1]-240+Math.sin(t*2.15)*88,ay=path[2][2]-hop*hop*46
     const hit=Math.min(40-Math.abs(x-ax),44-Math.abs(y-(ay-48)))
     const bowl=vy>0?Math.min(34-Math.abs(x-(ax-70)),y-(ay-28),(ay+8)-y):-1000
     const margin=Math.max(hit,bowl)
     if(margin>10&&(!best||margin>best.margin))best={a:a.n,p:p.n,margin}
     if(y>ay+20||x>path[2][1]+40)break
   }
 }
 if(!best)return false
 for(let i=0;i<Math.abs(best.a);i++)caTap(best.a<0?'left':'right')
 for(let i=0;i<Math.abs(best.p);i++)caTap(best.p>0?'jump':'kick')
 caTap('attack');return true
}
function caSide(){
 ${name==='carrot-rescue'?`
 if(feed&&!feed.done){
   if(feed.phase!=='play'){caHold();return}
   if(feed.shots.length){caHold();return}
   if(hero.x<path[2][0]+414){caHold('right');return}
   caHold();caFeedPlan();return
 }`:''}
 if(boss){
  const dx=boss.x-hero.x,forward=dx>0?'right':'left'
  ${name==='upside-down-street'?`
  if(boss.phase==='fly'){
   const egg=boss.bombs.find(e=>abs(e.x-hero.x)<150)
   caHold(...(egg?[egg.x>cam+640?'left':'right']:[]));return
  }
  if(boss.phase==='aim'||boss.phase==='dive'){caHold(...(abs(hero.x-boss.tx)<200?[boss.tx>cam+640?'left':'right']:[]));return}
  ${process.env.TACTICAL_FIRST?`
  if(boss.phase==='peck'&&((boss.t>.30&&boss.t<.80)||(boss.t>.76&&boss.t<1.18))){caHold();if(hero.ground)caTap('jump');return}
  if(boss.phase==='sweep'){
    const arrivals=(boss.rage?[1,2.42]:[1]).map(t=>t+abs(dx)/818-boss.t)
    if(arrivals.some(t=>t>-.07&&t<.23)){caHold();if(hero.ground)caTap('jump');return}
  }
  if(boss.phase==='needles'){
    const nearest=needles().sort((a,b)=>abs(a-hero.x)-abs(b-hero.x))[0]
    if(abs(nearest-hero.x)<70){caHold(nearest>hero.x?'left':'right');return}caHold();return
  }
  if(boss.phase==='kick'&&boss.t>.43&&boss.t<1.2){caHold();if(hero.ground)caTap('jump');return}
  `:''}
  if(boss.phase==='charge'&&boss.t>.68&&hero.ground){caHold('jump');return}
  if(boss.phase==='beam'||!hero.ground){caHold();return}
  `:''}
  ${name==='carrot-rescue'?`if(boss.phase==='leap'&&boss.t>.1&&hero.ground){caHold('jump');return}if(rabbitAir()){caHold();return}`:''}
  ${name==='gold-coast'?`
  if(boss.rain){const safe=cam+column*(boss.rain.gap+1)-hero.x;caHold(...(safe>19?['right']:safe< -19?['left']:[]));return}
  if(boss.phase==='sweep'&&boss.t>.29&&boss.t<.72&&abs(dx)<230){caHold();if(hero.ground)caTap('jump');return}
  if(boss.phase==='doubleTap'&&boss.t>.25&&boss.t<.72&&abs(dx)<205){caHold(dx>0?'left':'right');if(hero.ground)caTap('jump');return}
  const land=boss.phase==='smash'?1.28:boss.phase==='sprint'?.73:0
  if(land&&hero.ground&&(land-boss.t)/(field&&run.hero!=='lengmian-junman'?.2:1)<.24&&(land-boss.t)>0){caHold('jump');return}
  `:''}
  if(${name==='carrot-rescue'?'rabbitAir()':'airborne()'}){caHold();return}
  if(abs(dx)>${name==='carrot-rescue'?190:152}${name==='carrot-rescue'?'':'||dx*hero.dir<0'}){caHold(forward);return}
  caHold(forward,'attack')
  ${name==='gold-coast'?`if(!hero.act&&!hero.charge&&hero.cd.punch<=0)caTap('punch')`:''}
  ${name==='carrot-rescue'?`if(!hero.act&&!hero.charge&&hero.cd.punch<=0)caTap('punch')`:''}
  if(hero.energy>=100${name==='gold-coast'?"&&(boss.bar!==2||boss.phase==='dive')":''})caTap('field')
  return
 }
 const orb=hexOrbs.filter(o=>!o.used).sort((a,b)=>abs(a.x-hero.x)-abs(b.x-hero.x))[0]
 const nearest=enemies.filter(e=>e.hp>0).sort((a,b)=>abs(a.x-hero.x)-abs(b.x-hero.x))[0]
 ${name==='gold-coast'?`
 const target=nearest?.x??orb?.x??roads[stage][1]+256,panel=panels[stage]
 if(panel){
   const right=target>=panel.end&&hero.x>=panel.x-90&&hero.x<panel.end
   const left=target<panel.x&&hero.x<panel.end+90&&hero.x>=panel.x
   if(right||left){caHold(right?'right':'left');if(hero.ground||hero.y>roads[stage][2]&&hero.jumps<2)caTap('jump');return}
 }
 const trap=traps.find(t=>t.t>0&&abs(t.x-hero.x)<75)
 if(trap&&trap.kind==='spike'&&trap.t>.29&&trap.t<1.5&&hero.ground){caTap('jump')}
 if(trap&&trap.kind==='drop'&&trap.t>.42&&trap.t<1.12){caHold(trap.x>hero.x?'left':'right');return}
 `:''}
 if(!nearest&&orb){
  const dx=orb.x-hero.x,dy=orb.y-hero.y+66
  // Ground pickup cannot occur from an elevated platform over the orb.
  // Walk off the nearer platform edge before approaching its x again.
  if(dy>92){
    const ledge=floors.find(([x,y,w])=>abs(y-hero.y)<1&&hero.x>=x-6&&hero.x<=x+w+6)
    if(ledge){caHold(hero.x-ledge[0]<ledge[0]+ledge[2]-hero.x?'left':'right');return}
    if(!hero.ground){caHold();return}
  }
  if(abs(dx)>35){caHold(dx>0?'right':'left');return}
  if(dy< -86&&hero.ground){caHold('jump');return}
  if(!hero.ground||hero.act||hero.charge){caHold();return}
  caHold('attack');return
 }
 ${name==='carrot-rescue'?`
 const drop=drops.filter(d=>!d.used).sort((a,b)=>abs(a.x-hero.x)-abs(b.x-hero.x))[0]
 if(!nearest&&drop){const d=drop.x-hero.x,high=drop.y-hero.y+40 < -65;if(abs(d)>35){caHold(d>0?'right':'left');return}if(high){caHold(...(hero.ground?['jump']:[]));return}}
 `:''}
 if(!nearest){
  const edge=caPath[stage][1]
  if(stage<${name==='carrot-rescue'?2:3}&&hero.x>edge-91&&hero.ground&&hero.x<edge+10&&!hero.act)caHold('right','jump')
  else caHold('right')
  return
 }
 const d=nearest.x-hero.x,toward=d>0?'right':'left',higher=nearest.y<hero.y-120,below=nearest.y>hero.y+120
 if(hero.energy>=100&&abs(d)<200){caTap('field');return}
 if(abs(d)>99)caHold(toward)
 else if(higher&&hero.ground)caHold('jump')
 else if(!below&&(hero.dir===sign(d)||abs(d)<26))caHold('attack')
 else caHold(toward)
}
window.campaignQA={go(){
 caSample(hero.hp,hero.maxHp,caPhase(),true)
 for(let j=0;j<1200&&mode==='play'&&!hexPaused&&!Training.paused();j++){
   caSide();for(let k=0;k<6;k++){step(1/120);caClock+=1/120;caSample(hero.hp,hero.maxHp,caPhase())}
 }
 frame()
 return this.snap()
},snap(){return {trace:caTrace,stage:run.stage,sub:stage,hp:hero.hp,maxHP:hero.maxHp,kills,mode,clock:caClock,boss:boss&&[boss.phase,boss.hp,boss.x,boss.t],dir:hero.dir,hexPaused,training:Training.paused(),x:hero.x,foes:enemies.length,orbs:hexOrbs.map(o=>({x:o.x,y:o.y,floor:o.floor,hold:o.hold})),ground:hero.ground,vy:hero.vy,y:hero.y,${name==='gold-coast'?"bossEscaped,panels:panels.map(p=>({x:p.x,end:p.end,gone:p.gone})),traps:traps.map(t=>({kind:t.kind,x:t.x,t:t.t,hit:t.hit})),":''}act:hero.act&&hero.act.type,pickup:!!pickupOrb(),held:[...held],feed:${name==='carrot-rescue'?"feed&&[feed.full,feed.time,feed.phase,carrots,feed.shots.length]":'null'}}},
revive(){activate('mini')}}
`
const realHook=(mushroom)=>`
const caHeld=(...keys)=>{
 for(const [id,k] of [...inputs])if(!keys.includes(k))release(id)
 for(const k of keys)if(!held(k))press('campaign-'+k,k)
}
const caTap=k=>{if(held(k))release('campaign-'+k);press('campaign-'+k,k);release('campaign-'+k)}
let caClock=0,resting=false,turn=0
const caTrace={damage:0,healing:0,growthHealing:0,cardOrOutside:0,by:{},phases:{},minHP:Infinity,lastHp:null,lastMax:null,lastPhase:null}
function caSample(hp,max,phase,outside=false){
 if(caTrace.lastHp!==null){const d=hp-caTrace.lastHp
   if(d<0){caTrace.damage-=d;caTrace.by[phase]=(caTrace.by[phase]||0)-d}
   else if(d>0){
    caTrace.healing+=d
    if(max>caTrace.lastMax)caTrace.growthHealing+=Math.min(d,max-caTrace.lastMax)
    if(outside)caTrace.cardOrOutside+=d
   }
 }
 caTrace.minHP=Math.min(caTrace.minHP,hp)
 if(phase!==caTrace.lastPhase){caTrace.phases[phase]=(caTrace.phases[phase]||0)+1;caTrace.lastPhase=phase}
 caTrace.lastHp=hp;caTrace.lastMax=max
}
const caPhase=()=>boss?'boss'+boss.bar+':'+boss.state:'wave'+wave
function caReal(){
 const es=alive(),nearest=es.sort((a,b)=>Math.abs(a.x-me.x)-Math.abs(b.x-me.x))[0],e=boss||nearest
 if(film${mushroom?'||bossLocked()':''}){caHeld();return}
 if(between){
  if(${mushroom?'true':'false'}||boss){caHeld();return}
  const orb=hexOrbs.filter(o=>!o.used).sort((a,b)=>Math.abs(a.x-me.x)-Math.abs(b.x-me.x))[0]
  if(!orb){caHeld();return}
  const d=orb.x-me.x
  if(Math.abs(d)>32){caHeld(d>0?'right':'left');return}
  caHeld('jab');return
 }
 ${mushroom?`if(mercy.poisoned||mercy.value<35)resting=true;if(mercy.value>=74&&!mercy.poisoned)resting=false`:''}
 const orb=${mushroom?'orbs':'hexOrbs'}.find(o=>!o.used)
 const target=e?.x??orb?.x${mushroom?"??burrows.filter(g=>!g.triggered).sort((a,b)=>Math.abs(a.x-me.x)-Math.abs(b.x-me.x))[0]?.x":''}
 if(target===undefined){caHeld();return}
 const d=target-me.x,dist=Math.abs(d),dir=d>0?1:-1
 const moveKey=s=>s${mushroom?'*(confused>0?-1:1)':''}>0?'right':'left'
 if(!e){
   if(orb&&dist<40){if(me.z||skills.move||skills.charge){caHeld();return}caHeld('jab');return}
   caHeld(moveKey(dir));return
 }
 ${mushroom?`
 const bossDanger=boss&&(boss.attack==='chain'&&['wind','chain'].includes(boss.state)||boss.state==='wind'&&boss.left<.22&&['slash','jump','thrust'].includes(boss.attack)||['leap','thrust'].includes(boss.state))
 const danger=es.some(t=>t.state==='rush'&&Math.abs(t.x-me.x)<200||t.state==='wind'&&t.left<.22&&Math.abs(t.x-me.x)<(t.attack==='slam'?225:145))||shots.some(o=>Math.abs(o.x-me.x)<110&&o.z<180)
 if((bossDanger||danger)&&me.z<15){caTap('jump')}
 if(resting||boss&&(boss.state==='cry'||boss.state==='block'||boss.state==='wind'&&['cry','block'].includes(boss.attack))){
  let away=-dir
  if(me.x<115&&away<0||me.x>1165&&away>0){away=-away;if(me.z<15)caTap('jump')}
  if(resting||dist<210)caHeld(moveKey(away));else caHeld()
  return
 }
 `: `
 const danger=e.left<.24&&['ladle','fist','sob','wind','slam','charge'].includes(e.state)&&dist<260
 if(danger&&me.z<25)caTap('jump')
 `}
 const keys=[]
 if(dist>105)keys.push(moveKey(dir))
 if(dist<180)keys.push('jab')
 caHeld(...keys)
 if(dist<200&&p.energy>=100&&!skills.field&&!sword.boost)caTap('field')
 if(dist<170&&!p.cd.punch&&turn%5===0)caTap('punch')
 if(knight&&dist<170&&!p.cd.kick&&turn%8===0)caTap('kick')
 if(knight&&skills.anger&&turn%4===0)caTap('lasso')
}
window.campaignQA={go(){
 caSample(p.hp,p.maxHp,caPhase(),true)
 for(let j=0;j<1200&&!ended&&!paused&&!hexPaused&&!Training.paused();j++){
  turn++;caReal()
  for(let k=0;k<6;k++){update(1/120);caClock+=1/120;caSample(p.hp,p.maxHp,caPhase())}
 }
 render();return this.snap()
},snap(){return {trace:caTrace,stage:level.run.stage,sub:wave,hp:p.hp,maxHP:p.maxHp,kills:level.kills,mode:ended?'ended':'play',clock:caClock,boss:boss&&[boss.bar,boss.state,boss.hp],hexPaused,training:Training.paused(),x:me.x,foes:foes.length,${mushroom?"mercy:{...mercy},orbs:orbs.length":"orbs:hexOrbs.map(o=>({x:o.x,hold:o.hold})),between"}}},
revive(){}}
`
// Reuse the reviewed #49 actual-input controller (only state getter + go); this
// controller navigates the new panels and elevated opponents without changing game state.
const goldCheck=readFileSync('levels/gold-coast/check.mjs','utf8')
const goldState=goldCheck.slice(goldCheck.indexOf('  get state(){'),goldCheck.indexOf('  advance(t){'))
const goldGo=goldCheck.slice(goldCheck.indexOf('  go(attack,stopAtBoss=false){'),goldCheck.indexOf('\n}\n`\nconst instrument='))
assert(goldState.includes('return {mode,stage')&&goldGo.includes('advance6()')&&!goldGo.includes('killPlayer'))
const goldHook=`
window.test={${goldState}${goldGo}}
window.campaignQA={go(){
 const wantEscape=${Boolean(process.env.GOLD_ESCAPE)}
 if(bossEscaped===undefined&&!(wantEscape&&boss?.phase==='dive'))test.go(!wantEscape)
 else if(mode==='play'&&!Training.paused()){
   for(let i=0;i<2400&&mode==='play'&&!Training.paused()&&!hexPaused;i++){
     step(1/120);test.trace.seconds+=1/120
   }
   frame()
 }
 return this.snap()
},snap(){
 const r=test.state,t=test.trace??{seconds:0,loss:0,gain:0,maxGain:0,outsideGain:0,minHP:hero.hp,by:{}}
 return {...r,sub:r.stage,stage:run.stage,maxHP:hero.maxHp,clock:t.seconds,
   trace:{damage:t.loss,healing:t.gain,growthHealing:t.maxGain,cardOrOutside:t.outsideGain,minHP:t.minHP,by:t.by},
   hexPaused:r.choosing,boss:boss&&[boss.phase,boss.hp,boss.x,boss.t],foes:enemies.length}
},revive(){activate('mini')}}
`
function instrument(item){
 const [id,page]=JSON.parse('['+item.bundle.slice('window.registerLevel('.length,-1)+']')
 const code=id==='gold-coast'?goldHook:id==='next-stop'||id==='mushroom-street'?realHook(id==='mushroom-street'):sideHook(id)
 let at=id==='upside-down-street'?page.lastIndexOf('</script>'):page.lastIndexOf('})()\n</script>')
 assert(at>0)
 return wrap(item,page.slice(0,at)+'\nwindow.requestAnimationFrame=()=>0;\n'+code+'\n'+page.slice(at))
}
const html=launcher(levels.map(instrument),true)
console.log('FOUR CAMPAIGN LOCAL SHA',createHash('sha256').update(html).digest('hex'))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const prior=process.env.RESUME_LOG&&readFileSync(process.env.RESUME_LOG,'utf8').split('\n')
const priorRewards=prior?prior.filter(l=>l.startsWith('AFTER REWARD ')):[]
const actualSave=priorRewards.length?JSON.parse(priorRewards.at(-1).replace(/^AFTER REWARD \d+ /,'')):null
const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce',...(actualSave?{storageState:{cookies:[],origins:[{origin:'http://fixture.junman.test',localStorage:[{name:'junman.v1:/continuous-adventure/',value:JSON.stringify(actualSave)}]}]}}:{})})
const page=await context.newPage(),errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)})
await page.addInitScript(seed=>{let x=seed;Math.random=()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296}},Number(process.env.SEED||20261229))
const URL='http://fixture.junman.test/continuous-adventure/'
await page.route(URL,r=>r.fulfill({contentType:'text/html',body:html}))
const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
let revives=actualSave?5-actualSave.revivesLeft:0,stages=prior?prior.filter(l=>l.startsWith('SETTLEMENT ')).map(l=>JSON.parse(l.replace(/^SETTLEMENT \d+ /,''))):[]
async function actualRevive(f){
 if(await f.evaluate(()=>typeof campaignQA!=='undefined'))await f.evaluate(()=>campaignQA.revive())
 const choice=page.getByRole('button',{name:/玩小游戏变强/})
 const start=page.frameLocator('iframe:visible').locator('#start')
 await Promise.race([choice.waitFor({timeout:7000}),start.waitFor({timeout:7000})])
 if(await choice.count())await choice.click()
 await start.waitFor()
 const mini=page.frames().find(k=>k!==page.mainFrame()&&k!==f)
 await mini.locator('#start').click()
 for(let layer=1;layer<=3;layer++){
   await mini.waitForFunction(n=>miniGame.debug.snapshot().layer===n,layer)
   const path=await mini.evaluate(()=>RollBlocks.solvePath(miniGame.debug.snapshot().level))
   for(const [i,dir] of path.entries()){
     await mini.locator('#dir-'+dir).click()
     if(i+1<path.length)await mini.waitForFunction(n=>miniGame.debug.snapshot().moves===n,i+1)
   }
   console.log('REAL MINIGAME',layer,path.length)
 }
 await page.getByRole('button',{name:/体魄/}).click()
 await f.waitForFunction(()=>campaignQA.snap().mode==='play',null,{polling:30})
 revives++;console.log('REAL REVIVE',revives,await f.evaluate(()=>campaignQA.snap()))
}
try{
 await page.goto(URL)
 let start=0
 if(process.env.START_GOLD){
   start=3
   // Synthetic prior three completed, obtained through the real host save UI.
   await page.evaluate(()=>{const r=Adventure.begin('lengmian-junman','gold-coast');Object.assign(r,{xp:340,hp:140,revivesLeft:4,completed:['upside-down-street','carrot-rescue','next-stop'],skillLevels:{jab:2,punch:2,kick:2,step:1,ultimate:1}});localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(r))})
   await page.reload();await page.getByRole('button',{name:'继续 · 黄金海岸俱乐部',exact:true}).click()
 }else if(actualSave){
   start=levels.findIndex(l=>l.id===actualSave.stage);assert(start>0)
   const {revision:loadedRevision,...restored}=await save(),{revision:originalRevision,...earned}=actualSave;assert.deepEqual(restored,earned);console.log('RESTORED REVISION',originalRevision,loadedRevision)
   console.log('RESUME EXACT EARNED CHECKPOINT',JSON.stringify(actualSave))
   await page.getByRole('button',{name:'继续 · '+levels[start].title,exact:true}).click()
 }else await page.getByText(process.env.HERO||'冷面俊男',{exact:true}).click()
 for(let idx=start;idx<Math.min(levels.length,Number(process.env.STOP_AFTER||levels.length));idx++){
   await page.locator('.loading').waitFor({state:'detached',timeout:20000})
   const f=page.frames()[1]
   await f.waitForFunction(()=>window.campaignQA,null,{polling:30})
   const entry=await save();assert.equal(entry.stage,levels[idx].id)
   console.log('ENTER',idx+1,JSON.stringify({xp:entry.xp,hp:entry.hp,revives:entry.revivesLeft,kept:entry.hex.kept,training:entry.skillLevels}))
   let lastSnapshot=null;const reviveBefore=revives
   for(let attempt=0;attempt<120;attempt++){
     if(await page.locator('.hex-reward').count())break
     if(await page.locator('.hex-layer:not(.skill-layer)').count()){
       const choices=page.locator('.hex-layer:not(.skill-layer):not(.hex-locking):not(.hex-closing) .hex-grid:not(.hex-swap) .hex-choice')
       await choices.first().waitFor()
       if(process.env.REROLL&&!globalThis.rerolled&&await page.locator('.hex-reroll').count()){
         const before=await save();await page.locator('.hex-reroll').click();await page.waitForFunction(old=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)).hex.dice===old-1,before.hex.dice);
         await choices.first().waitFor();const after=await save();assert.notDeepEqual(after.hex.pending.offer,before.hex.pending.offer);globalThis.rerolled=true;console.log('REAL REROLL',before.hex.dice,after.hex.dice,before.hex.pending.offer,after.hex.pending.offer)
       }
       const full=await f.evaluate(()=>Hex.activeCount()===Hex.MAX_ACTIVE)
       // Pick from real offered cards only; prefer healing/defensive cards.
       const texts=await choices.allTextContents()
       let index=texts.findIndex(t=>/以战护战|一口仙气|护盾|生命上限|回复.*生命|回血|生命 \+/.test(t))
       if(process.env.PREFER_BOND){const bond=texts.findIndex(t=>/羁绊/.test(t));if(bond>=0)index=bond}if(index<0)index=0
       const chosen=await choices.nth(index).getAttribute('data-hex-id')
       console.log('OFFER PICK',idx+1,JSON.stringify({choices:texts,pick:index,chosen}));await choices.nth(index).click()
       if(full){const swap=page.locator('.hex-layer:not(.hex-locking):not(.hex-closing) .hex-swap .hex-choice');await swap.first().waitFor();await swap.first().click()}
       await page.locator('.hex-layer').waitFor({state:'detached',timeout:10000})
       await f.waitForFunction(id=>!campaignQA.snap().hexPaused&&Hex.state().active.includes(id),chosen);console.log('PICK STATE',idx+1,JSON.stringify(await f.evaluate(()=>({state:Hex.state(),bonds:Hex.bondHexes?.()||[]}))))
       continue
     }
     let st
     try{st=await f.evaluate(()=>campaignQA.go())}catch(error){if(await page.locator('.hex-reward').count())break;throw error}
     lastSnapshot=st
     console.log('STEP',idx+1,JSON.stringify(st))
     if(st.training){await f.waitForFunction(()=>!campaignQA.snap().training,null,{polling:20});continue}
     if(st.hexPaused){await page.locator('.hex-layer').waitFor();continue}
     if(st.mode==='lost'||st.mode==='ended'){
       if(await page.locator('.hex-reward').count()||await page.locator('.hex-reward').waitFor({timeout:800}).then(()=>true,()=>false))break
       await actualRevive(f);continue
     }
     if(st.mode==='won'){await page.locator('.hex-reward').waitFor();break}
     await page.waitForTimeout(40)
   }
   await page.locator('.hex-reward').waitFor({timeout:10000})
   const pending=await save()
   assert.equal(pending.stage,levels[idx].id);assert(pending.pending)
   const gained=(pending.xp-entry.xp)/10
   assert(gained>0&&gained<=levels[idx].maxKills)
   if(idx===3){assert.equal(gained,pending.bossEscaped?.['gold-coast']?14:15);console.log('GOLD OUTCOME',pending.bossEscaped)}
   if(idx===4)assert.equal(gained,18)
   stages.push({name:levels[idx].title,kills:gained,xp:pending.xp,hp:pending.hp,revives:pending.revivesLeft,training:pending.skillLevels,gameSeconds:lastSnapshot?.clock,trace:lastSnapshot?.trace,maxHP:lastSnapshot?.maxHP,level:Math.floor(pending.xp/40)+1,deathRevives:revives-reviveBefore,kept:pending.hex.kept,active:pending.hex.active})
   console.log('SETTLEMENT',idx+1,JSON.stringify(stages.at(-1)))
   await page.screenshot({path:join(evidence,'stage-'+(idx+1)+'.png')})
   await page.locator('.hex-reward button').first().click();console.log('AFTER REWARD',idx+1,JSON.stringify(await save()))
 }
 if(process.env.STOP_AFTER){console.log('PARTIAL PLAYTEST PASS',JSON.stringify({stages,revives}));process.exitCode=0}else{
 await page.getByText('冒险完成',{exact:true}).waitFor()
 const final=await save()
 assert.deepEqual(final.completed,levels.map(l=>l.id));assert(final.done&&!final.pending)
 assert.deepEqual(errors,[])
 console.log(actualSave?'FULL FIVE WITH REAL CHECKPOINT RELOAD PASS':start?'FIXTURE THREE→GOLD→MUSHROOM PASS':'FULL FIVE PASS',JSON.stringify({stages,revives,final:{xp:final.xp,hp:final.hp,revives:final.revivesLeft,kept:final.hex.kept,training:final.skillLevels}}))
 }
}finally{await browser.close()}
