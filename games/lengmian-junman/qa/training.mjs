import {offlineFile,screenshotDir} from '../platform/output.mjs'
import {catalog,launcher} from '../platform/levels.mjs'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const url=pathToFileURL(offlineFile).href
const browser=await chromium.launch({channel:'chrome'})
try{
  const context=await browser.newContext({viewport:{width:1280,height:720}})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.stack))
  await page.goto(url)

  // ---- 规则：升级不弹窗，直接随机强化一项还没满级的技能 ----
  const rules=await page.evaluate(()=>{
    const H=Adventure.training
    const list=[{id:'upside-down-street'},{id:'carrot-rescue'}]
    const run=Adventure.begin('maigei','upside-down-street')
    const auto=Adventure.autoSkill(run,2,()=>.1)
    const again=Adventure.autoSkill(auto.run,2,()=>.5)
    const seq=[0,.3,.6]
    let rolls=0
    const multi=Adventure.autoSkill(run,4,()=>seq[rolls++%3])
    const maxed=Object.fromEntries(H.slots.map(id=>[id,H.MAX]))
    const skipMax=Adventure.autoSkill({...run,skillLevels:{...H.begin(),jab:H.MAX}},H.MAX+2,()=>0)
    const noPool=Adventure.autoSkill({...run,skillLevels:maxed,skillBase:1},H.MAX*5+2,()=>.2)
    const legacy={...run,skillPending:{level:2,offer:['jab','punch','kick']}}
    const legacyPick=Adventure.autoSkill(legacy,2,()=>.5)
    const learned={...run,skillLevels:{jab:2,punch:1,kick:1,step:1,ultimate:2}}
    const stats=Adventure.stats(learned)
    const legacySave=Adventure.begin('qiao-bu-re','upside-down-street')
    legacySave.xp=120
    delete legacySave.skillLevels
    delete legacySave.skillPending
    delete legacySave.skillBase
    const migrated=Adventure.resume(legacySave,list)
    const waiting=Adventure.begin('maigei','carrot-rescue')
    waiting.xp=40
    waiting.skillPending={level:2,offer:['jab','punch','kick']}
    const settled=Adventure.resume(waiting,list)
    const quiet=createSkillTraining()
    quiet.attach(H.begin(),false,99)
    const quietRequested=quiet.request(5)
    const ready=createSkillTraining()
    ready.attach(H.begin(),false,1)
    const readyRequested=ready.request(2)
    return {
      quiet:{requested:quietRequested,paused:quiet.paused()},
      ready:{requested:readyRequested,paused:ready.paused()},
      auto:{levels:auto.run.skillLevels,ids:auto.ids},
      again,
      multi:{levels:multi.run.skillLevels,ids:multi.ids,total:Object.values(multi.run.skillLevels).reduce((sum,n)=>sum+n,0)},
      skipMax:{levels:skipMax.run.skillLevels,ids:skipMax.ids},
      noPool,
      legacy:{levels:legacyPick.run.skillLevels,ids:legacyPick.ids,pending:legacyPick.run.skillPending},
      legacyStillValid:Adventure.valid(legacy,list),
      modifiers:Adventure.training.rules,
      stats:stats.skill,
      maigeiUltimate:Adventure.skillInfo(run,'ultimate').effect,
      field:Adventure.skillInfo(Adventure.begin('qiao-bu-re','upside-down-street'),'ultimate').effect,
      legacyValid:Adventure.valid(legacySave,list),
      migrated:{levels:migrated.skillLevels,pending:migrated.skillPending,base:migrated.skillBase},
      settled:{levels:settled.skillLevels,pending:settled.skillPending},
      invalid:Adventure.valid({...auto.run,skillLevels:{...auto.run.skillLevels,jab:H.MAX+1}},list)
    }
  })
  assert.deepEqual(rules.quiet,{requested:false,paused:false})
  assert.deepEqual(rules.ready,{requested:true,paused:true})
  assert.deepEqual(rules.auto,{levels:{jab:1,punch:0,kick:0,step:0,ultimate:0},ids:['jab']})
  assert.equal(rules.again,null)
  assert.equal(rules.multi.total,3)
  assert.deepEqual(rules.multi.ids,['jab','punch','step'])
  assert.deepEqual(rules.multi.levels,{jab:1,punch:1,kick:0,step:1,ultimate:0})
  assert.deepEqual(rules.skipMax.ids,['punch'])
  assert.equal(rules.skipMax.levels.jab,5,'已满级的技能不再被随机强化')
  assert.equal(rules.noPool,null)
  assert.deepEqual(rules.legacy,{levels:{jab:0,punch:1,kick:0,step:0,ultimate:0},ids:['punch'],pending:null})
  assert.equal(rules.legacyStillValid,true)
  assert.equal(rules.stats.jab.damage,1.2)
  assert.equal(rules.stats.punch.cooldown,.08)
  assert.equal(rules.stats.kick.cooldown,.1)
  assert.equal(rules.stats.step.damage,1.08)
  assert.equal(rules.stats.ultimate.duration,.8)
  assert.match(rules.maigeiUltimate,/伤害 \+12%/)
  assert.match(rules.field,/力场持续 \+0\.4 秒/)
  assert(rules.legacyValid)
  assert.deepEqual(rules.migrated.levels,{jab:0,punch:0,kick:0,step:0,ultimate:0})
  assert.equal(rules.migrated.pending,null)
  assert.equal(rules.migrated.base,4)
  assert.equal(rules.settled.pending,null)
  assert.deepEqual(Object.keys(rules.settled.levels).filter(id=>rules.settled.levels[id]===1).length,1)
  assert(['jab','punch','kick'].includes(Object.keys(rules.settled.levels).find(id=>rules.settled.levels[id]===1)),
    '旧档遗留的技能候选从当时的候选里随机补学')
  assert.equal(Object.values(rules.settled.levels).reduce((sum,n)=>sum+n,0),1)
  assert.equal(rules.invalid,false)

  // ---- 浏览器流程：升级直接生效，没有三选一弹层 ----
  const savedRun=()=>page.evaluate(()=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    return JSON.parse(localStorage.getItem(key))
  })
  const totalOf=levels=>Object.values(levels).reduce((sum,n)=>sum+n,0)
  const waitTotal=n=>page.waitForFunction(total=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    const run=JSON.parse(localStorage.getItem(key))
    return run?.skillLevels&&Object.values(run.skillLevels).reduce((sum,value)=>sum+value,0)===total
  },n,{polling:30,timeout:5000})

  await page.locator('button').first().click()
  await page.waitForSelector('iframe')
  let level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  await level.evaluate(()=>{for(let i=0;i<4;i++)defeated()})
  await waitTotal(1)
  assert.equal(await page.locator('.skill-layer').count(),0,'升级不再弹出三选一弹层')
  assert.equal(await page.locator('.hex-layer').count(),0,'升级也不会弹出海克斯界面')
  await page.waitForSelector('.hex-toast.skill-toast',{timeout:2500})
  const first=await savedRun()
  assert.equal(first.skillPending,null)
  const chosen=Object.keys(first.skillLevels).find(id=>first.skillLevels[id]===1)
  await level.waitForFunction(id=>hero.skill[id].level===1,chosen)
  const applied=await level.evaluate(id=>{
    const rule=Adventure.training.rules[id]
    return {paused:Training.paused(),scale:Combat.skillScale(hero,id),rule,
      skill:hero.skill[id],cd:Combat.cooldown(hero),
      duration:Combat.ultimateDuration(hero,6),
      slots:{hit:Combat.skillSlot('hit'),blast:Combat.skillSlot('blast'),
        air:Combat.skillSlot('air'),flash:Combat.skillSlot('flash'),dragon:Combat.skillSlot('dragon')}}
  },chosen)
  assert.equal(applied.paused,false)
  assert.equal(applied.skill.level,1)
  assert.equal(applied.scale,1+(rules.modifiers[chosen].damage||0))
  if(chosen==='punch')assert.equal(applied.cd.punch,2.8-rules.modifiers.punch.cooldown)
  if(chosen==='kick')assert.equal(applied.cd.kick,3.8-rules.modifiers.kick.cooldown)
  if(chosen==='step')assert.equal(applied.cd.step,3.2-rules.modifiers.step.cooldown)
  if(chosen==='ultimate')assert.equal(applied.duration,6+rules.modifiers.ultimate.duration)
  assert.deepEqual(applied.slots,{hit:'jab',blast:'punch',air:'kick',flash:'step',dragon:'ultimate'})

  // 刷新后仍然是同一份强化，已经补过的等级不会重复发奖。
  await page.reload()
  await page.getByRole('button',{name:/^继续 · /}).click()
  await page.waitForSelector('iframe')
  level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  assert.equal(totalOf((await savedRun()).skillLevels),1)
  await level.evaluate(()=>{for(let i=0;i<4;i++)defeated()})
  await level.waitForFunction(()=>!Training.paused())
  await page.waitForTimeout(120)
  assert.equal(await page.locator('.skill-layer').count(),0)
  assert.equal(totalOf((await savedRun()).skillLevels),1,'重打已结算的等级不重复强化')

  // 下一次真正升级直接随机再强化一项。
  await level.evaluate(()=>{for(let i=0;i<4;i++)defeated()})
  await waitTotal(2)
  assert.equal(await page.locator('.skill-layer').count(),0)
  const total=await level.evaluate(()=>Object.values(hero.skill).reduce((sum,item)=>sum+item.level,0))
  assert.equal(total,2)
  assert.equal(await page.evaluate(()=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    return JSON.parse(localStorage.getItem(key)).skillPending
  }),null)

  // ---- 最后一击升级 + 通关：强化自动生效，结算不被吞掉，刷新不回已结算关卡 ----
  const settleContext=await browser.newContext({viewport:{width:1280,height:720}})
  const settlePage=await settleContext.newPage()
  settlePage.on('pageerror',error=>errors.push(error.stack))
  await settlePage.goto(url)
  await settlePage.locator('button').first().click()
  await settlePage.waitForSelector('iframe')
  let settleLevel=settlePage.frames()[1]
  await settleLevel.waitForFunction(()=>typeof assets!=='undefined')
  await settleLevel.evaluate(()=>Promise.all(assets))
  const settleSaved=()=>settlePage.evaluate(()=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    return JSON.parse(localStorage.getItem(key))
  })
  const settleTotal=n=>settlePage.waitForFunction(total=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    const run=JSON.parse(localStorage.getItem(key))
    return run?.skillLevels&&Object.values(run.skillLevels).reduce((sum,value)=>sum+value,0)===total
  },n,{polling:30,timeout:5000})
  await settleLevel.evaluate(()=>{for(let i=0;i<4;i++)defeated()})
  await settleTotal(1)
  assert.equal(await settlePage.locator('.skill-layer').count(),0)
  // 升级刚生效就通关：强化与结算都保留。
  await settleLevel.evaluate(()=>send('win',4,hero.hp))
  await settlePage.waitForSelector('.hex-reward')
  const afterWin=await settleSaved()
  assert.equal(afterWin.pending,true)
  assert.equal(afterWin.skillPending,null)
  assert.equal(totalOf(afterWin.skillLevels),1)
  assert.equal(await settlePage.locator('iframe').count(),0)
  await settlePage.reload()
  await settlePage.waitForSelector('.hex-reward')
  assert.equal(await settlePage.locator('.skill-layer').count(),0)
  assert.equal(await settlePage.locator('iframe').count(),0)
  assert.equal(totalOf((await settleSaved()).skillLevels),1)
  await settlePage.locator('.hex-reward button').first().click()
  await settlePage.waitForSelector('iframe')
  settleLevel=settlePage.frames()[1]
  await settleLevel.waitForFunction(()=>typeof assets!=='undefined')
  await settleLevel.evaluate(()=>Promise.all(assets))
  const nextStage=await settleLevel.evaluate(()=>({stage:run.stage,skill:run.skillPending}))
  assert.deepEqual(nextStage,{stage:'carrot-rescue',skill:null})
  assert.equal(await settlePage.locator('.skill-layer').count(),0)
  // 旧版三关已经完成的存档应自动进入新增第四关，并完整保留成长。
  const oldRun=await settlePage.evaluate(()=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    const run=JSON.parse(localStorage.getItem(key))
    const old={...run,done:true,pending:false,stage:'next-stop',
      completed:['upside-down-street','carrot-rescue','next-stop'],xp:320,hp:137,
      revivesLeft:3,boons:['life'],skillLevels:{jab:2,punch:3,kick:1,step:1,ultimate:1},
      skillBase:1,skillPending:null,hex:{...run.hex,active:[],kept:['meat'],pending:null,luck:3,dice:2}}
    localStorage.setItem(key,JSON.stringify(old))
    return old
  })
  await settlePage.reload()
  await settlePage.getByText('继续 · 黄金海岸俱乐部',{exact:true}).click()
  await settlePage.locator('.loading').waitFor({state:'detached'})
  const migratedRun=await settleSaved()
  for(const key of ['hero','completed','xp','hp','revivesLeft','boons','skillLevels','skillBase','hex'])
    assert.deepEqual(migratedRun[key],oldRun[key],'旧版存档迁移 '+key)
  assert.equal(migratedRun.stage,'gold-coast')
  assert.equal(migratedRun.done,false)
  const gold=settlePage.frames()[1]
  await gold.waitForFunction(()=>typeof level!=='undefined'&&level.player.x===210)
  assert.deepEqual(await gold.evaluate(()=>[run.stage,run.xp,level.player.hp,level.player.energy,run.revivesLeft]),
    ['gold-coast',320,137,0,3])
  console.log('旧三关已完成存档迁移至黄金海岸，全部成长与复活次数保留')
  // 整轮已完成但旧档还欠着技能选择：读档时直接随机补学，停在冒险完成，不再进已结算关卡。
  await settlePage.evaluate(()=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    const run=JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key,JSON.stringify({...run,done:true,pending:false,stage:'mushroom-street',
      completed:['upside-down-street','carrot-rescue','next-stop','gold-coast','mushroom-street'],hp:100,
      skillLevels:{jab:0,punch:0,kick:0,step:0,ultimate:0},skillBase:1,
      skillPending:{level:2,offer:['jab','punch','kick']},
      hex:{...run.hex,active:[],kept:[],pending:null}}))
  })
  await settlePage.reload()
  await settlePage.getByText('冒险完成').waitFor()
  await settlePage.waitForTimeout(150)
  assert.equal(await settlePage.locator('.skill-layer').count(),0,'旧档的技能候选不再弹层')
  assert.equal(await settlePage.locator('iframe').count(),0)
  const doneSkill=await settleSaved()
  assert.equal(doneSkill.skillPending,null)
  assert.equal(totalOf(doneSkill.skillLevels),1)
  assert.equal(await settlePage.getByText('冒险完成').count(),1)
  await settleContext.close()

  // ---- 同帧升级 + 致死：升级先自动完成，再结算致命弹道，之后由小游戏复活并恢复真实输入 ----
  {
    const probe='window.arenaQA={'+
      'setup(){started=true;between=0;film=null;stop=0;paused=true;resetInputs();'+
      'for(let i=0;i<3;i++)level.defeat({hp:0});p.hp=5;p.shield=0;'+
      'Object.assign(me,{immune:0,stun:0,dx:0,vz:0,z:0,dir:1});'+
      'foes=[Object.assign(createFoe(\'chicken\',me.x+60,0),{hp:1,max:1})];'+
      'shots=[{kind:\'pepper\',x:me.x+6,dir:1,speed:0,z:100,damage:99,t:0,source:null}];hazards=[];'+
      'this.key={seen:false};if(!this.listening){this.listening=true;addEventListener(\'keydown\',e=>{'+
      'if(e.code!==\'KeyJ\')return;this.key={seen:true,pausedBefore:paused};pause(false);this.key.pausedAfter=paused;},true);}'+
      'return this.snap();},'+
      'snap(){return {key:this.key,paused,training:Training.paused(),hp:p.hp,maxHp:p.maxHp,level:p.level,kills:level.kills,'+
      'elapsed,scene,shots:shots.length,shotX:shots[0]?.x,foes:foes.length,ended,revives:run.revivesLeft,'+
      'boons:run.boons,skills:run.skillLevels,meX:me.x,between};}};'
    const heat=catalog().find(l=>l.id==='next-stop')
    heat.bundle=heat.bundle.replace('// 热量城 · 夜市码头',()=>probe+'// 热量城 · 夜市码头')
    mkdirSync(screenshotDir,{recursive:true})
    const heatFile=screenshotDir+'/training-next-stop-revive.html'
    writeFileSync(heatFile,launcher([heat],true,false,false))
    const heatContext=await browser.newContext({viewport:{width:1280,height:720}})
    const heatPage=await heatContext.newPage()
    heatPage.on('pageerror',error=>errors.push(error.stack))
    await heatPage.goto(pathToFileURL(heatFile).href)
    await heatPage.evaluate(()=>{
      const state=Adventure.begin('lengmian-junman','next-stop')
      state.completed=['upside-down-street','carrot-rescue']
      state.xp=0
      state.hp=100
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(state))
    })
    await heatPage.reload()
    await heatPage.getByText('继续 · 热量城').click()
    await heatPage.frameLocator('iframe').locator('canvas').waitFor()
    await heatPage.locator('.loading').waitFor({state:'detached',timeout:8000})
    const heatFrame=heatPage.frames()[1]
    await heatFrame.waitForFunction(()=>window.arenaQA&&playable,null,{polling:30,timeout:5000})
    const heatSaved=()=>heatPage.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
    const first=await heatFrame.evaluate(()=>window.arenaQA.setup())
    assert.deepEqual({kills:first.kills,level:first.level,hp:first.hp,shots:first.shots,foes:first.foes,training:first.training},
      {kills:3,level:1,hp:5,shots:1,foes:1,training:false})
    await heatPage.frameLocator('iframe').locator('canvas').click({position:{x:640,y:300}})
    assert.equal(await heatFrame.evaluate(()=>document.hasFocus()),true)
    await heatPage.keyboard.press('j')
    // 升级自动生效后再结算同帧的致命弹道：没有技能弹层，直接进入复活选择。
    await heatPage.waitForSelector('.hex-toast.skill-toast',{timeout:5000})
    assert.equal(await heatPage.locator('.skill-layer').count(),0,'升级不弹三选一')
    await heatPage.getByText('挑战失败').waitFor({timeout:5000})
    const opened=await heatFrame.evaluate(()=>window.arenaQA.snap())
    assert.equal(opened.key.seen,true)
    assert.equal(opened.key.pausedBefore,true)
    assert.equal(opened.key.pausedAfter,false)
    assert.equal(opened.training,false)
    assert.equal(opened.level,2)
    assert.equal(opened.kills,4)
    assert.equal(opened.hp,0,'致命弹道在强化生效后才结算')
    assert.equal(opened.revives,5)
    assert.equal(opened.ended,true)
    const failed=await heatSaved()
    assert.equal(failed.skillPending,null)
    assert.equal(Object.values(failed.skillLevels).reduce((sum,n)=>sum+n,0),1)
    assert.equal(failed.revivesLeft,5)
    assert.deepEqual(failed.boons,[])
    await heatPage.getByRole('button',{name:/玩小游戏变强/}).click()
    let mini=null
    for(let i=0;i<100&&!mini;i++){
      mini=heatPage.frames().find(f=>f!==heatFrame&&f!==heatPage.mainFrame())
      if(!mini)await heatPage.waitForTimeout(50)
    }
    await mini.waitForFunction(()=>window.miniGame&&window.miniGame.debug&&document.getElementById('start'),null,{timeout:8000})
    await mini.evaluate(()=>window.miniGame.win())
    await heatPage.getByRole('button',{name:/体魄/}).click()
    await heatFrame.waitForFunction(()=>{const s=window.arenaQA.snap();return s.revives===4&&s.hp>0&&!s.ended},null,{timeout:8000})
    const revived=await heatFrame.evaluate(()=>window.arenaQA.snap())
    assert.equal(revived.revives,4)
    assert.deepEqual(revived.boons,['life'])
    assert.equal(revived.training,false)
    assert.equal(revived.paused,false)
    assert.equal(revived.ended,false)
    assert.equal(revived.hp,revived.maxHp)
    assert.equal(revived.kills,4)
    assert.equal(Object.values(revived.skills).reduce((sum,n)=>sum+n,0),1,'复活后沿用已生效的技能强化')
    const revivedSave=await heatSaved()
    assert.equal(revivedSave.revivesLeft,4)
    assert.deepEqual(revivedSave.boons,['life'])
    assert.equal(revivedSave.skillPending,null)
    assert.equal(Object.values(revivedSave.skillLevels).reduce((sum,n)=>sum+n,0),1)
    await heatPage.waitForTimeout(350)
    const resumed=await heatFrame.evaluate(()=>window.arenaQA.snap())
    assert(resumed.scene!==revived.scene)
    assert.equal(await heatPage.locator('.skill-layer').count(),0)
    assert.equal(await heatPage.locator('.hex-layer').count(),0)
    assert.equal(resumed.kills,4)
    assert.equal(resumed.revives,4)
    // 复活后宿主把焦点还给战斗 iframe；按住真实 D 键，在下一波开打后角色向右移动。
    assert.equal(await heatFrame.evaluate(()=>document.hasFocus()),true)
    await heatPage.keyboard.down('d')
    let moved=true
    try{
      await heatFrame.waitForFunction(before=>{
        const now=window.arenaQA.snap()
        return now.elapsed>before.elapsed&&now.meX>before.meX+20
      },revived,{timeout:5000})
    }
    catch{moved=false}
    finally{await heatPage.keyboard.up('d')}
    assert.equal(moved,true)
    assert((await heatFrame.evaluate(()=>window.arenaQA.snap().elapsed))>revived.elapsed)
    assert.equal(await heatPage.getByText('关卡运行出错').count(),0)
    assert.equal(await heatPage.locator('.skill-layer').count(),0)
    const settled=await heatSaved()
    assert.equal(settled.revivesLeft,4)
    assert.deepEqual(settled.boons,['life'])
    assert.equal(settled.skillPending,null)
    assert.equal(Object.values(settled.skillLevels).reduce((sum,n)=>sum+n,0),1)
    await heatContext.close()
  }

  assert.deepEqual(errors,[])
  console.log('Auto skill upgrades, reload, legacy pending, final-blow win and revive OK')
}finally{
  await browser.close()
}
