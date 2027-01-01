// Isolated browser fixture. Never included in the actual level or release bundle.
// Run from games/lengmian-junman: node levels/mushroom-street/verify.mjs
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
const evidence=process.env.EVIDENCE_DIR||fs.mkdtempSync(join(tmpdir(),'mushroom-qa-'))
fs.mkdirSync(evidence,{recursive:true})
const {pack,launcher}=await import(pathToFileURL(process.cwd()+'/platform/levels.mjs').href)
const original=pack('mushroom-street'),args=JSON.parse('['+original.bundle.slice('window.registerLevel('.length,-1)+']')
let page=args[1]
const hook=`
let qaManual=true
// Large synthetic hit sets in this legacy mechanism fixture intentionally bypass
// training offers; a separate real-host fixture below tests actual reward gating.
if(training)training.attach(training.state(),false,999)
const qaAdvance=n=>{for(let i=0;i<Math.ceil(n*120);i++){if(ended)break;update(Math.min(1/120,n-i/120))}render()}
const qaHit=(damage=10,a=null)=>{const attack=a||{type:'jab',dir:sign(boss.x-me.x),attack:level.attack(damage),base:damage,heavy:false};hit(boss,attack);return attack}
Object.defineProperty(window,'fixture',{value:{
  start(){started=true;resetMercy();startBoss();me.immune=0;render()},
  restartStreet(){spawn(0);started=true;render()},
  street(){
    const layouts=[]
    for(let i=0;i<waves.length;i++){
      spawn(i);const entry=me.x
      for(const g of [...burrows]){
        me.x=g.x;stepBurrows(.95)
      }
      layouts.push({entry,foes:foes.map(e=>e.x),health:foes.map(e=>e.hp),damage:foes.map(e=>e.damage)})
      for(let e of foes){e.spawnGuard=0;hit(e,{type:'jab',dir:sign(e.x-me.x),attack:level.attack(10000),heavy:false});if(e.kind==='enoki')layouts[i].sprouts=foes.filter(f=>f.kind==='sprout').map(f=>f.hp)}
    }
    return layouts
  },
  nearBurrow(){const g=burrows.find(g=>!g.triggered);me.x=g.x-100;me.z=me.vz=0},
  leaveBurrow(){me.x=100;me.z=me.vz=0},
  probeHidden(){const e=createFoe('belly',burrows[0].x);const attack=level.attack(10000);hit(e,{type:'jab',dir:1,attack,heavy:false});return {hp:e.hp,kills:level.kills}},
  sampleMercyRate(){
    // Actual damage hits renew the same .65s window; tick deterministically
    // to distinguish continuous rate, multi-target dedup and stopped recovery.
    spawn(0);me.x=burrows[0].x;stepBurrows(.95)
    const targets=foes.slice(),tick=n=>{for(let i=0;i<n;i++)tickMercy(1/120)}
    const fire=(multi)=>{
      const a={type:'jab',dir:1,attack:level.attack(1),heavy:false}
      hit(targets[0],a)
      if(multi){hit(targets[0],a);hit(targets[1],a)}
      tick(12)
    }
    resetMercy();for(let i=0;i<10;i++)fire(false)
    const single=mercy.value
    resetMercy();for(let i=0;i<10;i++)fire(true)
    const multi=mercy.value
    for(let i=10;i<49;i++)fire(true)
    const beforeEmpty={value:mercy.value,sins:mercy.sins}
    fire(true);const depleted={value:mercy.value,sins:mercy.sins,poisoned:mercy.poisoned}
    // Same targets still alive; isolate recovery with no new attack.
    resetMercy();for(let i=0;i<10;i++)fire(false)
    tick(167);const beforeWait=mercy.value
    tick(1);const waitBoundary=mercy.value
    tick(120);const recovered=mercy.value
    const result={single,multi,beforeEmpty,depleted,beforeWait,waitBoundary,recovered,kills:level.kills}
    spawn(0);resetMercy();return result
  },
  fiveDepletions(){
    // Real damage→offense→mercy clock without scripting the sin count or
    // inserting artificial recovery breaks. Use a full-HP isolated fixture
    // so accumulating DoT can be measured separately from prior tests.
    clearAction();pool=0;resetMercy();p.hp=p.maxHp
    Object.assign(boss,{state:'walk',cd:90,stun:0})
    let ticks=0,cycles=[]
    const tick=n=>{for(let i=0;i<n;i++){tickMercy(1/120);ticks++}}
    for(let i=0;i<5;i++){
      const from=mercy.value,start=ticks
      for(let j=0;j<50;j++){qaHit(1);tick(12)}
      const empty={value:mercy.value,sins:mercy.sins,poisoned:mercy.poisoned,stacks:mercy.stacks,t:ticks/120,seconds:(ticks-start)/120,from,hp:p.hp}
      cycles.push({empty})
    }
    render();return {cycles,seconds:ticks/120,hp:p.hp,bossHP:boss.hp}
  },
  dashNoContact(){
    spawn(0);started=true;clearAction();resetMercy()
    mercy.value=50
    press('dash-check','step');qaAdvance(.18);release('dash-check')
    return {value:mercy.value,rest:mercy.rest,drain:mercy.drain,move:skills.move?.type}
  },
  dashContact(){
    spawn(0);started=true;clearAction();resetMercy()
    mercy.value=50;foes=[createFoe('belly',me.x+65)];foes[0].cd=90
    press('dash-hit','step');qaAdvance(.25);release('dash-hit')
    return {value:mercy.value,rest:mercy.rest,drain:mercy.drain,hp:foes[0].hp}
  },
  setOrb(){
    spawn(0);started=true;clearAction();orbs=[{x:me.x,z:28,hold:0}];render()
  },
  placeOrb(){orbs=[{x:me.x,z:28,hold:0}];render()},
  trainingSetup(){
    spawn(0);started=true;resetMercy();clearAction()
    training.attach(training.state(),false,p.level)
    for(const g of [...burrows]){me.x=g.x;stepBurrows(.95)}
    foes.push(createFoe('belly',250));foes.at(-1).cd=30
    for(const e of foes.slice(0,4))hit(e,{type:'jab',dir:1,attack:level.attack(10000),heavy:false})
    orbs=[{x:me.x,z:28,hold:0}]
    // Keep this entire lock/freeze check in one event turn: #46 host
    // auto-applies asynchronously rather than waiting for a modal.
    render()
    const pre=mushroomDebug.snapshot()
    press('jab','jab');qaAdvance(.8);release('jab')
    const frozen=mushroomDebug.snapshot()
    const e=foes.find(e=>e.hp>0),before=e.hp
    hit(e,{type:'jab',dir:1,attack:level.attack(10000),heavy:false})
    return {pre,frozen,blocked:{before,after:e.hp,kills:level.kills}}
  },
  preparePickup(enemy=false){
    clearAction();boss=null;burrows=[];food=[];shots=[];hazards=[];puddles=[];between=film=0
    Object.assign(me,{x:340,z:0,vz:0,dx:0,dir:1,stun:0,immune:999,jumps:0})
    foes=[createFoe('belly',enemy?430:1100)];foes[0].speed=0;foes[0].cd=999;state(foes[0],'recover',999)
    orbs=[{x:me.x,z:28,hold:0}];started=true;render()
  },
  pickupText(){
    const orig=ctx.fillText,text=[]
    ctx.fillText=function(s,...a){text.push(String(s));return orig.call(this,s,...a)}
    try{render()}finally{ctx.fillText=orig}
    return {text,pick:pickupFeedback()?.progress??null}
  },
  trainingProbeHit(){
    const e=foes.find(e=>e.hp>0);const before=e.hp;hit(e,{type:'jab',dir:1,attack:level.attack(10000),heavy:false})
    return {before,after:e.hp,kills:level.kills}
  },
  setPuddles(v){puddles=v},
  advance:qaAdvance,hit:qaHit,
  dedup(){const a=qaHit(12);let before=boss.hp;qaHit(12,a);return before===boss.hp},
  setMercy(values){Object.assign(mercy,values)},
  setBoss(values){Object.assign(boss,values)},
  setPlayer(values){Object.assign(me,values)},
  setHP(n){p.hp=n},setEnergy(n){p.energy=n},
  setPool(n){pool=n},
  setPaused(v){paused=v;resetInputs()},
  prepareChain(){clearAction();Object.assign(boss,{x:950,z:0,dir:-1,bar:2,h:330,cd:0});Object.assign(me,{x:505,z:0,vz:0,immune:0,jumps:0});beginBossAttack(boss,'chain');attackRelease(boss)},
  prepareGuard(){state(boss,'block',2);Object.assign(me,{x:boss.x-145,z:0,dx:0,vz:0})},
  prepareCry(){state(boss,'cry',2)},
  crySpacing(){
    function pose(bx,x,dir){
      clearAction();resetMercy();Object.assign(boss,{bar:1,h:170,x:bx,dir,stun:0,cd:90})
      Object.assign(me,{x,z:0,vz:0,dx:0,stun:0,immune:0,jumps:0,dir:-dir})
      state(boss,'cry',2.3);render()
    }
    const snap=()=>({x:me.x,bx:boss.x,d:me.x-boss.x,face:me.dir,bface:boss.dir,mercy:mercy.value})
    const cases=[]
    for(const side of [-1,1]){
      pose(640,640+side*380,side);press('reverse',side===-1?'left':'right');qaAdvance(.95)
      const stop=snap();qaAdvance(.18);const still=snap();release('reverse')
      const before=boss.hp;press('real-jab','jab');qaAdvance(.23);release('real-jab')
      const attack={...snap(),damage:before-boss.hp,drain:mercy.drain}
      // Keep existing side even if target drifts; horizontal correction is bounded.
      const old=me.x;boss.x+=side*22;qaAdvance(.18);const follow=snap()
      cases.push({side,stop,still,attack,follow,delta:me.x-old})
      pose(640,640+side*4,side);const begin=snap();qaAdvance(.01);const first=snap();qaAdvance(.65);const separated=snap()
      cases.push({side,begin,first,separated})
      pose(side<0?85:1195,side<0?62:1218,side);const edgeBegin=snap();qaAdvance(.01);const edgeFirst=snap();qaAdvance(.75);const edge=snap()
      cases.push({side,edgeBegin,edgeFirst,edge})
    }
    clearAction();resetMercy();state(boss,'walk',0)
    return {reach:tauntReach(),cases}
  },
  cryPlayer(distance=200){clearAction();resetMercy();Object.assign(boss,{x:950,stun:0,cd:90});state(boss,'cry',2.3);Object.assign(me,{x:950-distance,z:0,vz:0,dx:0,stun:0,immune:0,jumps:0,dir:1});render()},
  cryInterrupted(){boss.stun=.4;qaAdvance(.05)},
  cryNoHit(){
    clearAction();resetMercy();Object.assign(boss,{x:950,stun:0,cd:90});state(boss,'cry',2.3)
    Object.assign(me,{x:250,z:0,vz:0,dx:0,stun:0,immune:0,jumps:0,dir:1})
    const hp=boss.hp;qaAdvance(.2);const walking=me.x
    press('empty','jab');qaAdvance(.2);release('empty')
    const empty={hp:boss.hp,mercy:mercy.value,drain:mercy.drain,x:me.x}
    hexPaused=true;const pre={x:me.x,left:boss.left,value:mercy.value};qaAdvance(.4)
    const frozen=me.x===pre.x&&boss.left===pre.left&&mercy.value===pre.value;hexPaused=false
    clearAction();resetMercy();state(boss,'walk',0)
    return {hp,walking,empty,frozen}
  },
  cryActions(){
    clearAction();resetMercy();Object.assign(boss,{x:950,stun:0,cd:90});state(boss,'cry',2.3)
    Object.assign(me,{x:650,z:0,vz:0,dx:0,stun:0,immune:0,jumps:0,dir:-1})
    press('opposite','left');press('jump','jump');press('dash','step');qaAdvance(.25)
    const moving={x:me.x,z:me.z};release('jump');release('dash')
    qaAdvance(.5);const gap=boss.x-me.x
    boss.stun=.4;qaAdvance(.3);const interrupted=cryActive();qaAdvance(.5);const free=me.x
    release('opposite');clearAction();resetMercy();state(boss,'walk',0)
    return {moving,gap,interrupted,free}
  },
  tauntMechanics(){
    clearAction();resetMercy()
    Object.assign(boss,{bar:1,x:950,stun:0,cd:90});state(boss,'cry',2.3)
    Object.assign(me,{x:350,z:0,vz:0,dx:0,stun:0,immune:0,dir:1})
    press('opposite','left');qaAdvance(.5)
    const pulled={x:me.x,value:mercy.value,axis:axis()};qaAdvance(1.3)
    const stop={gap:boss.x-me.x,value:mercy.value}
    paused=true;const pre=boss.left;qaAdvance(.3);const frozen=boss.left===pre;paused=false
    state(boss,'walk',0);qaAdvance(.2);const freed=me.x
    release('opposite')
    // Hit window crosses both boundaries: no immediate penalty, actual hit renews
    // the same .65s window, only active state changes rate.
    resetMercy();state(boss,'cry',2.3)
    const tick=n=>{for(let i=0;i<n;i++)tickMercy(1/120)}
    const startHP=boss.hp;qaHit(10)
    const immediate=mercy.value
    tick(60);const cryHalf=mercy.value
    const a=qaHit(10);qaHit(10,a);tick(60);const second=mercy.value
    state(boss,'walk',0);tick(12);const normal=mercy.value
    state(boss,'cry',2.3);tick(6);const again=mercy.value
    resetMercy();mercy.value=2;qaHit(1);tick(12)
    const empty={value:mercy.value,sins:mercy.sins,poisoned:mercy.poisoned}
    clearAction();resetMercy();state(boss,'walk',0)
    return {pulled,stop,frozen,freed,immediate,cryHalf,second,normal,again,empty,damage:startHP-boss.hp}
  },
  cast(kind,distance){
    clearAction();fx=[];pool=0;puddles=[];impactCam.left=impactCam.power=0;shake=0;resetMercy()
    Object.assign(boss,{x:960,z:0,dir:-1,cd:0,state:'walk',blink:0,stun:0,venom:0})
    Object.assign(me,{x:960-distance,z:0,vz:0,dx:0,immune:0,stun:0,jumps:0,dir:1})
    p.hp=p.maxHp;beginBossAttack(boss,kind);render()
  },
  measure(n=24){const times=[];for(let i=0;i<n;i++){const t=performance.now();render();times.push(performance.now()-t)}times.sort((a,b)=>a-b);return {median:times[Math.floor(n*.5)],p95:times[Math.floor(n*.95)],max:times[n-1]}},
  exportFrame(){render();return canvas.toDataURL('image/jpeg',.85)},
  tauntVisual(){return {visible:tauntVisible(),time}},
  damagePlayer(n){me.immune=0;return hurt(n,1,boss)},
  render,
  press(key){press(key,key)},release(key){release(key)}
}})
`
page=page.replace('// Debug-only introspection, no formal-save mutation.',hook+'\n// Debug-only introspection, no formal-save mutation.')
page=page.replace('for(let i=0;i<n&&!ended;i++)update(dt/n);','if(!qaManual)for(let i=0;i<n&&!ended;i++)update(dt/n);')
const testLevel={...original,bundle:'window.registerLevel('+JSON.stringify(args[0])+','+JSON.stringify(page).replaceAll('<','\\u003c')+')'}
const out=join(evidence,'fixture.html');fs.writeFileSync(out,launcher([testLevel],true,true))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const p=await browser.newPage({viewport:{width:1280,height:720}})
let errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('ERR',e.message)})
await p.goto(pathToFileURL(out).href);await p.locator('select').nth(0).selectOption('20')
await p.getByText('冷面俊男',{exact:true}).click()
await p.locator('.loading').waitFor({state:'detached'});const f=p.frames()[1]
await f.waitForFunction(()=>window.fixture);await f.locator('canvas').click({position:{x:205,y:635}})
const ev=fn=>f.evaluate(fn),snap=()=>ev(()=>mushroomDebug.snapshot())
let tests=0
const check=(cond,name)=>{assert.ok(cond,name);console.log('PASS',name);tests++}
try{
 await ev(()=>{fixture.restartStreet();fixture.advance(3)})
 let latent=await snap()
 check(latent.foes.length===0&&latent.burrows.length===2&&latent.burrows.every(g=>!g.triggered)&&latent.kills===0,'distant caps stay dormant and never attack')
 check(JSON.stringify(await ev(()=>fixture.probeHidden()))==='{"hp":260,"kills":0}','hidden enemies cannot be hit through shared pipeline')
 await p.screenshot({path:join(evidence,'burrow-static.png')})
 await ev(()=>{fixture.nearBurrow();fixture.advance(.26)})
 latent=await snap();check(latent.burrows[0].triggered&&latent.foes.length===0&&latent.burrows[1].triggered===false,'only nearby group wakes, emergence not yet hittable')
 await p.screenshot({path:join(evidence,'burrow-rising.png')})
 await ev(()=>{fixture.setPaused(true);fixture.advance(2)})
 let frozen=await snap();check(frozen.burrows[0].age===latent.burrows[0].age,'pause freezes rising creatures')
 await ev(()=>{fixture.setPaused(false);fixture.leaveBurrow();fixture.advance(.8)})
 latent=await snap();check(latent.foes.length===2&&latent.burrows.length===1&&latent.burrows[0].triggered===false,'leaving triggered group does not reset two emergent enemies')
 await p.screenshot({path:join(evidence,'burrow-emerged.png')})
 await ev(()=>{fixture.restartStreet();fixture.advance(.2)})
 latent=await snap();check(latent.foes.length===0&&latent.burrows.every(g=>!g.triggered)&&latent.kills===0,'new street spawn rebuilds dormant groups')
 const rates=await ev(()=>fixture.sampleMercyRate())
 console.log('MERCY RATE',JSON.stringify(rates))
 check(Math.abs(rates.single-80)<1e-7,'continuous effective hits drain exactly 20 points in one second')
 check(Math.abs(rates.multi-rates.single)<1e-7&&rates.kills===0,'multi-target and duplicate hits renew one window, not stacked rates')
 check(Math.abs(rates.beforeEmpty.value-2)<1e-7&&rates.beforeEmpty.sins===0&&Math.abs(rates.depleted.value-100)<1e-7&&rates.depleted.sins===1&&rates.depleted.poisoned,'100 consumed at 5s continuous hits, next gauge starts, one sin')
 check(Math.abs(rates.beforeWait-rates.waitBoundary)<.13&&Math.abs(rates.recovered-rates.waitBoundary-15)<.13,'stopping retains 1.5s wait and 15 points per second recovery')
 const evade=await ev(()=>fixture.dashNoContact())
 console.log('FIST DASH NO CONTACT',JSON.stringify(evade))
 check(evade.value>50&&evade.rest===0&&evade.drain===0,'cold O pure evasion continues mercy recovery without drain')
 const contact=await ev(()=>fixture.dashContact())
 console.log('FIST DASH CONTACT',JSON.stringify(contact))
 check(contact.hp<260&&contact.drain>0&&contact.rest>1,'cold O real contact renews standard mercy drain')
 await ev(()=>fixture.restartStreet())
 const layouts=await ev(()=>fixture.street())
 check(layouts.slice(1).every(w=>w.foes.some(x=>x<w.entry)&&w.foes.some(x=>x>w.entry)),'second and third areas use actual flanking positions')
 check(JSON.stringify(layouts.map(w=>w.health))===JSON.stringify([[260,210,260,210],[235,260,225,210],[570,210,260,225,650,260]]),'high-health baseline across all waves')
 check(JSON.stringify(layouts.map(w=>w.damage))===JSON.stringify([[7,6,7,6],[5,7,4,6],[8,6,7,4,12,7]]),'enemy damage reduced without changing boss damage')
 check(JSON.stringify(layouts[1].sprouts)==='[54,54,54]','each real split child inherits 54 maximum HP')
 await ev(()=>fixture.start());let s=await snap();check(s.boss.bar===1&&s.kills===17,'fixture cleared seventeen real hit targets, boss first bar begins at seventeen kills')
 // Taunt movement and rate changes are real shared-update and hit paths.
 const taunt=await ev(()=>fixture.tauntMechanics())
 console.log('TAUNT',JSON.stringify(taunt))
 check(taunt.pulled.x>500&&taunt.pulled.axis===1&&taunt.pulled.value===100,'cry pulls against opposite key; walking costs no mercy')
 check(Math.abs(taunt.stop.gap-158)<1&&taunt.stop.value===100,'cry stops at melee gap without crossing')
 check(taunt.frozen&&taunt.freed<850,'pause freezes cry and opposite walking restored after cry')
 check(taunt.immediate===100&&Math.abs(taunt.cryHalf-80)<.01&&Math.abs(taunt.second-60)<.01,'cry effective hits only drain 40/s, duplicate hit not stacked')
 check(Math.abs(taunt.normal-58)<.01&&Math.abs(taunt.again-56)<.01,'ongoing hit window switches between 40 and 20/s on cry boundaries')
 check(Math.abs(taunt.empty.value-98)<1e-7&&taunt.empty.sins===1&&taunt.empty.poisoned,'cry depletion adds exactly one sin and carries overflow into next gauge')
 const cryMoves=await ev(()=>fixture.cryActions())
 check(cryMoves.moving.x>650&&cryMoves.moving.x<950&&cryMoves.moving.z>0&&cryMoves.gap>=157.9,'O and jump during taunt cannot reverse or cross boss; vertical jump remains')
 check(!cryMoves.interrupted&&cryMoves.free<752,'stun interrupts cry and restores directional control')
 const cryEmpty=await ev(()=>fixture.cryNoHit())
 check(cryEmpty.walking>290,'without any input forced walking still approaches the crying boss')
 check(cryEmpty.empty.hp===cryEmpty.hp&&cryEmpty.empty.mercy===100&&cryEmpty.empty.drain===0,'empty jab while crying costs no mercy and does not hit')
 check(cryEmpty.frozen,'reward overlay freezes actual forced travel and cry/mercy timers')
 check(await ev(()=>fixture.dedup()),'same attack deduplicated')
 // Trigger one depletion; poison drains and attack modifier is scoped.
 await ev(()=>{fixture.setBoss({state:'walk',cd:90});fixture.setMercy({value:.1,drain:.4,rest:2});fixture.advance(.2)})
 s=await snap();check(Math.abs(s.mercy.value-96.1)<.001&&s.mercy.poisoned&&s.mercy.stacks===1&&s.mercy.sins===1,'empty mercy: next gauge keeps overflow, poison stack and sin +1')
 let attack=s.attack,before=s.boss.hp
 await ev(()=>fixture.hit(20));s=await snap();check(before-s.boss.hp===Math.round(20*attack*.85)&&s.attack===attack,'−15% scoped outgoing damage')
 const hp=s.hp;await ev(()=>fixture.advance(1.1));s=await snap();check(s.hp===hp-2&&s.mercy.sins===1,'poison ticks, no repeated sin count')
 await ev(()=>{fixture.setPaused(true);fixture.advance(2)});const paused=await snap();check(paused.hp===s.hp&&paused.mercy.weapon===s.mercy.weapon&&paused.mercy.value===s.mercy.value&&paused.vfx.kick===s.vfx.kick&&paused.vfx.active===s.vfx.active,'pause freezes DoT, mercy and VFX')
 await ev(()=>{fixture.setPaused(false);fixture.advance(4)});s=await snap();check(!s.mercy.poisoned&&s.mercy.stacks===0&&s.mercy.value>=30&&s.mercy.sins===1,'rest restores mercy and clears poison')
 await ev(()=>{fixture.setBoss({venom:9});fixture.damagePlayer(10)});s=await snap();check(s.mercy.weapon===5&&s.mercy.sins===1,'blade poison separate from sins')
 // Stage transition is via the real level.boss + level.hit, not mutation of stage.
 await ev(()=>fixture.hit(10000));s=await snap();check(s.boss.bar===2&&s.boss.hp===1260&&s.film>0&&s.kills===17,'phase one HP zero is transition, not kill')
 await ev(()=>{fixture.setPaused(true);fixture.advance(.8)});check((await snap()).film===s.film,'pause freezes film');await ev(()=>{fixture.setPaused(false);fixture.advance(1.8)});await p.waitForTimeout(120);await p.screenshot({path:join(evidence,'film.png')})
 await ev(()=>fixture.advance(1.1));s=await snap();check(!s.film&&s.boss.h===330&&s.boss.bar===2,'phase two growth and film complete')
 // Guard hit uses same shared hit pipeline and must still refresh mercy drain.
 await ev(()=>{fixture.prepareGuard();fixture.setMercy({value:95,poisoned:false,drain:0,rest:0});fixture.hit(20)})
 s=await snap();check(s.boss.guardHits===1&&s.boss.lastGuardDamage===Math.round(20*s.attack*.18)&&s.mercy.drain>0,'guard mitigates 82% but still drains mercy')
 await ev(()=>fixture.advance(.3));s=await snap();check(s.mercy.value<95,'guarded attack drains mercy on clock')
 // Physical input via press handler, simulation clock stepped deterministically.
 for(let i=0;i<2;i++){
  await ev(()=>{fixture.prepareChain();fixture.advance(.14);fixture.press('jump');fixture.release('jump');fixture.advance(.28)})
  s=await snap();check(s.boss.chainDodges===i+1&&s.boss.chainHits===0,'jump bypasses chain '+(i+1))
 }
 await ev(()=>{fixture.prepareChain();fixture.advance(.5)})
 s=await snap();check(s.boss.chainHits===1&&s.boss.state==='pull','grounded player caught by moving chain')
 await ev(()=>fixture.advance(.56));s=await snap();check(s.boss.state==='barrage'&&Math.abs(s.x-640)<.01,'chain drags to exact center')
 await ev(()=>fixture.advance(.36));await p.waitForTimeout(120);await p.screenshot({path:join(evidence,'barrage.png')})
 const bh=s.hp;await ev(()=>fixture.advance(2.8));s=await snap();check(s.boss.barrageHits===3&&s.hp===bh-3*Math.round(s.maxHP*.1)&&!['barrage','pull'].includes(s.boss.state),'three barrage hits at ten percent of max HP each then control returns')
 // Isolate ordinary movement on dry ground and soup. No manual velocity manipulation after input.
 await ev(()=>{fixture.setBoss({state:'walk',cd:90});fixture.setPlayer({x:400,z:0,vz:0,dx:0,stun:0});fixture.setPool(0);fixture.press('right');fixture.advance(.5);fixture.release('right')})
 const dry=(await snap()).x-400
 await ev(()=>{fixture.setPlayer({x:400,z:0,vz:0,dx:0,stun:0});fixture.setPool(7);fixture.press('right');fixture.advance(.5);fixture.release('right')})
 const wet=(await snap()).x-400;check(Math.abs(wet/dry-.7)<.005,'ground soup slows walking exactly 30%')
 // Local puddles only slow grounded movement in their radius, without stacking.
 await ev(()=>{fixture.setPool(0);fixture.setPuddles([{x:440,r:250,left:3},{x:440,r:250,left:3}]);fixture.setPlayer({x:400,z:0,vz:0,dx:0,stun:0});fixture.press('right');fixture.advance(.5);fixture.release('right')})
 const local=(await snap()).x-400;check(Math.abs(local/dry-.85)<.005,'overlapping local soup puddles apply only one 15% slow')
 await ev(()=>{fixture.setPuddles([])})
 const five=await ev(()=>fixture.fiveDepletions())
 console.log('FIVE REAL DEPLETIONS',JSON.stringify(five))
 check(five.cycles.every((c,i)=>Math.abs(c.empty.value-100)<1e-7&&c.empty.sins===i+1&&c.empty.poisoned&&c.empty.stacks===i+1),'five continuous real-hit cycles increment sin and active poison without requiring recovery')
 check(five.cycles.slice(1,4).every((c,i)=>c.empty.hp<five.cycles[i].empty.hp),'each distinct stack inflicts ongoing poison damage')
 check(Math.abs(five.seconds-25)<.001&&five.hp>0&&five.bossHP>0,'continuous-hit controlled-clock five-cycle sequence remains alive')
 await ev(()=>fixture.advance(.02))
 s=await snap();check(s.boss.state==='executePull','sin ×5 immediately triggers execution')
 await ev(()=>fixture.advance(.75));s=await snap();check(s.boss.state==='executeRaise'&&Math.abs(s.x-(s.boss.x+s.boss.dir*110))<1,'execution pulls player in front then raises sword')
 await p.waitForTimeout(120);await p.screenshot({path:join(evidence,'execute-raise.png')})
 await ev(()=>fixture.advance(.8));s=await snap();check(s.boss.state==='executeSlash','execution uses a heavy slash, no dialog')
 await p.waitForTimeout(120);await p.screenshot({path:join(evidence,'execute-slash.png')})
 await ev(()=>fixture.advance(1))
 await p.getByText('挑战失败',{exact:true}).waitFor({timeout:8000});s=await snap();check(s.hp===0&&s.ended&&s.kills===17,'execution triggers regular host defeat')
 await p.getByText('玩小游戏变强').click()
 await p.frameLocator('iframe:visible').locator('#start').waitFor({timeout:10000})
 const mini=p.frames().find(k=>k!==f&&k!==p.mainFrame())
 // Test fixture only: bypass mini challenge win condition, then use real host reward and revive.
 await mini.evaluate(()=>miniGame.win())
 await p.getByRole('button',{name:/体魄/}).click()
 await f.waitForFunction(()=>mushroomDebug.snapshot().boss?.bar===1&&!mushroomDebug.snapshot().ended)
 s=await snap();check(s.boss.hp===760&&s.mercy.sins===0&&s.mercy.value===100&&s.hp===s.maxHP&&s.kills===17&&s.vfx.active===0&&s.vfx.kick===0,'shared mini reward revives to full phase one, preserves seventeen kills and resets guilt')
 check((await f.evaluate(()=>run.revivesLeft))===4,'exactly one shared revive consumed')
 // Phase-one fifth sin comes from a genuine effective hit, then the
 // exact transform boundary must lock before any player input or ordinary P2 attack.
 await ev(()=>{fixture.setBoss({state:'walk',cd:90});fixture.setMercy({sins:4,value:.1,poisoned:false,drain:0,rest:0});fixture.hit(1);fixture.advance(.1)})
 s=await snap();check(s.boss.bar===1&&s.mercy.sins===5&&s.mercy.poisoned&&!s.ended,'phase-one real hit crosses sin 4→5 but does not execute until phase two')
 await ev(()=>{fixture.setHP(mushroomDebug.snapshot().maxHP);fixture.hit(10000);fixture.advance(2.79)})
 s=await snap();check(s.film>0&&s.boss.bar===2&&s.boss.hp===1260&&s.kills===17&&s.mercy.sins===5,'five accumulated sins persist through locked transform')
 await ev(()=>{fixture.press('jab');fixture.hit(10000);fixture.advance(.03)})
 s=await snap();check(!s.film&&s.boss.state==='executePull'&&s.boss.hp===1260&&s.kills===17&&!s.move,'same transform completion tick begins execution before ordinary attack or player damage')
 await ev(()=>{fixture.press('punch');fixture.press('field');fixture.hit(10000);fixture.advance(.7)})
 s=await snap();check(s.boss.state==='executeRaise'&&s.boss.hp===1260&&s.hp===s.maxHP&&!s.move,'execution locks all attempted attacks and raises sword over a full-HP player')
 await ev(()=>fixture.advance(1.6))
 await p.getByText('挑战失败',{exact:true}).waitFor({timeout:8000});s=await snap()
 check(s.ended&&s.hp===0&&s.kills===17,'phase-one sins execute full-health player through regular defeat')
 await p.getByText('玩小游戏变强').click()
 await p.frameLocator('iframe:visible').locator('#start').waitFor({timeout:10000})
 const mini2=p.frames().find(k=>k!==f&&k!==p.mainFrame())
 await mini2.evaluate(()=>miniGame.win())
 await p.getByRole('button',{name:/体魄/}).click()
 await f.waitForFunction(()=>mushroomDebug.snapshot().boss?.bar===1&&!mushroomDebug.snapshot().ended)
 s=await snap();check(s.boss.hp===760&&s.mercy.sins===0&&s.mercy.value===100&&s.kills===17&&s.hp===s.maxHP,'second revive again resets full phase one and sin count')
 check((await f.evaluate(()=>run.revivesLeft))===3,'two ordinary defeats consume exactly two revives')
 // Boss bar transition after revive, final bar counts once.
 await ev(()=>{fixture.hit(10000);fixture.advance(2.9);fixture.prepareGuard();fixture.hit(10000)})
 s=await snap();check(s.kills===18&&s.boss.hp===0,'lethal hit through guard settles exactly eighteen kills')
 check(s.boss.sprite.phase===2&&s.boss.sprite.pose==='dead'&&s.boss.sprite.asset==='boss-p2','final fallen sprite uses phase two atlas')
 await p.waitForTimeout(90);await p.screenshot({path:join(evidence,'face-p2-dead.png')})
 const fallenAudit={name:'face-p2-dead',sprite:s.boss.sprite,x:s.boss.x,z:s.boss.z,h:s.boss.h}
 await ev(()=>fixture.advance(2));await p.getByText(/通关成功|挑战完成/).first().waitFor({timeout:5000})
 // Independently verify the shared sword counters on another normal selection.
 const q=await browser.newPage({viewport:{width:1280,height:720}})
 q.on('pageerror',e=>errors.push(e.message))
 await q.goto(pathToFileURL(out).href)
 await q.getByText('麦给',{exact:true}).click()
 await q.locator('.loading').waitFor({state:'detached'})
 const mf=q.frames()[1];await mf.waitForFunction(()=>window.fixture)
 await mf.locator('canvas').click({position:{x:205,y:635}})
 const mv=fn=>mf.evaluate(fn),ms=()=>mv(()=>mushroomDebug.snapshot())
 const flash=await mv(()=>fixture.dashNoContact())
 console.log('SWORD FLASH NO CONTACT',JSON.stringify(flash))
 check(flash.value===50&&flash.rest>1&&flash.drain===0,'麦给 active sword flash delays recovery even on miss without consuming mercy')
 await mv(()=>{fixture.start();fixture.setBoss({state:'wind',attack:'slash',left:.1,duration:.56});fixture.damagePlayer(10);fixture.press('lasso');fixture.release('lasso');fixture.advance(.2)})
 let m=await ms();check(m.boss.state==='dizzy'&&m.boss.stun>0,'shared 麦给 F stuns boss before attack is released')
 await mv(()=>fixture.advance(.4));m=await ms();check(m.boss.hp<760,'shared 麦给 F pulls and damages boss')
 await mv(()=>{fixture.hit(10000);fixture.advance(2.9);fixture.prepareGuard();fixture.setPlayer({dir:1,z:0,vz:0,stun:0});fixture.setEnergy(100);fixture.press('field');fixture.release('field');fixture.advance(.85)})
 m=await ms();check(m.boss.state==='dizzy'&&m.boss.left>1&&m.boss.guardHits>0,'麦给大招穿过格挡并保留1.5秒眩晕')
 await q.close()
 // Visual stage: actual attacks use real state/attackRelease and draw on the full
 // game's Canvas. Fixture skips waiting for the AI rotation; no picture mockups.
 const v=await browser.newPage({viewport:{width:1280,height:720}})
 v.on('pageerror',e=>errors.push(e.message))
 await v.goto(pathToFileURL(out).href);await v.locator('select').nth(0).selectOption('20')
 await v.getByText('冷面俊男',{exact:true}).click();await v.locator('.loading').waitFor({state:'detached'})
 const vf=v.frames()[1];await vf.waitForFunction(()=>window.fixture);await vf.locator('canvas').click({position:{x:205,y:635}})
 const vv=fn=>vf.evaluate(fn),vs=()=>vv(()=>mushroomDebug.snapshot())
 const captures=[]
 const facePoses=new Set()
 const shot=async(name)=>{
   await v.waitForTimeout(75);await v.screenshot({path:join(evidence,name+'.png')})
   const timing=await vv(()=>fixture.measure(24)),s=await vs()
   if(s.boss?.bar===2&&s.film<=1.05){
     const src=s.boss.sprite
     assert.equal(src.phase,2,name+' phase');assert.equal(src.asset,'boss-p2',name+' source atlas')
     assert.equal(src.dir,s.boss.dir,name+' facing source selector');assert.equal(src.flipX,-src.dir,name+' left-source mirror')
     facePoses.add(src.pose)
   }
   captures.push({name,timing,pose:s.boss?.sprite?.pose,sprite:s.boss?.sprite,x:s.boss?.x,z:s.boss?.z,h:s.boss?.h})
 }
 await vv(()=>{fixture.street();fixture.start();fixture.cast('slash',120);fixture.advance(.66)})
 check((await vs()).fx.includes('boss-slash'),'P1 short blade sweep effect at actual release');await shot('vfx-p1-slash')
 await vv(()=>{fixture.cast('jump',250);fixture.advance(1.48)})
 check((await vs()).fx.includes('boss-jump-impact'),'P1 jump impact FX at actual landing');await shot('vfx-p1-jump')
 await vv(()=>{fixture.cast('cry',175);fixture.advance(.16)})
 check(!(await vv(()=>fixture.tauntVisual())).visible,'player aura absent before actual cry release');await shot('vfx-p1-cry-before')
 await vv(()=>fixture.advance(.4))
 check((await vs()).boss.state==='cry'&&(await vv(()=>fixture.tauntVisual())).visible,'P1 actual cry concurrently shows player status aura');await shot('vfx-p1-cry')
 const tell=await vv(()=>fixture.tauntVisual())
 await vv(()=>{fixture.setPaused(true);fixture.advance(.4)})
 check((await vv(()=>fixture.tauntVisual())).visible&&(await vv(()=>fixture.tauntVisual())).time===tell.time,'paused cry status persists with its animation clock frozen')
 await vv(()=>{fixture.setPaused(false);fixture.cryInterrupted()})
 check(!(await vv(()=>fixture.tauntVisual())).visible,'stun clears player aura immediately');await shot('vfx-p1-cry-after')
 await vv(()=>{fixture.cast('poison',195);fixture.advance(1.03)})
 check((await vs()).boss.venom>0&&(await vs()).fx.includes('boss-poison'),'P1 blade coat FX on actual poison release');await shot('vfx-p1-poison')
 await vv(()=>{fixture.hit(10000);fixture.advance(1.86)})
 check((await vs()).fx.includes('boss-growth'),'P2 transformation aura follows actual growth');await shot('vfx-transform')
 await vv(()=>fixture.advance(1.05));await shot('face-p2-idle')
 await vv(()=>{fixture.setBoss({x:320,z:0,state:'walk',cd:90});fixture.setPlayer({x:760,z:0,vz:0,dx:0});fixture.advance(.1)})
 check((await vs()).boss.sprite.dir===1&&(await vs()).boss.sprite.flipX===-1,'phase two mirrors correctly when player crosses to the right')
 await shot('face-p2-idle-facing-right')
 await vv(()=>{fixture.cast('slash',200);fixture.advance(.28)});await shot('face-p2-attack-windup')
 await vv(()=>fixture.advance(.50))
 check((await vs()).fx.includes('boss-slash'),'P2 long sword release FX');await shot('vfx-p2-slash')
 await vv(()=>{fixture.cast('block',150);fixture.advance(.38);fixture.hit(40);fixture.advance(.09)})
 check((await vs()).fx.includes('guard-spark'),'P2 guard collision impact FX');await shot('vfx-p2-guard')
 await vv(()=>{fixture.cast('thrust',220);fixture.advance(.35)});await shot('face-p2-thrust-windup')
 await vv(()=>fixture.advance(.57))
 check((await vs()).boss.state==='thrust','P2 thrust trail while moving');await shot('vfx-p2-thrust')
 await vv(()=>{fixture.setBoss({state:'walk',cd:90,z:0});fixture.hit(10);fixture.advance(.06)})
 check((await vs()).boss.sprite.pose==='hurt','actual damage uses phase two hurt sprite');await shot('face-p2-hurt')
 await vv(()=>{fixture.cast('chain',455);fixture.advance(.7)});await shot('vfx-chain-wind')
 await vv(()=>fixture.advance(.64))
 check((await vs()).boss.state==='chain','chain head/links while traveling');await shot('vfx-chain-release')
 await vv(()=>fixture.advance(.14))
 check((await vs()).boss.state==='pull'&&(await vs()).fx.includes('boss-chain-hit'),'chain contact FX');await shot('vfx-chain-pull')
 await vv(()=>fixture.advance(.84))
 check((await vs()).boss.state==='barrage','all three barrage glyphs appear in actual captive state');await shot('vfx-barrage-ready')
 await vv(()=>fixture.advance(.23));await shot('vfx-barrage-flight')
 await vv(()=>fixture.advance(.34))
 check((await vs()).fx.includes('boss-barrage-impact'),'barrage physical hit FX synchronized');await shot('vfx-barrage-hit')
 await vv(()=>fixture.advance(2.5))
 await vv(()=>{fixture.cast('soup',250);fixture.advance(1.3)})
 check((await vs()).pool>0&&(await vs()).fx.includes('boss-soup-impact'),'soup front from actual sword impact');await shot('vfx-soup')
 await vv(()=>{fixture.setMercy({sins:5,value:0,poisoned:true});fixture.advance(.25)})
 check((await vs()).boss.state==='executePull','execution suction FX at actual pull');await shot('vfx-execute-pull')
 await vv(()=>fixture.advance(.72))
 check((await vs()).boss.state==='executeRaise','execution charged blade in raise state');await shot('vfx-execute-raise')
 await vv(()=>fixture.advance(.68))
 check((await vs()).boss.state==='executeSlash'&&(await vs()).fx.includes('execution-blast'),'execution slash FX exactly at release');await shot('vfx-execute-slash')
 check((await vs()).vfx.active<=28,'visual event budget bounded')
 for(const name of ['idle','attackWindup','attack','thrustWindup','thrust','block','chainWindup','chain','groundSword','executePoint','executeRaise','executeSlash','hurt']){
   assert.ok(facePoses.has(name),'actual rendered phase2 pose not visited: '+name)
 }
 check(facePoses.size>=13,'all 13 live phase two poses rendered from phase two atlas, plus fallen pose above')
 fs.writeFileSync(join(evidence,'visual-audit.json'),JSON.stringify([...captures,fallenAudit],null,2))
 console.log('VISUAL CPU timings (ms, draw submission only)',JSON.stringify(captures.map(({name,timing,pose})=>({name,timing,pose}))))
 if(process.env.RECORD==='1'){
   // Deterministic screen capture of the actual Canvas at 24fps. No new animation,
   // image synthesis or altered game timing; only the visual fixture selects moves.
   const frameDir=fs.mkdtempSync(join(tmpdir(),'mushroom-vfx-frames-'))
   let index=0
   const record=async count=>{
     for(let i=0;i<count;i++){
       const jpeg=await vv(()=>{fixture.advance(1/24);return fixture.exportFrame()})
       fs.writeFileSync(join(frameDir,String(index++).padStart(4,'0')+'.jpg'),Buffer.from(jpeg.split(',')[1],'base64'))
     }
   }
   try{
     await vv(()=>{fixture.start();fixture.setPlayer({x:460,z:0,vz:0,dx:0,immune:0});fixture.hit(10000)})
     await record(68)
     await vv(()=>fixture.cast('slash',200));await record(26)
     await vv(()=>fixture.setMercy({sins:5,value:0,poisoned:true}))
     await record(48)
     const dest=join(evidence,'菌街审判者VFX2_实际画布演出.mp4')
     const encoded=spawnSync('ffmpeg',['-v','error','-y','-framerate','24','-i',join(frameDir,'%04d.jpg'),'-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-movflags','+faststart','-an',dest],{encoding:'utf8'})
     assert.equal(encoded.status,0,encoded.stderr||'ffmpeg encoding failed')
     console.log('ACTUAL CANVAS RECORDING',dest,index,'frames at 24fps')
   }finally{fs.rmSync(frameDir,{recursive:true,force:true})}
 }
 await v.close()
 // Real host reward binding on the trusted new-main runtime.
 const rewardPage=await browser.newPage({viewport:{width:1280,height:720}})
 rewardPage.on('pageerror',e=>errors.push(e.message))
 await rewardPage.goto(pathToFileURL(out).href);await rewardPage.locator('select').nth(0).selectOption('10')
 await rewardPage.getByText('冷面俊男',{exact:true}).click();await rewardPage.locator('.loading').waitFor({state:'detached'})
 const rf=rewardPage.frames()[1];await rf.waitForFunction(()=>window.fixture)
 const rv=fn=>rf.evaluate(fn),rs=()=>rv(()=>mushroomDebug.snapshot())
 if(await rv(()=>typeof Training!=='undefined')){
   const {pre,frozen,blocked}=await rv(()=>fixture.trainingSetup())
   check(pre.trainingPaused&&pre.kills===4&&pre.foes.some(e=>e.hp>0)&&pre.orbs.length===1,'real four kills request automatic training while another live foe and orb exist')
   check(frozen.hp===pre.hp&&frozen.mercy.value===pre.mercy.value&&JSON.stringify(frozen.foes)===JSON.stringify(pre.foes)&&frozen.orbs[0].hold===0&&blocked.before===blocked.after&&blocked.kills===4,'training locks same-frame combat, mercy, orb hold and follow-up hits before host response')
   await rf.waitForFunction(()=>{const s=mushroomDebug.snapshot();return !s.trainingPaused&&Object.values(s.skill).reduce((n,v)=>n+v.level,0)===1})
   let after=await rs(),id=Object.keys(after.skill).find(k=>after.skill[k].level===1)
   check(!after.paused&&after.skill[id].level===1&&after.orbs.length===1&&!await rewardPage.locator('.skill-layer').count(),'automatic host upgrade immediately synchronizes skills, no modal/ordinary pause or auto pickup')
   await rf.locator('canvas').click({position:{x:205,y:635}})
   await rv(()=>fixture.preparePickup())
   await rv(()=>fixture.advance(.3))
   check((await rs()).orbs[0].hold===0&&!await rewardPage.locator('.hex-layer:not(.skill-layer)').count(),'no J held: nearby orb remains uncollected')
   await rewardPage.keyboard.down('j');await rv(()=>fixture.advance(.79))
   const partial=await rs(),hidden=await rv(()=>fixture.pickupText())
   check(partial.orbs[0].hold>.75&&partial.orbs[0].hold<.8&&!partial.move&&hidden.pick===null&&!hidden.text.includes('拾取'),'short real J collects under .8s without attacking or showing progress')
   await rv(()=>fixture.advance(.03));const shown=await rv(()=>fixture.pickupText())
   check(shown.pick>0&&shown.pick<.1&&shown.text.filter(x=>x==='拾取').length===1&&!shown.text.includes('长按 J'),'from .8s only attack button shows actual pickup progress')
   await rewardPage.keyboard.up('j')
   check((await rs()).orbs[0].hold===0,'physical release clears orb hold immediately')
   await rv(()=>fixture.preparePickup(true));const before=(await rs()).foes[0].hp
   await rewardPage.keyboard.down('j');await rv(()=>fixture.advance(.27));await rewardPage.keyboard.up('j')
   let fighting=await rs()
   check(fighting.foes[0].hp<before&&fighting.orbs[0].hold===0&&!fighting.hexPaused,'real J next to enemy and orb still deals damage, no pickup')
   await rv(()=>fixture.preparePickup());await rewardPage.keyboard.down('j');await rv(()=>fixture.advance(.2))
   await rewardPage.keyboard.down('d');await rv(()=>fixture.advance(.15))
   check((await rs()).orbs[0].hold===0&&(await rs()).x>340,'physical movement interrupts hold and preserves combat')
   await rewardPage.keyboard.up('j');await rewardPage.keyboard.up('d')
   await rv(()=>fixture.preparePickup());await rewardPage.keyboard.down('j');await rv(()=>fixture.advance(.20));await rv(()=>{fixture.setPlayer({x:100});fixture.advance(.15)})
   check((await rs()).orbs[0].hold===0,'leaving nearby radius breaks partial hold even while button held')
   await rewardPage.keyboard.up('j')
   await rv(()=>fixture.preparePickup());await rewardPage.keyboard.down('j');await rv(()=>fixture.advance(1.4));await rewardPage.keyboard.press('p')
   check((await rs()).paused&&(await rs()).orbs[0].hold===0,'1.4s pickup pause clears immediately')
   await rewardPage.keyboard.up('j');await rewardPage.keyboard.press('p')
   await rewardPage.keyboard.down('j');await rv(()=>fixture.advance(1.49))
   check(!(await rs()).hexPaused&&(await rs()).orbs[0].hold<1.5,'after pause fresh hold still incomplete at 1.49s')
   await rv(()=>fixture.advance(.02));await rewardPage.keyboard.up('j')
   await rewardPage.locator('.hex-layer:not(.skill-layer)').waitFor()
   after=await rs();check(after.hexPaused&&after.orbs.length===0,'continuous J 1.5s opens exactly one real host Hex choice')
   await rewardPage.locator('.hex-layer:not(.skill-layer) .hex-choice').first().click()
   await rewardPage.locator('.hex-layer:not(.skill-layer)').waitFor({state:'detached'})
   await rf.waitForFunction(()=>!mushroomDebug.snapshot().hexPaused)
   const x=(await rs()).x;await rv(()=>{fixture.press('right');fixture.advance(.3);fixture.release('right')})
   check((await rs()).x>x+40,'after chained skill and Hex choice actual movement resumes')
   // Normal loss and host revive after the actual automatically granted skill. Mini-game win
   // is injected just as in the existing isolated boss death fixture.
   await rv(()=>{fixture.start();fixture.setHP(0);fixture.advance(.02)})
   await rewardPage.getByText('挑战失败',{exact:true}).waitFor()
   await rewardPage.getByText('玩小游戏变强').click()
   await rewardPage.frameLocator('iframe:visible').locator('#start').waitFor()
   const rewardMini=rewardPage.frames().find(k=>k!==rf&&k!==rewardPage.mainFrame())
   await rewardMini.evaluate(()=>miniGame.win())
   await rewardPage.getByRole('button',{name:/体魄/}).click()
   await rf.waitForFunction(()=>!mushroomDebug.snapshot().ended)
   const revived=await rs()
   check(!revived.trainingPaused&&!revived.hexPaused&&!revived.paused&&revived.skill[id].level===1&&revived.hp===revived.maxHP,'real host revive preserves chosen training and unlocks simulation')
   const rx=revived.x;await rv(()=>{fixture.press('right');fixture.advance(.3);fixture.release('right')})
   check((await rs()).x>rx+40,'revived player accepts actual movement without stale reward locks')

 }
 await rewardPage.close()
 // All four sprites use actual atlas-specific taunt spacing and the real
 // shared jab hit pipeline. Draft roles are selectable only in this fixture.
 for(const [name,expected] of [['冷面俊男',158],['麦给',172],['翘不惹',154],['萧承煦',155]]){
   const spacingPage=await browser.newPage({viewport:{width:1280,height:720}})
   spacingPage.on('pageerror',e=>errors.push(e.message))
   await spacingPage.goto(pathToFileURL(out).href)
   await spacingPage.getByText(name,{exact:true}).click();await spacingPage.locator('.loading').waitFor({state:'detached'})
   const sf=spacingPage.frames()[1];await sf.waitForFunction(()=>window.fixture)
   await sf.locator('canvas').click({position:{x:205,y:635}})
   await sf.evaluate(()=>{fixture.street();fixture.start()})
   const proof=await sf.evaluate(()=>fixture.crySpacing())
   console.log('CRY SPACING',name,JSON.stringify(proof))
   check(proof.reach===expected,name+' atlas-specific center spacing')
   for(const q of proof.cases){
     if(q.stop){
       check(Math.abs(q.stop.d-q.side*expected)<.01&&q.stop.face===-q.side&&q.stop.bface===q.side&&q.stop.mercy===100&&q.still.x===q.stop.x,name+' position stable with opposing input side '+q.side)
       check(q.attack.damage>0&&q.attack.drain>0&&Math.abs(q.attack.d-q.side*expected)<.01,name+' real jab reaches at safe gap side '+q.side)
       check(Math.abs(q.follow.d-q.side*expected)<.05&&Math.abs(q.delta-22*q.side)<.5,name+' moving boss keeps same side without crossing '+q.side)
     }else if(q.begin){
       check(Math.abs(q.first.x-q.begin.x)<10&&Math.abs(q.separated.d-q.side*expected)<.02,name+' existing overlap separates gradually without side swap '+q.side)
     }else{
       check(Math.abs(q.edgeFirst.bx-q.edgeBegin.bx)<10&&Math.abs(q.edge.d-q.side*expected)<.05&&q.edge.x>=56&&q.edge.x<=1224,name+' wall space opens without teleport side '+q.side)
     }
   }
   await sf.evaluate(()=>{fixture.cryPlayer(250);fixture.advance(.65)})
   await spacingPage.screenshot({path:join(evidence,'cry-spacing-'+name+'.png')})
   await spacingPage.close()
 }
 // Mobile emulation: real pointer/touch events and the real rotated-canvas
 // computation, including the film freeze and active chain rendering.
 if(process.env.MOBILE==='1'||process.argv.includes('--mobile')){
   for(const [layout,viewport,hero] of [['landscape',{width:844,height:390},'麦给'],['portrait',{width:390,height:844},'萧承煦']]){
     const mobile=await browser.newPage({viewport,hasTouch:true,isMobile:true,deviceScaleFactor:1})
     mobile.on('pageerror',e=>errors.push(e.message))
     await mobile.goto(pathToFileURL(out).href)
     await mobile.getByText(hero,{exact:true}).tap();await mobile.locator('.loading').waitFor({state:'detached'})
     const mf=mobile.frames()[1];await mf.waitForFunction(()=>window.fixture)
     const session=await mobile.context().newCDPSession(mobile)
     const coord=async(x,y)=>{
       const rect=await mf.locator('canvas').boundingBox()
       return layout==='portrait'?{x:rect.x+(1-y/720)*rect.width,y:rect.y+x/1280*rect.height}:{x:rect.x+x/1280*rect.width,y:rect.y+y/720*rect.height}
     }
     const mv=fn=>mf.evaluate(fn),ms=()=>mv(()=>mushroomDebug.snapshot())
     await mv(()=>fixture.setOrb())
     const jab=await coord(1100,610)
     await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[jab]})
     await mv(()=>fixture.advance(.2))
     check((await ms()).orbs[0].hold>0,layout+' real touch J accumulates orb hold')
     await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
     check((await ms()).orbs[0].hold===0,layout+' real touch release clears partial pickup')
     await mv(()=>fixture.setOrb())
     await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[jab]})
     await mv(()=>fixture.advance(.81))
     const pickUI=await mv(()=>fixture.pickupText())
     check(pickUI.pick>0&&pickUI.text.filter(x=>x==='拾取').length===1,layout+' .8s actual pickup hint resides on attack button')
     await mv(()=>fixture.advance(.70))
     await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
     await mobile.locator('.hex-layer:not(.skill-layer)').waitFor()
     check((await ms()).hexPaused,layout+' 1.5s touch hold opens real host reward')
     await mobile.locator('.hex-layer:not(.skill-layer) .hex-choice').first().tap()
     await mobile.locator('.hex-layer:not(.skill-layer)').waitFor({state:'detached'})
     await mf.waitForFunction(()=>!mushroomDebug.snapshot().hexPaused)
     await mv(()=>fixture.preparePickup(true))
     const targetHealth=(await ms()).foes[0].hp
     await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[jab]})
     await mv(()=>fixture.advance(.27))
     await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
     const hitProbe=await ms()
     check(hitProbe.foes[0].hp<targetHealth&&!hitProbe.hexPaused&&hitProbe.orbs[0].hold===0,layout+' touch attack with enemy and orb is combat first')
     await mv(()=>fixture.start())
     const before=await ms(),right=await coord(222,626)
     await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[right]})
     await mv(()=>fixture.advance(.3))
     await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
     check((await ms()).x>before.x+40,layout+' real touch right pad moves')
     await mv(()=>fixture.cryPlayer(220))
     const left=await coord(86,626)
     await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[left]})
     await mv(()=>fixture.advance(.45))
     let t=await ms()
     check(t.x>750&&Math.abs(t.boss.x-t.x-(hero==='麦给'?172:155))<1&&t.mercy.value===100,layout+' opposing touch pad still pulled toward safe gap without drain')
     await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
     const hp=t.boss.hp
     await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[jab]})
     await mv(()=>fixture.advance(.55))
     await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
     t=await ms();check(t.boss.hp<hp&&t.mercy.value<100&&t.mercy.drain>0,layout+' touch J remains active during cry and valid hit drains mercy')
     await mv(()=>fixture.cryInterrupted())

     await mv(()=>{fixture.hit(10000);fixture.advance(1.86)})
     const pre=await ms(),pause=await coord(1220,55)
     await mobile.touchscreen.tap(pause.x,pause.y);await mv(()=>fixture.advance(.38))
     let m=await ms();check(m.paused&&m.film===pre.film&&m.vfx.kick===pre.vfx.kick,layout+' touch pause freezes cinematic/VFX')
     await mobile.touchscreen.tap(pause.x,pause.y);await mv(()=>fixture.advance(1.06))
     await mv(()=>{fixture.cast('chain',455);fixture.advance(1.34)})
     m=await ms();check(!m.paused&&m.boss.state==='chain'&&m.vfx.active<=28,layout+' chain VFX resumes')
     await mobile.waitForTimeout(90);await mobile.screenshot({path:join(evidence,'vfx-mobile-'+layout+'.png')})
     const raf=await mv(()=>new Promise(resolve=>{
       const samples=[];let last
       function frameSample(t){if(last!==undefined)samples.push(t-last);last=t
         if(samples.length<60)requestAnimationFrame(frameSample)
         else{samples.sort((a,b)=>a-b);resolve({median:samples[30],p95:samples[57],max:samples[59]})}}
       requestAnimationFrame(frameSample)
     }))
     console.log('MOBILE RAF (emulated, ms)',layout,JSON.stringify(raf))
     await mobile.close()
   }
 }
 check(errors.length===0,'no page errors')
 console.log('ALL FIXTURE CHECKS',tests,'evidence:',evidence)
}finally{console.log('FINAL',await snap().catch(()=>null),'BODY',await p.locator('body').innerText());await browser.close();fs.rmSync(out,{force:true})}
