// Exact assertions for every mechanic (整活) card in the formal pool:
// 通用 12 + 冷面俊男 12 + 麦给 12, all drawn from the same shared createHex.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const world={}
const source=[
  'characters/maigei/card-catalog.js','core/hex-common-expansion.js',
  'core/hex-cold-expansion.js','core/hex-universal-a.js','core/hex-universal-b.js',
  'core/hex-universal-c.js','core/hex.js'
].map(read).join('\n')+'\n;({H:createHex(),M:Math})'
const {H,M}=runInNewContext(source,{window:world,parent:world,addEventListener(){}})
const COMMON=['common-woodfish','common-blame','common-melon','common-repeater','common-coin','common-scam',
  'common-playdead','common-koi','common-installment','common-blindbox','common-stand','buqu']
const COLD=['cold-inch','cold-stepshadow','cold-contagion','cold-lockjaw','cold-itchy',
  'cold-boomerang','cold-retort','cold-slam','cold-markbomb','cold-onepunch','cold-rewind','wanyaguizong']
const MAIGEI=['maigei-qi','maigei-jianlai','maigei-juhe','maigei-skewer','maigei-flower',
  'maigei-bogo','maigei-catch','maigei-curtain','maigei-lasso','maigei-cleave','maigei-myriad','maigei-sever']
