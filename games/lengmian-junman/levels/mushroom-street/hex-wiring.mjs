// Deterministic integration fixture using the actual shared runtimes and level
// closure. This VM test does not render or substitute for browser playtesting.
import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {difficultySource} from '../../platform/difficulty.mjs'
const read=p=>fs.readFileSync(p,'utf8')
const roster={}
for(const id of ['lengmian-junman','qiao-bu-re','xiao-cheng-xu','maigei']){
 const skills=JSON.parse(read('characters/'+id+'/skills.json'))
 if(skills.style==='fist')Object.assign(skills,JSON.parse(read('characters/fist.json')))
 roster[id]={...JSON.parse(read('characters/'+id+'/character.json')),skills}
}
const shared=['core/training.js','characters/maigei/card-catalog.js','core/hex-common-expansion.js','core/hex-cold-expansion.js','core/hex-universal-a.js','core/hex-universal-b.js','core/hex-universal-c.js','core/hex.js'].map(read).join('\n')
const runtime=read('core/session.js').replace('/* session */','{run:Adventure.begin(heroID,"mushroom-street"),practice:false,preview:false,debug:null,canPlayMini:true}')+'\n'+['core/scene-music.js','core/combat.js','core/skills.js','core/junman-impact.js','core/turns.js','core/crouch.js','characters/maigei/cards.js','characters/maigei/view.js'].map(read).join('\n')+'\nconst skillArt={};'
const frame=read('platform/frame.html').split('<script>')[1].split('</script>')[0].replace('/* runtime */',runtime).replace('/* assets */','{}')
const game=difficultySource(JSON.parse(read('levels/mushroom-street/level.json')).difficulty,'mushroom-street')+read('levels/mushroom-street/game.js').split("rect(0,0,W,H,'#15352a');label('菌街")[0]
function fixture(heroID){
 const element={setAttribute(){},replaceChildren(){},append(){},addEventListener(){},getContext(){return new Proxy({},{get:()=>()=>{}})}}
 const messages=[]
 const box={heroID,console,assert,messages,document:{createElement:()=>element,head:element,getElementById:()=>element,addEventListener(){}},navigator:{maxTouchPoints:0},performance:{now:()=>0},addEventListener(){},requestAnimationFrame(){},parent:{postMessage(data){messages.push(data)}},innerWidth:1280,innerHeight:720}
 box.window=box
 vm.createContext(box)
 vm.runInContext(shared+'\n'+read('core/adventure.js').replace('/* roster */',JSON.stringify(roster))+'\nconst Hex=Adventure.hex,Training=Adventure.training;\n'+frame,box)
 vm.runInContext(game+`
 globalThis.probe={
   cards(ids){run={...run,hex:{...Hex.begin(),kept:ids}};Hex.attach(run.hex);Object.assign(p,Adventure.stats(run,level.kills));Training.attach(run.skillLevels,false,999);spawn(0);food=[];burrows=[];foes=[];started=true;me.immune=0;},
   shield(){p.hp=p.maxHp;p.energy=100;skills.press('field');const initial=p.shield;me.immune=0;hurt(7,1,null);return {initial,after:p.shield,hp:p.hp,max:p.maxHp}},
   respite(){foes=[createFoe("belly",W-100)];foes[0].cd=999;foes[0].speed=0;p.hp=24;me.immune=0;hurt(4,1,null);const hurtHP=p.hp;for(let i=0;i<300;i++)update(1/120);const before=p.hp;paused=true;for(let i=0;i<1200;i++)update(1/120);const frozen=p.hp;paused=false;for(let i=0;i<306;i++)update(1/120);const after=p.hp,shield=p.shield;p.hp=20;me.immune=0;hurt(1,1,null);for(let i=0;i<610;i++)update(1/120);return {hurtHP,before,frozen,after,shield,second:p.hp,secondShield:p.shield}},
   speed(){spawn(0);burrows=[];foes=[];me.x=food[0].x;update(1/120);return {haste,remaining:food.length}},
   kill(){spawn(0);burrows=[];foes=[createFoe('belly',me.x+60)];const e=foes[0];e.hp=1;const before=level.kills;hit(e,{type:'jab',dir:1,base:10,heavy:false,attack:level.attack(10)});kill(e);return {delta:level.kills-before,shield:p.shield}},
   auto(){foes=[createFoe('belly',W-100)];const e=foes[0];e.hp=1;e.cd=999;e.speed=0;const before=level.kills;for(let i=0;i<495;i++)update(1/120);return {delta:level.kills-before,dead:e.dead}},
   echo(){foes=[createFoe('belly',W-100)];const e=foes[0];e.hp=13;e.cd=999;e.speed=0;const before=level.kills;const attack=level.attack(1);attack.type='step';hit(e,{type:'step',dir:1,base:1,heavy:false,attack});for(let i=0;i<120;i++)update(1/120);return {delta:level.kills-before,dead:e.dead}},
   prepPickup({distance=720,kind='belly',height=0,cleared=false}={}){
     clearAction();boss=null;spawn(0);burrows=[];food=[];foes=[];messages.length=0
     Object.assign(me,{x:340,z:0,vz:0,dx:0,dir:1,stun:0,immune:999,jumps:0})
     ready=playable=started=true;paused=ended=hexPaused=false;between=film=0
     orbs=[{x:me.x,z:28,hold:0}];resetMercy();mercy.value=50
     if(!cleared){
       const e=createFoe(kind,me.x+distance);e.z=height;e.speed=0;e.cd=999
       state(e,'recover',999);foes=[e]
     }
   },
   ticks(n){for(let i=0;i<n;i++)update(1/120)},
   input(key){press(key,key)},
   up(key){release(key)},
   pickState(){return {hold:orbs[0]?.hold??null,feedback:pickupFeedback()?.progress??null,
     instant:pickupFeedback()?.instant??false,allowed:!!pickupOrb(),move:skills.move?.type??null,charge:!!skills.charge,x:me.x,z:me.z,hp:foes[0]?.hp??null,
     mercy:mercy.value,rest:mercy.rest,hexPaused,paused,opened:messages.filter(m=>m.type==='hex-open').length,
     profile:skills.normalInfo()}},
   setMotion(values){Object.assign(me,values)},
   beginCry(){startBoss();Object.assign(me,{x:340,z:0,vz:0,dx:0,stun:0,immune:999});state(boss,'cry',2.3);orbs=[{x:me.x,z:28,hold:0}]},
   execute(){startBoss();hit(boss,{type:'jab',dir:1,base:10000,heavy:false,attack:level.attack(10000)});film=0;boss.state='walk';p.hp=p.maxHp;p.shield=999;me.immune=0;mercy.sins=5;beginExecution();for(let i=0;i<1000&&!ended;i++)update(1/120);return {hp:p.hp,ended,shield:p.shield}}
 }`,box)
 return box.probe
}
let p=fixture('lengmian-junman')
p.cards(['common-field-shield']);let q=p.shield();assert.equal(q.initial,18);assert.equal(q.after,11);assert.equal(q.hp,q.max)
p=fixture('lengmian-junman');p.cards(['common-respite']);q=p.respite();assert.equal(q.hurtHP,20);assert.equal(q.before,20);assert.equal(q.frozen,20);assert.equal(q.after,40);assert.equal(q.shield,8);assert.equal(q.second,20);assert.equal(q.secondShield,7)
p=fixture('lengmian-junman');p.cards(['sugar']);q=p.speed();assert.equal(q.haste,10);assert.equal(q.remaining,0)
p=fixture('lengmian-junman');p.cards(['common-kill-shield']);q=p.kill();assert.equal(q.delta,1);assert.equal(q.shield,8)
p=fixture('lengmian-junman');p.cards(['buqu','common-field-shield']);q=p.execute();assert.equal(q.hp,0);assert.equal(q.ended,true);assert.equal(q.shield,999)
for(const hero of ['lengmian-junman','maigei']){p=fixture(hero);p.cards(['zidongquantao']);q=p.auto();assert.equal(q.delta,1);assert.equal(q.dead,true)}
p=fixture('lengmian-junman');p.cards(['lianshan']);q=p.echo();assert.equal(q.delta,1);assert.equal(q.dead,true)
console.log('Mushroom actual runtime: shield, once-only respite, paused timer, speed fruit, dedup kill and unavoidable execution PASS')

