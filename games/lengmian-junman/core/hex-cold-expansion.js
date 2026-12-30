// Cold-faced fighter expansion. Existing 13 cards remain in core/hex.js.
// Every new card declares its display text and executable rules together.
function createColdExpansionCards(){
  const out=[]
  // rule = [event, predicates, effects, minimum seconds between activations].
  const r=(on,when,do_,gap=0)=>({on,when,do:do_,gap})
  const add=(kind,tier,id,name,effect,...rules)=>out.push({
    id:'cold-'+id,owner:'lengmian-junman',kind,tier,unlock:1,name,effect,coldRules:rules
  })
  const c=(tier,id,name,effect,...rules)=>add('连击',tier,id,name,effect,...rules)
  c(0,'reach','拳风','普攻命中距离 +12%。',r('range',{type:'normal'},{scale:.12}))
  c(0,'rhythm','合拍','普攻连段衔接窗口延长 0.12 秒。',r('cast',{type:'normal'},{chain:.12}))
  c(0,'opening','开门见山','距离上一记有效攻击超过 2 秒，下一次普攻额外 +3 伤害。',r('damage',{type:'normal',idle:2},{flat:3}))
  c(1,'three','三人成虎','连续命中普攻三次时，第三次额外回复 3 能量（每 1.2 秒至多一次，力场外）。',r('hit',{type:'normal',nth:3,outField:true},{energy:3},1.2))
  c(1,'finisher','收尾气势','第五段普攻命中，获得 4 点护盾（最多 25，每 2 秒一次）。',r('hit',{type:'normal',last:true},{shield:4},2))
  c(1,'jabflow','拳脚相随','第五段普攻命中，上勾拳冷却缩短 0.45 秒（每 1.5 秒一次）。',r('hit',{type:'normal',last:true},{cd:['punch',.45]},1.5))
  c(1,'steady','耐心连打','连续四次普攻命中且生命低于 65%，回复 2 生命（每 3 秒一次）。',r('hit',{type:'normal',nth:4,hpBelow:.65},{heal:2},3))
  c(2,'heavyend','末拳轰鸣','第五段普攻伤害额外 +8；命中时获得 3 能量（力场外，每 2 秒一次）。',r('damage',{type:'normal',last:true},{flat:8}),r('hit',{type:'normal',last:true,outField:true},{energy:3},2))
  c(2,'rhythmmax','五拍合一','普攻衔接窗口 +0.2 秒；第五段命中缩短蓄踢冷却 0.55 秒（每 2 秒一次）。',r('cast',{type:'normal'},{chain:.2}),r('hit',{type:'normal',last:true},{cd:['kick',.55]},2))
  c(2,'fistfinish','千拳收锋','拳意达到 20 层且第五段普攻命中，额外 +12 伤害；无拳意时仍有 +4。',r('damage',{type:'normal',last:true},{flat:4}),r('damage',{type:'normal',last:true,fist:20},{flat:8}))
  c(2,'restarter','后发连斩','普攻打断受伤后的停顿：受击后 2 秒内首次有效普攻 +40% 伤害（每 4 秒一次）。',r('damage',{type:'normal',recentHurt:2},{amp:.4},4))
  const s=(tier,id,name,effect,...rules)=>add('身法',tier,id,name,effect,...rules)
  s(0,'stepreach','踏风','顺身命中范围 +12%。',r('range',{type:'step'},{scale:.12}))
  s(0,'steptravel','滑步','顺身位移速度/行程 +12%。',r('cast',{type:'step'},{travel:.12}))
  s(0,'stepguard','擦肩','发动顺身时获得 3 点护盾（每 3 秒一次，最多 25）。',r('cast',{type:'step'},{shield:3},3))
  s(0,'stephit','过肩拳','顺身后 1.4 秒内首次普攻额外 +4 伤害（每 2 秒一次）。',r('damage',{type:'normal',recentStep:1.4},{flat:4},2))
  s(0,'steptime','空隙','顺身无敌/保护时间延长 0.08 秒。',r('cast',{type:'step'},{immune:.08}))
  s(1,'stepres','急转','顺身命中返还自身 0.4 秒冷却（每 1.8 秒一次）。',r('hit',{type:'step'},{cd:['step',.4]},1.8))
  s(1,'stepe','借风','力场外顺身命中额外获得 6 能量（每 2 秒一次）。',r('hit',{type:'step',outField:true},{energy:6},2))
  s(1,'stepkick','扫腿衔接','顺身后 1.4 秒内蓄踢命中缩短上勾拳冷却 0.5 秒（每 2 秒一次）。',r('hit',{type:'kick',recentStep:1.4},{cd:['punch',.5]},2))
  s(1,'steppunch','追步','顺身后 1.2 秒内上勾拳首次命中伤害 +25%（每 2 秒一次）。',r('damage',{type:'punch',recentStep:1.2},{amp:.25},2))
  s(1,'stepafter','流风护体','顺身发动后 1 秒内首次受伤降低 20%（每 3 秒一次）。',r('hurt',{recentStep:1},{resist:.2},3))
  s(2,'stepcharge','三重身','顺身最大储备 +1。',r('charges',{}, {charges:1}))
  s(2,'steplunge','破空身法','顺身位移 +18%、保护时间 +0.12 秒。',r('cast',{type:'step'},{travel:.18,immune:.12}))
  s(2,'stepheal','险中求生','生命低于 40% 时，顺身命中回复 5 生命（每 4 秒一次）。',r('hit',{type:'step',hpBelow:.4},{heal:5},4))
  s(2,'stepriposte','背转雷击','顺身后 1.5 秒内首次回牙额外 +13 伤害（每 3 秒一次）。',r('damage',{type:'tooth',recentStep:1.5},{flat:13},3))
  s(2,'stepfin','流星掠影','力场外顺身命中返还上勾拳和蓄踢各 0.45 秒冷却（每 2.5 秒一次）。',r('hit',{type:'step',outField:true},{cd:['both',.45]},2.5))
  const p=(tier,id,name,effect,...rules)=>add('冲拳蓄踢',tier,id,name,effect,...rules)
  p(0,'punchreach','长拳','上勾拳命中距离 +14%。',r('range',{type:'punchOnly'},{scale:.14}))
  p(0,'kickreach','长腿','蓄踢及空中下砸命中距离 +14%。',r('range',{type:'kick'},{scale:.14}))
  p(0,'chargef','蓄势','蓄踢/冲击拳的蓄力速度 +15%。',r('charge',{}, {scale:.15}))
  p(0,'punchafter','进步冲拳','普攻命中后 1.6 秒内首次上勾拳额外 +5 伤害（每 1.8 秒一次）。',r('damage',{type:'punchOnly',prev:'normal'},{flat:5},1.8))
  p(0,'fullkick','踢得实','满蓄踢或冲击拳命中额外获得 4 能量（力场外，每 2 秒一次）。',r('hit',{type:'charged',full:true,outField:true},{energy:4},2))
  p(1,'blastreach','广域冲击','蓄力冲击拳范围 +30%。',r('range',{type:'blast'},{scale:.3}))
  p(1,'chargeguard','收放自如','满蓄踢、冲击拳或力场爆拳命中获得 7 点护盾（最多 25，每 3 秒一次）。',r('hit',{type:'charged',full:true,fieldFull:true},{shield:7},3))
  p(1,'punchkick','腾空接腿','上勾拳命中后 1.6 秒内蓄踢命中额外 +8 伤害（每 2 秒一次）。',r('damage',{type:'kick',prev:'punchOnly'},{flat:8},2))
  p(1,'kickpunch','倒序连击','蓄踢命中后 1.6 秒内上勾拳命中返还蓄踢 0.6 秒冷却（每 2 秒一次）。',r('hit',{type:'punchOnly',prev:'kick'},{cd:['kick',.6]},2))
  p(1,'pulseheal','蓄力调息','任一满蓄攻击命中且生命不足 60%，回复 4 生命（每 3 秒一次）。',r('hit',{type:'charged',full:true,fieldFull:true,hpBelow:.6},{heal:4},3))
  p(2,'fullblast','蓄到极致','满蓄冲击拳命中额外 +35% 伤害。',r('damage',{type:'blast',full:true},{amp:.35}))
  p(2,'chargefast','开山蓄势','蓄力速度 +25%；满蓄命中返还顺身 0.4 秒冷却（每 2 秒一次）。',r('charge',{}, {scale:.25}),r('hit',{type:'charged',full:true,fieldFull:true},{cd:['step',.4]},2))
  p(2,'blastcycle','冲击互通','满蓄冲击拳命中返还上勾拳和蓄踢各 0.55 秒冷却（每 3 秒一次）。',r('hit',{type:'blast',full:true},{cd:['both',.55]},3))
  p(2,'heavybreak','痛击破阵','上勾拳或蓄踢对生命不足 30% 的敌人额外 +12 点伤害。',r('damage',{type:'heavySkill',enemyBelow:.3},{flat:12}))
  p(2,'groundguard','铁腿落地','满蓄攻击命中后 1.8 秒内首次受到近战伤害降低 35%（每 4 秒一次）。',r('hurt',{recentFull:1.8,kind:'melee'},{resist:.35},4))
  const t=(tier,id,name,effect,...rules)=>add('回牙',tier,id,name,effect,...rules)
  t(0,'toothrange','咬得远','回牙命中范围 +15%。',r('range',{type:'tooth'},{scale:.15}))
  t(0,'toothmemory','余痛记忆','受击后的回牙可用窗口延长 0.35 秒。',r('toothWindow',{}, {window:.35}))
  t(0,'toothenergy','咬回一口','力场外回牙命中返还 4 能量（每 1.8 秒一次）。',r('hit',{type:'tooth',outField:true},{energy:4},1.8))
  t(0,'toothhurt','还一下','受伤后 1 秒内回牙首次命中额外 +5 伤害（每 2 秒一次）。',r('damage',{type:'tooth',recentHurt:1},{flat:5},2))
  t(1,'toothshield','咬住不松','回牙命中获得 6 点护盾（最多 25，每 2.5 秒一次）。',r('hit',{type:'tooth'},{shield:6},2.5))
  t(1,'toothbreath','牙间喘息','回牙命中且血量低于 70%，回复 3 生命（每 3 秒一次）。',r('hit',{type:'tooth',hpBelow:.7},{heal:3},3))
  t(1,'toothpunch','回身再进','回牙命中返还上勾拳 0.6 秒冷却（每 2 秒一次）。',r('hit',{type:'tooth'},{cd:['punch',.6]},2))
  t(1,'toothpayback','原路奉还','受击后 1.8 秒内回牙首次命中，追加上次实际受伤的 30%（上限 10，每 3 秒一次）。',r('damage',{type:'tooth',recentHurt:1.8},{hurtFlat:[.3,10]},3))
  t(1,'toothkick','牙后飞踢','回牙命中后 1.6 秒内蓄踢首次命中额外 +25% 伤害（每 2 秒一次）。',r('damage',{type:'kick',prev:'tooth'},{amp:.25},2))
  t(2,'toothrelief','疼过才懂','回牙可用窗口 +0.65 秒；受伤后 2 秒内回牙命中回复 5 生命（每 4 秒一次）。',r('toothWindow',{}, {window:.65}),r('hit',{type:'tooth',recentHurt:2},{heal:5},4))
  t(2,'toothrevenge','逆牙裁决','受伤后 1.5 秒内回牙首次命中额外 +60% 伤害（每 3 秒一次）。',r('damage',{type:'tooth',recentHurt:1.5},{amp:.6},3))
  t(2,'toothcycle','牙刀齐发','回牙命中返还上勾拳和蓄踢各 0.5 秒冷却（每 3 秒一次）。',r('hit',{type:'tooth'},{cd:['both',.5]},3))
  t(2,'toothguard','还牙护体','回牙命中后 2 秒内首次受伤降低 35%（每 4 秒一次）。',r('hurt',{prev:'tooth',prevWindow:2},{resist:.35},4))
  const m=(tier,id,name,effect,...rules)=>add('牙印',tier,id,name,effect,...rules)
  m(0,'marknormal','拳痕','第五段普攻命中附加 1 层牙印（上限沿用牙印系统）。',r('hit',{type:'normal',last:true},{marks:1}))
  m(0,'markstep','风刻','顺身命中附加 1 层牙印（每 1.2 秒一次）。',r('hit',{type:'step'},{marks:1},1.2))
  m(0,'marktooth','深咬','回牙命中额外附加 1 层牙印。',r('hit',{type:'tooth'},{marks:1}))
  m(0,'markstrike','带印出拳','普攻命中已有至少 2 层牙印的目标，额外 +3 伤害。',r('damage',{type:'normal',marks:2},{flat:3}))
  m(1,'markheavy','拳印深入','上勾拳或蓄踢命中附加 2 层牙印（每 1.5 秒一次）。',r('hit',{type:'heavySkill'},{marks:2},1.5))
  m(1,'markpop','揭印','蓄踢命中已有至少 3 层牙印的目标，消耗 3 层，额外 +15 伤害（每 2 秒一次）。',r('damage',{type:'kick',marks:3},{consume:3,flat:15},2))
  m(1,'markfood','齿印回春','回牙命中已有至少 3 层牙印的目标，消耗 3 层并回复 6 生命（每 3 秒一次）。',r('hit',{type:'tooth',marks:3},{consume:3,heal:6},3))
  m(1,'markfield','时空刻印','力场内第五段普攻命中附加 3 层牙印（每 1.6 秒一次）。',r('hit',{type:'normal',last:true,inField:true},{marks:3},1.6))
  m(2,'markshatter','碎印冲击','满蓄冲击拳可消耗 4 层牙印，额外 +25 伤害（每 3 秒一次）。',r('damage',{type:'blast',full:true,marks:4},{consume:4,flat:25},3))
  m(2,'markshield','护牙印','顺身命中至少 4 层牙印的目标，消耗 4 层，获得 10 护盾（最多 25，每 3 秒一次）。',r('hit',{type:'step',marks:4},{consume:4,shield:10},3))
  m(2,'markpierce','深刻追猎','每层牙印使回牙伤害 +5%，最多 6 层，6 层再追加 8 伤害。',r('damage',{type:'tooth',marks:1},{perMark:.05}))
  m(2,'markrelay','传印连锁','第五段普攻命中至少 3 层牙印的目标，消耗 3 层，返还上勾拳和蓄踢各 0.7 秒冷却（每 3 秒一次）。',r('hit',{type:'normal',last:true,marks:3},{consume:3,cd:['both',.7]},3))
  const f=(tier,id,name,effect,...rules)=>add('时停',tier,id,name,effect,...rules)
  f(0,'fieldtime','多一瞬','动漫力场持续时间 +0.5 秒。',r('fieldBonus',{}, {seconds:.5}))
  f(0,'fieldentry','入场礼','发动动漫力场，获得 5 点护盾（最多 25）。',r('fieldStart',{}, {shield:5}))
  f(0,'fieldrange','时空推手','力场内首次上勾拳命中额外 +5 伤害（每 2 秒一次）。',r('damage',{type:'punchOnly',inField:true},{flat:5},2))
  f(0,'fieldstep','慢镜步伐','动漫力场内顺身命中返还顺身 0.35 秒冷却（每 2 秒一次）。',r('hit',{type:'step',inField:true},{cd:['step',.35]},2))
  f(1,'fieldentryheal','时停喘息','发动动漫力场时回复 6 生命。',r('fieldStart',{}, {heal:6}))
  f(1,'fieldcharge','余留动能','发动动漫力场时返还 8 能量（不超过 100）。',r('fieldStart',{}, {energy:8}))
  f(1,'fieldburst','时间积木','力场内任一满蓄攻击命中额外 +20% 伤害。',r('damage',{type:'charged',full:true,fieldFull:true,inField:true},{amp:.2}))
  f(2,'fieldloop','凝止余晖','力场延长 +1.2 秒，力场结束时获得 8 护盾（最多25）。',r('fieldBonus',{}, {seconds:1.2}),r('tick',{fieldEnded:true},{shield:8}))
  f(2,'fieldkill','冻结收割','力场内每命中 8 次延长 0.5 秒，每次力场最多延长 2 秒。',r('hit',{inField:true},{fieldPlus:.5,every:8}))
  f(2,'fieldpulse','时停脉搏','力场内每 1.5 秒获得 4 护盾（最多25），离开力场停止。',r('tick',{inField:true},{shield:4},1.5))
  f(2,'fieldstrike','终止时刻','力场内第五段普攻首次命中额外 +12 伤害，并返还上勾拳 0.5 秒冷却（每 2.5 秒一次）。',r('damage',{type:'normal',last:true,inField:true},{flat:12},2.5),r('hit',{type:'normal',last:true,inField:true},{cd:['punch',.5]},2.5))
  const l=(tier,id,name,effect,...rules)=>add('连招',tier,id,name,effect,...rules)
  l(0,'chainstep','拳势流转','顺身命中后 1.6 秒内首次普攻获得额外 2 能量（力场外，每 1.8 秒一次）。',r('hit',{type:'normal',prev:'step',outField:true},{energy:2},1.8))
  l(0,'chainpunch','两手准备','第五段普攻之后 1.6 秒内首次蓄踢额外 +5 伤害（每 2 秒一次）。',r('damage',{type:'kick',prevLast:true},{flat:5},2))
  l(0,'chaintooth','反手衔接','回牙后 1.6 秒内首次普攻返还顺身 0.3 秒冷却（每 2 秒一次）。',r('hit',{type:'normal',prev:'tooth'},{cd:['step',.3]},2))
  l(0,'chaincharge','冲力承接','蓄踢后 1.6 秒内首次普攻获得 3 护盾（最多25，每 2 秒一次）。',r('hit',{type:'normal',prev:'kick'},{shield:3},2))
  l(0,'chainreverse','反向踩点','上勾拳后 1.6 秒内顺身首次命中额外 +4 伤害（每 2 秒一次）。',r('damage',{type:'step',prev:'punchOnly'},{flat:4},2))
  l(1,'chainvar','花式连招','1.6 秒内三种不同攻击依次命中，第三种额外获得 7 能量（力场外，每 3 秒一次）。',r('hit',{variety:true,outField:true},{energy:7},3))
  l(1,'chainfull','满蓄追击','满蓄攻击命中后 1.6 秒内首次顺身命中返还蓄踢 0.6 秒冷却（每 2.5 秒一次）。',r('hit',{type:'step',recentFull:1.6},{cd:['kick',.6]},2.5))
  l(1,'chainnormal','冲拳回响','上勾拳命中后 1.6 秒内首次普攻额外 +6 伤害（每 2 秒一次）。',r('damage',{type:'normal',prev:'punchOnly'},{flat:6},2))
  l(1,'chainkick','飞腿流转','蓄踢命中后 1.6 秒内首次回牙命中获得 7 护盾（最多25，每 3 秒一次）。',r('hit',{type:'tooth',prev:'kick'},{shield:7},3))
  l(1,'chainfinheal','拳脚收尾','第五段普攻命中后 1.6 秒内首次非普攻命中且生命不足 65%，回复 4 生命（每 3 秒一次）。',r('hit',{notNormal:true,prevLast:true,hpBelow:.65},{heal:4},3))
  l(2,'chaintri','三式合流','1.6 秒内三种不同攻击依次命中，第三种返还上勾拳、蓄踢和顺身各 0.45 秒冷却（每 3 秒一次）。',r('hit',{variety:true},{cd:['all',.45]},3))
  l(2,'chainburst','三式爆发','1.6 秒内三种不同攻击依次命中，第三种额外 +30% 伤害（每 3 秒一次）。',r('damage',{variety:true},{amp:.3},3))
  l(2,'chainrescue','逆境轨迹','受击后 2 秒内顺身命中且血量低于 45%，回复 6 生命并返还上勾拳 0.4 秒冷却（每 4 秒一次）。',r('hit',{type:'step',recentHurt:2,hpBelow:.45},{heal:6,cd:['punch',.4]},4))
  l(2,'chainfield','时停连环','力场中 1.6 秒内三种不同攻击依次命中，第三种获得 12 点护盾（最多25，每 3 秒一次）。',r('hit',{variety:true,inField:true},{shield:12},3))
  l(2,'chainmarked','终式连印','带至少 3 层牙印的目标被三种不同攻击依次命中（间隔≤1.6秒的连招窗口），第三种消耗 3 层牙印额外 +18 伤害（每 3 秒一次）。',r('damage',{variety:true,marks:3},{consume:3,flat:18},3))
  for(const card of out){
    if(card.coldRules.some(rule=>rule.when.marks))card.effect+=' 第五段普攻附 1 层牙印（同类共享），新增时 +2 伤害。'
    if(card.coldRules.some(rule=>rule.do.marks))card.effect+=' 每新增一层追加 2 伤害。'
  }
  return out
}