const NEW=[...COMMON,...COLD,...MAIGEI]
const TIER=[0,0,0,0,0,1,1,1,1,2,2,2]
for(const [index,id] of NEW.entries()){
  const card=H.card(id)
  assert(card,id+' exists')
  assert.equal(card.legacy,false,id+' active')
  assert.equal(card.unlock,1,id+' open from stage 1')
  assert.equal(card.tier,TIER[index%12],id+' tier')
  assert(H.signatureProfile(card).glyph===card.name.slice(0,1),id+' emblem glyph')
  assert(H.signatureProfile(card).fx,id+' dedicated hit fx')
  for(const hero of ['lengmian-junman','maigei'])
    assert.equal(H.poolFor(hero).some(c=>c.id===id),card.owner==='common'||card.owner===hero,id+' pool '+hero)
}
// Each hero keeps its 12 mechanic cards inside the 45-card pool: 5 / 4 / 3.
for(const hero of ['lengmian-junman','maigei']){
  const ids=hero==='lengmian-junman'?COLD:MAIGEI
  assert.deepEqual([0,1,2].map(t=>ids.filter(id=>H.card(id).tier===t).length),[5,4,3],hero+' mechanic split')
  assert.equal(H.poolFor(hero).length,90,hero+' pool stays 90')
  assert.deepEqual([0,1,2].map(t=>H.poolFor(hero).filter(c=>c.tier===t).length),[40,30,20],hero+' tiers')
}
const pops=ev=>Array.from(ev.signature.pops||[])
function fixture(id){
  const card=H.card(id),hero=card.owner==='common'?'lengmian-junman':card.owner
  H.attach({...H.begin(),active:[id],kept:[]},hero)
  const p={hp:50,maxHp:100,energy:0,shield:0,cd:{punch:2,kick:1,step:1}}
  const enemy=hp=>({hp,max:hp,marks:0})
  const ctx=(type,target,extra={})=>({type,target,amount:10,...extra})
  const dmg=(type,target,extra)=>H.damage(p,10,ctx(type,target,extra))
  const land=(type,target,extra)=>{const amount=typeof extra==='number'?extra:ctx(type,target,extra).amount;return H.hit(p,{...ctx(type,target,typeof extra==='object'?extra:{}),amount})}
  const hurt=n=>{const ev=H.hurt(p,n,{});p.hp=Math.max(0,p.hp-ev.damage);return ev}
  return {p,enemy,dmg,land,hurt}
}
{
  const f=fixture('common-woodfish'),t=f.enemy(500)
  for(let i=0;i<9;i++){
    const ev=f.land('hit',t,10)
    assert.equal(ev.merit,true,'merit ticks every hit')
    assert.equal(ev.meritFull,undefined,'not yet full')
    assert.equal(ev.heal,0);assert.equal(ev.energy,0)
    assert.deepEqual(pops(ev),['功德 +1'])
  }
  assert.equal(f.p.merit,9)
  const ev=f.land('hit',t,10)
  assert.equal(ev.meritFull,true,'tenth merit completes')
  assert.equal(f.p.merit,0,'merit resets')
  assert.equal(f.p.hp,54);assert.equal(f.p.energy,4)
  assert.equal(ev.stunAll,1,'功德圆满 stuns the whole screen for 1s')
  assert.deepEqual(pops(ev),['功德圆满！','+4 能量','+4 生命'])
}
{
  const f=fixture('common-woodfish'),t=f.enemy(500)
  f.p.hp=98
  for(let i=0;i<20;i++)f.land('hit',t,10)
  assert.equal(f.p.hp,100,'heal is capped by max hp')
  assert.equal(f.p.energy,8,'two full merits grant 8 energy')
}
{
  const f=fixture('common-scam'),t=f.enemy(500)
  assert.equal(f.dmg('hit',t,10),10,'no hurt yet: no bonus')
  assert.equal(f.land('hit',t,10).scam,undefined)
  assert.equal(f.hurt(10).damage,10)
  assert.equal(f.dmg('hit',t,10),20,'the whole hurt is thrown back')
  const ev=f.land('hit',t,20)
  assert.equal(ev.scam,10)
  assert.equal(ev.stunTarget,1.2,'碰瓷 hard-staggers the attacker')
  assert(pops(ev).includes('赔钱！+10'))
  assert.equal(f.dmg('hit',t,10),10,'bonus is consumed by the next hit')
  f.hurt(10)
  H.tick(f.p,3.1,{})
  assert.equal(f.dmg('hit',t,10),10,'3 second window expires')
  f.hurt(30)
  assert.equal(f.dmg('hit',t,10),40,'big hurt rebounds in full')
  f.land('hit',t,40)
}
{
  const f=fixture('common-blame'),t=f.enemy(500)
  assert.equal(f.dmg('hit',t,10),10)
  f.hurt(20)
  assert.equal(f.dmg('hit',t,10),20,'half of 20 is thrown with the pot')
  const ev=f.land('hit',t,20)
  assert.equal(ev.blame,10)
  assert(pops(ev).includes('甩锅！+10'))
  assert.equal(f.dmg('hit',t,10),10,'one throw per pot')
  f.hurt(20)
  assert.equal(f.dmg('hit',t,10),10,'4 second cooldown')
  H.tick(f.p,4.1,{})
  f.hurt(20)
  assert.equal(f.dmg('hit',t,10),20,'ready again after cooldown')
}
{
  const f=fixture('common-melon'),t=f.enemy(500)
  assert.equal(H.tick(f.p,1,{standing:true}).heal,2,'stand 1s -> first bite heals 2')
  assert.equal(H.tick(f.p,1,{standing:true}).heal,2)
  f.hurt(10)
  const slip=H.tick(f.p,.1,{})
  assert.equal(slip.stunAll,1,'瓜皮滑倒 whole screen')
  assert(slip.pops.includes('瓜皮滑倒！'))
}
{
  const f=fixture('common-melon')
  f.p.hp=30
  let healed=0
  for(let i=0;i<600;i++)healed+=H.tick(f.p,1/60,{standing:true}).heal
  assert.equal(healed,6,'three bites heal at most 6')
  assert.equal(f.p.hp,36)
  assert.equal(H.tick(f.p,1,{standing:true}).heal,0,'no healing after three seconds')
  assert.equal(f.p.hp,36)
  f.hurt(1)
  const idle=H.tick(f.p,.1,{standing:true})
  assert.equal(idle.stunAll,0,'an expired melon no longer slips enemies')
  H.tick(f.p,.1,{standing:false})
  let again=0
  for(let i=0;i<60;i++)again+=H.tick(f.p,1/60,{standing:true}).heal
  assert.equal(again,2,'moving away and standing again starts a fresh melon')
}
{
  const f=fixture('common-repeater'),t=f.enemy(500)
  f.land('hit',t,10);f.land('hit',t,10)
  const ev=f.land('hit',t,10)
  assert.equal(ev.repeater,true)
  assert(pops(ev).includes('复读！'))
  const tk=H.tick(f.p,.3,{})
  assert.equal(tk.echoes.length,1)
  assert.equal(tk.echoes[0].name,'复读')
  assert.equal(tk.echoes[0].amount,5,'half of the hit')
  assert.equal(t.hp,495)
}
{
  const f=fixture('common-stand'),t=f.enemy(500)
  f.land('hit',t,10);f.land('hit',t,10)
  const ev=f.land('hit',t,10)
  assert.equal(ev.stand,true)
  assert(pops(ev).includes('替身！'))
  const tk=H.tick(f.p,.25,{})
  assert.equal(tk.echoes.length,1)
  assert.equal(tk.echoes[0].name,'替身')
  assert.equal(tk.echoes[0].amount,10,'stand copies the whole hit')
  assert.equal(t.hp,490)
}
{
  const f=fixture('common-coin'),t=f.enemy(500),rng=M.random
  M.random=()=>0
  assert.equal(f.dmg('hit',t,10),20,'heads doubles the hit')
  const heads=f.land('hit',t,20)
  assert.equal(heads.coin,'heads');assert(pops(heads).includes('硬币正面！×2'))
  assert.equal(f.dmg('hit',t,10),10,'4 second cooldown')
  H.tick(f.p,4,{})
  M.random=()=>.9
  assert.equal(f.dmg('hit',t,10),10,'tails keeps damage')
  const tails=f.land('hit',t,10)
  assert.equal(tails.coin,'tails');assert.equal(f.p.energy,2,'tails gives 2 energy')
  assert(pops(tails).includes('硬币反面！+2 能量'))
  M.random=rng
}
{
  const f=fixture('common-koi'),rng=M.random
  M.random=()=>.1
  const koi=f.hurt(10)
  assert.equal(koi.damage,0,'koi swims by: no damage')
  assert.equal(f.p.energy,4);assert.equal(f.p.hp,50)
  assert(f.p.hexPops.includes('锦鲤！'))
  M.random=()=>.9
  assert.equal(f.hurt(10).damage,10,'not always')
  M.random=rng
}
{
  const f=fixture('common-playdead'),t=f.enemy(500)
  f.p.hp=26
  assert.equal(f.hurt(5).damage,5)
  assert.equal(f.p.hp,21)
  assert.equal(f.hurt(10).damage,0,'装死期间不掉血')
  H.tick(f.p,1.6,{})
  assert.equal(f.dmg('hit',t,10),20,'起身第一击暴击')
  assert.equal(f.dmg('hit',t,10),10,'暴击只算一次')
  assert.equal(f.hurt(10).damage,10,'10 秒冷却内不会再装死')
}
{
  const f=fixture('common-installment'),t=f.enemy(500)
  const ev=f.hurt(20)
  assert.equal(ev.damage,5,'only the first quarter is charged now')
  assert.equal(f.p.hp,45);assert.equal(f.p.installments[0].debt,15)
  H.tick(f.p,1,{});assert.equal(f.p.hp,40,'instalment 1 of 3')
  H.tick(f.p,1,{});assert.equal(f.p.hp,35)
  H.tick(f.p,1,{});assert.equal(f.p.hp,30);assert.equal(f.p.installments.length,0)
  f.hurt(20)
  f.p.hp=4
  H.tick(f.p,1,{})
  assert.equal(f.p.hp,1,'instalments never kill: at least 1 hp stays')
  assert.equal(f.p.installments.length,0,'debt is forgiven at 1 hp')
}
{
  const f=fixture('common-installment')
  f.hurt(20)
  H.tick(f.p,1,{})
  H.tick(f.p,.9,{})
  f.hurt(20)
  H.tick(f.p,.1,{})
  assert.equal(f.p.hp,30,'the first debt keeps its own schedule at 2s')
  H.tick(f.p,.8,{})
  assert.equal(f.p.hp,30,'the second debt has not come due before 2.9s')
  H.tick(f.p,.1,{})
  assert.equal(f.p.hp,25,'the second debt starts its own three-instalment clock')
}
{
  const f=fixture('common-blindbox'),t=f.enemy(500),rng=M.random
  M.random=()=>0
  let ev
  for(let i=0;i<8;i++)ev=H.kill(f.p,{})
  assert.equal(ev.heal,10,'盲盒开出血瓶')
  assert(f.p.hexPops.includes('盲盒：回血 +10'))
  assert(H.tick(f.p,.01,{}).pops.includes('盲盒：回血 +10'),'tick hands the popup to the level')
  M.random=rng
}
{
  const f=fixture('buqu')
  f.p.hp=20
  const ev=f.hurt(999)
  assert.equal(ev.saved,true,'回光返照 saves once per level')
  assert.equal(ev.damage,19,'keeps 1 hp')
  assert.equal(f.p.hp,1)
  assert(f.p.hexPops.includes('回光返照！'))
  assert.equal(f.p.stunAllPending,1.5,'shockwave stun queued for the tick')
  assert.equal(H.tick(f.p,.01,{}).stunAll,1.5)
  assert.equal(f.hurt(99).damage,0,'金身期间不掉血')
  H.tick(f.p,2.1,{})
  assert.equal(f.hurt(99).damage,99,'only once')
}
// ── 冷面俊男 12 张机制卡 ─────────────────────────────────────────────
{
  const f=fixture('cold-inch'),a=f.enemy(500),b=f.enemy(500)
  const seen=[];let sweep
  for(let i=0;i<9;i++){const d=f.dmg('hit',a,10);seen.push(d);const ev=f.land('hit',a,d)
    if(i>0&&i<8)assert(pops(ev).includes('得寸进尺 +'+i),'ramp pop '+i)
    if(i===8)sweep=ev}
  assert.deepEqual(seen,[10,11,12,13,14,15,16,17,30],'per-layer +1 up to +8, then 横扫 +12')
  assert.equal(sweep.chainSweep,12,'8 层后的下一击横扫')
  assert(sweep.stunTarget>=.8,'横扫硬直目标')
  assert(pops(sweep).includes('横扫！+12'))
  assert.equal(f.dmg('hit',a,10),10,'横扫后层数清零')
}
{
  const f=fixture('cold-stepshadow'),t=f.enemy(500)
  assert.equal(f.land('hit',t,10).shadow,undefined,'普攻不触发残影')
  const ev=f.land('step',t,10)
  assert.equal(ev.shadow,true,'顺身留下残影')
  assert(pops(ev).includes('残影！'))
  assert.equal(t.marks,1,'残影再叠 1 层牙印')
  const tk=H.tick(f.p,.46,{})
  assert.equal(tk.echoes.length,1)
  assert.equal(tk.echoes[0].name,'残影')
  assert.equal(tk.echoes[0].amount,6,'60% of the step hit')
}
{
  const f=fixture('cold-contagion'),t=f.enemy(500)
  t.marks=4
  const ev=f.land('upper',t,10)
  assert.equal(ev.contagion,2,'复制一半牙印')
  assert.equal(t.marks,6)
  assert(pops(ev).includes('牙印传染 +2'))
  assert.equal(H.tick(f.p,.31,{}).echoes[0].amount,6,'3 x copied layers')
  const again=f.land('upper',t,10)
  assert.equal(again.contagion,undefined,'2 秒冷却')
  H.tick(f.p,2,{})
  assert.equal(f.land('upper',t,10).contagion,3,'冷却后继续传染')
}
{
  const f=fixture('cold-lockjaw'),t=f.enemy(500)
  const ev=f.land('upper',t,10)
  assert.equal(ev.lockjaw,true)
  assert(pops(ev).includes('咬住不放！'))
  assert.equal(H.tick(f.p,.5,{}).echoes.length,0,'第一口还没到')
  assert.equal(f.land('upper',t,10).lockjaw,undefined,'2.5 秒内不会再咬住')
  let total=0
  for(const dt of [.31,1,1]){
    const tk=H.tick(f.p,dt,{})
    for(const echo of tk.echoes){assert.equal(echo.name,'咬住不放');total+=echo.amount}
  }
  assert.equal(total,15,'3 秒每秒 5 点')
  assert.equal(H.tick(f.p,.81,{}).echoes.length,0,'每一咬结束')
}
{
  const f=fixture('cold-itchy'),t=f.enemy(500)
  let ev
  for(let i=0;i<5;i++)ev=f.land('hit',t,10)
  assert.equal(ev.itchReady,true,'第 5 次命中后牙痒')
  assert(pops(ev).includes('牙痒痒！'))
  const bite=f.land('upper',t,10)
  assert.equal(bite.itch,true,'下一次回牙补一记')
  assert(pops(bite).includes('牙痒痒！+5 能量'))
  assert.equal(f.p.energy,5)
  const tk=H.tick(f.p,.26,{})
  assert.equal(tk.echoes[0].name,'牙痒痒')
  assert.equal(tk.echoes[0].amount,6)
  assert.equal(f.land('upper',t,10).itch,undefined,'用完即止')
}
{
  const f=fixture('cold-boomerang'),t=f.enemy(100)
  assert.equal(f.land('hit',t,10).echo,false,'普攻不甩牙')
  assert.equal(H.tick(f.p,1,{}).echoes.length,0)
  const ev=f.land('upper',t,10)
  assert.equal(ev.echo,true,'回牙绕回来')
  assert.equal(t.marks,1,'回旋牙再叠 1 层牙印')
  assert.equal(H.tick(f.p,.5,{}).echoes.length,0,'0.5s 还在飞')
  const tk=H.tick(f.p,.11,{})
  assert.equal(tk.echoes.length,1)
  assert.equal(tk.echoes[0].name,'回旋牙')
  assert.equal(tk.echoes[0].amount,6,'60% of the tooth hit')
  f.land('upper',t,10)
  assert.equal(H.tick(f.p,.7,{}).echoes.length,0,'0.8 秒冷却')
  H.tick(f.p,.2,{})
  assert.equal(f.land('counter',t,10).echo,true,'反牙也能甩')
  assert.equal(H.tick(f.p,.7,{}).echoes.length,1)
}
{
  const f=fixture('cold-retort'),t=f.enemy(500)
  assert.equal(f.dmg('upper',t,10),10,'没受伤时没有弹反')
  f.hurt(20)
  assert.equal(f.dmg('upper',t,10),30,'0.35 秒内回牙＝完美弹反，原样奉还')
  const ev=f.land('upper',t,30)
  assert.equal(ev.retort,20)
  assert(ev.stunTarget>=1,'弹反硬直目标')
  assert.equal(f.p.energy,8)
  assert(pops(ev).includes('以牙还牙！+20'))
  assert.equal(f.dmg('upper',t,10),10,'弹反只还一次')
  f.hurt(60)
  assert.equal(f.dmg('upper',t,10),40,'反弹上限 30')
  f.hurt(10);H.tick(f.p,.4,{})
  assert.equal(f.dmg('upper',t,10),10,'0.35 秒窗口过期')
}
{
  const f=fixture('cold-slam'),t=f.enemy(500)
  assert.equal(f.land('heavy',t,{full:false}).slam,undefined,'没蓄满不触发')
  const ev=f.land('kick',t,{full:true})
  assert.equal(ev.slam,true,'满蓄踢触发千斤坠')
  assert(pops(ev).includes('千斤坠！'))
  const tk=H.tick(f.p,.51,{})
  assert.equal(tk.echoes[0].name,'千斤坠')
  assert.equal(tk.echoes[0].amount,16)
  assert.equal(f.land('blast',t,{full:true}).slam,undefined,'2 秒冷却')
  H.tick(f.p,2,{})
  assert.equal(f.land('blast',t,{full:true}).slam,true,'满蓄冲击拳也能砸')
}
{
  const f=fixture('cold-markbomb'),t=f.enemy(500)
  f.land('upper',t,10)
  t.marks=3
  assert.equal(f.land('upper',t,10).bomb,undefined,'不足 4 层不贴炸弹')
  t.marks=5
  const ev=f.land('upper',t,10)
  assert.equal(ev.bomb,5,'消耗全部 5 层牙印')
  assert.equal(t.marks,0)
  assert(pops(ev).includes('牙印炸弹 ×5'))
  const tk=H.tick(f.p,.81,{})
  assert.equal(tk.echoes[0].name,'牙印炸弹')
  assert.equal(tk.echoes[0].amount,30,'6 x layers')
  t.marks=8
  assert.equal(f.land('upper',t,10).bomb,undefined,'3 秒冷却')
  H.tick(f.p,3,{})
  assert.equal(f.land('upper',t,10).bomb,8,'最多引爆 8 层')
}
{
  const f=fixture('cold-onepunch'),t=f.enemy(500)
  assert.equal(f.land('blast',t,{full:false}).onepunch,undefined,'没蓄满不震屏')
  const ev=f.land('blast',t,{full:true})
  assert.equal(ev.onepunch,24,'追加 24 伤害')
  assert(ev.stunAll>=1.5,'震倒全场 1.5 秒')
  assert.equal(t.hp,476,'额外伤害直接落地')
  assert(pops(ev).includes('一拳超人！+24'))
  assert.equal(f.land('kick',t,{full:true}).onepunch,undefined,'6 秒冷却')
  H.tick(f.p,6,{})
  assert.equal(f.land('kick',t,{full:true}).onepunch,24,'满蓄踢同样震倒全场')
}
{
  const f=fixture('cold-rewind')
  f.p.hp=60
  H.tick(f.p,.1,{});H.tick(f.p,1,{});H.tick(f.p,.6,{})
  f.p.hp=10
  const ev=f.hurt(999)
  assert.equal(ev.rewind,60,'回到 1.5 秒前的生命')
  assert.equal(ev.damage,0,'这一次致死被倒带取消')
  assert.equal(f.p.hp,60)
  assert.equal(H.tick(f.p,.01,{}).pops.length>0,true,'倒带飘字交给 tick')
  f.p.hp=5
  assert.equal(f.hurt(999).damage,999,'每关只有一次')
}
{
  const f=fixture('wanyaguizong'),t=f.enemy(500)
  t.marks=8
  const ev=f.land('upper',t,10)
  assert.equal(ev.detonate,80,'升格：引爆 80')
  assert(ev.stunAll>=.8,'升格：震倒全场')
  assert.equal(f.p.energy,6,'升格：回复 6 点能量')
  assert(pops(ev).includes('引爆 80'))
}
// ── 麦给 12 张机制卡 ─────────────────────────────────────────────────
{
  const f=fixture('maigei-qi'),t=f.enemy(200)
  assert.equal(f.land('jab',t,10).echo,false,'前两剑不追魂')
  assert.equal(f.land('jab',t,10).echo,false)
  const ev=f.land('jab',t,{last:true})
  assert.equal(ev.echo,true,'第三剑追出剑气')
  const tk=H.tick(f.p,.56,{})
  assert.equal(tk.echoes[0].name,'剑气')
  assert.equal(tk.echoes[0].amount,6,'60% of the third slash')
  f.land('jab',t,{last:true,amount:20})
  assert.equal(H.tick(f.p,.56,{}).echoes[0].amount,12,'高伤害剑气的 60%')
  f.land('jab',t,{last:true,amount:6})
  assert.equal(H.tick(f.p,1,{}).echoes[0].amount,5,'低伤害剑气保底 5')
}
{
  const f=fixture('maigei-jianlai'),t=f.enemy(200)
  assert.equal(f.land('jab',t,10).jianlai,undefined,'只有第三剑唤剑')
  const ev=f.land('jab',t,{last:true})
  assert.equal(ev.jianlai,true)
  assert(pops(ev).includes('剑来！'))
  let total=0,landed=0
  for(const dt of [.26,.15,.15])for(const echo of H.tick(f.p,dt,{}).echoes){
    assert.equal(echo.name,'剑来');total+=echo.amount;landed++}
  assert.equal(landed,3,'三道飞剑')
  assert.equal(total,12,'每剑 4 点')
}
{
  const f=fixture('maigei-juhe'),t=f.enemy(200)
  H.cast(f.p,'draw',{})
  assert.equal(f.dmg('jab',t,10),16,'拔刀后第一记普攻 +60%')
  const ev=f.land('jab',t,16)
  assert.equal(ev.juhe,true,'居合斩追伤')
  assert(pops(ev).includes('居合！'))
  assert.equal(H.tick(f.p,.61,{}).echoes[0].name,'居合')
  assert.equal(H.tick(f.p,.61,{}).echoes.length,0)
  assert.equal(f.dmg('jab',t,10),10,'居合只给第一记普攻')
  H.cast(f.p,'draw',{})
  assert.equal(f.dmg('jab',t,{last:true}),10,'第三剑不吃居合')
  H.tick(f.p,1.6,{})
  assert.equal(f.dmg('jab',t,10),10,'1.5 秒后居合过期')
}
{
  const f=fixture('maigei-skewer'),t=f.enemy(500),o=f.enemy(500)
  H.cast(f.p,'thrust',{})
  assert.equal(f.dmg('thrust',t,10),10,'第一刺原价')
  f.land('thrust',t,10)
  assert.equal(f.dmg('thrust',t,10),12,'第二刺 +15%')
  f.land('thrust',t,12)
  assert.equal(f.dmg('thrust',t,10),13,'第三刺 +30%')
  f.land('thrust',t,13)
  const ev=f.land('thrust',t,{last:true,amount:10})
  assert.equal(ev.skewer,true,'末刺甩出糖葫芦')
  assert(pops(ev).includes('串糖葫芦！'))
  assert.equal(H.tick(f.p,.31,{}).echoes[0].amount,8)
  assert.equal(f.dmg('thrust',o,10),10,'换目标重置递增')
  H.cast(f.p,'thrust',{})
  assert.equal(f.dmg('thrust',t,10),10,'收招后重置')
  for(let i=0;i<6;i++){f.land('thrust',t,10);f.dmg('thrust',t,10)}
  assert.equal(f.dmg('thrust',t,10),16,'递增上限 +60%')
}
{
  const f=fixture('maigei-flower'),t=f.enemy(200)
  const ev=f.land('flash',t,10)
  assert.equal(ev.flower,true,'一闪绽开剑花')
  assert(pops(ev).includes('剑花！'))
  assert.equal(H.tick(f.p,.31,{}).echoes[0].name,'剑花')
  assert.equal(H.tick(f.p,.31,{}).echoes.length,0)
  assert.equal(f.p.energy,0)
  f.p.hexTime=10
  f.land('flash',t,{power:.9})
  assert.equal(H.tick(f.p,.31,{}).echoes[0].amount,16,'穿身斩的剑花 16')
}
{
  const f=fixture('maigei-bogo'),t=f.enemy(200)
  assert.equal(f.land('jab',t,10).echo,false,'普攻不触发')
  const ev=f.land('flash',t,10)
  assert.equal(ev.echo,true,'一闪买一送一')
  assert.equal(H.tick(f.p,.54,{}).echoes.length,0)
  const tk=H.tick(f.p,.02,{})
  assert.equal(tk.echoes[0].name,'买一送一')
  assert.equal(tk.echoes[0].amount,8,'至少 8')
  f.land('flash',t,20)
  assert.equal(H.tick(f.p,.56,{}).echoes[0].amount,14,'70% of the slash')
}
{
  const f=fixture('maigei-catch'),t=f.enemy(200)
  assert.equal(f.dmg('flash',t,10),10,'没受伤就没有接白刃')
  f.hurt(20)
  assert.equal(f.dmg('flash',t,10),34,'0.4 秒内一闪＝空手接白刃 +120%')
  const ev=f.land('flash',t,34)
  assert.equal(ev.catch,24)
  assert(ev.stunTarget>=1)
  assert(pops(ev).includes('空手接白刃！+24'))
  f.hurt(20)
  assert.equal(f.dmg('flash',t,10),10,'2 秒冷却')
  H.tick(f.p,2.1,{})
  f.hurt(40)
  assert.equal(f.dmg('flash',t,10),50,'上限 40')
  f.hurt(10);H.tick(f.p,.5,{})
  assert.equal(f.dmg('flash',t,10),10,'0.4 秒窗口过期')
}
{
  const f=fixture('maigei-curtain'),t=f.enemy(200)
  const ev=f.land('draw',t,10)
  assert.equal(ev.curtain,true,'拔刀斩展开剑幕')
  assert(pops(ev).includes('剑幕展开！'))
  assert.equal(f.hurt(100).damage,70,'剑幕期间减伤 30%')
  const tk=H.tick(f.p,3.01,{})
  assert(tk.pops.includes('剑幕散去'),'剑幕到期飘字')
  assert.equal(f.hurt(100).damage,100,'剑幕散去后恢复原伤害')
}
{
  const f=fixture('maigei-lasso'),t=f.enemy(200)
  const ev=f.land('lasso',t,10)
  assert.equal(ev.lasso,true,'捆绑后勒紧套索')
  assert.equal(f.p.energy,6,'回复 6 点能量')
  assert(pops(ev).includes('套马的汉子！+6 能量'))
  const tk=H.tick(f.p,.41,{})
  assert.equal(tk.echoes[0].name,'套马的汉子')
  assert.equal(tk.echoes[0].amount,12)
  assert.equal(f.land('lasso',t,10).lasso,undefined,'2.5 秒冷却')
}
{
  const f=fixture('maigei-cleave'),low=f.enemy(100),high=f.enemy(100)
  low.hp=20;high.hp=50
  assert.equal(f.dmg('draw',high,10),10,'25% 以上不一刀两断')
  assert.equal(f.dmg('draw',low,10),30,'斩杀：追加其当前生命的伤害')
  const ev=f.land('draw',low,30)
  assert.equal(ev.cleave,true)
  assert(pops(ev).includes('一刀两断！'))
  low.hp=20
  assert.equal(f.dmg('flash',low,10),30,'一闪也能一刀两断')
  low.hp=20;f.land('flash',low,30)
  const boss={hp:500,max:500,bar:1}
  assert.equal(f.dmg('draw',boss,{bossEcho:true}),12,'对首领改为 +15%')
}
{
  const f=fixture('maigei-myriad'),t=f.enemy(200)
  assert.equal(f.land('jab',t,10).myriad,undefined,'大招才落剑')
  const ev=f.land('dragon',t,10)
  assert.equal(ev.myriad,true)
  assert(pops(ev).includes('万剑归宗！'))
  let landed=0,total=0
  for(let i=0;i<8;i++)for(const echo of H.tick(f.p,.15,{}).echoes){
    assert.equal(echo.name,'万剑归宗');landed++;total+=echo.amount}
  assert.equal(landed,5,'五剑')
  assert.equal(total,30,'每剑 6 点')
}
{
  const f=fixture('maigei-sever'),t=f.enemy(500)
  assert.equal(f.dmg('draw',t,{full:false}),10,'没蓄满不一剑隔世')
  assert.equal(f.dmg('draw',t,{full:true}),14,'满蓄拔刀斩 +40%')
  const ev=f.land('draw',t,{full:true,amount:14})
  assert.equal(ev.sever,true,'劈开时空')
  assert(ev.stunAll>=1,'震倒全场 1 秒')
  assert(pops(ev).includes('一剑隔世！'))
  const tk=H.tick(f.p,.61,{})
  assert.equal(tk.echoes[0].name,'一剑隔世')
  assert.equal(tk.echoes[0].amount,4,'余波 25%')
  assert.equal(f.dmg('draw',t,{full:true}),10,'5 秒冷却')
  H.tick(f.p,5,{})
  assert.equal(f.dmg('draw',t,{full:true}),14,'冷却后再次劈开')
}
console.log('36/36 机制卡（通用 12 + 冷面俊男 12 + 麦给 12）的触发、上限、冷却与飘字通过')
