import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright-core'
import {buildEntry} from '../levels/upside-down-street/build.mjs'
import {catalog,launcher,wrap} from '../platform/levels.mjs'
import {screenshotDir} from '../platform/output.mjs'
const entry=buildEntry(),levels=[wrap(entry.meta,entry.offline),...catalog().filter(x=>x.published)]
const dir=screenshotDir+'/junman-impact';mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const fixture=({arena,id})=>{
   const check=(ok,msg)=>{if(!ok)throw Error(id+' '+msg)}
   check(art['junman-poses']?.naturalWidth===960&&art['junman-poses']?.naturalHeight===640,'new six-pose atlas decoded')
   const dt=1/120
   const visual={}
   let e
   function setup(){
    if(arena){
      resetInputs();skills.interrupt();skills.move=null;skills.charge=null
      started=true;boss=null;between=0;hexPaused=false;hazards=[]
      // This is a single-opponent mechanics fixture, not a random-hazard survival test.
      // Clear prior scenario hazards/pickups and stop new unrelated hazards/spawns.
      p.hp=p.maxHp
      if(id==='next-stop'){oilIn=999;pool=null;pickups=[];hexOrbs=[]}
      else{burrows=[];puddles=[];orbs=[];food=[];confused=0;resetMercy()}
      // Spawn existing authored enemy initializer; HP fixture makes the
      // first hit survivable so physics and hit dedup can be measured.
      e=id==='next-stop'?createFoe('chicken',430,0):createFoe('belly',430,0)
      e.hp=e.max=1000;e.cd=99;e.spawnGuard=0;foes=[e];shots=[]
      Object.assign(me,{x:300,z:0,vz:0,dx:0,dir:1,stun:0,immune:0,jumps:0})
      Object.assign(p.cd,{kick:0,punch:0})
      if(id==='next-stop')stop=0
    }else{
      if(id==='carrot-rescue')startCarrot();else reset();started=true;freeze=0
      e=enemies.find(x=>x.type===0)||enemies[0]
      Object.assign(e,{hp:1000,max:1000,spawn:0,delay:99,prep:0,swing:0,stun:0,x:420,y:hero.y,floor:hero.y,push:0,vy:0})
      enemies=[e];shots=[];Object.assign(hero,{x:300,dir:1,ground:true,vy:0,inv:0,stun:0})
    }
    return e
   }
   const actor=()=>arena?me:hero
   const act=()=>arena?skills.move:hero.act
   const tick=()=>arena?update(dt):step(dt)
   const draw=()=>arena?render():frame()
   const shot=name=>{draw();visual[name]=canvas.toDataURL('image/png')}
   const pressKey=k=>arena?press('qa-'+k,k):activate(k)
   const releaseKey=k=>arena?release('qa-'+k):release(k)
   const air=()=>arena?e.z:e.floor-e.y
   const vel=()=>arena?e.vz:-e.vy
   const contact=a=>arena?hit(e,a):strike(a)
   const advance=n=>{for(let i=0;i<n;i++)tick()}
   const land=()=>{let peak=air(),x=e.x;for(let i=0;i<160;i++){tick();peak=Math.max(peak,air());if(!e.junmanAir)break}return {peak,dx:e.x-x,ground:air(),marker:e.junmanAir}}
   // Authentic ground charge using input and 120Hz engine, then place a target
   // in authored reach for one hit fixture. Test physical direction and dedup.
   setup();pressKey('kick')
   for(let i=0;i<130;i++)tick()
   e.x=actor().x+65;releaseKey('kick')
   const kick=act();check(kick?.junmanImpact==='kick','actual full charge marker')
   contact(kick);const hp=e.hp;contact(kick)
   check(e.hp===hp&&e.junmanAir==='kick'&&vel()>500,'full kick valid hit, dedup and flight')
   const horizontal=land();check(horizontal.peak>65&&horizontal.dx>35&&horizontal.ground===0&&!horizontal.marker,'horizontal flight/landing')
   // U immediately starts; a tap I starts slam before keyup.
   setup();pressKey('punch')
   check(act()?.junmanImpact==='upper'&&(arena?p.cd.punch:hero.cd.punch)>0, 'U immediately starts attack + cooldown on keydown')
   check(!(arena?skills.charge:hero.charge),'U not charging while held')
   let uTime=0
   for(;uTime<50&&!e.junmanAir;uTime++)tick()
   check(e.junmanAir==='upper'&&vel()>500,'real U input uppercut')
   pressKey('kick');const direct=act();check(direct?.junmanImpact==='slam'&&direct.junmanTarget===e&&(arena?p.cd.kick:hero.cd.kick)>0,'I keydown immediately starts slam');releaseKey('kick');check(act()===direct,'keyup cannot replay slam')
   setup();pressKey('punch');releaseKey('punch');check(act()?.junmanImpact==='upper'&&(arena?p.cd.punch:hero.cd.punch)>0,'U tap starts immediately, release does not cancel');for(let i=0;i<50&&!e.junmanAir;i++)tick()
   check(e.junmanAir==='upper','uppercut physical peak')
   const upper=land();check(upper.peak>(id==='mushroom-street'?265:202),'higher uppercut peak')
   // Missing U cannot manufacture a slam; a jump with no U also cannot.
   setup();e.x=actor().x+600;pressKey('punch');releaseKey('punch');pressKey('kick');releaseKey('kick')
   let empty=null,footSeen=null,firstFoot=-1
   const foots=()=>arena?(id==='next-stop'?effects:fx).filter(f=>f.kind==='junman-foot'):fx.filter(f=>f.junmanFoot)
   for(let i=0;i<70;i++){
     tick();if(act()?.junmanImpact==='slam')empty=act()
     if(foots().length&&!footSeen){
       footSeen=foots()[0];firstFoot=i
       check(arena?actor().z===0:actor().ground,'foot VFX emitted only on real ground')
       check((arena?footSeen.life:footSeen.end)===.78,'foot impact lasts .78 simulated sec')
     }
     check(foots().length<=1,'empty slam emits at most one foot impact')
   }
   check(footSeen&&firstFoot>=0&&!actor().junmanLanding,'empty slam landed with actual visible feedback')
   check(foots().length===1,'ground effect persists beyond impact');shot('empty-slam')
   check(empty&&!empty.junmanTarget&&e.hp===1000&&!e.junmanAir,'missed U makes visible empty slam, no damage')
   check(arena?!(id==='next-stop'?effects:fx).some(f=>f.kind==='junman-crack'):!fx.some(f=>f.junmanCrack),'empty slam no ground splash')
   setup();pressKey('jump');releaseKey('jump');advance(12);pressKey('kick');releaseKey('kick')
   check(act()?.junmanImpact!=='slam'&&!e.junmanAir,'ordinary airborne I never slams')
   // A rapid U/I tap before contact is buffered on that U alone.
   setup();pressKey('punch');releaseKey('punch');pressKey('kick');releaseKey('kick')
   check(act()?.slamQueued&&!e.junmanAir,'early I queued without false damage')
   let buffered=0,earlyAct=null,earlyUpper=false
   for(;buffered<90;buffered++){
     tick();earlyUpper||=e.junmanAir==='upper'
     if(act()?.junmanImpact==='slam')earlyAct=act()
     if(earlyAct&&(e.junmanAir==='slam'||earlyAct.attack?.hit.has(e)||earlyAct.hit?.has(e)))break
   }
   check(earlyUpper&&earlyAct&&earlyAct.junmanTarget===e&&buffered<90&&(e.junmanAir==='slam'||!e.junmanAir&&air()===0),'early U I naturally launches then slams (possibly lands same tick)')
   // After actual contact, even a held I starts immediately, no release required.
   setup();pressKey('punch');releaseKey('punch')
   let launchFrame=0
   for(;launchFrame<50&&e.junmanAir!=='upper';launchFrame++)tick()
   check(e.junmanAir==='upper','U launched actual victim')
   // Let the victim rise, then press I: no I hold is needed. This gives a
   // separately observable falling frame on both 120Hz physics engines.
   advance(20);const releaseHeight=air();pressKey('kick')
   const slamAct=act();check(slamAct?.junmanImpact==='slam'&&slamAct.junmanTarget===e,'I marks dedicated slam on keydown')
   let hitFrame=0
   for(;hitFrame<35&&e.junmanAir!=='slam';hitFrame++)tick()
   check(e.junmanAir==='slam'&&vel()<0,'actual I held without release slams target')
   releaseKey('kick')
   check(act()===slamAct,'release cannot make second action')
   const primaryHp=e.hp,amount=e.junmanSlamDamage
   check(amount>0,'slam damage snapshot')
   const neighbors=[]
   function near(off,hp,spawnGuard=0,airborne=false){
     const t=arena?(id==='next-stop'?createFoe('chicken',e.x+off,0):createFoe('belly',e.x+off,0)):{...e,type:0,slotType:0}
     for(const k of ['junmanAir','junmanAirDir','junmanSlamDamage','defeatShown','dying','flight','leap'])delete t[k]
     if(arena){Object.assign(t,{x:e.x+off,hp,max:hp,cd:99,speed:0,spawnGuard,z:airborne?180:0,vz:airborne?120:0,dx:0});foes.push(t)}
     else{Object.assign(t,{x:e.x+off,hp,max:hp,delay:99,speed:0,spawn:spawnGuard,y:airborne?e.floor-180:e.floor,floor:e.floor,vy:airborne?-120:0,push:0,stun:99,prep:0,swing:0});enemies.push(t)}
     neighbors.push(t);return t
   }
   const close=near(88,200),kill=near(-78,1),far=near(180,200),unborn=near(35,200,9),aloft=near(42,200,0,true)
   const oldKills=arena?level.kills:kills,oldEnergy=(arena?p.energy:hero.energy)
   const pauseHeight=air();pressKey('pause');advance(30)
   check(air()===pauseHeight&&e.junmanAir==='slam'&&close.hp===200,'paused midfall no movement or splash')
   pressKey('pause')
   const down=land();check(down.ground===0&&!down.marker,'slam reaches real ground')
   check(e.hp===primaryHp,'slam target no double damage')
   check(close.hp===200-amount&&kill.hp<=0&&far.hp===200&&unborn.hp===200&&aloft.hp===200,'slam landing AOE range, kill and protected enemies')
   check((arena?level.kills:kills)===oldKills+1,'AOE settles exactly one kill')
   check(((arena?p.energy:hero.energy))===oldEnergy,'AOE grants no ordinary hit energy')
   advance(12);check(close.hp===200-amount&&(arena?level.kills:kills)===oldKills+1,'AOE only once across repeated frames')
   shot('target-slam')
   const splash={amount,inside:200-close.hp,outside:200-far.hp,kills:1}
   let resetCalled=false;const pending={junmanAir:'slam',junmanSlamDamage:amount,hp:200};JunmanImpact.cancelPending([pending]);JunmanImpact.landed(pending,()=>resetCalled=true);check(!resetCalled&&!pending.junmanSlamDamage,'revive cancel pending splash')
   if(!arena)check(fx.some(f=>f.junmanRing===1)&&fx.some(f=>f.junmanCrack),'real ground ring and ground crack only on slam landing')
   else check((id==='next-stop'?effects:fx).some(f=>f.kind==='junman-crack'),'arena landing crack')
   // Ground I+U must not become the horizontal kick just because it is full.
   setup();pressKey('kick');for(let i=0;i<130;i++)tick()
   e.x=actor().x+65;pressKey('punch');const blast=act()
   check(blast?.junmanImpact==='blast','I+U remains distinct blast')
   contact(blast);check(!e.junmanAir,'full blast cannot get charged kick marker')
   // Tap ground I is the original move, not the full-charge impulse.
   setup();pressKey('kick');advance(12);e.x=actor().x+55;releaseKey('kick')
   check(act()?.junmanImpact==='release','short ground I')
   contact(act());check(!e.junmanAir,'short I not boosted')
   // Opposite direction, actual contact direction and bounded flight.
   setup();actor().x=505;actor().dir=-1;e.x=100
   pressKey('kick');advance(130);e.x=actor().x-65;releaseKey('kick');check(act()?.junmanImpact==='kick','left actual kick');contact(act())
   check(e.junmanAir==='kick','left kick launched')
   const left=land();check(left.dx<-35&&left.ground===0,'left flight and landing')
   // Cancel real pointer path at nearly full charge; no release, cooldown or hit.
   setup()
   if(arena){press(321,'kick');advance(125);canvas.dispatchEvent(new PointerEvent('pointercancel',{pointerId:321,bubbles:true}));check(!skills.charge&&!skills.move&&!p.cd.kick,'pointer cancel ground')}
   else{pointers.set(321,'kick');activate('kick');advance(125);canvas.dispatchEvent(new PointerEvent('pointercancel',{pointerId:321,bubbles:true}));check(!hero.charge&&!hero.act&&!hero.cd.kick,'pointer cancel ground')}
   // Pointer cancel before U contact removes a queued combo. Ground cancel above stays strict.
   setup();pressKey('punch')
   if(arena){press(322,'kick');canvas.dispatchEvent(new PointerEvent('pointercancel',{pointerId:322,bubbles:true}));check(!skills.move?.slamQueued&&!p.cd.kick,'pointer cancel early I')}
   else{pointers.set(322,'kick');activate('kick');canvas.dispatchEvent(new PointerEvent('pointercancel',{pointerId:322,bubbles:true}));check(!hero.act?.slamQueued&&!hero.cd.kick,'pointer cancel early I')}
   advance(50);check(e.junmanAir!=='slam'&&act()?.junmanImpact!=='slam','canceled queue cannot slam')
   setup();pressKey('kick');advance(130);e.x=actor().x+65;releaseKey('kick')
   check(act()?.junmanImpact==='kick','elite actual kick')
   if(arena)e.elite=true;else{e.type=2;e.slotType=2}
   contact(act())
   check(!e.junmanAir,'elite not boosted')
   let bosstest=null
   if(['upside-down-street','carrot-rescue'].includes(id)){
     function prepBoss(rage,phase,hp){
       setup();if(id==='carrot-rescue')startRabbit();else startBoss()
       started=true;hero.cd.kick=0;hero.dir=1
       // Let the real charge clock run while the boss is kept far away.
       activate('kick');for(let i=0;i<130;i++)stepSkills(dt)
       Object.assign(boss,{phase,rage,hp,defense:0,x:hero.x+100})
       freeze=0;release('kick');strike(hero.act)
     }
     const phase=id==='carrot-rescue'?'stalk':'rest'
     prepBoss(false,phase,1000)
     check(!!boss.junmanFlight,'P1 safe phase launches')
     const initial=boss.x,base=boss.junmanFlight.y
     let peak=0
     for(let i=0;i<100&&boss.junmanFlight;i++){
       if(id==='carrot-rescue')tickRabbit(dt);else tickBoss(dt)
       peak=Math.max(peak,base-boss.y)
     }
     check(!boss.junmanFlight&&boss.y===base&&boss.x>initial&&peak>50,'P1 physical arc and landing')
     const distance=boss.x-initial
     prepBoss(true,phase,1000);check(!boss.junmanFlight,'P2 immune')
     prepBoss(false,id==='carrot-rescue'?'break':'burrow',1000);check(!boss.junmanFlight,'special state immune')
     prepBoss(false,phase,1);check(!boss.junmanFlight,'bar ending blow cannot launch')
     bosstest={peak,distance,p2Immune:true,specialImmune:true,transitionImmune:true}
   }
   // Real K input phases, same authored simulation dt and visible field edge.
   const state=()=>arena?p:hero
   const remaining=()=>arena?skills.field:field
   const spent=()=>arena?skills.fieldSpent:hero.fieldBurstUsed
   const ksetup=()=>{
     setup();if(arena){skills.field=0;skills.chain=0}else{field=0;hero.fieldBurstUsed=false;hero.chain=0;hero.combo=0}
     e.x=actor().x+450;e.speed=0;state().energy=100
   }
   const walkFor=n=>{const x=actor().x;pressKey('right');advance(n);releaseKey('right');return actor().x-x}
   const basicTime=()=>{const key=arena?'jab':'attack';pressKey(key);releaseKey(key);let n=0;for(;n<90&&act();n++)tick();check(n<90,'basic finishes');return n}
   ksetup();const normalMove=walkFor(24);const normalAttack=basicTime()
   ksetup();const cdStart=state().cd.punch=2.5, delayStart=arena?e.cd:e.delay
   pressKey('field');const startDuration=remaining()
   check(startDuration>=(arena?4:6)&&state().energy===0&&!spent(),'first K spends exactly 100, starts original duration')
   pressKey('field');advance(24);check(!act()&&!spent(),'held/repeated K not second cast');releaseKey('field')
   check(Math.abs(state().cd.punch-(cdStart-.2))<.01,'K no cooldown clock acceleration')
   check(Math.abs((arena?e.cd:e.delay)-(delayStart-.2))<.02,'K enemy attack timing normal clock')
   const boostMove=walkFor(24);const boostAttack=basicTime()
   check(Math.abs(boostMove/normalMove-1.5)<.035&&Math.abs(boostAttack/normalAttack-2/3)<.07,'only self speed and action time +50%')
   // Use fresh field and stationary authored foes. No direct attack mutation.
   ksetup();pressKey('field');releaseKey('field')
   const beforeTime=remaining();pressKey('pause');advance(30);check(remaining()===beforeTime&&!spent(),'K window pauses without consuming second cast');pressKey('pause')
   e.x=actor().x+115;e.speed=0
   const other=arena?(id==='next-stop'?createFoe('chicken',actor().x+340,0):createFoe('belly',actor().x+340,0)):{...e}
   Object.assign(other,{hp:1000,max:1000,speed:0,x:actor().x+340})
   const back=arena?(id==='next-stop'?createFoe('chicken',actor().x-95,0):createFoe('belly',actor().x-95,0)):{...e}
   Object.assign(back,{hp:1000,max:1000,speed:0,x:actor().x-95})
   const heavy=arena?(id==='next-stop'?createFoe('pot',actor().x+235,0):createFoe('belly',actor().x+235,0)):{...e,type:2,slotType:2}
   Object.assign(heavy,{hp:1000,max:1000,speed:0,x:actor().x+235,elite:true})
   if(arena){other.cd=back.cd=heavy.cd=99;foes.push(other,back,heavy)}
   else{other.delay=back.delay=heavy.delay=99;enemies.push(other,back,heavy)}
   const expected=Combat.damage(JunmanImpact.FIELD_DAMAGE,state().attack,0,Combat.skillScale(state(),'ultimate'))
   pressKey('field');releaseKey('field')
   check(act()?.junmanFieldBurst&&spent()&&state().energy===0&&remaining()===beforeTime,'second K once without extra cost or refresh')
   const punch=act(),origin=e.x
   const outside={hp:1000,x:punch.fieldEdge+punch.dir*75};check(!JunmanImpact.fieldFront(punch,outside),'outside of visible screen rejected')
   pressKey('field');releaseKey('field');check(act()===punch,'third K cannot replay')
   let hitTicks=0;for(;hitTicks<40&&!e.junmanFieldFlight;hitTicks++)tick()
   check(e.junmanFieldFlight&&other.junmanFieldFlight&&e.hp===1000-expected&&other.hp===1000-expected&&back.hp===1000,'forward same damage every target, rear untouched')
   check(!heavy.junmanFieldFlight&&heavy.hp<1000,'heavy gets legal damage without added flight/stun')
   const edge=e.junmanFieldFlight.to,outerEdge=other.junmanFieldFlight.to
   check(outerEdge-edge>=67,'two enemies land in separate edge slots')
   check(edge>origin+250,'true edge travel')
   let elapsed=0;for(;elapsed<100&&e.junmanFieldFlight;elapsed++)tick()
   check(!e.junmanFieldFlight&&Math.abs(e.x-edge)<.01,'target physically reached safe visible edge')
   check(arena?e.state==='dizzy'&&Math.abs(e.left-.5)<.012:Math.abs(e.stun-.5)<.012,'short K2 lands with .5s stun')
   check(state().energy===0&&remaining()<beforeTime,'no K refund nor window reset')
   check(other.hp===1000-expected&&back.hp===1000,'no repeated second-K collision')
   // Mirror input: left is the authored facing, not auto-aiming behind.
   ksetup();actor().x=520;actor().dir=-1;e.x=actor().x-120
   pressKey('field');releaseKey('field');pressKey('field');releaseKey('field')
   for(let i=0;i<40&&!e.junmanFieldFlight;i++)tick()
   check(e.junmanFieldFlight&&e.hp===1000-expected&&e.junmanFieldFlight.to<e.x-250,'leftward actual K2 launch')
   const leftEdge=e.junmanFieldFlight.to
   for(let i=0;i<100&&e.junmanFieldFlight;i++)tick()
   check(!e.junmanFieldFlight&&Math.abs(e.x-leftEdge)<.01,'left edge lands safely')
   // Accept second K with a few real frames remaining; the paid attack can finish
   // after expiry, but cannot refresh the window or refund itself.
   ksetup();pressKey('field');releaseKey('field')
   let waitFrames=0;while(remaining()>.025&&waitFrames<850){tick();waitFrames++}
   check(remaining()>0&&remaining()<=.025,'K late input window naturally expires')
   e.x=actor().x+115
   pressKey('field');check(arena?skills.fieldCharge:hero.fieldCharge,'last-frame K charge accepted')
   advance(66);check(remaining()===0&&(arena?skills.fieldCharge:hero.fieldCharge),'paid K2 can charge beyond original expiry')
   releaseKey('field');check(act()?.junmanFieldBurst,'paid K2 release remains legal')
   const midDamage=Combat.damage(85,state().attack,0,Combat.skillScale(state(),'ultimate'))
   advance(30);check(e.hp===1000-midDamage&&remaining()===0&&state().energy===0,'paid half charge after expiry 85 without refund')
   const chargeState=()=>arena?skills.fieldCharge:hero.fieldCharge
   const addFoe=(off,heavy=false)=>{
    const t=arena?(id==='next-stop'?createFoe('chicken',actor().x+off,0):createFoe('belly',actor().x+off,0)):{...e}
    for(const k of ['junmanPull','junmanFieldFlight','junmanAir','junmanAirDir','junmanSlamDamage'])delete t[k]
    Object.assign(t,{hp:1000,max:1000,speed:0,x:actor().x+off,elite:heavy})
    if(arena){Object.assign(t,{cd:99,z:0,vz:0,dx:0,spawnGuard:0});foes.push(t)}
    else{if(heavy)t.type=t.slotType=2;Object.assign(t,{delay:99,prep:0,swing:0,stun:0,attackMove:0,y:actor().y,floor:actor().y,vy:0,push:0,spawn:0});enemies.push(t)}
    return t
   }
   // Mid hold: acquire multiple forward targets and physically pull without attacks or damage.
   ksetup();e.x=actor().x+318
   if(arena){e.state='wind';e.left=.1;e.cd=0}else{e.prep=.1;e.delay=0}
   const partner=addFoe(390),rear=addFoe(-110),heavyPull=addFoe(240,true),farPull=addFoe(480)
   pressKey('field');releaseKey('field');pressKey('field')
   const xBefore=e.x,playerHP=state().hp
   advance(12)
   check(chargeState()&&e.junmanPull&&partner.junmanPull&&e.x<xBefore&&e.x>actor().x+118,'gradual real suction')
   advance(54)
   check(e.junmanPull&&partner.junmanPull&&!rear.junmanPull&&!heavyPull.junmanPull&&!farPull.junmanPull,'front small-only suction '+JSON.stringify([e,partner,rear,heavyPull,farPull].map(t=>({x:t.x,y:t.y,z:t.z,pull:!!t.junmanPull,hp:t.hp,type:t.type,elite:t.elite,leap:!!t.leap,stun:t.stun}))))
   check(Math.abs(e.x-partner.x)>=57&&e.x>=actor().x+117&&partner.x>=actor().x+117,'nonoverlap pull slots')
   check(e.hp===1000&&partner.hp===1000&&state().hp===playerHP,'gather itself is harmless and targets cannot attack')
   check(arena?e.state==='dizzy':e.prep===0&&e.swing===0,'interrupted unreleased attack')
   releaseKey('field')
   check(act()?.junmanFieldBurst&&Math.abs(act().fieldStun-1)<.025&&!e.junmanPull&&!partner.junmanPull,'half charge releases 1s stun and clears all pulls')
   advance(20)
   check(e.hp===1000-midDamage&&partner.hp===1000-midDamage,'half charge actual 85 damage')
   for(let i=0;i<100&&e.junmanFieldFlight;i++)tick()
   const midStun=arena?e.left:e.stun;check(Math.abs(midStun-1)<.025,'actual half charge landed stun 1s')
   // Full hold automatically fires, even if release happens later.
   ksetup();e.x=actor().x+310;pressKey('field');releaseKey('field');pressKey('field')
   let fullFrames=0;for(;fullFrames<160&&!act()?.junmanFieldBurst;fullFrames++)tick()
   check(fullFrames>=131&&fullFrames<=134&&act()?.fieldPower===1&&act().fieldStun===1.5,'1.1s automatic full charge')
   const fullAct=act();releaseKey('field');check(act()===fullAct,'late release cannot fire again')
   advance(28)
   const fullDamage=Combat.damage(100,state().attack,0,Combat.skillScale(state(),'ultimate'))
   check(e.hp===1000-fullDamage&&!e.junmanPull,'full charge actual100')
   for(let i=0;i<100&&e.junmanFieldFlight;i++)tick()
   const fullStun=arena?e.left:e.stun;check(Math.abs(fullStun-1.5)<.015,'actual full charge landed stun1.5s')
   // Pointercancel while charging clears the mob locks, consumes already accepted eligibility.
   ksetup();e.x=actor().x+300;pressKey('field');releaseKey('field')
   if(arena){press(344,'field');advance(24);check(e.junmanPull,'arena pointer suction');canvas.dispatchEvent(new PointerEvent('pointercancel',{pointerId:344,bubbles:true}))}
   else{pointers.set(344,'field');activate('field');advance(24);check(e.junmanPull,'side pointer suction');canvas.dispatchEvent(new PointerEvent('pointercancel',{pointerId:344,bubbles:true}))}
   check(!chargeState()&&!e.junmanPull&&!act()&&spent()&&e.hp===1000,'cancel releases mobs without hit or repeat')
   const clockBefore=arena?e.left:e.delay;advance(12);check(!e.junmanPull&&(arena?e.left:e.delay)<clockBefore,'cancelled mob clock resumes')
   // Real received damage interrupts suction immediately, not on an orphan timeout.
   ksetup();e.x=actor().x+300;pressKey('field');releaseKey('field');pressKey('field');advance(24)
   check(e.junmanPull,'hurt fixture active')
   if(arena)hurt(1,1,null);else damage(1,1)
   check(!chargeState()&&!e.junmanPull&&!act()&&spent(),'received damage cancels suction')

   const fieldTest={normalMove,boostMove,normalAttack,boostAttack,startDuration,expected,origin,edge,outerEdge,leftEdge,elapsed,hitTicks,late:true,midDamage,fullDamage,midStun,fullStun,fullFrames,suction:true}
   window.slamInputQA=cmd=>{
     if(cmd==='prep'){setup();draw()}
     else if(cmd==='rise'){advance(20);draw()}
     else if(cmd==='land'){advance(95);draw()}
     return {move:act()?.junmanImpact,queue:!!act()?.slamQueued,charge:!!(arena?skills.charge:hero.charge),cd:arena?p.cd.kick:hero.cd.kick,enemy:e.hp,air:air(),marker:e.junmanAir,crack:arena?(id==='next-stop'?effects:fx).some(f=>f.kind==='junman-crack'):fx.some(f=>f.junmanCrack)}
   }
   window.fieldTouchQA=cmd=>{
     if(cmd==='prep'){ksetup();e.x=actor().x+115;draw()}
     else if(cmd==='advance'){advance(25);draw()}
     else if(cmd==='hold'){advance(66);draw()}
     return {remaining:remaining(),spent:!!spent(),charging:!!chargeState(),energy:state().energy,burst:!!act()?.junmanFieldBurst,enemy:e.hp}
   }
   draw()
   return {id,visual,fieldTest,horizontal,left,upper,upperFrame:uTime,slam:{launchFrame,bufferedFrames:buffered,keyDownHeight:releaseHeight,hitFrame,landing:down,splash},boss:bosstest}
  }
