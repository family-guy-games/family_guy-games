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

  const rules=await page.evaluate(()=>{
    const H=Adventure.training
    const list=[{id:'upside-down-street'},{id:'carrot-rescue'}]
    const run=Adventure.begin('maigei','upside-down-street')
    const offer=Adventure.offerSkill(run,2,()=>.1)
    const first=offer.skillPending.offer
    const picked=Adventure.pickSkill(offer,first[0])
    const blocked=Adventure.offerSkill(offer,3,()=>.2)
    const more=Adventure.offerSkill(picked,4,()=>.2)
    const maxed=Object.fromEntries(H.slots.map(id=>[id,H.MAX]))
    const noPool=Adventure.offerSkill({...run,skillLevels:maxed,skillBase:1},H.MAX*5+2,()=>.2)
    const learned={...picked,skillLevels:{jab:2,punch:1,kick:1,step:1,ultimate:2}}
    const stats=Adventure.stats(learned)
    const legacy=Adventure.begin('qiao-bu-re','upside-down-street')
    legacy.xp=120
    delete legacy.skillLevels
    delete legacy.skillPending
    delete legacy.skillBase
    const migrated=Adventure.resume(legacy,list)
    const quiet=createSkillTraining()
    quiet.attach(H.begin(),false,99)
    const quietRequested=quiet.request(5)
    const ready=createSkillTraining()
    ready.attach(H.begin(),false,1)
    const readyRequested=ready.request(2)
    return {
      quiet:{requested:quietRequested,paused:quiet.paused()},
      ready:{requested:readyRequested,paused:ready.paused()},
      first,unique:new Set(first).size===3,
      picked:picked.skillLevels,pendingAfterPick:picked.skillPending,
      blocked,more:more?.skillPending,
      noPool,
      modifiers:Adventure.training.rules,
      stats:stats.skill,
      maigeiUltimate:Adventure.skillInfo(run,'ultimate').effect,
      field:Adventure.skillInfo(Adventure.begin('qiao-bu-re','upside-down-street'),'ultimate').effect,
      legacyValid:Adventure.valid(legacy,list),
      migrated:{levels:migrated.skillLevels,pending:migrated.skillPending,base:migrated.skillBase},
      invalid:Adventure.valid({...picked,skillLevels:{...picked.skillLevels,jab:H.MAX+1}},list)
    }
  })
  assert(rules.unique)
  assert.deepEqual(rules.quiet,{requested:false,paused:false})
  assert.deepEqual(rules.ready,{requested:true,paused:true})
  assert.equal(rules.picked[rules.first[0]],1)
  assert.equal(rules.pendingAfterPick,null)
  assert.equal(rules.blocked,null)
  assert.equal(rules.more.level,4)
  assert.equal(rules.more.offer.length,3)
  assert.equal(rules.noPool,null)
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
  assert.equal(rules.invalid,false)

  await page.locator('button').first().click()
  await page.waitForSelector('iframe')
  let level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  await level.evaluate(()=>{for(let i=0;i<4;i++)defeated()})
  await page.waitForSelector('.skill-layer')
  const offerBefore=await page.locator('.skill-choice strong').allTextContents()
  assert.equal(offerBefore.length,3)
  const skillMotion=await page.evaluate(()=>{
    const layer=document.querySelector('.skill-layer')
    const name=el=>getComputedStyle(el).animationName
    return {layer:name(layer),panel:name(layer.querySelector('.hex-panel')),
      choice:name(layer.querySelector('.skill-choice'))}
  })
  assert(skillMotion.layer.includes('hex-layer-in')&&skillMotion.panel.includes('hex-panel-in')&&
    skillMotion.choice.includes('hex-deal'))
  assert.equal(await level.evaluate(()=>Training.paused()),true)
  await page.waitForTimeout(100)
  const pending=await page.evaluate(()=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    return JSON.parse(localStorage.getItem(key)).skillPending
  })
  assert.equal(pending.level,2)
  assert.equal(pending.offer.length,3)

  await page.reload()
  await page.waitForSelector('iframe')
  await page.waitForSelector('.skill-layer')
  level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  assert.deepEqual(await page.locator('.skill-choice strong').allTextContents(),offerBefore)
  assert.equal(await level.evaluate(()=>Training.paused()),true)
  const chosen=pending.offer[0]
  await page.keyboard.press('Digit1')
  await page.waitForSelector('.skill-layer.hex-locking .skill-choice.hex-picked .hex-stamp')
  await page.waitForSelector('.skill-layer',{state:'detached'})
  await level.waitForFunction(id=>hero.skill[id].level===1,chosen)
  const applied=await level.evaluate(id=>{
    const rule=Adventure.training.rules[id]
    return {paused:Training.paused(),scale:Combat.skillScale(hero,id),rule,
      skill:hero.skill[id],cd:Combat.cooldown(hero),
      duration:Combat.ultimateDuration(hero,6),
      slots:{hit:Combat.skillSlot('hit'),blast:Combat.skillSlot('blast'),
        air:Combat.skillSlot('air'),flash:Combat.skillSlot('flash'),
        dragon:Combat.skillSlot('dragon')}}
  },chosen)
  assert.equal(applied.paused,false)
  assert.equal(applied.skill.level,1)
  assert.equal(applied.scale,1+(rules.modifiers[chosen].damage||0))
  if(chosen==='punch')assert.equal(applied.cd.punch,2.8-rules.modifiers.punch.cooldown)
  if(chosen==='kick')assert.equal(applied.cd.kick,3.8-rules.modifiers.kick.cooldown)
  if(chosen==='step')assert.equal(applied.cd.step,3.2-rules.modifiers.step.cooldown)
  if(chosen==='ultimate')assert.equal(applied.duration,6+rules.modifiers.ultimate.duration)
  assert.deepEqual(applied.slots,{hit:'jab',blast:'punch',air:'kick',flash:'step',dragon:'ultimate'})

  // Replaying the already-paid level three times must not grant another choice.
  await level.evaluate(()=>{for(let i=0;i<4;i++)defeated()})
  await level.waitForFunction(()=>!Training.paused())
  await page.waitForTimeout(100)
  assert.equal(await page.locator('.skill-layer').count(),0)
  assert.equal(await page.evaluate(()=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    return JSON.parse(localStorage.getItem(key)).skillPending
  }),null)

  // The next real level-up resumes offering choices after the retry.
  await level.evaluate(()=>{for(let i=0;i<4;i++)defeated()})
  await page.waitForSelector('.skill-layer')
  assert.equal(await page.locator('.skill-choice').count(),3)
  await page.keyboard.press('Digit1')
  await page.waitForSelector('.skill-layer',{state:'detached'})
  const total=await level.evaluate(()=>Object.values(hero.skill).reduce((sum,item)=>sum+item.level,0))
  assert.equal(total,2)

  // 竖屏手机：技能三选一弹层与关卡画布同向旋转 90°，并按旋转后的横屏宽度排成三列。
  const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const phone=await mobile.newPage()
  phone.on('pageerror',error=>errors.push(error.stack))
  await phone.goto(url)
  await phone.locator('button').first().tap()
  await phone.waitForSelector('iframe')
  const phoneLevel=phone.frames()[1]
  await phoneLevel.waitForFunction(()=>typeof assets!=='undefined')
  await phoneLevel.evaluate(()=>Promise.all(assets))
  await phoneLevel.evaluate(()=>{for(let i=0;i<4;i++)defeated()})
  await phone.waitForSelector('.skill-layer')
  const portraitSkill=await phone.evaluate(()=>{
    const layer=document.querySelector('.skill-layer')
    const matrix=new DOMMatrixReadOnly(getComputedStyle(layer).transform)
    const box=layer.getBoundingClientRect()
    const cards=[...layer.querySelectorAll('.hex-choice')]
    return {a:matrix.a,b:matrix.b,c:matrix.c,d:matrix.d,
      box:{x:box.x,y:box.y,width:box.width,height:box.height},
      columns:cards.length===3&&new Set(cards.map(card=>card.offsetTop)).size===1&&
        cards.every((card,index)=>index===0||card.offsetLeft>cards[index-1].offsetLeft)}
  })
  assert(Math.abs(portraitSkill.a)<1e-5&&Math.abs(portraitSkill.b-1)<1e-5&&Math.abs(portraitSkill.c+1)<1e-5&&Math.abs(portraitSkill.d)<1e-5)
  assert(portraitSkill.box.x>=-1&&portraitSkill.box.y>=-1&&portraitSkill.box.x+portraitSkill.box.width<=391&&portraitSkill.box.y+portraitSkill.box.height<=845)
  assert.equal(portraitSkill.columns,true)
  await phone.locator('.skill-choice').first().tap()
  await phone.waitForSelector('.skill-layer',{state:'detached'})
  await mobile.close()

  // ---- 最后一击升级 + 通关：技能弹层与结算互不吞掉，刷新不回已结算关卡 ----
  const settleContext=await browser.newContext({viewport:{width:1280,height:720}})
  const settlePage=await settleContext.newPage()
  settlePage.on('pageerror',error=>errors.push(error.stack))
  await settlePage.goto(url)
  await settlePage.locator('button').first().click()
  await settlePage.waitForSelector('iframe')
  let settleLevel=settlePage.frames()[1]
  await settleLevel.waitForFunction(()=>typeof assets!=='undefined')
  await settleLevel.evaluate(()=>Promise.all(assets))
  const savedRun=()=>settlePage.evaluate(()=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    return JSON.parse(localStorage.getItem(key))
  })
  await settleLevel.evaluate(()=>{for(let i=0;i<3;i++)defeated()})
  await settleLevel.evaluate(()=>defeated())
  await settlePage.waitForSelector('.skill-layer')
  assert.equal((await savedRun()).skillPending.level,2)
  // 升级动画尚未结束就通关：结算画面要保留，同时把欠下的技能选择重新弹出来。
  await settleLevel.evaluate(()=>send('win',4,hero.hp))
  await settlePage.waitForSelector('.hex-reward')
  await settlePage.waitForSelector('.skill-layer')
  const afterWin=await savedRun()
  assert.equal(afterWin.pending,true)
  assert.equal(afterWin.skillPending.level,2)
  assert.equal(await settlePage.locator('iframe').count(),0)
  // 刷新后仍停在结算 + 技能选择，不应重新载入已通关的第一关。
  await settlePage.reload()
  await settlePage.waitForSelector('.hex-reward')
  await settlePage.waitForSelector('.skill-layer')
  assert.equal(await settlePage.locator('iframe').count(),0)
  await settlePage.keyboard.press('Digit1')
  await settlePage.waitForSelector('.skill-layer',{state:'detached'})
  await settlePage.waitForTimeout(100)
  const afterSkill=await savedRun()
  assert.equal(afterSkill.skillPending,null)
  assert.equal(Object.values(afterSkill.skillLevels).reduce((sum,n)=>sum+n,0),1)
  assert.equal(await settlePage.locator('.hex-reward').count(),1)
  assert.equal(await settlePage.locator('iframe').count(),0)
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
  const migratedRun=await savedRun()
  for(const key of ['hero','completed','xp','hp','revivesLeft','boons','skillLevels','skillBase','hex'])
    assert.deepEqual(migratedRun[key],oldRun[key],'旧版存档迁移 '+key)
  assert.equal(migratedRun.stage,'gold-coast')
  assert.equal(migratedRun.done,false)
  const gold=settlePage.frames()[1]
  await gold.waitForFunction(()=>typeof level!=='undefined'&&level.player.x===210)
  assert.deepEqual(await gold.evaluate(()=>[run.stage,run.xp,level.player.hp,level.player.energy,run.revivesLeft]),
    ['gold-coast',320,137,0,3])
  console.log('旧三关已完成存档迁移至黄金海岸，全部成长与复活次数保留')
  // 整轮已完成但还欠着技能选择（旧存档/异常时序）：停在冒险完成，不能再进已结算关卡。
  await settlePage.evaluate(()=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    const run=JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key,JSON.stringify({...run,done:true,pending:false,stage:'gold-coast',
      completed:['upside-down-street','carrot-rescue','next-stop','gold-coast'],hp:100,
      skillLevels:{jab:0,punch:0,kick:0,step:0,ultimate:0},skillBase:1,
      skillPending:{level:2,offer:['jab','punch','kick']},
      hex:{...run.hex,active:[],kept:[],pending:null}}))
  })
  await settlePage.reload()
  await settlePage.getByText('冒险完成').waitFor()
  await settlePage.waitForSelector('.skill-layer')
  assert.equal(await settlePage.locator('iframe').count(),0)
  await settlePage.keyboard.press('Digit1')
  await settlePage.waitForSelector('.skill-layer',{state:'detached'})
  await settlePage.waitForTimeout(100)
  const doneSkill=await savedRun()
  assert.equal(doneSkill.skillPending,null)
  assert.equal(doneSkill.skillLevels.jab,1)
  assert.equal(await settlePage.locator('iframe').count(),0)
  assert.equal(await settlePage.getByText('冒险完成').count(),1)
  await settleContext.close()

  // ---- 同帧升级 + 致死：升级先完成，致死延期到选完技能后，再由小游戏复活并恢复真实输入 ----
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
    await heatPage.waitForSelector('.skill-layer',{timeout:5000})
    const opened=await heatFrame.evaluate(()=>window.arenaQA.snap())
    assert.equal(opened.key.seen,true)
    assert.equal(opened.key.pausedBefore,true)
    assert.equal(opened.key.pausedAfter,false)
    assert.equal(opened.paused,false)
    assert.equal(opened.training,true)
    assert.equal(opened.level,2)
    assert.equal(opened.kills,4)
    assert(opened.hp>0)
    assert.equal(opened.shots,1)
    assert.equal(opened.revives,5)
    const openedSave=await heatSaved()
    assert.equal(openedSave.skillPending.level,2)
    assert.equal(Object.values(openedSave.skillLevels).reduce((sum,n)=>sum+n,0),0)
    assert.equal(await heatPage.locator('.skill-choice').count(),3)
    // 弹层驻留期间 rAF 仍在跑，但战斗模拟与致命弹道都必须冻结。
    await heatPage.waitForTimeout(1200)
    const held=await heatFrame.evaluate(()=>window.arenaQA.snap())
    assert.equal(held.elapsed,opened.elapsed)
    assert.equal(held.hp,opened.hp)
    assert.equal(held.shots,opened.shots)
    assert.equal(held.shotX,opened.shotX)
    assert.equal(held.kills,4)
    assert.equal(held.training,true)
    const chosen=await heatPage.locator('.skill-choice').first().getAttribute('data-hex-id')
    await heatPage.keyboard.press('Digit1')
    await heatPage.waitForSelector('.skill-layer',{state:'detached'})
    // 技能生效后同帧被延期的致命弹道才结算死亡并进入复活流程。
    await heatPage.getByText('挑战失败').waitFor({timeout:5000})
    const applied=await heatSaved()
    assert.equal(applied.skillPending,null)
    assert.equal(applied.skillLevels[chosen],1)
    assert.equal(Object.values(applied.skillLevels).reduce((sum,n)=>sum+n,0),1)
    assert.equal(applied.revivesLeft,5)
    assert.deepEqual(applied.boons,[])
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
    assert.equal(revived.skills[chosen],1)
    assert.equal(Object.values(revived.skills).reduce((sum,n)=>sum+n,0),1)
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
    try{await heatFrame.waitForFunction(x=>window.arenaQA.snap().meX>x+20,revived.meX,{timeout:5000})}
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
  console.log('Skill training choices, pause, reload, numeric modifiers and retry OK')
}finally{
  await browser.close()
}
