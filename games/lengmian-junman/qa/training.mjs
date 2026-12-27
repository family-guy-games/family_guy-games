import {offlineFile} from '../platform/output.mjs'
import {pathToFileURL} from 'node:url'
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
  // 整轮已完成但还欠着技能选择（旧存档/异常时序）：停在冒险完成，不能再进已结算关卡。
  await settlePage.evaluate(()=>{
    const key=Object.keys(localStorage).find(name=>name.startsWith('junman.v1:'))
    const run=JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key,JSON.stringify({...run,done:true,pending:false,stage:'next-stop',
      completed:['upside-down-street','carrot-rescue','next-stop'],hp:100,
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

  assert.deepEqual(errors,[])
  console.log('Skill training choices, pause, reload, numeric modifiers and retry OK')
}finally{
  await browser.close()
}