// #46: exercise actual shared attack arbitration, timing and status in the
// runtime closure. Browser tests separately cover physical keyboard/touch.
let checks=0
const test=(value,name)=>{checks++;assert.ok(value,name);console.log('PASS',name)}
const pick=(role='lengmian-junman',cards=[],opts={})=>{const t=fixture(role);t.cards(cards);t.prepPickup(opts);return t}
let quick=pick('lengmian-junman',[],{cleared:true})
test(quick.pickState().instant&&quick.pickState().opened===0,'清场靠近后立即显示拾取但不自动领取')
quick.input('jab');test(quick.pickState().opened===1&&quick.pickState().hexPaused&&quick.pickState().move===null,'只按下J一次立即打开且不攻击')
quick.ticks(240);test(quick.pickState().opened===1,'持续按住不重复打开')
let t=pick();t.input('jab');t.ticks(95);let st=t.pickState()
test(st.hold>0.78&&st.hold<0.8&&st.feedback===null&&st.move===null&&st.x===340,'0.8s前站稳拾取不出拳、不移动、无进度条')
test(st.mercy>61&&st.rest===0,'拾取不是攻击，不中断善良恢复')
t.ticks(2);st=t.pickState();test(st.feedback>0&&st.feedback<.03,'0.8s后普攻键开始显示进度')
t.ticks(82);st=t.pickState();test(st.hold>1.48&&st.hold<1.5&&!st.hexPaused&&st.opened===0,'1.5秒前不会打开海克斯')
t.ticks(1);st=t.pickState();test(st.hexPaused&&st.opened===1&&st.hold===null,'连续满1.5秒从真实Hex.open打开一次')
t.ticks(240);test(t.pickState().opened===1,'弹层锁下不重复打开')
t=pick();t.input('jab');t.ticks(168);t.up('jab');test(t.pickState().hold===0,'1.4秒松手同帧即归零')
t.input('jab');t.ticks(1);test(t.pickState().hold>0&&t.pickState().hold<.02,'同帧重按重新计算完整时长')
t=pick();t.input('jab');t.ticks(168);t.input('pause');test(t.pickState().paused&&t.pickState().hold===0,'1.4秒暂停当帧清零')
t.input('pause');t.input('jab');t.ticks(1);test(t.pickState().hold>0&&t.pickState().hold<.02,'同帧恢复重按不继承旧进度')
t=pick();t.input('jab');t.ticks(48);t.input('right');test(t.pickState().hold===0,'开始移动即时清零')
t.ticks(20);st=t.pickState();test(st.x>340&&st.hold===0&&st.move==='jab','移动中按普攻照常攻击而非拾取')
t=pick();t.input('jab');t.ticks(30);t.input('jump');t.ticks(1);test(t.pickState().z>0&&t.pickState().hold===0&&!t.pickState().allowed,'起跳阻止拾取并归零')
t=pick();t.setMotion({dx:20});test(!t.pickState().allowed,'受击位移即使无方向输入也不能拾取')
t=pick();t.setMotion({stun:.2});test(!t.pickState().allowed,'受击僵直不能拾取')
t=pick();t.input('step');test(!t.pickState().allowed,'主动位移收招前不能拾取')
t=pick();t.input('kick');test(!t.pickState().allowed,'蓄力不能拾取')
t=pick();t.setMotion({x:400});test(!t.pickState().allowed,'拾取半径外不会屏蔽普攻')
t=pick('lengmian-junman',[],{distance:185,kind:'giant'});test(t.pickState().allowed,'冷面在未装范围卡的实际普攻范围之外可拾取')
t=pick('lengmian-junman',['cold-reach'],{distance:185,kind:'giant'});st=t.pickState();test(!st.allowed&&st.profile.reach>130,'冷面范围卡与精英、前冲范围仍优先出拳')
t.input('jab');t.ticks(28);st=t.pickState();test(st.hp<650&&st.hold===0&&!st.hexPaused,'冷面在边界真实命中小怪而没有进入拾取')
t=pick('maigei',[],{distance:180});test(t.pickState().allowed,'麦给未强化时实际普攻范围之外可拾取')
t=pick('maigei',['maigei-longJ'],{distance:180});st=t.pickState();test(!st.allowed&&st.profile.reach===169,'麦给长袖善舞实际范围仍优先剑斩')
t.input('jab');t.ticks(27);st=t.pickState();test(st.hp<260&&st.hold===0&&!st.hexPaused,'麦给边界实际命中而非拾取')
t=pick('maigei',[],{distance:100,height:200});test(t.pickState().allowed,'高处不可命中敌人不挡地面拾取')
t=pick();t.beginCry();test(!t.pickState().allowed,'哭泣强制位移即使没有玩家方向输入也阻止拾取')
t.input('jab');t.ticks(20);st=t.pickState();test(st.x>340&&st.hold===0&&!st.hexPaused,'哭泣实际移动过程中J仍走战斗')
console.log('Mushroom #46 isolated live-runtime pickup checks',checks)
