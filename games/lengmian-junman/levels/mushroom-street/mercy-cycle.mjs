// Test-only browser fixture; real shared damage and key handlers, synthetic
// durable passive target so a long attack can be measured independent of death.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {pack,launcher} from '../../platform/levels.mjs'
const baseline=process.env.BASELINE==='1',evidence=process.env.EVIDENCE_DIR||join(tmpdir(),'mercy-cycle')
mkdirSync(evidence,{recursive:true})
const original=pack('mushroom-street'),[id,source]=JSON.parse('['+original.bundle.slice('window.registerLevel('.length,-1)+']')
const hook=`
const qaAdvance=n=>{for(let i=0;i<n&&!ended;i++)update(1/120);render()}
const qaHit=(e= boss,damage=1)=>hit(e,{type:'jab',dir:sign(e.x-me.x),attack:Object.assign(level.attack(damage),{type:'jab'}),base:damage,heavy:false})
const qaTick=n=>{for(let i=0;i<n;i++)tickMercy(1/120)}
const qaState=()=>({value:mercy.value,sins:mercy.sins,poisoned:mercy.poisoned,stacks:mercy.stacks??(mercy.poisoned?1:0),purify:mercy.purify??null,weapon:mercy.weapon,tick:mercy.tick,rest:mercy.rest,drain:mercy.drain,attack:p.attack,hp:p.hp,bossHP:boss?.hp,bossBar:boss?.bar,bossState:boss?.state,film,ended,time})
Object.defineProperty(window,'mercyFixture',{value:{
 prep(cry=true){
   resetMercy();startBoss();started=true;paused=ended=false;p.hp=p.maxHp
   // Extremely durable, nonattacking B1 target. Intent: measure legitimate
   // repeated J hits instead of instantly killing a 760-HP gameplay boss.
   boss.hp=boss.max=50000;boss.cd=999;boss.x=890;boss.stun=0
   me.x=boss.x-tauntReach();me.dir=1;me.z=me.vz=me.dx=me.stun=0
   state(boss,cry?'cry':'recover',999);render()
 },
 advance:qaAdvance,snapshot:qaState,
 rates(){
   this.prep(false);let rows=[]
   for(let j=0;j<260;j++){qaHit();qaTick(12);if((j+1)%50===0)rows.push(qaState())}
   return rows
 },
 recover(){const initial=qaState();qaTick(179);const waiting=qaState();qaTick(240);const middle=qaState();qaTick(120);return {initial,waiting,middle,done:qaState()}},
 boundary(){this.prep(false);mercy.value=.05;qaHit();qaTick(1);return qaState()},
 dot(){this.prep(false);mercy.value=.05;qaHit();qaTick(1);const a=qaState();qaTick(60);mercy.value=.05;qaHit();qaTick(1);qaTick(59);const b=qaState();qaTick(120);return {a,b,c:qaState()}},
 purify(){this.prep(false);for(let j=0;j<150;j++){qaHit();qaTick(12)};const before=qaState();qaTick(425);const clean=qaState();for(let j=0;j<50;j++){qaHit();qaTick(12)};return {before,clean,newCycle:qaState()}},
 empty(){this.prep(false);clearAction();me.x=50;boss.x=1200;boss.cd=999;state(boss,'recover',999);render()},
 blade(){this.prep(false);mercy.weapon=5;mercy.value=.05;qaHit();qaTick(1);const a=qaState();qaTick(120);return {a,b:qaState()}},
 phase1(){this.prep(false);for(let j=0;j<250;j++){qaHit();qaTick(12)};const five=qaState();qaHit(boss,999999);qaAdvance(340);return {five,transition:qaState()}},
 signatureBond(){this.prep(false);const cards=hero==='maigei'?['maigei-jReach','gongji']:['qishi','wushuang'];Hex.attach({...Hex.begin(),kept:cards},hero);fx=[];for(let i=0;i<6;i++)qaHit(boss,10);render();const result={signature:fx.filter(f=>f.kind==='signature').length,bonds:fx.filter(f=>f.kind==='bond').map(f=>f.bond.id)};Hex.attach(Hex.begin(),hero);return result},
 attackScale(){this.prep(false);const base=p.attack;const before=boss.hp;qaHit(boss,20);const clean=before-boss.hp;for(let j=0;j<150;j++){qaHit();qaTick(12)}const stackedBefore=boss.hp;qaHit(boss,20);return {base,clean,stacked:stackedBefore-boss.hp,stacks:mercy.stacks}},
 haloPrep(){this.prep(false);qaHit(boss,999999);qaAdvance(340);resetMercy();clearAction();fx=[];shake=0;impactCam.left=0;boss.x=640;boss.z=0;boss.dir=-1;state(boss,'walk',999);boss.cd=999;me.x=220;me.z=0;render()},
 halo(n){mercy.sins=n;render();const sample=ctx.getImageData(430,185,420,340).data;let brightness=0,count=0;for(let y=0;y<340;y++)for(let x=0;x<420;x++){if(x>=112&&x<308)continue;const i=4*(y*420+x);brightness+=.2126*sample[i]+.7152*sample[i+1]+.0722*sample[i+2];count++}return {sins:n,brightness:brightness/count}},
 judgeHit(n,bar,kind,mode='plain'){this.prep(false);if(bar===2){qaHit(boss,999999);qaAdvance(340)}resetMercy();mercy.sins=n;Hex.attach({...Hex.begin(),kept:mode==='shield'?['common-field-shield']:mode==='reduce'?['tiegu']:[]},hero);p.hp=p.maxHp;p.shield=0;if(mode==='shield'){Hex.tick(p,8.01,{standing:false,inField:false});Hex.fieldStart(p)}const initialShield=p.shield||0,before=p.hp;Object.assign(me,{x:665,z:0,vz:0,dx:0,immune:0,stun:0});Object.assign(boss,{x:600,z:0,dir:1,cd:999,stun:0});beginBossAttack(boss,kind);attackRelease(boss);if(kind==='thrust')bossStep(1/120);if(kind==='jump')bossStep(.7);const r={bar,n,kind,damage:before-p.hp,initialShield,shield:p.shield};Hex.attach(Hex.begin(),hero);return r},
 chainDamage(max,mode='plain',sin=0){this.prep(false);qaHit(boss,999999);qaAdvance(340);resetMercy();mercy.sins=sin;p.maxHp=p.hp=max;p.shield=0;me.immune=0;Hex.attach({...Hex.begin(),kept:mode==='shield'?['common-field-shield']:mode==='reduce'?['tiegu']:[]});if(mode==='shield'){Hex.tick(p,8.01,{standing:false,inField:false});Hex.fieldStart(p)};const initialShield=p.shield||0,before=p.hp;attachChain(boss);const caught=p.hp;qaAdvance(430);const result={max,before,caught,hp:p.hp,initialShield,shield:p.shield,hits:boss.barrageHits};Hex.attach(Hex.begin());return result},
 priority(){this.prep(false);qaHit(boss,999999);qaAdvance(340);mercy.sins=4;mercy.value=.05;mercy.stacks=4;mercy.poisoned=true;mercy.tick=.001;p.hp=1;state(boss,'block',99);qaHit();qaAdvance(1);return qaState()},
 phase2(){this.prep(false);qaHit(boss,999999);qaAdvance(340);boss.hp=boss.max=50000;state(boss,'block',999);boss.cd=999;let rows=[];for(let j=0;j<250;j++){qaHit();qaTick(12);if((j+1)%50===0)rows.push(qaState())}const before=qaState();qaAdvance(1);return {rows,before,after:qaState()}},
 paused(){paused=true;const a=qaState();qaAdvance(120);paused=false;return {a,b:qaState()}}
}})
`
const page=source.replace('// Debug-only introspection, no formal-save mutation.',hook+'\n// Debug-only introspection, no formal-save mutation.').replace('for(let i=0;i<n&&!ended;i++)update(dt/n);','/* test fixture owns deterministic clock */')
const testLevel={...original,bundle:'window.registerLevel('+JSON.stringify(id)+','+JSON.stringify(page).replaceAll('<','\\u003c')+')'}
const out=join(evidence,'mercy-cycle-fixture.html');writeFileSync(out,launcher([testLevel],true,true))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
 for(const hero of ['冷面俊男','麦给']){
   const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];p.on('pageerror',e=>errors.push(e.message))
   await p.goto(pathToFileURL(out).href);await p.locator('select').nth(0).selectOption('20');await p.getByText(hero,{exact:true}).click();await p.locator('.loading').waitFor({state:'detached'});const f=p.frames()[1]
   await f.waitForFunction(()=>window.mercyFixture);await f.locator('canvas').click({position:{x:205,y:635}})
   const ev=fn=>f.evaluate(fn);await ev(()=>mercyFixture.prep());const samples=[]
   await p.keyboard.down('j');for(let i=0;i<16;i++){await ev(()=>mercyFixture.advance(120));samples.push(await ev(()=>mercyFixture.snapshot()))}await p.keyboard.up('j')
   console.log('KEYBOARD',hero,JSON.stringify(samples));await p.screenshot({path:join(evidence,hero+'-continuous.png')})
   assert(samples.at(-1).bossHP<samples[3].bossHP,'real J keeps hitting after first sin')
   if(baseline){assert.equal(samples.at(-1).sins,1);assert.equal(samples.at(-1).value,0);await p.close();continue}
   assert(samples.some(s=>s.sins>=2),'continuous real J crosses second sin')
   assert(samples.filter(s=>s.sins>=1).every(s=>s.poisoned),'automatic refill does not purify poison')
   assert(samples.at(-1).stacks===samples.at(-1).sins,'continuous poison stacks')
   await ev(()=>mercyFixture.advance(540));const realClean=await ev(()=>mercyFixture.snapshot());console.log('REAL RELEASE OBSERVED',hero,JSON.stringify(realClean));assert(!realClean.poisoned&&realClean.stacks===0&&realClean.sins===samples.at(-1).sins,'real key release purifies without losing sin count');console.log('REAL KEY RELEASE',hero,JSON.stringify(realClean))
   await ev(()=>mercyFixture.empty());await p.keyboard.down('j');await ev(()=>mercyFixture.advance(840));await p.keyboard.up('j');const empty=await ev(()=>mercyFixture.snapshot());assert.equal(empty.sins,0);assert.equal(empty.value,100)
   for(const name of ['rates','boundary','dot','purify','blade','phase1','attackScale','priority','signatureBond']){
     const r=await f.evaluate(name=>mercyFixture[name](),name);console.log(name,hero,JSON.stringify(r));
     if(name==='rates'){assert.deepEqual(r.map(s=>s.sins),[1,2,3,4,5]);assert(r.every(s=>Math.abs(s.value-100)<1e-6&&s.poisoned&&s.stacks===s.sins))}
     if(name==='boundary'){assert.equal(r.sins,1);assert(r.value<100&&r.value>99.8&&r.poisoned)}
     if(name==='dot'){assert.equal(r.b.stacks,2);assert.equal(r.a.hp-r.b.hp,4);assert.equal(r.b.hp-r.c.hp,4)}
     if(name==='purify'){assert.equal(r.before.sins,3);assert.equal(r.before.stacks,3);assert.equal(r.clean.sins,3);assert.equal(r.clean.stacks,0);assert(!r.clean.poisoned);assert.equal(r.newCycle.sins,4);assert.equal(r.newCycle.stacks,1)}
     if(name==='blade'){assert.equal(r.a.stacks,1);assert.equal(r.a.hp-r.b.hp,2)}
     if(name==='attackScale'){assert.equal(r.stacks,3);assert.equal(r.clean,Math.round(20*r.base));assert.equal(r.stacked,Math.round(20*r.base*.85))}
     if(name==='signatureBond'){assert(r.signature>0);assert(r.bonds.includes(hero==='麦给'?'bond-maigei-sleeve':'bond-cold-fist'))}
     if(name==='priority'){assert.equal(r.sins,5);assert.equal(r.hp,1);assert.equal(r.bossState,'executePull')}
     if(name==='phase1'){assert.equal(r.five.sins,5);assert.equal(r.five.bossBar,1);assert(!r.five.ended);assert.equal(r.transition.bossBar,2);assert.equal(r.transition.bossState,'executePull')}
   }
   for(const hp of [100,155,195]){const plain=await f.evaluate(hp=>mercyFixture.chainDamage(hp),hp);const shield=await f.evaluate(hp=>mercyFixture.chainDamage(hp,'shield'),hp);const reduction=await f.evaluate(hp=>mercyFixture.chainDamage(hp,'reduce'),hp);console.log('CHAIN PERCENT',hero,JSON.stringify({plain,shield,reduction}));assert.equal(plain.caught,hp);assert.equal(plain.hits,3);assert.equal(plain.hp,hp-3*Math.round(hp*.1));assert.equal(shield.initialShield,18);assert.equal(shield.hp,plain.hp+18);assert.equal(shield.shield,0);assert.equal(reduction.hp,plain.hp+6)}
   for(let n=0;n<=4;n++){const slash=await f.evaluate(n=>mercyFixture.judgeHit(n,2,'slash'),n);const thrust=await f.evaluate(n=>mercyFixture.judgeHit(n,2,'thrust'),n);const p1=await f.evaluate(n=>mercyFixture.judgeHit(n,1,'slash'),n);const firstJump=await f.evaluate(n=>mercyFixture.judgeHit(n,1,'jump'),n);const chain=await f.evaluate(n=>mercyFixture.chainDamage(155,'plain',n),n);console.log('JUDGE SCALES',hero,JSON.stringify({slash,thrust,p1,firstJump,chain}));assert.equal(slash.damage,Math.round(18*(1+n*.07)));assert.equal(thrust.damage,Math.round(20*(1+n*.07)));assert.equal(p1.damage,13);assert.equal(firstJump.damage,17);assert.equal(chain.hp,107)}
   const mitigated=await ev(()=>mercyFixture.judgeHit(4,2,'thrust','reduce'));const blocked=await ev(()=>mercyFixture.judgeHit(4,2,'thrust','shield'));console.log('JUDGE SHARED MITIGATION',hero,JSON.stringify({mitigated,blocked}));assert.equal(mitigated.damage,24);assert.equal(blocked.initialShield,18);assert.equal(blocked.damage,8)
   if(hero==='冷面俊男'){await ev(()=>mercyFixture.haloPrep());let previous=-Infinity;for(let n=0;n<=4;n++){const halo=await f.evaluate(n=>mercyFixture.halo(n),n);console.log('JUDGMENT HALO',JSON.stringify(halo));assert(halo.brightness>previous+4,'each fixed-clock halo tier visibly brightens by at least 4 luma');previous=halo.brightness;await p.screenshot({path:join(evidence,'halo-sin-'+n+'.png')})}}
   const phase2=await ev(()=>mercyFixture.phase2());console.log('phase2',hero,JSON.stringify(phase2));assert.equal(phase2.before.sins,5);assert.equal(phase2.after.bossState,'executePull')
   assert.deepEqual(errors,[]);await p.close()
 }
 console.log(baseline?'BASELINE REAL J REPRODUCED':'CYCLE REGRESSION PASS')
}finally{await browser.close()}