// Shared runtime for both horizontal scenes and the arena. Only held cards
// execute; temporary history belongs to the live player object, never saves.
// Bounds below are on newly-added effects; existing card values stay intact.
function createColdExpansion({has,healPlayer,mark,markCap,stack,gain,cards}){
  const byEvent={},states=new WeakMap()
  for(const card of cards)for(const rule of card.coldRules||[]){
    const list=byEvent[rule.on]||(byEvent[rule.on]=[])
    list.push({...rule,id:card.id,key:card.id+':'+list.length})
  }
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
  const typeOf=t=>({
    hit:'normal',jab:'normal',normal:'normal',punch:'punchOnly',punchOnly:'punchOnly',
    blast:'blast',kick:'kick',air:'kick',upper:'tooth',counter:'tooth',tooth:'tooth',step:'step'
  })[t]||t
  const typeMatch=(actual,required)=>required==='charged'?
    ['kick','blast'].includes(actual):required==='heavySkill'?
    ['punchOnly','kick','blast'].includes(actual):actual===typeOf(required)
  const newState=()=>({now:0,last:-Infinity,lastType:null,lastLast:false,normalStreak:0,history:[],
    fieldHits:0,hurt:-Infinity,hurtDamage:0,step:-Infinity,full:-Infinity,inField:false,due:{}})
  function state(p){
    if(!states.has(p))states.set(p,newState())
    return states.get(p)
  }
  const within=(s,t,w)=>s.now-t<=w
  function allows(w,p,ctx,s){
    const type=typeOf(ctx.type),recent=s.history.filter(h=>within(s,h.at,1.6))
    const fieldFull=type==='fieldblast'&&ctx.fieldFull===true
    if(w.type&&!typeMatch(type,w.type)&&!(w.type==='charged'&&w.fieldFull&&fieldFull))return false
    if(w.notNormal&&type==='normal')return false
    if(w.last&&!ctx.last||w.full&&!ctx.full&&!(w.fieldFull&&fieldFull)||w.inField&&!ctx.inField||w.outField&&ctx.inField)return false
    if(w.kind&&ctx.kind!==w.kind)return false
    if(w.hpBelow!==undefined&&!(p.hp/p.maxHp<w.hpBelow))return false
    if(w.enemyBelow!==undefined&&!(ctx.target?.hp/ctx.target?.max<w.enemyBelow))return false
    if(w.marks!==undefined&&(!ctx.target||mark(ctx.target)<w.marks))return false
    if(w.fist!==undefined&&stack('fist')<w.fist)return false
    if(w.idle!==undefined&&s.now-s.last<w.idle)return false
    if(w.recentHurt!==undefined&&!within(s,s.hurt,w.recentHurt))return false
    if(w.recentStep!==undefined&&!within(s,s.step,w.recentStep))return false
    if(w.recentFull!==undefined&&!within(s,s.full,w.recentFull))return false
    if(w.prev&&(!typeMatch(s.lastType,w.prev)||!within(s,s.last,w.prevWindow||1.6)))return false
    if(w.prevLast&&(!s.lastLast||!within(s,s.last,1.6)))return false
    if(w.nth&&((s.normalStreak+1)%w.nth!==0||!within(s,s.last,1.6)))return false
    if(w.variety&&(!['normal','punchOnly','blast','kick','tooth','step'].includes(type)))return false
    if(w.variety&&!(recent.length>=2&&recent.at(-1).type!==recent.at(-2).type&&
      type!==recent.at(-1).type&&type!==recent.at(-2).type))return false
    // Target-specific chain requires the same enemy for all three contacts.
    if(w.variety&&w.marks&&(recent.at(-1).target!==ctx.target||recent.at(-2).target!==ctx.target))return false
    if(w.fieldEnded&&!ctx.fieldEnded)return false
    return true
  }
  function active(on,p,ctx,s){
    return (byEvent[on]||[]).filter(rule=>has(rule.id)&&allows(rule.when,p,ctx,s)&&
      (!rule.gap||s.now>=(s.due[rule.key]??-Infinity)))
  }
  function fire(rule,s){if(rule.gap)s.due[rule.key]=s.now+rule.gap}
  function consume(e,ctx){
    if(e.consume&&ctx.target)ctx.target.marks=Math.max(0,mark(ctx.target)-e.consume)
  }
  function reduce(p,slot,n,used){
    for(const k of slot==='all'?['punch','kick','step']:slot==='both'?['punch','kick']:[slot]){
      if(!p.cd||!(p.cd[k]>0))continue
      const delta=Math.min(n,Math.max(0,.85-(used[k]||0)))
      if(p.cd[k]>.3){p.cd[k]=Math.max(.3,p.cd[k]-delta);used[k]=(used[k]||0)+delta}
    }
  }
  function apply(on,p,ctx,ev={},s=state(p)){
    let healed=0,energy=0,shield=0,fieldPlus=0
    const cooled={}
    for(const rule of active(on,p,ctx,s)){
      const e=rule.do
      // Re-check marks after any earlier effect consumed them.
      if(!allows(rule.when,p,ctx,s))continue
      fire(rule,s);consume(e,ctx)
      if(e.heal)healed+=healPlayer(p,Math.min(e.heal,Math.max(0,8-healed)))
      if(e.energy){
        const n=Math.min(e.energy,Math.max(0,14-energy))
        const gain=Math.min(n,Math.max(0,100-(p.energy||0)))
        p.energy=(p.energy||0)+gain;energy+=gain
      }
      if(e.shield){
        const n=Math.min(e.shield,Math.max(0,25-(p.shield||0)),Math.max(0,12-shield))
        p.shield=(p.shield||0)+n;shield+=n
      }
      if(e.cd)reduce(p,...e.cd,cooled)
      if(e.marks&&ctx.target){
        const before=mark(ctx.target)
        ctx.target.marks=Math.min(markCap(),before+e.marks)
        ev.marks=(ev.marks||0)+Math.max(0,ctx.target.marks-before)
      }
      if(e.fieldPlus){
        s.fieldHits++
        if(s.fieldHits<=4*e.every&&s.fieldHits%e.every===0)fieldPlus+=e.fieldPlus
      }
    }
    ev.heal=(ev.heal||0)+healed
    ev.energy=(ev.energy||0)+energy
    if(shield)ev.shield=true
    if(fieldPlus)ev.fieldPlus=(ev.fieldPlus||0)+Math.min(.8,fieldPlus)
  }
  function damage(p,amount,ctx={}){
    if(!p||!(amount>0))return amount
    const s=state(p)
    let amp=0,flat=0
    for(const rule of active('damage',p,ctx,s)){
      if(!allows(rule.when,p,ctx,s))continue
      const e=rule.do
      fire(rule,s);consume(e,ctx)
      amp+=e.amp||0;flat+=e.flat||0
      if(e.perMark){
        const layers=Math.min(6,mark(ctx.target))
        amp+=layers*e.perMark
        if(layers===6)flat+=8
      }
      if(e.hurtFlat)flat+=Math.min(e.hurtFlat[1],Math.round(s.hurtDamage*e.hurtFlat[0]))
    }
    return Math.max(1,Math.round(amount*(1+Math.min(.65,amp))+Math.min(25,flat)))
  }
  function hit(p,ctx={},ev={}){
    const s=state(p),type=typeOf(ctx.type)
    apply('hit',p,ctx,ev,s)
    s.normalStreak=type==='normal'?(s.lastType==='normal'&&within(s,s.last,1.6)?s.normalStreak+1:1):0
    if(ctx.full||type==='fieldblast'&&ctx.fieldFull===true)s.full=s.now
    if(type==='step')s.step=s.now
    s.last=s.now;s.lastType=type;s.lastLast=!!ctx.last
    s.history=[...s.history.filter(h=>within(s,h.at,1.6)),{type,at:s.now,target:ctx.target}].slice(-3)
  }
  function hurt(p,d,ctx={}){
    const s=state(p)
    let resist=0
    if(d>0)for(const rule of active('hurt',p,ctx,s)){fire(rule,s);resist+=rule.do.resist||0}
    return d*(1-Math.min(.55,resist))
  }
  function afterHurt(p,d,ctx={},ev={}){
    if(!(d>0))return
    const s=state(p);s.hurt=s.now;s.hurtDamage=d
  }
  function tick(p,dt,ctx={},ev={}){
    const s=state(p);s.now+=Math.max(0,dt)
    // End marker can only be observed once; periods begin on field activation.
    apply('tick',p,{...ctx,fieldEnded:s.inField&&!ctx.inField},ev,s)
    s.inField=!!ctx.inField
  }
  function cast(p,type,ctx={}){
    const s=state(p),params={...ctx,type},out={chainBonus:0,travelScale:1,immuneBonus:0}
    if(typeOf(type)==='step')s.step=s.now
    // Non-numeric effects also fire on cast, with the same cooldowns.
    for(const rule of active('cast',p,params,s)){
      const e=rule.do
      out.chainBonus+=e.chain||0;out.travelScale+=e.travel||0;out.immuneBonus+=e.immune||0
    }
    apply('cast',p,params,{},s)
    out.chainBonus=Math.min(.28,out.chainBonus);out.travelScale=Math.min(1.25,out.travelScale)
    out.immuneBonus=Math.min(.18,out.immuneBonus)
    return out
  }
  function fieldStart(p,baseGain=0){
    const s=state(p);s.inField=true;s.fieldHits=0
    // Do not mutate energy: the core will add this returned total exactly once.
    let gain=baseGain
    const activeRules=active('fieldStart',p,{inField:true},s)
    for(const rule of activeRules){
      const e=rule.do
      if(e.energy)gain+=e.energy
      if(e.heal)healPlayer(p,e.heal)
      if(e.shield)p.shield=Math.max(p.shield||0,Math.min(25,(p.shield||0)+e.shield))
      fire(rule,s)
    }
    for(const rule of byEvent.tick||[])if(rule.gap)s.due[rule.key]=s.now+rule.gap
    return gain
  }
  function staticValue(on,type,key){
    let value=0
    for(const rule of byEvent[on]||[])if(has(rule.id)&&(!rule.when.type||typeMatch(typeOf(type),rule.when.type)))
      value+=rule.do[key]||0
    return value
  }
  function canRecover(p){
    return active('damage',p,{type:'hit'},state(p)).some(rule=>rule.id==='cold-restarter')
  }
  return {damage,hit,hurt,afterHurt,tick,cast,fieldStart,canRecover,
    kill:(p,ctx={},ev={})=>apply('kill',p,ctx,ev),
    fieldBonus:()=>Math.min(2.5,staticValue('fieldBonus',null,'seconds')),
    chargeSpeed:type=>1+Math.min(.3,staticValue('charge',type,'scale')),
    rangeScale:type=>1+Math.min(.4,staticValue('range',type,'scale')),
    stepCharges:base=>base+Math.min(1,staticValue('charges',null,'charges')),
    toothWindow:base=>base+Math.min(.9,staticValue('toothWindow',null,'window'))}
}
