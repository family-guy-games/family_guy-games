// Deterministic integration fixture using the actual shared runtimes and level
// closure. This VM test does not render or substitute for browser playtesting.
import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=p=>fs.readFileSync(p,'utf8')
const roster={}
for(const id of ['lengmian-junman','qiao-bu-re','xiao-cheng-xu','maigei']){
 const skills=JSON.parse(read('characters/'+id+'/skills.json'))
 if(skills.style==='fist')Object.assign(skills,JSON.parse(read('characters/fist.json')))
 roster[id]={...JSON.parse(read('characters/'+id+'/character.json')),skills}
}
const shared=['core/training.js','characters/maigei/card-catalog.js','core/hex-common-expansion.js','core/hex-cold-expansion.js','core/hex-universal-a.js','core/hex-universal-b.js','core/hex-universal-c.js','core/hex.js'].map(read).join('\n')
const runtime=read('core/session.js').replace('/* session */','{run:Adventure.begin(heroID,"mushroom-street"),practice:false,preview:false,debug:null,canPlayMini:true}')+'\n'+['core/combat.js','core/skills.js','core/turns.js','characters/maigei/cards.js','characters/maigei/view.js'].map(read).join('\n')+'\nconst skillArt={};'
const frame=read('platform/frame.html').split('<script>')[1].split('</script>')[0].replace('/* runtime */',runtime).replace('/* assets */','{}')
const game=read('levels/mushroom-street/game.js').split("rect(0,0,W,H,'#15352a');label('菌街")[0]
function fixture(heroID){
 const element={setAttribute(){},replaceChildren(){},append(){},addEventListener(){},getContext(){return new Proxy({},{get:()=>()=>{}})}}
 const box={heroID,console,assert,document:{createElement:()=>element,head:element,getElementById:()=>element,addEventListener(){}},navigator:{maxTouchPoints:0},performance:{now:()=>0},addEventListener(){},requestAnimationFrame(){},parent:{postMessage(){}},innerWidth:1280,innerHeight:720}
 box.window=box
 vm.createContext(box)
 vm.runInContext(shared+'\n'+read('core/adventure.js').replace('/* roster */',JSON.stringify(roster))+'\nconst Hex=Adventure.hex,Training=Adventure.training;\n'+frame,box)
 vm.runInContext(game+`
 globalThis.probe={
   cards(ids){run={...run,hex:{...Hex.begin(),kept:ids}};Hex.attach(run.hex);Object.assign(p,Adventure.stats(run,level.kills));Training.attach(run.skillLevels,false,999);spawn(0);food=[];burrows=[];foes=[];started=true;me.immune=0;},
   shield(){p.hp=p.maxHp;p.energy=100;skills.press('field');const initial=p.shield;me.immune=0;hurt(7,1,null);return {initial,after:p.shield,hp:p.hp,max:p.maxHp}},
   respite(){foes=[createFoe("belly",W-100)];foes[0].cd=999;foes[0].speed=0;p.hp=24;me.immune=0;hurt(4,1,null);const hurtHP=p.hp;for(let i=0;i<300;i++)update(1/120);const before=p.hp;paused=true;for(let i=0;i<1200;i++)update(1/120);const frozen=p.hp;paused=false;for(let i=0;i<306;i++)update(1/120);const after=p.hp;p.hp=20;me.immune=0;hurt(1,1,null);for(let i=0;i<610;i++)update(1/120);return {hurtHP,before,frozen,after,second:p.hp}},
   speed(){spawn(0);burrows=[];foes=[];me.x=food[0].x;update(1/120);return {haste,remaining:food.length}},
   kill(){spawn(0);burrows=[];foes=[createFoe('belly',me.x+60)];const e=foes[0];e.hp=1;const before=level.kills;hit(e,{type:'jab',dir:1,base:10,heavy:false,attack:level.attack(10)});kill(e);return {delta:level.kills-before,shield:p.shield}},
   auto(){foes=[createFoe('belly',W-100)];const e=foes[0];e.hp=1;e.cd=999;e.speed=0;const before=level.kills;for(let i=0;i<495;i++)update(1/120);return {delta:level.kills-before,dead:e.dead}},
   echo(){foes=[createFoe('belly',W-100)];const e=foes[0];e.hp=13;e.cd=999;e.speed=0;const before=level.kills;const attack=level.attack(1);attack.type='step';hit(e,{type:'step',dir:1,base:1,heavy:false,attack});for(let i=0;i<120;i++)update(1/120);return {delta:level.kills-before,dead:e.dead}},
   execute(){startBoss();hit(boss,{type:'jab',dir:1,base:10000,heavy:false,attack:level.attack(10000)});film=0;boss.state='walk';p.hp=p.maxHp;p.shield=999;me.immune=0;mercy.sins=5;beginExecution();for(let i=0;i<1000&&!ended;i++)update(1/120);return {hp:p.hp,ended,shield:p.shield}}
 }`,box)
 return box.probe
}
let p=fixture('lengmian-junman')
p.cards(['common-field-shield']);let q=p.shield();assert.equal(q.initial,18);assert.equal(q.after,11);assert.equal(q.hp,q.max)
p=fixture('lengmian-junman');p.cards(['common-respite']);q=p.respite();assert.equal(q.hurtHP,20);assert.equal(q.before,20);assert.equal(q.frozen,20);assert.equal(q.after,30);assert.equal(q.second,19)
p=fixture('lengmian-junman');p.cards(['sugar']);q=p.speed();assert.equal(q.haste,10);assert.equal(q.remaining,0)
p=fixture('lengmian-junman');p.cards(['common-kill-shield']);q=p.kill();assert.equal(q.delta,1);assert.equal(q.shield,8)
p=fixture('lengmian-junman');p.cards(['buqu','common-field-shield']);q=p.execute();assert.equal(q.hp,0);assert.equal(q.ended,true);assert.equal(q.shield,999)
for(const hero of ['lengmian-junman','maigei']){p=fixture(hero);p.cards(['zidongquantao']);q=p.auto();assert.equal(q.delta,1);assert.equal(q.dead,true)}
p=fixture('lengmian-junman');p.cards(['lianshan']);q=p.echo();assert.equal(q.delta,1);assert.equal(q.dead,true)
console.log('Mushroom actual runtime: shield, once-only respite, paused timer, speed fruit, dedup kill and unavoidable execution PASS')
