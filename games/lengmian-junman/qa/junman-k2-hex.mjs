import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright-core'
import {buildEntry} from '../levels/upside-down-street/build.mjs'
import {catalog,launcher,wrap} from '../platform/levels.mjs'
import {screenshotDir} from '../platform/output.mjs'
const entry=buildEntry(),levels=[wrap(entry.meta,entry.offline),...catalog().filter(x=>x.published)]
const dir=screenshotDir+'/junman-k2-hex';mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const fixture=({arena,id})=>{
 const assert=(ok,msg)=>{if(!ok)throw Error(id+' '+msg)}
 const dt=1/120,tick=()=>arena?update(dt):step(dt),advance=n=>{for(let i=0;i<n;i++)tick()}
 const actor=()=>arena?me:hero,state=()=>arena?p:hero,actionNow=()=>arena?skills.move:hero.act
 const rem=()=>arena?skills.field:field,pressKey=k=>arena?press('qa-'+k,k):activate(k),releaseKey=k=>arena?release('qa-'+k):release(k)
 let e
 const prep=(ids=[],kept=false)=>{
  Hex.attach({...Hex.begin(),[kept?'kept':'active']:ids},'lengmian-junman')
  if(arena){
   resetInputs();skills.interrupt();skills.move=skills.charge=null;skills.field=0;skills.chain=0;started=true;boss=null;between=0;hexPaused=false;hazards=[];shots=[]
   if(id==='next-stop'){oilIn=999;pool=null;pickups=[];hexOrbs=[];effects=[];stop=0}
   else{burrows=[];puddles=[];orbs=[];food=[];confused=0;resetMercy();fx=[]}
   Object.assign(me,{x:300,z:0,vz:0,dx:0,dir:1,stun:0,immune:0,jumps:0})
   e=id==='next-stop'?createFoe('chicken',415,0):createFoe('belly',415,0)
   Object.assign(e,{hp:1000,max:1000,cd:99,speed:0,spawnGuard:0});foes=[e]
   Object.assign(p.cd,{kick:0,punch:0,step:0})
  }else{
   if(id==='carrot-rescue')startCarrot();else reset()
   started=true;freeze=0;field=0;hero.fieldBurstUsed=false;hero.chain=0;hero.combo=0
   e=enemies[0]
   Object.assign(e,{hp:1000,max:1000,spawn:0,delay:99,prep:0,swing:0,stun:0,x:415,y:hero.y,floor:hero.y,push:0,vy:0,speed:0});enemies=[e];shots=[]
   Object.assign(hero,{x:300,dir:1,ground:true,vy:0,inv:0,stun:0})
  }
  Object.assign(state(),{energy:100,hp:40,shield:0})
 }
 const add=()=>{
  let t=arena?(id==='next-stop'?createFoe('chicken',500,0):createFoe('belly',500,0)):{...e}
  Object.assign(t,{x:500,hp:1000,max:1000,speed:0,spawn:0,spawnGuard:0,cd:99,delay:99})
  ;(arena?foes:enemies).push(t);return t
 }
 const hit=(a,target)=>arena?hitTarget(target,a):null
 function k2(ids=[],hold='full',late=false,multi=false,kept=false){
  prep(ids,kept)
  const more=multi?add():null
  pressKey('field');releaseKey('field')
  if(late){for(let n=0;rem()>.025&&n<1200;n++)tick();assert(rem()>0&&rem()<=.025,'late field positive')}
  pressKey('field')
  let n=0,limit=hold==='full'?150:hold==='half'?66:hold==='near'?131:0
  for(;n<limit&&!actionNow()?.junmanFieldBurst;n++)tick()
  releaseKey('field')
  const a=actionNow()
  assert(a?.junmanFieldBurst,'K2 input produces burst')
  assert(!a.full,'K2 never sets old generic full')
  state().cd.step=2
  const startEnergy=state().energy,step0=state().cd.step
  let elapsed=0
  for(;elapsed<40&&!e.junmanFieldFlight;elapsed++)tick()
  assert(e.junmanFieldFlight,'K2 real contact')
  const r={n,hitFrames:elapsed,full:!!a.fieldFull,damage:1000-e.hp,shield:state().shield,hp:state().hp,energy:state().energy,startEnergy,step:state().cd.step,step0,stun:a.fieldStun,remaining:rem(),other:more?1000-more.hp:null}
  return r
 }
 function oldI(ids,blast=false){
  prep(ids);e.x=actor().x+450
  pressKey('kick');advance(135);e.x=actor().x+65
  if(blast){pressKey('punch');releaseKey('punch');releaseKey('kick')}else releaseKey('kick')
  const a=actionNow();assert(a?.junmanImpact===(blast?'blast':'kick'),'old charge type preserved')
  if(arena)hitTarget(e,a);else strike(a)
  return {damage:1000-e.hp,shield:state().shield,energy:state().energy}
 }
 // The actual scene function is named hit; use it directly, not a mock.
 function hitTarget(e,a){return window.__k2HexHit(e,a)}
 const out={}
 out.base=k2();out.guard=k2(['cold-chargeguard'],'full',false,true);out.guardHalf=k2(['cold-chargeguard'],'half');out.guardTap=k2(['cold-chargeguard'],'tap');out.guardNear=k2(['cold-chargeguard'],'near')
 assert(out.base.full&&out.guard.full&&out.guard.damage===100&&out.guard.other===100&&out.guard.shield===7,'true full K2 shield once across two actual contacts')
 for(const r of [out.guardHalf,out.guardTap,out.guardNear])assert(!r.full&&r.shield===0,'partial K2 not full even if damage rounds to 100')
 out.guardLate=k2(['cold-chargeguard'],'full',true);assert(out.guardLate.shield===7&&out.guardLate.energy===0&&out.guardLate.remaining===0,'paid late full accepted without base energy')
 out.pulse=k2(['cold-pulseheal'],'full',false,false,true);out.pulseHalf=k2(['cold-pulseheal'],'half',false,false,true)
 assert(out.pulse.hp===44&&out.pulseHalf.hp===40,'retired kept pulseheal true full only')
 out.fast=k2(['cold-chargefast'],'full',false,false,true);out.chargef=k2(['cold-chargef'])
 assert(out.fast.n>=105&&out.fast.n<=107&&out.fast.damage===100&&out.fast.stun===1.5,'legacy generic charge speed 1.25x reaches full safely')
 assert(out.fast.step<=2-.39&&out.chargef.n===out.base.n,'legacy full cooldown cut; active I-only chargef cannot accelerate K2')
 out.ground=k2(['cold-groundguard'],'full',false,false,true);out.ground.hurt=Hex.hurt(state(),100,{kind:'melee'}).damage
 out.groundHalf=k2(['cold-groundguard'],'half',false,false,true);out.groundHalf.hurt=Hex.hurt(state(),100,{kind:'melee'}).damage
 assert(out.ground.hurt===65&&out.groundHalf.hurt===100,'retired groundguard recent real full K2 only')
 out.chain=k2(['cold-chainfull'],'full',false,false,true);state().cd.kick=2;Hex.hit(state(),{type:'step',target:{hp:100,max:100}});out.chain.kick=state().cd.kick
 out.chainHalf=k2(['cold-chainfull'],'half',false,false,true);state().cd.kick=2;Hex.hit(state(),{type:'step',target:{hp:100,max:100}});out.chainHalf.kick=state().cd.kick
 assert(Math.abs(out.chain.kick-1.4)<1e-8&&out.chainHalf.kick===2,'retired chainfull next O rule after real full K2')
 out.fieldburst=k2(['cold-fieldburst'],'full',false,false,true);out.fieldburstHalf=k2(['cold-fieldburst'],'half',false,false,true);out.fieldburstLate=k2(['cold-fieldburst'],'full',true,false,true)
 assert(out.fieldburst.damage===120&&out.fieldburstHalf.damage===85&&out.fieldburstLate.damage===100,'retired fieldburst true full only while field active')
 out.xuneng=k2(['xuneng'],'full',true);out.fullkick=k2(['cold-fullkick'],'full',true);out.fullblast=k2(['cold-fullblast'])
 assert(out.xuneng.energy===5&&out.fullkick.energy===0&&out.fullblast.damage===100,'legitimate xuneng preserved; explicit I/I+U cards excluded')
 out.oldI=oldI([]);out.oldGuard=oldI(['cold-chargeguard']);out.oldBlast=oldI([],true);out.oldBlastCard=oldI(['cold-fullblast'],true)
 assert(out.oldGuard.shield===7&&out.oldGuard.damage===out.oldI.damage,'ordinary I full retains shield')
 assert(out.oldBlastCard.damage===Math.round(out.oldBlast.damage*1.35),'old I→U specific +35% remains')
 return {id,out}
}
const results=[]
try{
 for(const level of levels){
  const arena=['next-stop','mushroom-street'].includes(level.id),file=resolve(dir,level.id+'.html')
  const raw=JSON.parse(level.bundle.slice(level.bundle.indexOf(',')+1,-1)),marker=arena?'function update(dt){':'function step(dt){'
  assert(raw.includes(marker))
  const code=raw.replace(marker,()=> (arena?'window.__k2HexHit=(e,a)=>hit(e,a);\n':'')+'window.k2HexQA=('+fixture.toString()+');\n'+marker)
  writeFileSync(file,launcher([wrap(level,code)],true,true))
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await page.goto(pathToFileURL(file).href);await page.getByText('冷面俊男',{exact:true}).click()
  await page.frameLocator('iframe').locator('canvas').waitFor();await page.locator('.loading').waitFor({state:'detached'})
  const f=page.frames()[1];await f.waitForFunction(()=>typeof window.k2HexQA==='function',null,{polling:30})
  const result=await f.evaluate(args=>window.k2HexQA(args),{id:level.id,arena})
  assert.deepEqual(errors,[],level.id);results.push(result);console.log(JSON.stringify(result));await page.close()
 }
}finally{writeFileSync(dir+'/report.json',JSON.stringify(results,null,2));await browser.close()}
