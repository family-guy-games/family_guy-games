import {offlineFile} from '../platform/output.mjs'
import {screenshotDir} from '../platform/output.mjs'
import {catalog,launcher} from '../platform/levels.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const url=pathToFileURL(offlineFile).href
const browser=await chromium.launch({channel:'chrome'})
try{
  const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.stack))
  await page.goto(url)

  const rules=await page.evaluate(()=>{
    const H=Adventure.hex
    const list=[{id:'upside-down-street'},{id:'carrot-rescue'}]
    let run=Adventure.begin('qiao-bu-re','upside-down-street')
    const offer=Adventure.offerHex(run,1,()=>.1)
    const first=offer.hex.pending.offer
    const picked=Adventure.pickHex(offer,first[0])
    let full=Adventure.begin('qiao-bu-re','upside-down-street')
    for(let i=0;i<4;i++){
      const next=Adventure.offerHex(full,1,()=>.1)
      full=Adventure.pickHex(next,next.hex.pending.offer[0])
    }
    const fullOffer=Adventure.offerHex(full,1,()=>.1)
    const fifth=Adventure.pickHex(fullOffer,fullOffer.hex.pending.offer[0])
    const fifthPick=fifth.hex.pending.pick
    const replaced=Adventure.replaceHex(fifth,full.hex.active[0])
    const keptDiscarded=Adventure.keepHex({...replaced,pending:true},full.hex.active[0],list)
    const keptFresh=Adventure.keepHex({...replaced,pending:true},fifthPick,list)
    const discarded=Adventure.discardHex(fifth)
    let keptRun={...Adventure.begin('qiao-bu-re','upside-down-street'),
      hp:120,hex:{active:['meat','fist','skin','shoes'],kept:['fruit'],pending:null}}
    keptRun=Adventure.clear(keptRun,{kills:0,hp:120},13)
    const settled=Adventure.keepHex(keptRun,'fist',list)
    let reopened={...settled,hex:{...settled.hex,active:[]}}
    let keptFull=null
    for(let i=0;i<4;i++){
      keptFull=Adventure.offerHex(reopened,2,()=>.1)
      reopened=Adventure.pickHex(keptFull,keptFull.hex.pending.offer[0])
    }
    const legacy=Adventure.begin('qiao-bu-re','upside-down-street')
    delete legacy.hex
    const migrated=Adventure.resume(legacy,list)
    const legacyPending={...legacy,pending:true}
    const legacySettled=Adventure.choose(legacyPending,'power',list)
    const modifiers=H.modifiers({active:['fist','skin','ranged','shoes'],
      kept:['meat','fruit','delivery'],pending:null})
    const retryRun={...Adventure.begin('qiao-bu-re','upside-down-street'),hp:120,
      hex:{active:['meat','fist'],kept:['fruit'],
        pending:{stage:'upside-down-street',offer:['shoes','ranged','skin']}}}
    const retried=Adventure.retryHex(retryRun)
    const fresh=Adventure.begin('qiao-bu-re','upside-down-street')
    const odds=[0,1,2,3].map(n=>H.tierChances(n).map(v=>Math.round(v*100)))
    const tiersOf=list=>list.map(card=>card.tier)
    const shortPool=H.cards.slice(0,12).map(card=>card.id)
    const diceRun=Adventure.addHexDice(offer)
    const rerolledRun=Adventure.rerollHex(diceRun,1,()=>.1)
    const legacyHexState={active:['meat'],kept:[],pending:null}
    const bannedDraws=[]
    for(let i=0;i<60;i++)bannedDraws.push(...H.draw({active:[],kept:[],pending:null,luck:0},3,()=>i/60,[],['sugar']).map(card=>card.id))
    const banOffer=H.offer({active:[],kept:[],pending:null,luck:0,dice:1},3,()=>.3,['sugar'])
    const banReroll=H.reroll(banOffer,3,()=>.4,['sugar'])
    const reviewerState={active:['meat','fist','skin','shoes'],kept:[],pending:null,luck:0,dice:1}
    const reviewerOffer=H.offer(reviewerState,1,()=>.5)
    const reviewerReroll=H.reroll(reviewerOffer,1,()=>.5)
    const thinState={active:['meat','fist','skin','shoes'],kept:['fruit','battery','delivery','sugar','ranged'],
      pending:null,luck:0,dice:1}
    const thinOffer=H.offer(thinState,1,()=>.5)
    const thinReroll=H.reroll(thinOffer,1,()=>.5)
    const rerollCase=(offer,next)=>({before:offer.pending.offer,after:next.pending.offer,dice:next.dice})
    const stageOpen=[1,2,3].map(stage=>H.availableTiers({active:[],kept:[],pending:null,luck:0},stage))
    const prismEarly=tiersOf(H.draw({active:[],kept:[],pending:null,luck:0},1,()=>.99))
    let seed=20261227
    const seeded=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
    const seededDraws=[1,2,3].map(stage=>{
      const tiers=new Set()
      let prism=0,valid=true
      for(let i=0;i<300;i++){
        const cards=H.draw({active:[],kept:[],pending:null,luck:2},stage,seeded)
        if(!cards||cards.length!==3||new Set(cards.map(card=>card.id)).size!==3)valid=false
        else{
          for(const card of cards)tiers.add(card.tier)
          if(cards.some(card=>card.tier===2))prism++
        }
      }
      return {tiers:[...tiers].sort(),prism,valid}
    })
    const keepMeatSource={...Adventure.begin('qiao-bu-re','upside-down-street'),hp:60,pending:true,
      hex:{active:['meat'],kept:[],pending:null,luck:0,dice:0}}
    const keptMeat=Adventure.keepHex(keepMeatSource,'meat',list)
    const keptMeatCap=Adventure.keepHex({...keepMeatSource,hp:110},'meat',list)
    return {
      cardCount:H.cards.length,
      first,unique:new Set(first).size===3,unlocked:first.every(id=>H.card(id).unlock<=1),
      picked:picked.hex.active,pendingAfterPick:picked.hex.pending,
      activeFour:full.hex.active.length,
      fullOffer:fullOffer?.hex.pending.offer.length,
      fifthAwaiting:fifth.hex.active.length===4&&fifth.hex.pending.pick===fifthPick,
      fifthValid:Adventure.valid(fifth,list),
      fifthReroll:H.reroll(fifth.hex,1,()=>.1)===null,
      replaceOk:JSON.stringify(replaced.hex.active)===JSON.stringify(full.hex.active.map((id,i)=>i===0?fifthPick:id)),
      replaceSettled:replaced.hex.pending===null,
      fifthPick,
      keepDiscarded:keptDiscarded,
      keepFresh:keptFresh?.hex.kept,
      discardOk:discarded.hex.pending===null&&JSON.stringify(discarded.hex.active)===JSON.stringify(full.hex.active),
      retryReplace:Adventure.retryHex(fifth).hex,
      settled:{active:settled.hex.active,kept:settled.hex.kept,stage:settled.stage,
        completed:settled.completed,done:settled.done},
      reopened:reopened.hex,
      keptNotCounted:reopened.hex.kept.length===2&&reopened.hex.active.length===4&&
        keptFull.hex.pending.offer.length===3,
      migrated:!!migrated.hex&&migrated.hex.active.length===0,
      legacyFixed:legacySettled.boons[0]==='power'&&!!legacySettled.hex,
      modifiers,
      retried:{hp:retried.hp,hex:retried.hex},
      retryNoop:Adventure.retryHex(fresh)===fresh,
      odds,
      luckDraws:{
        common:tiersOf(H.draw({active:[],kept:[],pending:null,luck:0},3,()=>.3)),
        gold:tiersOf(H.draw({active:[],kept:[],pending:null,luck:3},3,()=>.5)),
        prism:tiersOf(H.draw({active:[],kept:[],pending:null,luck:3},3,()=>.85)),
        noPrism:tiersOf(H.draw({active:[],kept:[],pending:null,luck:0},3,()=>.8))
      },
      shortPool:H.draw({active:[],kept:shortPool,pending:null,luck:0},1,()=>.1),
      shortOffer:Adventure.offerHex({...run,hex:{active:[],kept:shortPool,pending:null,luck:0,dice:0}},1,()=>.1),
      sugarUnlocked:H.cards.some(card=>card.id==='sugar'&&card.unlock<=3),
      bannedDraws,banOffer:banOffer.pending.offer,banReroll:banReroll.pending.offer,
      reviewerReroll:rerollCase(reviewerOffer,reviewerReroll),
      thinReroll:thinOffer?rerollCase(thinOffer,thinReroll):null,
      stageOpen,prismEarly,seededDraws,
      keptMath:{stage:keptMeat.stage,hp:keptMeat.hp,maxHp:Adventure.stats(keptMeat).maxHp,
        kept:keptMeat.hex.kept,capHp:keptMeatCap.hp,capMaxHp:Adventure.stats(keptMeatCap).maxHp},
      settledLuck:settled.hex.luck,
      reroll:{startedFrom:diceRun.hex.dice,dice:rerolledRun.hex.dice,
        stage:rerolledRun.hex.pending.stage,offer:rerolledRun.hex.pending.offer,
        disjoint:rerolledRun.hex.pending.offer.every(id=>!first.includes(id)),
        valid:Adventure.valid(rerolledRun,list)},
      noDice:H.reroll({...H.normalize(diceRun.hex),dice:0},1,()=>.1),
      keeps:{lucky:H.keep({active:['meat'],kept:[],pending:null,luck:0,dice:2},null),
        capped:H.keep({active:[],kept:[],pending:null,luck:4,dice:0},null)},
      legacyHexOk:Adventure.valid({...Adventure.begin('qiao-bu-re','upside-down-street'),hex:legacyHexState},list)&&
        H.normalize(legacyHexState).luck===0&&H.normalize(legacyHexState).dice===0,
      rolls:[H.rollsDrop('energy',()=>.119),H.rollsDrop('energy',()=>.121),
        H.rollsDrop('dice',()=>.199),H.rollsDrop('dice',()=>.201),H.rollsDrop('dice',()=>0)],
      drop: [H.shouldDrop(true,()=>1),H.shouldDrop(false,()=>.159),H.shouldDrop(false,()=>.161)],
      invalid:H.valid({active:['meat','meat'],kept:[],pending:null})
    }
  })
  assert.equal(rules.cardCount,14)
  assert(rules.unique&&rules.unlocked)
  assert.deepEqual(rules.picked,[rules.first[0]])
  assert.equal(rules.pendingAfterPick,null)
  assert.equal(rules.activeFour,4)
  assert.equal(rules.fullOffer,3)
  assert(rules.fifthAwaiting&&rules.fifthValid&&rules.fifthReroll)
  assert(rules.replaceOk&&rules.replaceSettled&&rules.discardOk)
  assert.equal(rules.keepDiscarded,null)
  assert(rules.keepFresh&&rules.keepFresh.length===1&&rules.keepFresh[0]===rules.fifthPick,'Boss 后只能保留当前持有的 4 张')
  assert.deepEqual(rules.retryReplace,{active:[],kept:[],pending:null,luck:0,dice:0})
  assert.deepEqual(rules.settled,{active:[],kept:['fruit','fist'],
    stage:'carrot-rescue',completed:['upside-down-street'],done:false})
  assert(rules.keptNotCounted)
  assert(rules.migrated)
  assert(rules.legacyFixed)
  assert.equal(rules.modifiers.directDamage,1.1)
  assert.equal(rules.modifiers.damageTaken,.9)
  assert.equal(rules.modifiers.rangedDamageTaken,.75)
  assert.equal(rules.modifiers.moveSpeed,1.15)
  assert.equal(rules.modifiers.pickup,2)
  assert.equal(rules.modifiers.fruitHeal,10)
  assert.equal(rules.modifiers.maxHp,20)
  assert.deepEqual(rules.retried,{hp:100,hex:{active:[],kept:['fruit'],pending:null,luck:0,dice:0}})
  assert(rules.retryNoop)
  assert.deepEqual(rules.odds,[[60,30,10],[52,35,13],[44,40,16],[36,45,19]])
  assert.deepEqual(rules.luckDraws.common,[0,0,0])
  assert.deepEqual(rules.luckDraws.gold,[1,1,1])
  assert.deepEqual(rules.luckDraws.prism,[2,1,1])
  assert(!rules.luckDraws.noPrism.includes(2))
  assert.equal(rules.shortPool,null)
  assert.equal(rules.shortOffer,null)
  assert(rules.sugarUnlocked&&!rules.bannedDraws.includes('sugar'))
  assert(!rules.banOffer.includes('sugar')&&!rules.banReroll.includes('sugar'))
  const rerollFresh=test=>test.after.filter(id=>!test.before.includes(id))
  assert.equal(rerollFresh(rules.reviewerReroll).length,3)
  assert.equal(rules.reviewerReroll.dice,0)
  assert(new Set(rules.reviewerReroll.after).size===3&&rules.reviewerReroll.after.length===3)
  assert(rules.thinReroll)
  assert.equal(rerollFresh(rules.thinReroll).length,2)
  assert.equal(rules.thinReroll.dice,0)
  assert(new Set(rules.thinReroll.after).size===3&&rules.thinReroll.after.length===3)
  const thinPool=['melee','buffet','saver','heavy-fist','reckless']
  assert([...rules.thinReroll.before,...rules.thinReroll.after].every(id=>thinPool.includes(id)))
  assert.deepEqual(rules.stageOpen,[[true,true,true],[true,true,true],[true,true,true]])
  assert.deepEqual(rules.prismEarly,[2,1,1])
  assert(rules.seededDraws.every(draw=>draw.valid&&draw.prism>0&&draw.tiers.join()==='0,1,2'))
  assert.deepEqual(rules.keptMath,{stage:'carrot-rescue',hp:85,maxHp:120,kept:['meat'],capHp:120,capMaxHp:120})
  assert.equal(rules.settledLuck,1)
  assert.equal(rules.reroll.startedFrom,1)
  assert.equal(rules.reroll.dice,0)
  assert.equal(rules.reroll.stage,'upside-down-street')
  assert(rules.reroll.disjoint&&rules.reroll.valid&&rules.reroll.offer.length===3)
  assert.equal(rules.noDice,null)
  assert.deepEqual(rules.keeps.lucky,{active:[],kept:[],pending:null,luck:1,dice:2})
  assert.deepEqual(rules.keeps.capped,{active:[],kept:[],pending:null,luck:3,dice:0})
  assert(rules.legacyHexOk)
  assert.deepEqual(rules.rolls,[true,false,true,false,true])
  assert.deepEqual(rules.drop,[true,true,false])
  assert.equal(rules.invalid,false)

  await page.locator('button').first().click()
  await page.waitForSelector('iframe')
  let level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  const drops=await level.evaluate(()=>{
    reset();started=true;fruit=[]
    const random=Math.random
    Math.random=()=>0
    const kinds=()=>fruit.filter(f=>!f.used).map(f=>f.kind).sort()
    const kill=enemy=>{
      enemy.hp=1;enemy.spawn=0;hero.x=enemy.x-45;hero.y=enemy.y;hero.dir=1;hero.ground=true
      kills=0
      action('hit',8,.2,0,200,50);strike(hero.act)
    }
    const mob=enemies[0]
    mob.hp=1;mob.spawn=0;hero.x=mob.x-45;hero.y=mob.y;hero.dir=1
    action('hit',8,.2,0,200,10);strike(hero.act)
    const mobOrbs=hexOrbs.length
    const mobKinds=kinds()
    hexOrbs=[];fruit=[]
    enter(2)
    kill(enemies.find(e=>e.type===2))
    const eliteOrbs=hexOrbs.length
    const eliteKinds=kinds()
    hexOrbs=[];fruit=[]
    enter(1)
    kill(enemies.find(e=>e.type===3))
    const flagKinds=kinds()
    hexOrbs=[];fruit=[]
    enter(0)
    kill(enemies.find(e=>e.type===1))
    const rangedKinds=kinds()
    Math.random=random
    hexOrbs=[];fruit=[]
    reset();started=true
    hero.hp=10;hero.energy=100;hero.haste=0
    fruit=[{x:hero.x,y:hero.y-49,kind:'speed'},{x:hero.x,y:hero.y-49,kind:'energy'},
      {x:hero.x,y:hero.y-49,kind:'big'},{x:hero.x,y:hero.y-49,kind:'heal'}]
    step(1/120)
    const fullEnergy=hero.energy===100&&!fruit[1].used&&hero.hp===75&&hero.haste>5.9
    hero.energy=40
    step(1/120)
    const energyGain=hero.energy===60&&fruit[1].used
    reset();started=true
    const healCase=(cards,id)=>{
      Hex.attach({active:cards,kept:[],pending:null,luck:0,dice:0})
      applyHex({card:Hex.card(id),hex:Hex.state()})
      return {hp:hero.hp,maxHp:hero.maxHp}
    }
    hero.hp=50
    const meatHurt=healCase(['meat'],'meat')
    hero.hp=hero.maxHp
    const meatFull=healCase(['meat','buffet'],'buffet')
    const clampDrop=healCase(['fist'],'fist')
    reset();started=true
    hexOrbs=[{x:hero.x,y:hero.y-66,vy:0,floor:hero.y-66,phase:0}]
    step(.01)
    return {mobOrbs,eliteOrbs,mobKinds,eliteKinds,flagKinds,rangedKinds,fullEnergy,energyGain,paused:hexPaused,
      heal:{meatHurt,meatFull,clampDrop}}
  })
  assert.deepEqual(drops,{mobOrbs:1,eliteOrbs:1,mobKinds:[],eliteKinds:['dice','heal'],
    flagKinds:['speed'],rangedKinds:['energy'],fullEnergy:true,energyGain:true,paused:true,
    heal:{meatHurt:{hp:70,maxHp:120},meatFull:{hp:155,maxHp:155},clampDrop:{hp:100,maxHp:100}}})
  await page.waitForSelector('.hex-layer')
  const frameInert=()=>page.evaluate(()=>document.querySelector('iframe')?.inert)
  assert.equal(await frameInert(),true)
  // The popup is a compact centred card, and double clicks on it never resize
  // or zoom the page: only a deliberate pick leaves it.
  const compact=await page.evaluate(()=>{
    const layer=document.querySelector('.hex-layer'),panel=document.querySelector('.hex-panel')
    return {width:panel.offsetWidth,height:panel.offsetHeight,viewport:innerWidth,
      rootTouch:getComputedStyle(document.documentElement).touchAction,
      layerTouch:getComputedStyle(layer).touchAction}
  })
  assert(compact.width<=680&&compact.width<compact.viewport-100,'弹层应是居中的小卡片')
  assert.equal(compact.rootTouch,'manipulation')
  assert.equal(compact.layerTouch,'manipulation')
  const title=page.locator('#hex-title')
  const titleBefore=await title.boundingBox()
  await title.dblclick()
  await page.waitForTimeout(80)
  assert.deepEqual(await title.boundingBox(),titleBefore,'双击标题不应放大弹层')
  assert.equal(await page.locator('.hex-layer').count(),1)
  assert.equal(await page.evaluate(()=>{
    const event=new MouseEvent('dblclick',{bubbles:true,cancelable:true})
    document.querySelector('.hex-layer').dispatchEvent(event)
    return event.defaultPrevented
  }),true)
  const offerBefore=await page.locator('.hex-choice strong').allTextContents()
  assert.equal(offerBefore.length,3)
  await page.waitForTimeout(100)
  const pending=await page.evaluate(()=>{
    const raw=Object.values(localStorage)[0]||localStorage.getItem(Object.keys(localStorage)[0])
    return JSON.parse(raw)
  })
  assert.equal(pending.hex.pending.stage,'upside-down-street')
  assert.equal(pending.hex.pending.offer.length,3)
  assert.deepEqual(pending.hex.active,[])
  assert.equal(await page.locator('.hex-odds,.hex-eyebrow,.hex-copy').count(),0,'三选一只保留标题、三张卡和底部提示')

  await page.reload()
  await page.waitForSelector('iframe')
  await page.waitForSelector('.hex-layer')
  level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  assert.deepEqual(await page.locator('.hex-choice strong').allTextContents(),offerBefore)
  assert.equal(await level.evaluate(()=>hexPaused),true)

  // Pick a non-prism card first so the prism tier stays in the pool for later draws.
  const firstIndex=pending.hex.pending.offer.findIndex(id=>id!=='reckless')
  assert(firstIndex>=0)
  await page.keyboard.press('Digit'+(firstIndex+1))
  await level.waitForFunction(()=>Hex.activeCount()===1)
  await page.waitForSelector('.hex-layer',{state:'detached'})
  const applied=await level.evaluate(()=>({paused:hexPaused,state:Hex.state(),
    hp:hero.hp,maxHp:hero.maxHp,mods:Hex.modifiers()}))
  assert.equal(applied.paused,false)
  assert.equal(applied.state.active.length,1)
  const firstId=applied.state.active[0]
  assert.notEqual(firstId,'reckless')
  if(firstId==='meat'){
    assert.equal(applied.maxHp,120)
    assert.equal(applied.hp,120)
  }
  if(firstId==='fist')assert.equal(applied.mods.directDamage,1.1)
  const savedHex=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage)[0])).hex)
  await level.evaluate(()=>parent.postMessage({type:'hex-pickup',item:'dice'},'*'))
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage)[0])).hex.dice===1)
  await level.waitForFunction(()=>Hex.dice()===1)

  // Record where pointer and focus events really land on both sides of the
  // iframe so a swallowed click can be read straight from the failure message.
  const watchHex=(hostPage,hostLevel)=>Promise.all([
    hostPage.evaluate(()=>{
      if(window.__hexTrace)return
      window.__hexTrace=[]
      for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','touchstart','touchend','focusin','focusout'])
        addEventListener(type,event=>{
          const log=window.__hexTrace
          const hit=event.clientX!=null?document.elementFromPoint(event.clientX,event.clientY):null
          if(log.length<4000)log.push(Math.round(performance.now())+' '+type+' '+(event.target?.tagName||'')+'.'+
            (typeof event.target?.className==='string'?event.target.className.split(' ')[0]:'')+
            ' @'+Math.round(event.clientX||0)+','+Math.round(event.clientY||0)+
            ' hit='+(hit?.tagName||'')+'.'+(typeof hit?.className==='string'?hit.className.split(' ')[0]:'')+
            ' active='+(document.activeElement?.tagName||''))
        },true)
    }),
    hostLevel.evaluate(()=>{
      if(window.__hexTrace)return
      const log=window.__hexTrace=[]
      const stamp=text=>{if(log.length<4000)log.push(Math.round(performance.now())+' '+text)}
      for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','touchstart','touchend'])
        addEventListener(type,event=>stamp('game '+type+' '+(event.target?.tagName||'')+
          ' @'+Math.round(event.clientX||0)+','+Math.round(event.clientY||0)),true)
      window.__hexStray=0
      addEventListener('pointerdown',()=>{window.__hexStray++},true)
      addEventListener('message',event=>{
        const data=event.data
        if(!data||typeof data!=='object'||!['hex-apply','hex-sync','hex-cancel'].includes(data.type))return
        stamp('msg '+data.type+' active='+data.hex?.active?.length+' pending='+!!data.hex?.pending)
      },true)
      let last=''
      setInterval(()=>{
        const sig='active='+Hex.activeCount()+' pending='+!!Hex.pending()+' paused='+hexPaused+
          ' orbs='+hexOrbs.length+' mode='+mode+' started='+started
        if(sig===last)return
        last=sig
        stamp('state '+sig)
      },100)
    }),
  ])
  const describeHex=async(hostPage=page,hostLevel=level)=>{
    let host,sandbox
    try{
      host=await hostPage.evaluate(()=>({
        layers:[...document.querySelectorAll('.hex-layer')].map(layer=>({cls:layer.className,
          choices:[...layer.querySelectorAll('.hex-choice')].map(choice=>choice.dataset.hexId)})),
        stamps:document.querySelectorAll('.hex-stamp').length,
        focus:document.activeElement?.tagName+'.'+(document.activeElement?.className||''),
        inert:document.querySelector('iframe')?.inert,
        trace:(window.__hexTrace||[]).slice(-12),
        saved:JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)).hex}))
    }catch(error){host=String(error)}
    try{sandbox=await hostLevel.evaluate(()=>({state:Hex.state(),paused:hexPaused,
      trace:(window.__hexTrace||[]).slice(-12)}))}
    catch(error){sandbox=String(error)}
    return {host,sandbox}
  }
  // The first real click on a popup button must apply on its own. When it does
  // not, fail at once with both sides and the pointer/focus trace attached.
  const clickHex=async(label,click,ready,{page:hostPage=page,level:hostLevel=level}={})=>{
    await watchHex(hostPage,hostLevel)
    const from=await hostPage.evaluate(()=>window.__hexTrace.length)
    await hostLevel.evaluate(()=>{window.__hexStray=0})
    await click()
    try{
      await ready()
      const heard=await hostPage.evaluate(from=>window.__hexTrace.slice(from),from)
      assert(heard.some(line=>/ (pointerdown|touchstart) /.test(line)),label+' 宿主未收到这次按压\n'+heard.join('\n'))
      assert(heard.some(line=>/ (take|reroll|replace|discard) /.test(line)),label+' 宿主没有处理这次选择\n'+heard.join('\n'))
      assert.equal(await hostLevel.evaluate(()=>window.__hexStray||0),0,label+' 的点击不应落进弹层下方的沙箱')
    }catch(error){
      const diagnostic=await describeHex(hostPage,hostLevel)
      console.error(label+' diagnostic '+JSON.stringify(diagnostic))
      throw new Error(label+' did not register\n'+JSON.stringify(diagnostic)+'\n'+(error.stack||error),{cause:error})
    }
  }
  const pickFirst=count=>clickHex('pick',
    ()=>page.locator('.hex-choice').first().click({timeout:8000}),
    async()=>{
      await level.waitForFunction(n=>Hex.activeCount()===n,count,{timeout:8000})
      await page.waitForSelector('.hex-layer',{state:'detached',timeout:8000})
      assert.equal(await frameInert(),false)
    })
  // Only a completed press on a control counts: right clicks and presses that
  // slide off the card before release leave the offer, dice and slots alone.
  const noPick=async(label,gesture)=>{
    await watchHex(page,level)
    await level.evaluate(()=>{window.__hexStray=0})
    const before=await savedHex()
    const offeredBefore=await page.locator('.hex-choice').evaluateAll(els=>els.map(e=>e.dataset.hexId))
    const activeBefore=await level.evaluate(()=>Hex.activeCount())
    await gesture()
    await page.waitForTimeout(120)
    assert.equal(await page.locator('.hex-layer').count(),1,label+' 不应关闭弹层')
    assert.deepEqual(await page.locator('.hex-choice').evaluateAll(els=>els.map(e=>e.dataset.hexId)),offeredBefore,label+' 不应改选')
    assert.deepEqual(await savedHex(),before,label+' 不应改动存档')
    assert.equal(await level.evaluate(()=>Hex.activeCount()),activeBefore,label+' 不应生效')
    assert.equal(await level.evaluate(()=>window.__hexStray||0),0,label+' 不应落进沙箱')
  }

  for(let count=2;count<=4;count++){
    assert.equal(await level.evaluate(()=>{
      const opened=Hex.open()
      if(opened)hexPaused=true
      return opened
    }),true)
    await page.waitForSelector('.hex-layer')
    const offered=await page.locator('.hex-choice strong').allTextContents()
    assert.equal(offered.length,3)
    if(count===2){
      assert.equal(await page.locator('.hex-reroll').count(),1)
      await clickHex('reroll',()=>page.locator('.hex-reroll').click({timeout:8000}),
        ()=>page.waitForFunction(old=>{
          const names=[...document.querySelectorAll('.hex-choice strong')].map(n=>n.textContent)
          return names.length===3&&names.every(n=>!old.includes(n))
        },offered,{timeout:8000}))
      assert.equal(await page.locator('.hex-reroll').count(),0)
      assert.equal(await level.evaluate(()=>Hex.dice()),0)
      assert.equal((await savedHex()).dice,0)
      const card=page.locator('.hex-choice').first()
      await noPick('右键',()=>card.click({button:'right',timeout:8000}))
      await noPick('拖走松开',async()=>{
        const box=await card.boundingBox()
        assert(box)
        await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
        await page.mouse.down()
        await page.mouse.move(4,4,{steps:6})
        await page.mouse.up()
      })
    }
    await pickFirst(count)
  }
  const beforeIds=await page.evaluate(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage)[0])).hex.active)
  const beforeNames=await page.evaluate(ids=>ids.map(id=>Adventure.hex.card(id).name),beforeIds)
  assert.equal(await level.evaluate(()=>{const opened=Hex.open();if(opened)hexPaused=true;return opened}),true)
  await page.waitForSelector('.hex-layer')
  assert.equal(await page.locator('.hex-tier,.hex-odds,.hex-eyebrow,.hex-copy').count(),0)
  const offeredTiers=await page.locator('.hex-choice').evaluateAll(els=>els.map(e=>[...e.classList].find(c=>/^t\d$/.test(c))))
  assert(offeredTiers.every(Boolean))
  const fifthName=(await page.locator('.hex-choice strong').allTextContents())[0]
  const fifthChoice=await page.locator('.hex-choice').first().getAttribute('data-hex-id')
  // Click the chosen card by id so a retry can never land on a replace slot.
  await clickHex('fifth pick',()=>page.locator('.hex-choice[data-hex-id="'+fifthChoice+'"]').click({timeout:8000}),
    ()=>page.waitForSelector('.hex-swap',{timeout:8000}))
  assert.equal(await frameInert(),true)
  assert.equal(await page.locator('.hex-odds,.hex-eyebrow').count(),0)
  const fifthId=(await savedHex()).pending.pick
  assert(fifthId)
  assert.equal(await page.locator('.hex-new strong').textContent(),fifthName)
  assert.deepEqual(await page.locator('.hex-swap .hex-choice strong').allTextContents(),beforeNames)
  const activeTiers=await page.evaluate(ids=>ids.map(id=>'t'+Adventure.hex.card(id).tier),beforeIds)
  assert.deepEqual(await page.locator('.hex-swap .hex-choice').evaluateAll(els=>els.map(e=>[...e.classList].find(c=>/^t\d$/.test(c)))),activeTiers)
  await page.reload()
  await page.waitForSelector('iframe')
  await page.waitForSelector('.hex-swap')
  assert.equal(await page.evaluate(()=>document.querySelector('iframe').inert),true)
  level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  assert.equal(await level.evaluate(()=>hexPaused),true)
  await page.keyboard.press('Digit2')
  await level.waitForFunction(id=>Hex.state().active.includes(id),fifthId)
  await page.waitForSelector('.hex-layer',{state:'detached'})
  assert.equal(await page.evaluate(()=>document.querySelector('iframe').inert),false)
  const swapped=await level.evaluate(()=>({active:Hex.state().active,paused:hexPaused}))
  assert.equal(swapped.paused,false)
  assert.deepEqual(swapped.active,[beforeIds[0],fifthId,beforeIds[2],beforeIds[3]])
  const swappedSaved=await savedHex()
  assert.deepEqual(swappedSaved.active,swapped.active)
  assert.equal(swappedSaved.pending,null)
  assert.deepEqual(swappedSaved.kept,[])
  assert.equal(await level.evaluate(()=>{const opened=Hex.open();if(opened)hexPaused=true;return opened}),true)
  await page.waitForSelector('.hex-layer')
  const keepBefore=await savedHex()
  await page.keyboard.press('Digit1')
  await page.waitForSelector('.hex-swap')
  await clickHex('discard',()=>page.locator('.hex-discard').click({timeout:8000}),async()=>{
    await page.waitForSelector('.hex-layer',{state:'detached',timeout:8000})
    await level.waitForFunction(()=>!hexPaused,null,{timeout:8000})
  })
  assert.equal(await frameInert(),false)
  const afterDiscard=await savedHex()
  assert.equal(afterDiscard.pending,null)
  assert.deepEqual(afterDiscard.active,keepBefore.active)
  assert.deepEqual(afterDiscard.kept,keepBefore.kept)
  assert.equal(await level.evaluate(()=>Hex.pending()),null)

  // Reloading on the replace panel and then discarding must also unlock the sandbox.
  assert.equal(await level.evaluate(()=>{const opened=Hex.open();if(opened)hexPaused=true;return opened}),true)
  await page.waitForSelector('.hex-layer')
  const reloadChoice=await page.locator('.hex-choice').first().getAttribute('data-hex-id')
  await clickHex('full pick',()=>page.locator('.hex-choice[data-hex-id="'+reloadChoice+'"]').click({timeout:8000}),
    ()=>page.waitForSelector('.hex-swap',{timeout:8000}))
  await page.reload()
  await page.waitForSelector('iframe')
  await page.waitForSelector('.hex-swap')
  level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  assert.equal(await level.evaluate(()=>hexPaused),true)
  assert.equal(await level.evaluate(()=>!!Hex.pending()?.pick),true)
  await page.keyboard.press('Escape')
  await page.waitForSelector('.hex-layer',{state:'detached'})
  await level.waitForFunction(()=>!hexPaused)
  assert.equal(await level.evaluate(()=>Hex.pending()),null)
  assert.deepEqual((await savedHex()).active,keepBefore.active)

  // A reroll syncs the pending offer into the sandbox; discarding afterwards must clear it too.
  await level.evaluate(()=>parent.postMessage({type:'hex-pickup',item:'dice'},'*'))
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage)[0])).hex.dice===1)
  await level.waitForFunction(()=>Hex.dice()===1)
  assert.equal(await level.evaluate(()=>{const opened=Hex.open();if(opened)hexPaused=true;return opened}),true)
  await page.waitForSelector('.hex-layer')
  assert.equal(await page.locator('.hex-reroll').count(),1)
  await clickHex('reroll',()=>page.locator('.hex-reroll').click({timeout:8000}),async()=>{
    await page.waitForFunction(()=>{
      const saved=JSON.parse(localStorage.getItem(Object.keys(localStorage)[0]))
      return saved.hex.dice===0&&!document.querySelector('.hex-reroll')&&
        document.querySelectorAll('.hex-choice').length===3
    },null,{timeout:8000})
    await level.waitForFunction(()=>Hex.pending()?.offer.length===3,null,{timeout:8000})
  })
  assert.equal((await savedHex()).dice,0)
  const rerollChoice=await page.locator('.hex-choice').first().getAttribute('data-hex-id')
  await clickHex('rerolled pick',()=>page.locator('.hex-choice[data-hex-id="'+rerollChoice+'"]').click({timeout:8000}),
    ()=>page.waitForSelector('.hex-swap',{timeout:8000}))
  await clickHex('discard',()=>page.locator('.hex-discard').click({timeout:8000}),async()=>{
    await page.waitForSelector('.hex-layer',{state:'detached',timeout:8000})
    await level.waitForFunction(()=>!hexPaused,null,{timeout:8000})
  })
  assert.equal(await level.evaluate(()=>Hex.pending()),null)
  assert.deepEqual((await savedHex()).active,keepBefore.active)
  const beforeBoss={active:keepBefore.active,kept:keepBefore.kept}
  assert.equal(beforeBoss.active.length,4)
  assert.equal(beforeBoss.kept.length,0)

  await level.evaluate(()=>send('win',0,100))
  await page.getByText(/通关成功/).waitFor()
  const rewardButtons=page.locator('.hex-reward button')
  assert.equal(await rewardButtons.count(),5)
  const rewardNames=await rewardButtons.evaluateAll(els=>els.slice(0,4).map(el=>el.textContent.split('｜')[0]))
  const activeNames=await page.evaluate(ids=>ids.map(id=>Adventure.hex.card(id).name),beforeBoss.active)
  assert.deepEqual(rewardNames,activeNames,'Boss 保留候选就是当前持有的 4 张')
  const discardedName=await page.evaluate(id=>Adventure.hex.card(id).name,beforeIds[1])
  assert(!rewardNames.includes(discardedName),'被第 5 张替换掉的海克斯已丢弃，不能进入保留候选')
  const keepId=beforeBoss.active.find(id=>id!=='reckless')
  assert(keepId)
  const keepName=await page.evaluate(id=>Adventure.hex.card(id).name,keepId)
  await page.locator('.hex-reward button', {hasText:keepName}).click()
  await page.waitForSelector('iframe')
  level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  const settled=await level.evaluate(()=>({stage:run.stage,state:Hex.state(),
    active:Hex.activeCount(),kept:Hex.keptCount(),
    statsMatch:hero.maxHp===Adventure.stats(run,kills).maxHp&&hero.hp<=hero.maxHp}))
  assert.equal(settled.stage,'carrot-rescue')
  assert.deepEqual(settled.state,{active:[],kept:[keepId],pending:null,luck:1,dice:0})
  assert.equal(settled.active,0)
  assert.equal(settled.kept,1)
  assert(settled.statsMatch)

  assert.equal(await level.evaluate(()=>{const opened=Hex.open();if(opened)hexPaused=true;return opened}),true)
  await page.waitForSelector('.hex-layer')
  await page.keyboard.press('Digit1')
  await level.waitForFunction(()=>Hex.activeCount()===1)
  await page.waitForSelector('.hex-layer',{state:'detached'})
  assert.equal((await savedHex()).active.length,1)
  await level.evaluate(()=>parent.postMessage({type:'lose'},'*'))
  await page.getByText('挑战失败').waitFor()
  assert.deepEqual(await savedHex(),{active:[],kept:[keepId],pending:null,luck:1,dice:0})
  await page.getByRole('button',{name:'重试本关'}).click()
  await page.waitForSelector('iframe')
  level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  const retried=await level.evaluate(()=>({stage:run.stage,state:Hex.state()}))
  assert.equal(retried.stage,'carrot-rescue')
  assert.deepEqual(retried.state,{active:[],kept:[keepId],pending:null,luck:1,dice:0})

  const carrotDrops=await level.evaluate(()=>{
    startCarrot();started=true
    const random=Math.random
    Math.random=()=>0
    const kinds=()=>fruit.filter(f=>!f.used).map(f=>f.kind).sort()
    const kill=enemy=>{
      enemy.hp=1;enemy.spawn=0;hero.x=enemy.x-40;hero.y=enemy.y;hero.dir=1;hero.ground=true
      kills=0
      action('hit',8,.2,0,200,50);strike(hero.act)
    }
    kill(enemies.find(e=>e.type===6))
    const rangedKinds=kinds()
    fruit=[];hexOrbs=[];drops=[]
    enter(1)
    kill(enemies.find(e=>e.type===7))
    const flagKinds=kinds()
    fruit=[];hexOrbs=[];drops=[]
    kill(enemies.find(e=>e.type===8))
    const eliteKinds=kinds()
    Math.random=random
    fruit=[];hexOrbs=[];drops=[]
    startCarrot();started=true
    const healCase=(cards,id)=>{
      Hex.attach({active:cards,kept:[],pending:null,luck:0,dice:0})
      applyHex({card:Hex.card(id),hex:Hex.state()})
      return {hp:hero.hp,maxHp:hero.maxHp}
    }
    hero.hp=50
    const meatHurt=healCase(['meat'],'meat')
    hero.hp=hero.maxHp
    const meatFull=healCase(['meat','buffet'],'buffet')
    const clampDrop=healCase(['fist'],'fist')
    return {rangedKinds,flagKinds,eliteKinds,heal:{meatHurt,meatFull,clampDrop}}
  })
  assert.deepEqual(carrotDrops,{rangedKinds:['energy'],flagKinds:['speed'],eliteKinds:['dice'],
    heal:{meatHurt:{hp:70,maxHp:120},meatFull:{hp:155,maxHp:155},clampDrop:{hp:100,maxHp:100}}})

  // next-stop (热量城): drinks drop energy, elites drop a reroll die, the boss drops a big fruit.
  const heat=catalog().find(l=>l.id==='next-stop')
  heat.bundle=heat.bundle.replace('// 热量城 · 夜市码头',
    'window.arenaQA=()=>({me,p,hurt,applyHex,update,ready,startBoss,onBossHit,maybeDropLoot,begin(){started=true},'+
    'get boss(){return boss},get pickups(){return pickups},set pickups(v){pickups=v}});')
  mkdirSync(screenshotDir,{recursive:true})
  const heatFile=screenshotDir+'/hex-next-stop.html'
  writeFileSync(heatFile,launcher([heat],true,true))
  const heatPage=await context.newPage()
  heatPage.on('pageerror',error=>errors.push(error.stack))
  await heatPage.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await heatPage.goto(pathToFileURL(heatFile).href)
  await heatPage.getByText('麦给',{exact:true}).click()
  await heatPage.frameLocator('iframe').locator('canvas').waitFor()
  const heatLevel=heatPage.frames()[1]
  await heatLevel.waitForFunction(()=>window.arenaQA?.().ready,null,{polling:30})
  await heatPage.evaluate(()=>{
    window.heatPickups=[]
    addEventListener('message',event=>{if(event.data?.type==='hex-pickup')heatPickups.push(event.data.item)})
  })
  const heatDrops=await heatLevel.evaluate(()=>{
    const qa=window.arenaQA()
    const random=Math.random
    const kinds=()=>qa.pickups.filter(item=>!item.used).map(item=>item.kind).sort()
    Math.random=()=>0
    qa.pickups=[]
    qa.maybeDropLoot({kind:'boba',x:300,elite:false})
    qa.maybeDropLoot({kind:'soda',x:320,elite:false})
    const drinks=kinds()
    qa.pickups=[]
    qa.maybeDropLoot({kind:'chicken',x:340,elite:false})
    const plain=kinds()
    qa.pickups=[]
    qa.maybeDropLoot({kind:'donut',x:360,elite:true})
    const elite=kinds()
    Math.random=()=>.99
    qa.pickups=[]
    qa.maybeDropLoot({kind:'boba',x:300,elite:false})
    qa.maybeDropLoot({kind:'soda',x:320,elite:false})
    qa.maybeDropLoot({kind:'donut',x:360,elite:true})
    const missed=kinds()
    Math.random=random
    qa.pickups=[]
    qa.begin()
    qa.startBoss()
    const b=qa.boss, hero=qa.me
    const firstBar=b.bar
    qa.p.energy=40
    qa.pickups.push({kind:'energy',x:hero.x,z:46,phase:0})
    qa.update(1/120)
    const energyGain=qa.p.energy
    qa.p.energy=100
    qa.pickups.push({kind:'energy',x:hero.x,z:46,phase:0})
    qa.update(1/120)
    const stayedFull=qa.p.energy===100&&qa.pickups.some(item=>item.kind==='energy'&&!item.used)
    qa.pickups=[]
    qa.p.hp=50
    qa.pickups.push({kind:'big',x:hero.x,z:46,phase:0})
    qa.update(1/120)
    const bigHeal=qa.p.hp-50
    qa.pickups.push({kind:'dice',x:hero.x,z:46,phase:0})
    qa.update(1/120)
    qa.pickups=[]
    const hit=(cards,kind)=>{
      Hex.attach({active:cards,kept:[],pending:null,luck:0,dice:0})
      qa.p.hp=100;qa.me.immune=0
      qa.hurt(10,1,null,undefined,kind)
      return 100-qa.p.hp
    }
    const base=hit([],'ranged')
    const rangedVsRanged=hit(['ranged'],'ranged')
    const rangedVsMelee=hit(['ranged'])
    const meleeVsMelee=hit(['melee'])
    const meleeVsRanged=hit(['melee'],'ranged')
    Hex.attach({active:['meat'],kept:[],pending:null,luck:0,dice:0})
    qa.p.hp=50
    qa.applyHex({card:Hex.card('meat'),hex:Hex.state()})
    const meatHurt={hp:qa.p.hp,maxHp:qa.p.maxHp}
    qa.p.hp=qa.p.maxHp
    Hex.attach({active:['meat','buffet'],kept:[],pending:null,luck:0,dice:0})
    qa.applyHex({card:Hex.card('buffet'),hex:Hex.state()})
    const meatFull={hp:qa.p.hp,maxHp:qa.p.maxHp}
    Hex.attach({active:['fist'],kept:[],pending:null,luck:0,dice:0})
    qa.applyHex({card:Hex.card('fist'),hex:Hex.state()})
    const clampDrop={hp:qa.p.hp,maxHp:qa.p.maxHp}
    Hex.attach({active:['delivery'],kept:[],pending:null,luck:0,dice:0})
    qa.pickups=[];qa.p.energy=40
    qa.pickups.push({kind:'energy',x:hero.x+80,z:46,phase:0})
    qa.update(1/120)
    const deliveryPickup=qa.p.energy===60
    Hex.attach({active:[],kept:[],pending:null,luck:0,dice:0})
    qa.pickups=[];qa.p.energy=40
    qa.pickups.push({kind:'energy',x:hero.x+80,z:46,phase:0})
    qa.update(1/120)
    const normalMissed=qa.p.energy===40
    qa.pickups=[];qa.p.energy=40;qa.me.stun=0
    b.bar=2;b.hp=1420
    qa.onBossHit(1,0)
    const bossDrop=kinds()
    qa.pickups=[]
    b.hp=1380
    qa.onBossHit(2,0)
    const sameBar=kinds()
    return {drinks,plain,elite,missed,firstBar,energyGain,stayedFull,bigHeal,bossDrop,sameBar,
      damageKinds:{base,rangedVsRanged,rangedVsMelee,meleeVsMelee,meleeVsRanged},
      heal:{meatHurt,meatFull,clampDrop},
      deliveryPickup,normalMissed}
  })
  assert.deepEqual(heatDrops,{drinks:['energy','energy'],plain:[],elite:['dice'],missed:[],
    firstBar:1,energyGain:60,stayedFull:true,bigHeal:40,bossDrop:['big'],sameBar:[],
    damageKinds:{base:10,rangedVsRanged:8,rangedVsMelee:10,meleeVsMelee:9,meleeVsRanged:10},
    heal:{meatHurt:{hp:70,maxHp:120},meatFull:{hp:155,maxHp:155},clampDrop:{hp:100,maxHp:100}},
    deliveryPickup:true,normalMissed:true})
  await heatPage.waitForFunction(()=>heatPickups.includes('dice'),null,{polling:50})
  await heatPage.close()

  const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
  const phone=await mobile.newPage()
  phone.on('pageerror',error=>errors.push(error.stack))
  await phone.goto(url)
  await phone.locator('button').first().tap()
  await phone.waitForSelector('iframe')
  let phoneLevel=phone.frames()[1]
  await phoneLevel.waitForFunction(()=>typeof assets!=='undefined')
  await phoneLevel.evaluate(()=>Promise.all(assets))
  await phoneLevel.evaluate(()=>{
    started=true
    hexOrbs=[{x:hero.x,y:hero.y-66,vy:0,floor:hero.y-66,phase:0}]
    step(.01)
  })
  await phone.waitForSelector('.hex-layer')
  const portraitView=await phone.evaluate(()=>{
    const layer=document.querySelector('.hex-layer'),panel=document.querySelector('.hex-panel')
    return {width:panel.offsetWidth,height:panel.offsetHeight,long:Math.max(innerWidth,innerHeight),
      rootTouch:getComputedStyle(document.documentElement).touchAction,
      layerTouch:getComputedStyle(layer).touchAction}
  })
  assert(portraitView.width<=680&&portraitView.width<=portraitView.long-100,'竖屏弹层应留出边距')
  assert.equal(portraitView.rootTouch,'manipulation')
  assert.equal(portraitView.layerTouch,'manipulation')
  // A double tap on the dialog text must neither zoom the page nor pick a card.
  const phoneTitle=await phone.locator('#hex-title').boundingBox()
  for(const wait of [70,120]){
    await phone.touchscreen.tap(phoneTitle.x+phoneTitle.width/2,phoneTitle.y+phoneTitle.height/2)
    await phone.waitForTimeout(wait)
  }
  assert.equal(await phone.evaluate(()=>visualViewport.scale),1,'双击弹层不应缩放页面')
  assert.equal(await phone.locator('.hex-layer').count(),1)
  assert.equal(await phoneLevel.evaluate(()=>Hex.activeCount()),0)
  const portraitBox=await phone.locator('.hex-choice').first().boundingBox()
  assert(portraitBox.x>=0&&portraitBox.y>=0&&portraitBox.x+portraitBox.width<=390)
  const phoneTap=(label,locator,ready)=>clickHex(label,()=>locator.tap({timeout:8000}),ready,
    {page:phone,level:phoneLevel})
  const phonePick=count=>phoneTap('tap',
    phone.locator('.hex-choice').first(),
    async()=>{
      await phoneLevel.waitForFunction(n=>Hex.activeCount()===n,count,{timeout:8000})
      await phone.waitForSelector('.hex-layer',{state:'detached',timeout:8000})
    })
  // A finger that slides off the card before lifting must not pick a card.
  const touch=await mobile.newCDPSession(phone)
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',
    touchPoints:[{x:portraitBox.x+portraitBox.width/2,y:portraitBox.y+portraitBox.height/2}]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:6,y:6}]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await phone.waitForTimeout(120)
  assert.equal(await phone.locator('.hex-layer').count(),1)
  assert.equal(await phoneLevel.evaluate(()=>Hex.activeCount()),0)
  await phonePick(1)
  await phone.setViewportSize({width:844,height:390})
  await phoneLevel.evaluate(()=>{if(Hex.open())hexPaused=true})
  await phone.waitForSelector('.hex-layer')
  const landscapeBox=await phone.locator('.hex-choice').first().boundingBox()
  assert(landscapeBox.x>=0&&landscapeBox.y>=0&&landscapeBox.x+landscapeBox.width<=844)
  const landscapeView=await phone.evaluate(()=>{
    const panel=document.querySelector('.hex-panel')
    return {width:panel.offsetWidth,height:panel.offsetHeight,viewport:innerWidth,room:innerHeight}
  })
  assert(landscapeView.width<=680&&landscapeView.width<landscapeView.viewport-100,'横屏弹层应是小卡片')
  assert(landscapeView.height>0&&landscapeView.height<landscapeView.room-40,'横屏弹层应给游戏留出画面')
  await phoneTap('tap',
    phone.locator('.hex-choice').last(),
    async()=>{
      await phoneLevel.waitForFunction(()=>Hex.activeCount()===2,null,{timeout:8000})
      await phone.waitForSelector('.hex-layer',{state:'detached',timeout:8000})
    })
  for(let count=3;count<=4;count++){
    await phoneLevel.evaluate(()=>{if(Hex.open())hexPaused=true})
    await phone.waitForSelector('.hex-layer')
    await phonePick(count)
  }
  await phone.setViewportSize({width:390,height:844})
  await phoneLevel.evaluate(()=>{if(Hex.open())hexPaused=true})
  await phone.waitForSelector('.hex-layer')
  const phoneChoice=await phone.locator('.hex-choice').first().getAttribute('data-hex-id')
  await phoneTap('fifth tap',phone.locator('.hex-choice[data-hex-id="'+phoneChoice+'"]'),
    ()=>phone.waitForSelector('.hex-swap',{timeout:8000}))
  const swapBoxes=await phone.locator('.hex-swap .hex-choice').evaluateAll(els=>els.map(e=>{
    const r=e.getBoundingClientRect()
    return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth
  }))
  assert.equal(swapBoxes.length,4)
  assert(swapBoxes.every(Boolean))
  await phoneTap('swap tap',phone.locator('.hex-swap .hex-choice').first(),async()=>{
    await phoneLevel.waitForFunction(()=>Hex.activeCount()===4&&!hexPaused,null,{timeout:8000})
    await phone.waitForSelector('.hex-layer',{state:'detached',timeout:8000})
  })
  await mobile.close()

  // Holding the only prism card empties that tier; the odds realign to what can still drop.
  const prismContext=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  const prismPage=await prismContext.newPage()
  prismPage.on('pageerror',error=>errors.push(error.stack))
  await prismPage.goto(url)
  await prismPage.evaluate(saved=>{
    localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify({...saved,done:false,pending:false,
      hp:100,completed:[],hex:{active:['reckless'],kept:[],pending:null,luck:0,dice:0}}))
  },pending)
  await prismPage.reload()
  await prismPage.getByText(/继续 · /).click()
  await prismPage.waitForSelector('iframe')
  const prismLevel=prismPage.frames()[1]
  await prismLevel.waitForFunction(()=>typeof assets!=='undefined')
  await prismLevel.evaluate(()=>Promise.all(assets))
  assert.equal(await prismLevel.evaluate(()=>{const opened=Hex.open();if(opened)hexPaused=true;return opened}),true)
  await prismPage.waitForSelector('.hex-layer')
  assert.equal(await prismPage.locator('.hex-choice.t2').count(),0)
  await clickHex('prism pick',()=>prismPage.locator('.hex-choice').first().click({timeout:8000}),
    ()=>prismLevel.waitForFunction(()=>Hex.activeCount()===2,null,{timeout:8000}),
    {page:prismPage,level:prismLevel})
  assert.equal(await prismLevel.evaluate(()=>Hex.state().active.includes('reckless')),true)
  await prismContext.close()

  // With normal motion, and on a slow runner, the popup takes the very first
  // click: the iframe is sealed while the layer is up, so no click can slip
  // into the game and no second attempt is allowed to make the step pass.
  for(const [name,contextOptions,rate] of [
    ['motion',{viewport:{width:1280,height:720}},0],
    ['slow',{viewport:{width:1280,height:720},reducedMotion:'reduce'},20],
  ]){
    const extra=await browser.newContext(contextOptions)
    const extraPage=await extra.newPage()
    extraPage.on('pageerror',error=>errors.push(error.stack))
    await extraPage.goto(url)
    await extraPage.locator('button').first().click()
    await extraPage.waitForSelector('iframe')
    const extraLevel=extraPage.frames()[1]
    await extraLevel.waitForFunction(()=>typeof assets!=='undefined')
    await extraLevel.evaluate(()=>Promise.all(assets))
    if(rate){
      const session=await extra.newCDPSession(extraPage)
      await session.send('Emulation.setCPUThrottlingRate',{rate})
    }
    assert.equal(await extraLevel.evaluate(()=>{
      started=true
      hexOrbs=[{x:hero.x,y:hero.y-66,vy:0,floor:hero.y-66,phase:0}]
      step(.01)
      return hexPaused
    }),true)
    await extraPage.waitForSelector('.hex-layer')
    assert.equal(await extraPage.evaluate(()=>document.querySelector('iframe').inert),true)
    const firstChoice=await extraPage.locator('.hex-choice').first().getAttribute('data-hex-id')
    await clickHex(name+' first click',
      ()=>extraPage.locator('.hex-choice[data-hex-id="'+firstChoice+'"]').click({timeout:15000}),
      async()=>{
        await extraLevel.waitForFunction(()=>Hex.activeCount()===1,null,{timeout:15000})
        await extraPage.waitForSelector('.hex-layer',{state:'detached',timeout:15000})
      },{page:extraPage,level:extraLevel})
    assert.equal(await extraPage.evaluate(()=>document.querySelector('iframe').inert),false)
    assert.equal(await extraLevel.evaluate(()=>hexPaused),false)
    await extra.close()
  }

  assert.deepEqual(errors,[])
  console.log('Hex drops, pause, replace on fifth, boss keep, resume and touch OK')
}finally{
  await browser.close()
}