const results=[]
try{
 for(const level of levels){
  const arena=['next-stop','mushroom-street'].includes(level.id)
  const file=resolve(dir,level.id+'.html')
  // Test-only lexical hook inside the real packed scene (arena closures are private).
  const raw=JSON.parse(level.bundle.slice(level.bundle.indexOf(',')+1,-1))
  const marker=arena?'function update(dt){':'function step(dt){'
  assert(raw.includes(marker),level.id+' fixture marker')
  const instrumented=raw.replace(marker,()=> 'window.junmanQA=('+fixture.toString()+');\n'+marker)
  writeFileSync(file,launcher([wrap(level,instrumented)],true,true))
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',level.id,e.message)})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await page.goto(pathToFileURL(file).href)
  await page.getByText('冷面俊男',{exact:true}).click()
  await page.frameLocator('iframe').locator('canvas').waitFor({timeout:15000})
  await page.locator('.loading').waitFor({state:'detached',timeout:15000})
  const f=page.frames()[1];console.log('testing',level.id)
  await f.waitForFunction(()=>typeof window.junmanQA==='function',null,{polling:30})
  await f.waitForFunction(()=>{try{return playable}catch{return true}},null,{polling:30})
  const result=await f.evaluate(args=>window.junmanQA(args),{arena,id:level.id})
  for(const [name,url] of Object.entries(result.visual))writeFileSync(dir+'/'+level.id+'-'+name+'.png',Buffer.from(url.split(',')[1],'base64'))
  delete result.visual
  if(['upside-down-street','next-stop'].includes(level.id)){
    const cdp=await page.context().newCDPSession(page)
    // Real keyboard events, not just internal fixture press calls.
    await f.evaluate(()=>slamInputQA('prep'))
    await page.keyboard.down('u');await page.keyboard.up('u')
    const risen=await f.evaluate(()=>slamInputQA('rise'))
    assert(risen.marker==='upper',level.id+' keyboard U contact')
    await page.keyboard.down('i')
    const immediate=await f.evaluate(()=>slamInputQA('snap'))
    assert(immediate.move==='slam'&&!immediate.charge&&immediate.cd>0,level.id+' keyboard I down')
    await page.keyboard.up('i')
    const landed=await f.evaluate(()=>slamInputQA('land'))
    assert(landed.enemy<risen.enemy&&landed.air===0,level.id+' keyboard slam landing')
    result.slam.keyboard='real keydown immediate'
    for(const portrait of [false,true]){
      if(portrait)await page.setViewportSize({width:390,height:844})
      await f.evaluate(()=>slamInputQA('prep'))
      const b=await page.frameLocator('iframe').locator('canvas').boundingBox()
      const xy=(x,y)=>({x:b.x+(b.width<b.height?1-y/720:x/1280)*b.width,y:b.y+(b.width<b.height?x/1280:y/720)*b.height})
      let a=xy(975,518);await page.touchscreen.tap(a.x,a.y)
      const r=await f.evaluate(()=>slamInputQA('rise'))
      assert(r.marker==='upper',level.id+' touch U '+portrait)
      a=xy(1086,496);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,id:1}]})
      const iDown=await f.evaluate(()=>slamInputQA('snap'))
      assert(iDown.move==='slam'&&!iDown.charge&&iDown.cd>0,level.id+' touch I down '+portrait)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      const landed=await f.evaluate(()=>slamInputQA('land'))
      assert(landed.enemy<r.enemy&&landed.air===0,level.id+' touch slam landed '+portrait)
      result.slam.touch='real simulated portrait+landscape keydown'
      await f.evaluate(()=>fieldTouchQA('prep'))
      const box=await page.frameLocator('iframe').locator('canvas').boundingBox()
      const rotated=box.width<box.height
      const x=box.x+(rotated?1-627/720:866/1280)*box.width
      const y=box.y+(rotated?866/1280:627/720)*box.height
      const tap=()=>page.touchscreen.tap(x,y)
      await tap()
      const first=await f.evaluate(()=>fieldTouchQA('snap'))
      assert(first.remaining>0&&!first.spent&&first.energy===0&&!first.burst,level.id+' touch K1 '+portrait)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]})
      const held=await f.evaluate(()=>fieldTouchQA('hold'))
      assert(held.spent&&held.charging&&!held.burst&&held.enemy===1000,level.id+' touch K2 hold '+portrait)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      const second=await f.evaluate(()=>fieldTouchQA('snap'))
      assert(second.spent&&second.burst&&!second.charging&&second.energy===0,level.id+' touch K2 release '+portrait)
      await tap();const third=await f.evaluate(()=>fieldTouchQA('advance'))
      assert(third.enemy===915&&third.energy===0,level.id+' touch half K2 hit85 '+portrait)
    }
    await cdp.detach();result.fieldTest.touch='landscape+portrait hold/release'
  }
  assert.deepEqual(errors,[],level.id)
  results.push(result);console.log(JSON.stringify(result))
  await page.close()
 }
}finally{writeFileSync(dir+'/report.json',JSON.stringify(results,null,2));await browser.close()}
