import {offlineFile,screenshotDir} from '../platform/output.mjs'
import {catalog,launcher} from '../platform/levels.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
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
    const H=Adventure.hex
    const list=[{id:'upside-down-street'},{id:'carrot-rescue'}]
    const heroes=['lengmian-junman','qiao-bu-re','xiao-cheng-xu','maigei']
    const pools={}
    for(const hero of heroes)pools[hero]=[0,1,2].map(t=>H.poolFor(hero).filter(c=>c.tier===t&&c.unlock<=1).length)
    let isolated=true,crossTier=true
    for(const hero of heroes){
      for(let i=0;i<40;i++){
        const offer=H.draw({active:[],kept:[],pending:null,luck:i%5,stacks:{}},hero,1,()=>((i*37)%100)/100)
        if(offer.some(card=>card.owner!=='common'&&card.owner!==hero))isolated=false
        if(offer.some(card=>card.tier!==offer[0].tier))crossTier=false
      }
    }
    const maigei=H.draw({active:[],kept:[],pending:null,luck:0,stacks:{}},'maigei',1,()=>.1)
    const affinity0=H.affinity({active:[],kept:[]},'lengmian-junman')
    const affinity1=H.affinity({active:['qishi'],kept:[]},'lengmian-junman')
    const affinity3=H.affinity({active:['qishi','lianhuan','lianguan'],kept:[]},'lengmian-junman')
    const commonAffinity=H.affinity({active:['gongji','diejiaolong'],kept:[]},'lengmian-junman')
    const seeded=seed=>()=>{
      seed|=0;seed=seed+0x6D2B79F5|0
      let value=Math.imul(seed^seed>>>15,1|seed)
      value=value+Math.imul(value^value>>>7,61|value)^value
      return((value^value>>>14)>>>0)/4294967296
    }
    const sample=state=>{
      let hit=0,other=false,common=false
      for(let i=0;i<4000;i++){
        const offer=H.draw(state,'lengmian-junman',1,seeded(i+7))
        if(offer.some(card=>card.owner==='lengmian-junman'&&card.kind==='连击'))hit++
        if(offer.some(card=>card.owner==='lengmian-junman'&&card.kind!=='连击'))other=true
        if(offer.some(card=>card.owner==='common'))common=true
      }
      return {rate:hit/4000,other,common}
    }
    // 小卡池下持有同流派卡会同时减少该流派在池中的数量，因此用同样持有
    // 两张其他流派卡的存档作对照，单独观察软权重本身的影响。
    const tendency={base:sample({active:['huti','cold-fieldtime'],kept:[]}),
      boosted:sample({active:['qishi','lianhuan'],kept:[]})}
    const signatureApi=createHex()
    signatureApi.attach({active:['qishi','huaxi'],kept:['diejiaolong'],
      pending:null,luck:0,dice:0,stacks:{}})
    const signatureHero={hp:100,energy:0,shield:0,maxHp:100,cd:{}}
    const signatureTarget={hp:100,marks:0}
    const hitSignature=()=>signatureApi.hit(signatureHero,
      {type:'hit',target:signatureTarget,amount:10})
    const signatures=[hitSignature(),hitSignature(),hitSignature()]
      .map(event=>event.signature)
    const artCanvas=document.createElement('canvas')
    artCanvas.width=artCanvas.height=140
    const artContext=artCanvas.getContext('2d'),styles=[],oneStyle=new Map()
    for(const card of H.cards){
      const profile=H.signatureProfile(card,true)
      if(!oneStyle.has(profile.style))oneStyle.set(profile.style,profile)
      if(!styles.includes(profile.style))styles.push(profile.style)
    }
    let signatureDrawn=true
    try{
      for(const profile of oneStyle.values())
        H.drawSignature(artContext,profile,.42,70,70,true)
    }catch{signatureDrawn=false}
    const recipes=H.bondRecipes()
    const bondIds=(state,hero)=>H.bondHexes(state,hero).map(bond=>bond.id)
    const recipeKind=bond=>bond.pair.map(id=>H.card(id).owner==='common'?'c':'e').sort().join('')
    const bondCounts={},bondKinds={}
    for(const hero of heroes){
      const list=recipes.filter(bond=>bond.hero===hero)
      bondCounts[hero]=list.length
      bondKinds[hero]=['ee','ce','cc'].map(kind=>list.some(bond=>recipeKind(bond)===kind))
    }
    const sharedCard=heroes.every(hero=>{
      const list=recipes.filter(bond=>bond.hero===hero)
      return list.some((bond,i)=>list.some((other,j)=>j>i&&bond.pair.some(id=>other.pair.includes(id))))
    })
    const fourState={active:['qishi','wushuang','jianru','huti'],kept:[]}
    const fourSnapshot=JSON.stringify(fourState)
    const fourBonds=bondIds(fourState,'lengmian-junman')
    const bondModel={
      counts:bondCounts,kinds:bondKinds,sharedCard,
      active:bondIds({active:['qishi','wushuang'],kept:[]},'lengmian-junman'),
      kept:bondIds({active:['qishi'],kept:['jianru']},'lengmian-junman'),
      multi:bondIds({active:['qishi','wushuang','jianru'],kept:[]},'lengmian-junman'),
      broken:bondIds({active:['qishi'],kept:[]},'lengmian-junman'),
      wrongHero:bondIds({active:['qishi','wushuang'],kept:[]},'qiao-bu-re'),
      noSlot:{ids:fourBonds,intact:JSON.stringify(fourState)===fourSnapshot,slots:fourState.active.length},
      preview:H.bondHexPreview({active:['qishi'],kept:[]},'wushuang','lengmian-junman')
        .map(bond=>({id:bond.id,partner:bond.partner.name,recipe:bond.recipe.map(card=>card.id)})),
      previewExtra:bondIdsPreview('jianru'),
      previewDone:bondIdsPreview('wushuang'),
      previewNone:H.bondHexPreview({active:['qishi'],kept:[]},'huti','lengmian-junman').length,
      recipeCardsHidden:recipes.every(bond=>!H.card(bond.id)),
      noRank:recipes.every(bond=>!('rank' in bond)&&!/Lv\./.test(bond.name+bond.effect))
    }
    function bondIdsPreview(candidate){
      return H.bondHexPreview({active:['qishi','wushuang'],kept:[]},candidate,'lengmian-junman')
        .map(bond=>bond.id)
    }
    const bondApi=createHex()
    const pickProc=proc=>proc&&JSON.parse(JSON.stringify({
      id:proc.id,damage:proc.damage,energy:proc.energy,heal:proc.heal,shield:proc.shield,
      cooldown:proc.cooldown,gain:proc.gain,consumeMarks:proc.consumeMarks,marks:proc.marks
    }))
    const runBondHits=(state,hero,player,target,ctx,count)=>{
      bondApi.attach({...state,pending:null,luck:0,dice:0,stacks:state.stacks||{}},hero)
      let last=null
      const events=[]
      for(let i=0;i<count;i++){
        last=bondApi.hit(player,{...ctx,target,amount:10})
        events.push(last.bondHexes.map(pickProc))
      }
      return {events,event:last?.bondHexes[0]||null,stacks:bondApi.stacks()}
    }
    const fistPlayer={hp:80,maxHp:100,energy:0,shield:0,cd:{punch:1,kick:1,step:1}}
    const fistTarget={hp:500,marks:0}
    const fistRun=runBondHits({active:['qishi','wushuang'],kept:[]},'lengmian-junman',
      fistPlayer,fistTarget,{type:'hit'},4)
    const thrustPlayer={hp:80,maxHp:100,energy:0,shield:0,cd:{punch:1,kick:1,step:1}}
    const thrustTarget={hp:500,marks:0}
    const thrustRun=runBondHits({active:['maigei-uReach','maigei-uCount'],kept:[]},'maigei',
      thrustPlayer,thrustTarget,{type:'thrust'},3)
    const moonPlayer={hp:80,maxHp:100,energy:0,shield:0,cd:{}}
    const moonTarget={hp:500,marks:0}
    const moonRun=runBondHits({active:['maigei-iWide','maigei-ikPower'],kept:[]},'maigei',
      moonPlayer,moonTarget,{type:'draw'},2)
    const warPlayer={hp:90,maxHp:100,energy:0,shield:0,cd:{}}
    const warTarget={hp:500,marks:0}
    const warRun=runBondHits({active:['gongji','yuezhan'],kept:[]},'lengmian-junman',
      warPlayer,warTarget,{type:'hit'},4)
    const fieldPlayer={hp:80,maxHp:100,energy:0,shield:0,cd:{punch:1,kick:1,step:1}}
    const fieldOff=runBondHits({active:['shizhiren','gongji'],kept:[]},'lengmian-junman',
      fieldPlayer,{hp:500,marks:0},{type:'hit'},3)
    const fieldOn=runBondHits({active:['shizhiren','gongji'],kept:[]},'lengmian-junman',
      {hp:80,maxHp:100,energy:0,shield:0,cd:{punch:1,kick:1,step:1}},{hp:500,marks:0},
      {type:'hit',inField:true},3)
    const devourPlayer={hp:90,maxHp:100,energy:0,shield:0,cd:{}}
    const devourTarget={hp:500,marks:4}
    const devourRun=runBondHits({active:['liaoya','wanyaguizong'],kept:[]},'lengmian-junman',
      devourPlayer,devourTarget,{type:'upper'},2)
    const bloomPlayer={hp:90,maxHp:100,energy:0,shield:0,cd:{}}
    const bloomTarget={hp:500,marks:0}
    const bloomRun=runBondHits({active:['bozhong','baihua'],kept:[]},'qiao-bu-re',
      bloomPlayer,bloomTarget,{type:'hit'},4)
    const dragonPlayer={hp:80,maxHp:100,energy:0,shield:0,cd:{}}
    const dragonTarget={hp:500,marks:0}
    const dragonRun=runBondHits({active:['xuya-long','luowen'],kept:[]},'xiao-cheng-xu',
      dragonPlayer,dragonTarget,{type:'punch',heavy:true},3)
    const autoPlayer={hp:80,maxHp:100,energy:0,shield:0,cd:{}}
    const autoTarget={hp:500,marks:0}
    const autoRun=runBondHits({active:['zidongquantao','heavy-fist'],kept:[]},'xiao-cheng-xu',
      autoPlayer,autoTarget,{type:'auto',heavy:true},3)
    const standOff=runBondHits({active:['huaban','buqu'],kept:[]},'qiao-bu-re',
      {hp:80,maxHp:100,energy:0,shield:0,cd:{punch:1,kick:1,step:1}},{hp:500,marks:0},{type:'hit'},3)
    const standPlayer={hp:80,maxHp:100,energy:0,shield:0,standing:true,cd:{punch:1,kick:1,step:1}}
    const standOn=runBondHits({active:['huaban','buqu'],kept:[]},'qiao-bu-re',
      standPlayer,{hp:500,marks:0},{type:'hit'},3)
    const shieldPlayer={hp:100,maxHp:100,energy:0,shield:35,cd:{}}
    const petal=runBondHits({active:['huaban','huahai'],kept:[]},'qiao-bu-re',
      shieldPlayer,{hp:500,marks:0},{type:'hit'},3)
    const bondProcs={
      petal:{id:petal.event?.id,shield:shieldPlayer.shield},
      fist:{events:fistRun.events,event:pickProc(fistRun.event),hp:fistTarget.hp,
        energy:fistPlayer.energy,stacks:fistRun.stacks},
      thrust:{event:pickProc(thrustRun.event),hp:thrustTarget.hp,energy:thrustPlayer.energy,
        cd:thrustPlayer.cd},
      moon:{event:pickProc(moonRun.event),hp:moonTarget.hp,playerHp:moonPlayer.hp,energy:moonPlayer.energy},
      war:{event:pickProc(warRun.event),hp:warTarget.hp,playerHp:warPlayer.hp,stacks:warRun.stacks},
      fieldOff:fieldOff.events.map(list=>list.length),
      fieldOn:pickProc(fieldOn.event),
      devour:{event:pickProc(devourRun.event),marks:devourTarget.marks,playerHp:devourPlayer.hp,
        energy:devourPlayer.energy},
      bloom:{event:pickProc(bloomRun.event),hp:bloomTarget.hp,playerHp:bloomPlayer.hp,stacks:bloomRun.stacks},
      dragon:{event:pickProc(dragonRun.event),energy:dragonPlayer.energy,stacks:dragonRun.stacks},
      auto:pickProc(autoRun.event),
      standOff:standOff.events.map(list=>list.length),
      standOn:pickProc(standOn.event)
    }
    let bondDrawn=true
    try{
      for(const style of new Set(recipes.map(bond=>bond.style)))
        H.drawBondHex(artContext,{style,color:'#7ef2ff',accent:'#fff3a3'},.45,70,70,true)
    }catch{bondDrawn=false}
    // 构造仅剩两张普通卡的长局，第三张应由黄金档补位。
    const ordinary=H.poolFor('maigei').filter(c=>c.tier===0).map(c=>c.id)
    const remaining=['zhuanzhu','jianru']
    const fallbackDraw=H.draw({active:[],kept:ordinary.filter(id=>!remaining.includes(id)),pending:null,luck:0,stacks:{}},
      'maigei',1,()=>.1)
    const tiersOf=ids=>ids.map(c=>c.tier)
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
      hp:100,hex:{active:['huaban','bozhong','huazhong','huaxi'],kept:['huahai'],pending:null,
        luck:0,dice:0,stacks:{fist:5,bud:10,seed:3,will:4}}}
    keptRun=Adventure.clear(keptRun,{kills:0,hp:100},13)
    const settled=Adventure.keepHex(keptRun,'huazhong',list)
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
    const modifiers=H.modifiers({active:['gongji','zhuanzhu'],kept:['tipo'],pending:null,stacks:{}})
    const stackMods=H.modifiers({active:['diejiaolong'],kept:['jianru'],pending:null,stacks:{will:20,dragon:50}})
    const retryRun={...Adventure.begin('qiao-bu-re','upside-down-street'),hp:120,
      hex:{active:['huaban'],kept:['bozhong'],pending:{stage:'upside-down-street',offer:['huaxi','jingji','shengen']},
        luck:0,dice:0,stacks:{hun:1,bud:5,hits:4}}}
    const retried=Adventure.retryHex(retryRun)
    const fresh=Adventure.begin('qiao-bu-re','upside-down-street')
    const odds=[0,1,2,3].map(n=>H.tierChances(n).map(v=>Math.round(v*100)))
    const cappedOdds=H.tierChances(4).map(v=>Math.round(v*100))
    const available=H.availableTiers({active:[],kept:ordinary,pending:null},
      'maigei',1)
    const availableOdds=H.tierChances(0,available).map(v=>Math.round(v*100))
    const bannedIds=[]
    for(let i=0;i<80;i++)bannedIds.push(...H.draw({active:[],kept:[],pending:null},'qiao-bu-re',3,
      ()=>i/80,[],['huaban']).map(card=>card.id))
    const legacyDraw=H.draw({active:['meat'],kept:[],pending:null},'qiao-bu-re',3,()=>.1)
    const legacyOffer={stage:'upside-down-street',offer:['meat','fist','skin'],pick:'meat'}
    const legacyReroll=H.reroll({active:[],kept:[],pending:{stage:'upside-down-street',
      offer:['meat','fist','skin']},dice:1},'qiao-bu-re',1,()=>.1)
    const legacyMods=H.modifiers({active:['meat','fist','skin'],kept:['shoes','saver'],pending:null})
    const legacyKeep=H.keep({active:['meat','fist','skin','shoes'],kept:[],pending:null,luck:0,dice:0},'meat')
    const legacyReplace=H.replace({active:['meat','fist','skin','shoes'],kept:[],
      pending:{stage:'upside-down-street',offer:['battery','fruit','ranged'],pick:'battery'}},'meat')
    const diceRun=Adventure.addHexDice(offer)
    const rerolledRun=Adventure.rerollHex(diceRun,1,()=>.1)
    const legacyHexState={active:['huaban'],kept:[],pending:null}
    return {cardCount:H.cards.length,newCardCount:H.cards.filter(card=>!card.legacy).length,
      activeFormalCount:new Set([...H.poolFor('lengmian-junman'),...H.poolFor('maigei')].map(card=>card.id)).size,
      legacyCount:H.cards.filter(card=>card.legacy).length,pools,isolated,crossTier,
      maigeiOnly:maigei.every(c=>c.owner==='common'||c.owner==='maigei'),
      affinity:{affinity0,affinity1,affinity3,commonAffinity,tendency},
      signatures:signatures.map(item=>item&&({id:item.id,style:item.style,tier:item.tier})),
      signatureStyles:{styles:styles.sort(),drawn:signatureDrawn},
      bondModel,bondProcs,bondArt:bondDrawn,
      bondPoolMissing:recipes.flatMap(bond=>bond.pair
        .filter(id=>!H.poolFor(bond.hero,null,5).some(card=>card.id===id))
        .map(id=>bond.id+':'+id)),
      restored:['meat','fist','skin','shoes','battery','fruit','delivery','sugar','ranged','melee','buffet','saver','heavy-fist','reckless'].every(id=>!!H.card(id)),
      fallback:fallbackDraw.map(c=>c.id),
      fallbackTiers:fallbackDraw.map(c=>c.tier),
      first,unique:new Set(first).size===3,unlocked:first.every(id=>H.card(id).unlock<=1),
      qiaoDraw:first.every(id=>{const o=H.card(id).owner;return o==='common'||o==='qiao-bu-re'}),
      picked:picked.hex.active,pendingAfterPick:picked.hex.pending,
      activeFour:full.hex.active.length,
      fullOffer:fullOffer?.hex.pending.offer.length,
      fifthPick,
      fifthAwaiting:fifth.hex.active.length===4&&fifth.hex.pending.pick===fifthPick,
      fifthValid:Adventure.valid(fifth,list),
      fifthReroll:H.reroll(fifth.hex,'qiao-bu-re',1,()=>.1)===null,
      replaceOk:JSON.stringify(replaced.hex.active)===JSON.stringify(full.hex.active.map((id,i)=>i===0?fifthPick:id)),
      replaceSettled:replaced.hex.pending===null,
      keepDiscarded:keptDiscarded,
      keepFresh:keptFresh?.hex.kept,
      discardOk:discarded.hex.pending===null&&JSON.stringify(discarded.hex.active)===JSON.stringify(full.hex.active),
      retryReplace:Adventure.retryHex(fifth).hex,
      settled:{active:settled.hex.active,kept:settled.hex.kept,stacks:settled.hex.stacks,
        stage:settled.stage,completed:settled.completed,done:settled.done},
      reopened:reopened.hex,
      keptNotCounted:reopened.hex.kept.length===2&&reopened.hex.active.length===4&&
        keptFull.hex.pending.offer.length===3,
      migrated:!!migrated.hex&&migrated.hex.active.length===0&&JSON.stringify(migrated.hex.stacks)==='{}',
      legacyFixed:legacySettled.boons[0]==='power'&&!!legacySettled.hex,
      modifiers,stackMods,
      retried:{hp:retried.hp,hex:retried.hex},
      retryNoop:Adventure.retryHex(fresh)===fresh,
      odds,
      luckDraws:{
        common:tiersOf(H.draw({active:[],kept:[],pending:null,luck:0,stacks:{}},'qiao-bu-re',3,()=>.3)),
        gold:tiersOf(H.draw({active:[],kept:[],pending:null,luck:3,stacks:{}},'qiao-bu-re',3,()=>.4)),
        prism:tiersOf(H.draw({active:[],kept:[],pending:null,luck:3,stacks:{}},'qiao-bu-re',5,()=>.85)),
        noPrism:tiersOf(H.draw({active:[],kept:[],pending:null,luck:0,stacks:{}},'qiao-bu-re',5,()=>.8))
      },
      settledLuck:settled.hex.luck,
      reroll:{startedFrom:diceRun.hex.dice,dice:rerolledRun.hex.dice,
        stage:rerolledRun.hex.pending.stage,offer:rerolledRun.hex.pending.offer,
        disjoint:rerolledRun.hex.pending.offer.every(id=>!first.includes(id)),
        valid:Adventure.valid(rerolledRun,list)},
      noDice:H.reroll({...H.normalize(diceRun.hex),dice:0},'qiao-bu-re',1,()=>.1),
      keeps:{lucky:H.keep({active:['huaban'],kept:[],pending:null,luck:0,dice:2,stacks:{hits:2}},'huaban'),
        capped:H.keep({active:[],kept:[],pending:null,luck:4,dice:0,stacks:{}},null)},
      cappedOdds,available,availableOdds,banned:bannedIds.includes('huaban'),
      legacyDraw:legacyDraw.map(card=>card.id),
      legacyReroll:legacyReroll.pending.offer,
      legacyMods:{maxHp:legacyMods.maxHp,direct:legacyMods.directDamage,
        taken:legacyMods.damageTaken,move:legacyMods.moveSpeed,cooldown:legacyMods.cooldown},
      legacyKeep,legacyReplace,
      legacyValid:H.valid({active:['meat'],kept:['fist'],
        pending:{stage:'upside-down-street',offer:['battery','fruit','ranged'],pick:'battery'},luck:1,dice:2}),
      legacyHexOk:Adventure.valid({...Adventure.begin('qiao-bu-re','upside-down-street'),hex:legacyHexState},list)&&
        H.normalize(legacyHexState).luck===0&&H.normalize(legacyHexState).dice===0&&
        H.normalize(legacyHexState).stacks&&Object.keys(H.normalize(legacyHexState).stacks).length===0,
      rolls:[H.rollsDrop('energy',()=>.119),H.rollsDrop('energy',()=>.121),
        H.rollsDrop('dice',()=>.199),H.rollsDrop('dice',()=>.201),H.rollsDrop('dice',()=>0)],
      drop:[H.shouldDrop(true,()=>1),H.shouldDrop(false,()=>.159),H.shouldDrop(false,()=>.161)],
      invalid:H.valid({active:['huaban','huaban'],kept:[],pending:null}),
      badStacks:H.valid({active:[],kept:[],pending:null,stacks:{fist:-1}})
    }
  })
  assert.equal(rules.cardCount,389)
  assert.equal(rules.newCardCount,164)
  assert.equal(rules.activeFormalCount,135)
  assert.equal(rules.legacyCount,225)
  assert.deepEqual(rules.pools,{'lengmian-junman':[40,30,20],'qiao-bu-re':[24,20,15],'xiao-cheng-xu':[25,20,15],maigei:[40,30,20]})
  assert(rules.restored)
  for(const hero of ['lengmian-junman','qiao-bu-re','xiao-cheng-xu','maigei'])
    for(const count of rules.pools[hero])assert(count>=3,hero+' pool too small')
  assert(rules.isolated&&rules.crossTier&&rules.maigeiOnly&&rules.qiaoDraw)
  assert.deepEqual(rules.affinity.affinity0,[])
  assert.deepEqual(rules.affinity.affinity1,[{kind:'连击',count:1,multiplier:1.5}])
  assert.deepEqual(rules.affinity.affinity3,[{kind:'连击',count:3,multiplier:2.5}])
  assert.deepEqual(rules.affinity.commonAffinity,[])
  assert(rules.affinity.tendency.boosted.rate>rules.affinity.tendency.base.rate*1.05,
    '同为持有两张卡时，同流派软权重应明显提高该流派三选一出现率')
  assert(rules.affinity.tendency.boosted.other&&rules.affinity.tendency.boosted.common,
    '流派权重不能锁死其他流派或通用卡')
  assert.deepEqual(rules.signatures,[
    {id:'qishi',style:'flurry',tier:0},
    {id:'huaxi',style:'petal',tier:0},
    {id:'diejiaolong',style:'core',tier:2}
  ])
  assert(rules.signatureStyles.drawn)
  assert.deepEqual(rules.signatureStyles.styles,
    ['bloom','charge','clock','core','fang','flash','flurry','gear','impact','petal','pierce','showtime','slash','thorn'])
  assert.deepEqual(rules.bondModel.counts,{
    'lengmian-junman':5,'qiao-bu-re':5,'xiao-cheng-xu':5,maigei:5
  })
  for(const hero of Object.keys(rules.bondModel.kinds))
    assert.deepEqual(rules.bondModel.kinds[hero],[true,true,true],
      hero+' 的 5 条配方应覆盖专属+专属、专属+通用、通用+通用')
  assert(rules.bondModel.sharedCard,'每个角色都应有一张卡同时参与多条配方')
  assert.deepEqual(rules.bondPoolMissing,[],
    '下架卡不能使任何双卡羁绊配方变得不可抽取')
  assert.deepEqual(rules.bondModel.active,['bond-cold-fist'])
  assert.deepEqual(rules.bondModel.kept,['bond-cold-rhythm'])
  assert.deepEqual(rules.bondModel.multi,['bond-cold-fist','bond-cold-rhythm'])
  assert.deepEqual(rules.bondModel.broken,[])
  assert.deepEqual(rules.bondModel.wrongHero,[])
  assert.deepEqual(rules.bondModel.noSlot,{
    ids:['bond-cold-fist','bond-cold-rhythm'],intact:true,slots:4
  })
  assert.deepEqual(rules.bondModel.preview,[
    {id:'bond-cold-fist',partner:'起势',recipe:['qishi','wushuang']}
  ])
  assert.deepEqual(rules.bondModel.previewExtra,['bond-cold-rhythm'])
  assert.deepEqual(rules.bondModel.previewDone,[])
  assert.equal(rules.bondModel.previewNone,0)
  assert(rules.bondModel.recipeCardsHidden)
  assert(rules.bondModel.noRank,'羁绊海克斯不应有 Lv. 或品质等级')
  assert.deepEqual(rules.bondProcs.fist.events,[[],[],[],[{
    id:'bond-cold-fist',damage:6,energy:3,gain:{fist:1}
  }]])
  assert.deepEqual(rules.bondProcs.fist,{
    events:[[],[],[],[{id:'bond-cold-fist',damage:6,energy:3,gain:{fist:1}}]],
    event:{id:'bond-cold-fist',damage:6,energy:3,gain:{fist:1}},
    hp:494,energy:3,stacks:{fist:5}
  })
  assert.deepEqual(rules.bondProcs.thrust,{
    event:{id:'bond-maigei-thrust',damage:8,energy:4,cooldown:{step:.2}},
    hp:492,energy:4,cd:{punch:1,kick:1,step:.8}
  })
  assert.deepEqual(rules.bondProcs.moon,{
    event:{id:'bond-maigei-moon',damage:14,energy:5,heal:2},
    hp:486,playerHp:82,energy:5
  })
  assert.deepEqual(rules.bondProcs.war,{
    event:{id:'bond-cold-war',damage:6,heal:2,gain:{will:1}},
    hp:494,playerHp:92,stacks:{will:1}
  })
  assert.deepEqual(rules.bondProcs.fieldOff,[0,0,0])
  assert.deepEqual(rules.bondProcs.fieldOn,{
    id:'bond-cold-time',damage:10,energy:4,cooldown:{punch:.2,kick:.2,step:.2}
  })
  assert.deepEqual(rules.bondProcs.devour,{
    event:{id:'bond-cold-devour',damage:12,energy:3,heal:3,consumeMarks:5},
    marks:1,playerHp:93,energy:3
  })
  assert.deepEqual(rules.bondProcs.bloom,{
    event:{id:'bond-qiao-bloom',damage:5,heal:3,gain:{bud:2}},
    hp:495,playerHp:93,stacks:{bud:2}
  })
  assert.deepEqual(rules.bondProcs.dragon,{
    event:{id:'bond-xiao-dragon',damage:9,energy:4,gain:{pressure:1}},
    energy:4,stacks:{pressure:4}
  })
  assert.deepEqual(rules.bondProcs.auto,{id:'bond-xiao-auto',damage:10,energy:5})
  assert.deepEqual(rules.bondProcs.petal,{id:'bond-qiao-petal',shield:35})
  assert.deepEqual(rules.bondProcs.standOff,[0,0,0])
  assert.deepEqual(rules.bondProcs.standOn,{
    id:'bond-qiao-stand',heal:4,shield:8,cooldown:{punch:.3,kick:.3,step:.3}
  })
  assert(rules.bondArt,'羁绊海克斯纹章应可在画布上绘制')
  assert.equal(rules.fallback.length,3)
  assert.equal(new Set(rules.fallback).size,3)
  assert.deepEqual(rules.fallbackTiers,[0,0,1])
  assert(rules.fallback.slice(0,2).every(id=>['zhuanzhu','jianru'].includes(id)))
  assert(rules.unique&&rules.unlocked)
  assert.deepEqual(rules.picked,[rules.first[0]])
  assert.equal(rules.pendingAfterPick,null)
  assert.equal(rules.activeFour,4)
  assert.equal(rules.fullOffer,3)
  assert(rules.fifthAwaiting&&rules.fifthValid&&rules.fifthReroll)
  assert(rules.replaceOk&&rules.replaceSettled&&rules.discardOk)
  assert.equal(rules.keepDiscarded,null)
  assert(rules.keepFresh&&rules.keepFresh.length===1&&rules.keepFresh[0]===rules.fifthPick,'Boss 后只能保留当前持有的 4 张')
  assert.deepEqual(rules.retryReplace,{active:[],kept:[],pending:null,luck:0,dice:0,stacks:{}})
  assert.deepEqual(rules.settled,{active:[],kept:['huahai','huazhong'],stacks:{seed:3},
    stage:'carrot-rescue',completed:['upside-down-street'],done:false})
  assert.deepEqual(rules.retried.hex,{active:[],kept:['bozhong'],pending:null,luck:0,dice:0,stacks:{bud:5}})
  assert.equal(rules.retried.hp,100)
  assert(rules.keptNotCounted&&rules.migrated&&rules.legacyFixed)
  assert.equal(rules.modifiers.directDamage,1.1)
  assert.equal(rules.modifiers.cooldown,.88)
  assert.equal(rules.modifiers.maxHp,25)
  assert(Math.abs(rules.stackMods.directDamage-1.55)<1e-9)
  assert(Math.abs(rules.stackMods.damageTaken-.75)<1e-9)
  assert(rules.retryNoop)
  assert.deepEqual(rules.odds,[[60,30,10],[52,35,13],[44,40,16],[36,45,19]])
  assert.deepEqual(rules.cappedOdds,[36,45,19])
  assert.deepEqual(rules.luckDraws.common,[0,0,0])
  assert.deepEqual(rules.luckDraws.gold,[1,1,1])
  assert(rules.luckDraws.prism.every(t=>t===2))
  assert(!rules.luckDraws.noPrism.includes(2))
  assert.deepEqual(rules.available,[false,true,true])
  assert.deepEqual(rules.availableOdds,[0,75,25])
  assert.equal(rules.banned,false)
  assert(!rules.legacyDraw.includes('meat')) // 持有的经典卡仍不能重复抽到
  assert(rules.legacyReroll.length===3)
  assert(rules.legacyReroll.every(id=>!['meat','fist','skin'].includes(id))) // 重抽优先新卡
  assert.equal(rules.legacyMods.maxHp,20)
  assert.equal(rules.legacyMods.direct,1)
  assert.equal(rules.legacyMods.taken,.9)
  assert.equal(rules.legacyMods.move,1.15)
  assert(Math.abs(rules.legacyMods.cooldown-.82)<1e-9)
  assert.deepEqual(rules.legacyKeep,{active:[],kept:['meat'],pending:null,luck:1,dice:0,stacks:{}})
  assert.deepEqual(rules.legacyReplace.active,['battery','fist','skin','shoes'])
  assert(rules.legacyValid)
  assert.equal(rules.settledLuck,1)
  assert.equal(rules.reroll.startedFrom,1)
  assert.equal(rules.reroll.dice,0)
  assert.equal(rules.reroll.stage,'upside-down-street')
  assert(rules.reroll.disjoint&&rules.reroll.valid&&rules.reroll.offer.length===3)
  assert.equal(rules.noDice,null)
  assert.deepEqual(rules.keeps.lucky,{active:[],kept:['huaban'],pending:null,luck:1,dice:2,stacks:{hits:2}})
  assert.deepEqual(rules.keeps.capped,{active:[],kept:[],pending:null,luck:3,dice:0,stacks:{}})
  assert(rules.legacyHexOk)
  assert.deepEqual(rules.rolls,[true,false,true,false,true])
  assert.deepEqual(rules.drop,[true,true,false])
  assert.equal(rules.invalid,false)
  assert.equal(rules.badStacks,false)

  await page.locator('button').first().click()
  await page.waitForSelector('iframe')
  let level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  const streetGuarantee=await level.evaluate(()=>{
    const random=Math.random
    const clear=()=>{
      for(const enemy of enemies){enemy.hp=0;maybeDropHex(enemy);maybeDropHex(enemy)}
    }
    try{
      reset();Math.random=()=>.99;clear()
      const first=hexOrbs.length
      enter(1);clear()
      const second=hexOrbs.length
      reset();Math.random=()=>0;clear();hexOrbs=[]
      Math.random=()=>.99;enter(1);clear()
      return [first,second,hexOrbs.length]
    }finally{Math.random=random;reset()}
  })
  assert.deepEqual(streetGuarantee,[0,1,0])
  const drops=await level.evaluate(()=>{
    reset();started=true;fruit=[]
    const random=Math.random
    Math.random=()=>0
    const kinds=()=>fruit.filter(f=>!f.used).map(f=>f.kind).sort()
    const kill=enemy=>{
      enemy.spawn=0
      enemy.hp=1;hero.x=enemy.x-45;hero.y=enemy.y;hero.dir=1;hero.ground=true
      kills=0
      action('hit',8,.2,0,200,50);strike(hero.act)
    }
    const mob=enemies[0]
    mob.spawn=0;mob.hp=1;hero.x=mob.x-45;hero.y=mob.y;hero.dir=1
    action('hit',8,.2,0,200,10);strike(hero.act)
    const mobOrbs=hexOrbs.length
    hexOrbs=[];fruit=[]
    enter(2)
    kill(enemies.find(e=>e.type===2))
    const eliteOrbs=hexOrbs.length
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
    reset();started=true;enemies=[] // 只看长按计时：清掉小怪，避免它们靠近后按“战斗优先”出招。
    hexOrbs=[{x:hero.x,y:hero.y-66,vy:0,floor:hero.y-66,phase:0,hold:0}]
    step(Hex.HOLD_TIME*2)
    const stand={paused:hexPaused,orbs:hexOrbs.length}
    held.add('attack')
    step(Hex.HOLD_TIME-.05)
    const almost={paused:hexPaused,orbs:hexOrbs.length}
    step(.1)
    const heldDown={paused:hexPaused,orbs:hexOrbs.length}
    held.clear()
    return {mobOrbs,eliteOrbs,mobKinds:[],eliteKinds:['dice','heal'],flagKinds,rangedKinds,
      fullEnergy,energyGain,stand,almost,heldDown,paused:hexPaused}
  })
  assert.deepEqual(drops,{mobOrbs:1,eliteOrbs:1,mobKinds:[],eliteKinds:['dice','heal'],
    flagKinds:['speed'],rangedKinds:['energy'],fullEnergy:true,energyGain:true,
    stand:{paused:false,orbs:1},almost:{paused:false,orbs:1},heldDown:{paused:true,orbs:0},paused:true})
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
  // Compare actual settled geometry, not two frames of the entrance animation.
  // Never wait for continuously animated rarity glints.
  const settleTitle=()=>title.evaluate(async el=>{
    const pending=[]
    for(let node=el;node;node=node.parentElement)for(const animation of node.getAnimations())
      if(Number.isFinite(animation.effect?.getComputedTiming().endTime)&&animation.playState!=='finished')
        pending.push(animation.finished)
    await Promise.all(pending)
  })
  await settleTitle()
  const titleBefore=await title.boundingBox(),scaleBefore=await page.evaluate(()=>visualViewport.scale)
  await title.dblclick()
  await settleTitle()
  assert.deepEqual(await title.boundingBox(),titleBefore,'双击标题不应放大弹层')
  assert.equal(await page.evaluate(()=>visualViewport.scale),scaleBefore,'双击标题不应缩放页面')
  assert.equal(await page.locator('.hex-layer').count(),1)
  assert.equal(await page.evaluate(()=>{
    const event=new MouseEvent('dblclick',{bubbles:true,cancelable:true})
    document.querySelector('.hex-layer').dispatchEvent(event)
    return event.defaultPrevented
  }),true)
  const offerBefore=await page.locator('.hex-choice strong').allTextContents()
  assert.equal(offerBefore.length,3)
  const ownerText=await page.locator('.hex-choice small').allTextContents()
  assert(ownerText.every(text=>/^(通用|冷面俊男|翘不惹|萧承煦) · /.test(text)))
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

  await page.keyboard.press('Digit1')
  await level.waitForFunction(()=>Hex.activeCount()===1)
  await page.waitForSelector('.hex-layer',{state:'detached'})
  const savedHex=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage)[0])).hex)
  await level.evaluate(()=>parent.postMessage({type:'hex-pickup',item:'dice'},'*'))
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage)[0])).hex.dice===1)
  await level.waitForFunction(()=>Hex.dice()===1)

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
      await page.locator('.hex-reroll').dispatchEvent('click')
      let after=[]
      for(let tries=0;tries<60;tries++){
        after=await page.locator('.hex-choice strong').allTextContents().catch(()=>[])
        if(after.length===3&&after.every(name=>!offered.includes(name)))break
        await page.waitForTimeout(100)
      }
      assert.equal(after.length,3)
      assert(after.every(name=>!offered.includes(name)),'reroll should offer fresh cards')
      assert.equal(await page.locator('.hex-reroll').count(),0)
      assert.equal(await level.evaluate(()=>Hex.dice()),0)
    }
    await page.locator('.hex-choice').first().dispatchEvent('click')
    await level.waitForFunction(n=>Hex.activeCount()===n,count)
    await page.waitForSelector('.hex-layer',{state:'detached'})
  }
  const beforeIds=(await savedHex()).active
  const beforeNames=await page.evaluate(ids=>ids.map(id=>Adventure.hex.card(id).name),beforeIds)
  assert.equal(await level.evaluate(()=>{const opened=Hex.open();if(opened)hexPaused=true;return opened}),true)
  await page.waitForSelector('.hex-layer')
  assert.equal(await page.locator('.hex-tier,.hex-odds,.hex-eyebrow,.hex-copy').count(),0)
  const offeredTiers=await page.locator('.hex-choice').evaluateAll(els=>els.map(e=>[...e.classList].find(c=>/^t\d$/.test(c))))
  assert(offeredTiers.every(Boolean))
  const fifthName=(await page.locator('.hex-choice strong').allTextContents())[0]
  await page.locator('.hex-choice').first().dispatchEvent('click')
  await page.waitForSelector('.hex-swap')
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
  level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  assert.equal(await level.evaluate(()=>hexPaused),true)
  await page.keyboard.press('Digit2')
  await level.waitForFunction(id=>Hex.state().active.includes(id),fifthId)
  await page.waitForSelector('.hex-layer',{state:'detached'})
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
  await page.locator('.hex-discard').dispatchEvent('click')
  await page.waitForSelector('.hex-layer',{state:'detached'})
  await level.waitForFunction(()=>!hexPaused)
  const afterDiscard=await savedHex()
  assert.equal(afterDiscard.pending,null)
  assert.deepEqual(afterDiscard.active,keepBefore.active)
  assert.deepEqual(afterDiscard.kept,keepBefore.kept)
  const beforeBoss={active:keepBefore.active,kept:keepBefore.kept}
  assert.equal(beforeBoss.active.length,4)
  assert.equal(beforeBoss.kept.length,0)

  // 真实键盘长按 J：落地前不累计；靠近发球按住 J 不再出拳；0.8 秒普攻键显示「拾取」和进度条，
  // 1.5 秒确认拾取；离开/松手清零，弹层驻留时冻结且不会误选。
  const orbState=()=>level.evaluate(()=>({paused:hexPaused,mode,active:Hex.activeCount(),
    orb:hexOrbs[0]?{x:hexOrbs[0].x,y:hexOrbs[0].y,floor:hexOrbs[0].floor,hold:hexOrbs[0].hold}:null,
    x:hero.x,y:hero.y,dir:hero.dir,clock,elapsed,hp:hero.hp,held:[...held],
    act:hero.act?hero.act.type:null,combo:hero.combo,chain:hero.chain,
    enemies:enemies.map(e=>[e.x,e.y,e.hp]),shots:shots.map(s=>[s.x,s.y])}))
  const buttonTexts=()=>level.evaluate(()=>{
    const original=c.fillText,out=[]
    c.fillText=function(text,...args){out.push(String(text));return original.call(this,text,...args)}
    try{frame()}finally{c.fillText=original}
    return out
  })
  const setupOrb=air=>level.evaluate(air=>{
    boss=null;enter(0);shots=[];fruit=[];hexOrbs=[];hexPaused=false;started=true
    // Keep a remote live enemy: this contract tests combat-time long hold,
    // not the new quick-pickup action in a cleared district.
    enemies=[enemies[0]];Object.assign(enemies[0],{hp:999,x:1000,spawn:0,stun:999,prep:0,delay:999,push:0})
    hero.x=300;hero.y=roads[0][2];hero.dir=1;hero.vy=0;hero.ground=true;hero.inv=999
    hero.act=null;hero.charge=0;hero.stun=0
    const floor=hero.y-66
    hexOrbs=[{x:hero.x,y:air?floor-40:floor,vy:air?-250:0,floor,phase:0,hold:0}]
  },air)
  async function discardExtra(){
    await page.locator('.hex-choice').first().dispatchEvent('click')
    await page.waitForSelector('.hex-swap')
    await page.locator('.hex-discard').dispatchEvent('click')
    await page.waitForSelector('.hex-layer',{state:'detached'})
    await level.waitForFunction(()=>!hexPaused&&Hex.activeCount()===4)
    assert.equal((await savedHex()).pending,null)
  }
  const focusGame=()=>page.frameLocator('iframe').locator('canvas').click({position:{x:640,y:300}})
  await focusGame()
  await level.evaluate(()=>{window.__qaOrbStep=step;step=()=>{}})
  await setupOrb(true)
  let air
  try{
    await page.keyboard.down('KeyJ')
    // Keep real keyboard input but sample at a fixed simulated time. A busy
    // renderer can resume a 260ms wall-clock sleep after the orb has landed.
    await level.evaluate(()=>{for(let i=0;i<31;i++)window.__qaOrbStep(1/120)})
    air=await orbState()
    await page.keyboard.up('KeyJ')
  }finally{
    await level.evaluate(()=>{step=window.__qaOrbStep;delete window.__qaOrbStep})
  }
  assert(air.orb&&air.orb.y<air.orb.floor,'发球落地前仍在空中')
  assert.equal(air.orb.hold,0,'落地前不得累计长按')
  assert.equal(air.paused,false)
  assert(air.held.includes('attack'),'真实 J 键应进入 held: '+JSON.stringify(air))
  assert.equal(air.mode,'play','真实 J 键测试应处于战斗状态: '+JSON.stringify(air))
  await level.waitForFunction(()=>hexOrbs[0]&&hexOrbs[0].y>=hexOrbs[0].floor,
    null,{polling:20,timeout:3000})
  assert.equal((await orbState()).orb.hold,0)
  await level.evaluate(()=>{
    hero.x=hexOrbs[0].x-20;hero.dir=1;hero.act=null;hero.charge=0
  })
  await focusGame()
  const beforeHold=await orbState()
  await level.evaluate(()=>{window.__qaHoldStep=step;step=()=>{}})
  try{
    await page.keyboard.down('KeyJ')
    // Sample both sides of the UI threshold at exact simulated times; keep
    // real keyboard input without letting a delayed runner skip the boundary.
    await level.evaluate(()=>{for(let i=0;i<60;i++)window.__qaHoldStep(1/120)})
    const charging=await orbState()
    assert.equal(charging.paused,false)
    assert.equal(charging.held.includes('attack'),true)
    assert.equal(charging.act,null,'靠近发球按住普攻时不再出拳')
    assert.equal(charging.combo,beforeHold.combo,'长按拾取期间不能打出普攻连击')
    assert.equal((await buttonTexts()).includes('拾取'),false,'按住不足 0.8 秒时普攻键不显示拾取')
    assert.equal((await buttonTexts()).includes('普攻'),true,'0.8 秒前普攻键仍写普攻')
    await level.evaluate(()=>{for(let i=0;i<48;i++)window.__qaHoldStep(1/120)})
    const picking=await orbState()
    const pickingTexts=await buttonTexts()
    assert.equal(picking.paused,false,'0.8 秒只显示进度，还没到 1.5 秒确认拾取')
    assert.equal(picking.act,null)
    assert.equal(pickingTexts.includes('拾取'),true,'0.8 秒后普攻键改为「拾取」')
    assert.equal(pickingTexts.includes('普攻'),false)
    assert.equal(await level.evaluate(()=>Hex.SHOW_TIME),.8)
    assert.equal(await level.evaluate(()=>Hex.HOLD_TIME),1.5)
    assert.equal(await level.evaluate(()=>Hex.holdUi(.79)),0)
    assert(Math.abs(await level.evaluate(()=>Hex.holdUi(1.15))-.5)<1e-9)
    assert.equal(await level.evaluate(()=>Hex.holdUi(1.5)),1)
    assert(picking.orb.hold>.8&&picking.orb.hold<1.5)
  }finally{
    await level.evaluate(()=>{step=window.__qaHoldStep;delete window.__qaHoldStep})
  }
  await level.waitForFunction(()=>hexPaused,null,{polling:20,timeout:5000})
  await page.waitForSelector('.hex-layer')
  await page.keyboard.up('KeyJ')
  const frozen=await orbState()
  assert.equal(frozen.paused,true)
  assert.equal(frozen.active,4)
  assert.equal(frozen.act,null,'确认拾取前没有因为长按打出普攻')
  await page.waitForTimeout(900)
  const frozenAgain=await orbState()
  assert.deepEqual(frozenAgain,frozen,'海克斯弹层驻留时游戏应冻结')
  assert.equal(await page.locator('.hex-layer').count(),1,'按住普攻触发弹层后不得误选')
  assert.equal(await level.evaluate(()=>Hex.activeCount()),4)
  await discardExtra()

  // 敌人进入普攻范围时，按住普攻仍照常出拳，不会被脚边的发球禁止攻击；进度也不累计。
  await focusGame()
  await setupOrb(false)
  await level.evaluate(()=>{
    enter(0)
    const e=enemies[0]
    Object.assign(e,{x:hero.x+90,y:hero.y,floor:hero.y,spawn:0,hp:999,max:999,stun:0,prep:0,swing:0})
    enemies=[e]
  })
  const beforeFight=await orbState()
  await page.keyboard.down('KeyJ')
  await level.waitForFunction(()=>hero.act||hero.combo!==0,null,{polling:20,timeout:3000})
  const fight=await orbState()
  assert.equal(fight.act!==null||fight.combo!==beforeFight.combo,true,
    '普攻范围内有敌人时按住普攻仍照常出招')
  assert.equal(fight.orb.hold,0,'有敌人贴近时不累计拾取进度')
  assert.equal((await buttonTexts()).includes('拾取'),false,'战斗中普攻键不显示拾取')
  await page.keyboard.up('KeyJ')

  // 按住 J 穿过拾取区：离开后进度清零，重新靠近继续长按才弹出。
  await focusGame()
  await setupOrb(false)
  await page.keyboard.down('KeyJ')
  await level.waitForFunction(()=>hexOrbs[0]&&hexOrbs[0].hold>.15,null,{polling:20,timeout:3000})
  await page.keyboard.down('KeyD')
  await level.waitForFunction(()=>hexOrbs[0]&&Math.abs(hero.x-hexOrbs[0].x)>120&&hexOrbs[0].hold===0,
    null,{polling:20,timeout:3000})
  const walking=await orbState()
  assert.equal(walking.paused,false)
  assert(walking.act!==null||walking.chain>0,'走动中按住普攻照常出招，不会被发球禁止攻击')
  assert.equal(await page.locator('.hex-layer').count(),0)
  await page.keyboard.up('KeyD')
  await page.keyboard.down('KeyA')
  await level.waitForFunction(()=>hexOrbs[0]&&Math.abs(hero.x-hexOrbs[0].x)<30,null,{polling:20,timeout:3000})
  await page.keyboard.up('KeyA')
  await level.waitForFunction(()=>hexPaused,null,{polling:20,timeout:5000})
  await page.waitForSelector('.hex-layer')
  await page.keyboard.up('KeyJ')
  await discardExtra()

  // 松手后重新按住必须重新累计，不能在旧进度上瞬间弹出。
  await focusGame()
  await setupOrb(false)
  await page.keyboard.down('KeyJ')
  await level.waitForFunction(()=>hexOrbs[0]&&hexOrbs[0].hold>.2,null,{polling:20,timeout:3000})
  await page.keyboard.up('KeyJ')
  await level.waitForFunction(()=>hexOrbs[0]&&hexOrbs[0].hold===0,null,{polling:20,timeout:3000})
  assert.equal((await orbState()).paused,false)
  await level.evaluate(()=>{
    hero.x=hexOrbs[0].x-20;hero.dir=1;hero.act=null;hero.charge=0
  })
  await focusGame()
  await page.keyboard.down('KeyJ')
  await page.waitForTimeout(180)
  assert.equal((await orbState()).paused,false,'重新按住后应重新计时')
  await level.waitForFunction(()=>hexPaused,null,{polling:20,timeout:5000})
  await page.waitForSelector('.hex-layer')
  await page.keyboard.up('KeyJ')
  await discardExtra()
  await level.evaluate(()=>{enemies=[];hexOrbs=[];hexPaused=false;started=true})

  await level.evaluate(()=>send('win',0,100))
  await page.getByText(/通关成功/).waitFor()
  assert.equal(await page.locator('.hex-reward button').count(),5)
  const rewardButtons=page.locator('.hex-reward button')
  const rewardNames=await rewardButtons.evaluateAll(els=>els.slice(0,4).map(el=>el.textContent.split('｜')[0]))
  const activeNames=await page.evaluate(ids=>ids.map(id=>Adventure.hex.card(id).name),beforeBoss.active)
  assert.deepEqual(rewardNames,activeNames,'Boss 保留候选就是当前持有的 4 张')
  const discardedName=await page.evaluate(id=>Adventure.hex.card(id).name,beforeIds[1])
  assert(!rewardNames.includes(discardedName),'被第 5 张替换掉的海克斯已丢弃，不能进入保留候选')
  const keepId=beforeBoss.active[1]
  const keepLabel=await page.evaluate(id=>{
    const H=Adventure.hex,card=H.card(id)
    return card.name+'｜'+card.effect
  },keepId)
  await page.locator('.hex-reward button',{hasText:keepLabel}).click()
  await page.waitForSelector('iframe')
  level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  const settled=await level.evaluate(()=>({stage:run.stage,state:Hex.state(),active:Hex.activeCount(),kept:Hex.keptCount()}))
  assert.equal(settled.stage,'carrot-rescue')
  assert.equal(settled.active,0)
  assert.equal(settled.kept,1)
  assert.deepEqual(settled.state.kept,[keepId])
  assert.equal(settled.state.luck,1)
  assert.equal(settled.state.dice,0)

  assert.equal(await level.evaluate(()=>{const opened=Hex.open();if(opened)hexPaused=true;return opened}),true)
  await page.waitForSelector('.hex-layer')
  await page.keyboard.press('Digit1')
  await level.waitForFunction(()=>Hex.activeCount()===1)
  await page.waitForSelector('.hex-layer',{state:'detached'})
  assert.equal((await savedHex()).active.length,1)
  await level.evaluate(()=>parent.postMessage({type:'lose'},'*'))
  await page.getByText('挑战失败').waitFor()
  assert.deepEqual((await savedHex()).active,[])
  assert.deepEqual((await savedHex()).kept,[keepId])
  await page.getByRole('button',{name:'重试本关'}).click()
  await page.waitForSelector('iframe')
  level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined')
  await level.evaluate(()=>Promise.all(assets))
  const retried=await level.evaluate(()=>({stage:run.stage,state:Hex.state()}))
  assert.equal(retried.stage,'carrot-rescue')
  assert.deepEqual(retried.state.kept,[keepId])
  assert.equal(retried.state.active.length,0)
  assert.deepEqual(await level.evaluate(()=>{
    const random=Math.random
    try{
      Math.random=()=>.99
      return enemies.map(enemy=>{
        enemy.hp=0;maybeDropHex(enemy);maybeDropHex(enemy)
        return hexOrbs.length
      })
    }finally{Math.random=random}
  }),[0,0,1])

  // ---- mechanics: stacks, caps, multi-role hooks ----
  async function launchWith(hero,active,kept=[],stacks={}){
    await page.evaluate(({hero,active,kept,stacks})=>{
      const run=Adventure.begin(hero,'upside-down-street')
      run.hex={...run.hex,active,kept,stacks}
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify({...run,revision:'qa-'+Math.random()}))
    },{hero,active,kept,stacks})
    await page.reload()
    await page.waitForTimeout(80)
    if(!await page.locator('iframe').count()){
      const start=page.getByRole('button',{name:/继续/}).first()
      await start.click()
    }
    await page.waitForSelector('iframe')
    const frame=page.frames()[1]
    await frame.waitForFunction(()=>typeof assets!=='undefined')
    await frame.evaluate(()=>Promise.all(assets))
    return frame
  }

  const junman=await launchWith('lengmian-junman',['qishi','wushuang','yayin','wanyaguizong'])
  const jun=await junman.evaluate(()=>{
    reset();started=true
    const target=enemies[0];target.hp=99999
    for(let i=0;i<55;i++)Hex.hit(hero,{type:'hit',target,heavy:false,amount:10})
    const fist=Hex.stack('fist'),cap=Hex.cap('fist')
    const base=Hex.damage(hero,100,{type:'hit',target,last:false})
    const fifth=Hex.damage(hero,100,{type:'hit',target,last:true})
    for(let i=0;i<3;i++)Hex.hit(hero,{type:'upper',target})
    const marks=target.marks,tooth=Hex.damage(hero,100,{type:'upper',target})
    target.hp=500
    Hex.hit(hero,{type:'upper',target})
    const after=target.hp,marksAfter=target.marks
    target.marks=6
    const cooldown=Hex.hit(hero,{type:'upper',target}).detonate
    Hex.tick(hero,4)
    const ready=Hex.hit(hero,{type:'upper',target}).detonate
    return {fist,cap,base,fifth,marks,tooth,after,marksAfter,cooldown,ready}
  })
  assert.equal(jun.fist,50)
  assert.equal(jun.cap,50)
  assert.equal(jun.base,160)
  assert.equal(jun.fifth,172)
  assert.equal(jun.marks,6)
  assert.equal(jun.tooth,118)
  assert.equal(jun.after,416)
  assert.equal(jun.marksAfter,0)
  assert.equal(jun.cooldown,0)
  assert.equal(jun.ready,80)
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage)[0])).hex.stacks?.fist===50)

  const counterTest=await junman.evaluate(()=>{
    Hex.attach({active:['huimaqiang','cold-restarter','xuneng']})
    reset();started=true
    damage(10,1);press('attack')
    const recovery=[hero.stun,hero.knock,hero.act?.type,Hex.damage(hero,100,{type:'hit'})]
    press('back')
    const target=enemies[0]
    Object.assign(target,{x:hero.x+hero.dir*30,y:hero.y,hp:500,spawn:0})
    strike(hero.act)
    const window=hero.toothAgain
    press('back');strike(hero.act)
    const chase=hero.act
    press('back')
    const stopped=hero.act===chase&&hero.toothAgain===0
    hero.energy=0
    action('punch',8,.2,0,200,29);strike(hero.act)
    const energy=hero.energy
    field=1;action('punch',8,.2,0,200,29);strike(hero.act)
    return {recovery,window,stopped,energy,inField:hero.energy}
  })
  assert.deepEqual(counterTest,{recovery:[0,0,'hit',140],window:1.2,stopped:true,energy:15,inField:15})

  const qiaoFrame=await launchWith('qiao-bu-re',['bozhong','baihua','huazhong','jingjiwang'])
  const qiao=await qiaoFrame.evaluate(()=>{
    reset();started=true
    const p=hero,baseMax=p.maxHp
    for(let i=0;i<30;i++)Hex.kill(p,{inField:false})
    const bud=Hex.stack('bud'),maxAfter=Adventure.stats(run,0).maxHp
    p.hp=50
    const healed=Hex.heal(p,10)
    const seed=Hex.stack('seed')
    p.hp=100;p.maxHp=100;p.shield=0
    const h=Hex.hurt(p,30,{inField:false})
    return {bud,grown:maxAfter-baseMax,healed,seed,hurt:h.damage,crown:h.crown,seedAfter:Hex.stack('seed')}
  })
  assert.equal(qiao.bud,30)
  assert.equal(qiao.grown,15)
  assert.equal(qiao.healed,13)
  assert.equal(qiao.seed,5)
  assert.equal(qiao.hurt,25)
  assert.equal(qiao.crown,50)
  assert.equal(qiao.seedAfter,4)

  const xiaoFrame=await launchWith('xiao-cheng-xu',['luowen','xunhuan','xuya-long','canying'])
  const xiao=await xiaoFrame.evaluate(()=>{
    reset();started=true
    const p=hero
    p.energy=10;p.cd.step=.5
    for(let i=0;i<12;i++)Hex.hit(p,{type:'punch',target:null,inField:true,heavy:true,amount:10})
    const pressure=Hex.stack('pressure'),energy=hero.energy
    Hex.hit(p,{type:'step',target:{hp:100},inField:true,heavy:false,amount:5})
    const afterStep=hero.energy
    const boosted=Hex.damage(hero,100,{type:'hit',target:null})
    const normal=Hex.damage(hero,100,{type:'hit',target:null})
    Hex.gain('pressure',50)
    return {pressure,energy,afterStep,boosted,normal,field:Combat.ultimateDuration(p,3),
      overload:Hex.damage(p,100,{type:'hit',target:null,inField:true}),
      heavy:Hex.damage(p,100,{type:'punch',target:null,heavy:true})}
  })
  assert.equal(xiao.pressure,16)
  assert.equal(xiao.energy,74)
  assert.equal(xiao.afterStep,78)
  assert.equal(xiao.boosted,120)
  assert.equal(xiao.normal,100)
  assert.equal(xiao.field,5)
  assert.equal(xiao.overload,130)
  assert.equal(xiao.heavy,200)

  const commonFrame=await launchWith('qiao-bu-re',['diejiaolong','yuezhan','tiegu','buqu'])
  const common=await commonFrame.evaluate(()=>{
    reset();started=true
    const p=hero
    for(let i=0;i<50;i++)Hex.kill(p,{inField:false})
    const dragon=Hex.stack('dragon'),will=Hex.stack('will')
    const atk=Adventure.stats(run,0).attack
    const duration=Combat.ultimateDuration(p,3)
    p.hp=10;p.maxHp=100
    const brutal=Hex.hurt(p,50,{inField:false})
    return {dragon,will,atk,duration,brutal:brutal.damage,saved:brutal.saved}
  })
  assert.equal(common.dragon,50)
  assert.equal(common.will,30)
  assert(Math.abs(common.atk-1.6)<1e-9)
  assert.equal(common.duration,4)
  assert.equal(common.brutal,9)
  assert.equal(common.saved,true)

  // ---- hex-effect kills must still roll the dead enemy's drops ----
  const dropFrame=await launchWith('xiao-cheng-xu',['zidongquantao'])
  const hexDrops=await dropFrame.evaluate(()=>{
    reset();started=true;enter(2)
    let elite=enemies.find(e=>e.type===2)
    // Test the elite's automatic-kill drop; the expanded wave now has a closer boxer.
    // Keep the real nearest-target attack and drop path, with one eligible victim.
    enemies=[elite]
    elite.hp=5;hero.x=elite.x-100;hero.y=elite.y;hero.dir=1;hero.ground=true
    hexOrbs=[]
    for(let i=0;i<720;i++)step(1/120)
    const autoGlove={dead:elite.hp<=0,orbs:hexOrbs.length}
    Hex.attach({active:['huazhong','jingjiwang'],kept:[],pending:null,luck:0,dice:0,stacks:{seed:1}})
    reset();started=true;enter(2)
    elite=enemies.find(e=>e.type===2);elite.hp=5;hero.x=elite.x-45;hero.y=elite.y;hero.dir=1;hero.ground=true
    hexOrbs=[]
    hexDamage(elite,50,'荆棘')
    const crown={dead:elite.hp<=0,orbs:hexOrbs.length}
    Hex.attach({active:['lianshan'],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    reset();started=true;enter(2)
    elite=enemies.find(e=>e.type===2);elite.hp=5;hero.x=elite.x-200;hero.y=elite.y;hero.dir=1;hero.ground=true
    hexOrbs=[]
    Hex.hit(hero,{type:'step',target:elite,inField:false})
    for(let i=0;i<130;i++)step(1/120)
    const echo={dead:elite.hp<=0,orbs:hexOrbs.length,paused:hexPaused}
    // 体魄：上限 +25 并立刻回复 25，受伤状态下只应回复一次 25。
    Hex.attach({active:['tipo'],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    reset();started=true
    hero.hp=50;hero.maxHp=100
    applyHex({card:{id:'tipo',heal:25}})
    const heal={hp:hero.hp,max:hero.maxHp}
    // 渐入佳境：战意层数必须立刻进入下一次实际伤害，且不能重复乘算。
    Hex.attach({active:['jianru'],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    reset();started=true;enter(0)
    enemies.forEach(e=>e.spawn=0)
    const live=enemies[0];live.hp=99999;live.max=99999
    hero.x=live.x-45;hero.y=live.y;hero.dir=1;hero.ground=true
    const hits=[]
    for(let i=0;i<21;i++){
      hero.x=live.x-45
      action('hit',8,.2,0,200,50)
      const before=live.hp
      strike(hero.act)
      hits.push(before-live.hp)
    }
    return {autoGlove,crown,echo,heal,will:Hex.stack('will'),hits}
  })
  const {hits,...hexDropFacts}=hexDrops
  assert.deepEqual(hexDropFacts,{
    autoGlove:{dead:true,orbs:1},
    crown:{dead:true,orbs:1},
    echo:{dead:true,orbs:1,paused:false},
    heal:{hp:75,max:125},
    will:20
  })
  assert.equal(hits.length,21)
  assert.equal(hits[0],50)
  assert.equal(hits[2],51)
  assert.equal(hits[20],55)
  assert(hits.every((value,index)=>index===0||value>=hits[index-1]))

  // ---- heat city (next-stop): drops + hex tick still work ----
  const heat=catalog().find(l=>l.id==='next-stop')
  heat.bundle=heat.bundle.replace('// 热量城 · 夜市码头',
    'window.arenaQA=()=>({me,p,update,ready,startBoss,onBossHit,maybeDropLoot,spawn,knockOut,hit,begin(){started=true},'+
    'get between(){return between},'+
    'get boss(){return boss},get pickups(){return pickups},set pickups(v){pickups=v},get skills(){return skills},'+
    'get foes(){return foes},get hexOrbs(){return hexOrbs},get hexPaused(){return hexPaused},'+
    'get kills(){return level.kills},get hp(){return p.hp},get maxHp(){return p.maxHp},'+
    'get pLevel(){return p.level},xpTotal(){return run.xp+level.kills*10},'+
    'stack(id){return Hex.stack(id)},attach(value){Hex.attach(value)},'+
    'hitEnemy(e,a){return level.hit(a,e,false)},hurtMe(n){me.immune=0;return hurt(n,1,null)},'+
    'hexHit(ctx){return Hex.hit(p,ctx)},pickCard(event){applyHex(event)},'+
    'clearDrops(){hexOrbs=[];pickups=[]},dropOrb(x){hexOrbs.push({x,z:55,phase:0,hold:0})},'+
    'pickupOrb(){return pickupOrb()},press(id,key){press(id,key)},release(id){release(id)},resetInputs(){resetInputs()},'+
    'holdJab(on){if(on)inputs.set(\'KeyJ\',\'jab\');else inputs.delete(\'KeyJ\')},'+
    'resetRush(){between=0;film=null;stop=0}});')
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
  const heatDrops=await heatLevel.evaluate(()=>{
    const qa=window.arenaQA().begin?null:null
    const api=window.arenaQA()
    const random=Math.random
    const kinds=()=>api.pickups.filter(item=>!item.used).map(item=>item.kind).sort()
    Math.random=()=>0
    api.pickups=[]
    api.maybeDropLoot({kind:'boba',x:300,elite:false})
    api.maybeDropLoot({kind:'soda',x:320,elite:false})
    const drinks=kinds()
    api.pickups=[]
    api.maybeDropLoot({kind:'donut',x:360,elite:true})
    const elite=kinds()
    Math.random=random
    api.pickups=[]
    api.begin()
    api.update(1/120)
    const tickOk=typeof api.skills.field==='number'
    // 精英螺蛳粉必掉海克斯发球，下一帧读取发球坐标不能再抛 ReferenceError。
    api.spawn(2)
    const snail=api.foes.find(e=>e.kind==='snail')
    snail.hp=0
    api.knockOut(snail)
    const orbsAfterElite=api.hexOrbs.length
    api.update(1/120)
    return {drinks,elite,tickOk,orbsAfterElite,hexPausedAfterOrb:api.hexPaused}
  })
  assert.deepEqual(heatDrops,{drinks:['energy','energy'],elite:['dice'],tickOk:true,
    orbsAfterElite:1,hexPausedAfterOrb:false})

  // ---- heat city: hex-effect kills settle kills/XP/drops exactly once ----
  const heatReview=await heatLevel.evaluate(()=>{
    const api=window.arenaQA()
    const random=Math.random
    Math.random=()=>0
    const state=()=>({kills:api.kills,xp:api.xpTotal(),hp:api.hp,orbs:api.hexOrbs.length,
      will:api.stack('will'),seed:api.stack('seed')})

    // 单独由残影击杀的普通敌人：计入 1 次击杀、10 经验、1 次击杀叠层与掉落。
    api.attach({active:['lianshan','yuezhan'],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    api.begin();api.spawn(0);api.clearDrops()
    let e=api.foes[0];e.hp=10;e.max=10
    const echoBefore=state()
    api.hexHit({type:'step',target:e,inField:false})
    for(let i=0;i<140;i++)api.update(1/120)
    const echoAfter=state()
    const echoKill={dead:e.hp<=0,kills:echoAfter.kills-echoBefore.kills,
      xp:echoAfter.xp-echoBefore.xp,will:echoAfter.will-echoBefore.will,
      orbs:echoAfter.orbs-echoBefore.orbs}

    // 残影到期前已被普通攻击击杀：延迟残影不得再次结算击杀、经验、道具或回血。
    api.attach({active:['lianshan','yizhan','yuezhan'],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    api.begin();api.spawn(0);api.clearDrops()
    api.p.hp=50;api.p.maxHp=100
    e=api.foes[0];e.kind='pot';e.hp=5;e.max=5
    api.hexHit({type:'step',target:e,inField:false})
    const normalHit=api.hitEnemy(e,{type:'hit',damage:999,hit:new Set()})
    if(!e.hp)api.knockOut(e)
    const afterNormal=state()
    for(let i=0;i<140;i++)api.update(1/120)
    const afterStale=state()
    const stale={normalHit,dead:e.hp<=0,
      killsStable:afterStale.kills===afterNormal.kills,
      xpStable:afterStale.xp===afterNormal.xp,
      hpStable:afterStale.hp===afterNormal.hp,
      orbsStable:afterStale.orbs===afterNormal.orbs,
      willStable:afterStale.will===afterNormal.will}

    // 荆棘反伤击杀：同样只结算一次击杀/经验/掉落，花种只增 1 层。
    api.attach({active:['huazhong','jingjiwang'],kept:[],pending:null,luck:0,dice:0,stacks:{seed:2}})
    api.begin();api.spawn(0);api.clearDrops()
    api.p.hp=api.p.maxHp=100;api.p.shield=0
    e=api.foes[0];e.x=300;e.hp=5;e.max=5
    const thornBefore=state()
    api.hurtMe(5)
    const thornAfter=state()
    const thorn={dead:e.hp<=0,kills:thornAfter.kills-thornBefore.kills,
      xp:thornAfter.xp-thornBefore.xp,orbs:thornAfter.orbs-thornBefore.orbs,
      seed:thornAfter.seed}

    // 体魄：上限 +25 并立刻回复 25，受伤状态下只应回复一次 25。
    api.attach({active:['tipo'],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    api.begin()
    api.p.hp=50;api.p.maxHp=100
    api.pickCard({card:{id:'tipo',heal:25}})
    const heal={hp:api.hp,max:api.maxHp,level:api.pLevel}

    // 不屈：致命一击改为保留 1 血并弹出提示，未定义的颜色常量曾让整关报错。
    api.attach({active:['buqu'],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    api.begin();api.resetRush();api.clearDrops()
    api.p.hp=10;api.p.shield=0
    api.hurtMe(50)
    const saved={hp:api.hp}
    // 百花齐放：花苞叠满 30 层后击杀触发盛放提示。
    api.attach({active:['bozhong','baihua'],kept:[],pending:null,luck:0,dice:0,stacks:{bud:29}})
    api.begin();api.resetRush();api.spawn(0);api.clearDrops()
    api.p.hp=60
    const bloomFoe=api.foes[0];bloomFoe.hp=0;api.knockOut(bloomFoe)
    const bloom={full:api.hp===api.maxHp,bud:api.stack('bud')}

    Math.random=random
    return {echoKill,stale,thorn,heal,saved,bloom}
  })
  assert.deepEqual(heatReview.echoKill,{dead:true,kills:1,xp:10,will:1,orbs:1})
  assert.deepEqual(heatReview.stale,{normalHit:true,dead:true,killsStable:true,xpStable:true,
    hpStable:true,orbsStable:true,willStable:true})
  assert.deepEqual(heatReview.thorn,{dead:true,kills:1,xp:10,orbs:1,seed:2})
  assert.equal(heatReview.heal.hp,75)
  assert.equal(heatReview.heal.max,125+5*(heatReview.heal.level-1))
  assert.deepEqual(heatReview.saved,{hp:1})
  assert.deepEqual(heatReview.bloom,{full:true,bud:30})
  const phase=await heatLevel.evaluate(()=>{
    const api=window.arenaQA()
    api.resetRush();api.startBoss()
    api.attach({active:['maigei-uReach','maigei-uCount','maigei-uHeal']})
    api.p.hp=40
    const boss=api.boss,before=api.kills,marks=new Map()
    const stab=index=>{
      const attack={type:'thrust',damage:5,hit:new Set()}
      api.hit(boss,{type:'thrust',dir:1,base:5,index,count:3,marks,attack})
      return attack.amount
    }
    const initialHp=api.hp
    stab(1)
    const baseHeal=api.hp-initialHp
    const counts=[api.p.bondCounts['bond-maigei-thrust']]
    const second=stab(2);counts.push(api.p.bondCounts['bond-maigei-thrust'])
    boss.hp=second+8
    const hp=api.hp
    stab(3);counts.push(api.p.bondCounts['bond-maigei-thrust'])
    const transition=[boss.bar,boss.hp,api.foes.includes(boss),api.kills-before,api.hp-hp-baseHeal]
    api.resetRush();boss.hp=1;stab(1);stab(2)
    return {counts,transition,kills:api.kills-before}
  })
  assert.deepEqual(phase,{counts:[1,2,0],transition:[2,1420,true,0,3],kills:1})
  await heatPage.close()

  // 海克斯发球必须长按普攻才会被拾起并弹出三选一；长按期间不出拳，0.8 秒起显示拾取进度。
  const heatPickPage=await context.newPage()
  heatPickPage.on('pageerror',error=>errors.push(error.stack))
  await heatPickPage.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await heatPickPage.goto(pathToFileURL(heatFile).href)
  await heatPickPage.getByText('麦给',{exact:true}).click()
  await heatPickPage.frameLocator('iframe').locator('canvas').waitFor()
  const heatPickLevel=heatPickPage.frames()[1]
  await heatPickLevel.waitForFunction(()=>window.arenaQA?.().ready,null,{polling:30})
  const heatPick=await heatPickLevel.evaluate(()=>{
    const api=window.arenaQA()
    api.attach({active:[],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    api.begin();api.resetRush();api.clearDrops()
    api.me.stun=0
    api.me.x=300
    api.dropOrb(300)
    api.update(1/120)
    const advance=frames=>{for(let i=0;i<frames;i++)api.update(1/120)}
    const stand={paused:api.hexPaused,orbs:api.hexOrbs.length,meX:api.me.x}
    // 敌人贴近时，按住普攻照常出招，不会因为脚边有发球被禁止攻击。
    api.spawn(0)
    api.foes[0].x=api.me.x+90
    for(let i=1;i<api.foes.length;i++)api.foes[i].x=1600
    api.holdJab(true)
    advance(8)
    const fighting={move:api.skills.move?.type||null,hold:api.hexOrbs[0]?.hold||0}
    api.holdJab(false)
    advance(40)
    // 把敌人挪远，在战斗中验证长按拾取。
    for(const e of api.foes)e.x=1600
    api.me.x=300
    api.holdJab(true)
    advance(Math.round(.3*120))
    const holding={paused:api.hexPaused,move:api.skills.move?.type||null,meX:api.me.x,
      ui:Hex.holdUi(api.hexOrbs[0]?.hold||0)}
    advance(Math.round((Hex.SHOW_TIME+.1-.3)*120))
    const shown={paused:api.hexPaused,move:api.skills.move?.type||null,meX:api.me.x,
      ui:Hex.holdUi(api.hexOrbs[0]?.hold||0)}
    advance(Math.round((Hex.HOLD_TIME-.05-(Hex.SHOW_TIME+.1))*120))
    const almost={paused:api.hexPaused,orbs:api.hexOrbs.length}
    advance(12)
    const picked={paused:api.hexPaused,orbs:api.hexOrbs.length}
    api.holdJab(false)
    return {stand,fighting,holding,shown,almost,picked}
  })
  assert.deepEqual(heatPick.stand,{paused:false,orbs:1,meX:300})
  assert.deepEqual(heatPick.fighting,{move:'jab',hold:0},
    '热量城普攻范围内有敌人时按住普攻照常出招')
  assert.deepEqual(heatPick.holding,{paused:false,move:null,meX:300,ui:0},
    '热量城长按普攻拾取时不出拳，0.8 秒前没有进度条')
  assert.equal(heatPick.shown.paused,false)
  assert.equal(heatPick.shown.move,null)
  assert.equal(heatPick.shown.meX,300)
  assert(heatPick.shown.ui>0&&heatPick.shown.ui<1,'0.8 秒后普攻键进度条开始推进')
  assert.deepEqual(heatPick.almost,{paused:false,orbs:1})
  assert.deepEqual(heatPick.picked,{paused:true,orbs:0})
  await heatPickPage.waitForSelector('.hex-layer:not(.skill-layer)',{timeout:4000})
  await heatPickPage.close()

  // 热量城：普攻范围与状态边界必须走真实技能参数，暂停/松手要在事件当帧清空进度。
  const heatRulePage=await context.newPage()
  heatRulePage.on('pageerror',error=>errors.push(error.stack))
  await heatRulePage.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await heatRulePage.goto(pathToFileURL(heatFile).href)
  await heatRulePage.getByText('麦给',{exact:true}).click()
  await heatRulePage.frameLocator('iframe').locator('canvas').waitFor()
  const heatRuleLevel=heatRulePage.frames()[1]
  await heatRuleLevel.waitForFunction(()=>window.arenaQA?.().ready,null,{polling:30})
  const heatRules=await heatRuleLevel.evaluate(()=>{
    const api=window.arenaQA()
    const advance=frames=>{for(let i=0;i<frames;i++)api.update(1/120)}
    const clear=()=>{
      api.resetRush();api.resetInputs();api.clearDrops()
      api.me.x=300;api.me.z=0;api.me.vz=0;api.me.dx=0;api.me.stun=0
      api.me.jumps=0;api.me.immune=999;api.me.dir=1
      api.skills.interrupt();api.skills.running=false
      for(const e of api.foes){e.x=1600;e.z=0}
    }
    api.attach({active:[],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    api.begin();api.resetRush();api.clearDrops();api.spawn(0)
    const foe=api.foes[0]
    clear()
    api.dropOrb(300)
    foe.x=300+165
    const baseAdvance=api.pickupOrb()===null
    foe.x=300+168
    const baseMiss=api.pickupOrb()===api.hexOrbs[0]
    foe.x=300+140
    const baseHit=api.pickupOrb()===null
    api.press('KeyJ','jab')
    const baseAttack=api.skills.move?.type||null
    api.release('KeyJ')
    api.skills.interrupt()
    foe.x=300+100;foe.z=200
    const highMiss=api.pickupOrb()===api.hexOrbs[0]
    foe.z=0
    const highHit=api.pickupOrb()===null
    clear()
    const jabOnce=()=>{
      api.press('KeyJ','jab');api.release('KeyJ')
      for(let i=0;i<80&&api.skills.move;i++)api.update(1/120)
    }
    jabOnce();jabOnce()
    api.me.x=300
    api.attach({active:['maigei-jReach'],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    api.dropOrb(300)
    foe.x=300+225;foe.z=0
    const jInfo=api.skills.normalInfo()
    const jHit=api.pickupOrb()===null
    foe.x=300+240
    const jMiss=api.pickupOrb()===api.hexOrbs[0]
    clear()
    api.attach({active:[],kept:[],pending:null,luck:0,dice:0,stacks:{}})
    api.dropOrb(300)
    api.press('KeyJ','jab')
    advance(36)
    const holding=api.hexOrbs[0].hold
    api.press('Space','jump')
    const jumpBlocked=api.pickupOrb()===null
    api.release('Space')
    api.update(1/120)
    const jumpHold=api.hexOrbs[0].hold
    clear();api.dropOrb(300)
    api.press('KeyJ','jab')
    advance(24)
    const beforeRelease=api.hexOrbs[0].hold
    api.release('KeyJ')
    const releaseNow=api.hexOrbs[0].hold
    api.press('KeyJ','jab')
    api.update(1/120)
    const reheld=api.hexOrbs[0].hold
    clear();api.dropOrb(300)
    api.press('KeyJ','jab')
    advance(168)
    const beforePause=api.hexOrbs[0].hold
    api.press('KeyP','pause')
    const pauseNow=api.hexOrbs[0].hold
    api.press('KeyP','pause')
    api.press('KeyJ','jab')
    api.update(1/120)
    const resumed=api.hexOrbs[0].hold
    clear();api.dropOrb(300)
    api.me.stun=.3
    const stunned=api.pickupOrb()===null
    clear();api.dropOrb(300)
    api.skills.press('step')
    const dash={type:api.skills.move?.type||null,blocked:api.pickupOrb()===null}
    api.skills.interrupt()
    api.skills.press('kick')
    const charging={charge:!!api.skills.charge,blocked:api.pickupOrb()===null}
    api.skills.interrupt()
    clear();api.dropOrb(300)
    api.press('KeyJ','jab')
    advance(12)
    api.resetInputs()
    const cleared=api.hexOrbs[0].hold
    api.resetRush()
    return {baseAdvance,baseMiss,baseHit,baseAttack,highMiss,highHit,jReach:jInfo.reach,jAdvance:jInfo.advance,
      jLast:jInfo.last,jHit,jMiss,
      holding,jumpBlocked,jumpHold,beforeRelease,releaseNow,reheld,beforePause,pauseNow,resumed,stunned,dash,charging,cleared}
  })
  assert.deepEqual({
    baseAdvance:heatRules.baseAdvance,baseMiss:heatRules.baseMiss,baseHit:heatRules.baseHit,baseAttack:heatRules.baseAttack,
    highMiss:heatRules.highMiss,highHit:heatRules.highHit,jReach:heatRules.jReach,jLast:heatRules.jLast,
    jHit:heatRules.jHit,jMiss:heatRules.jMiss,jumpBlocked:heatRules.jumpBlocked,jumpHold:heatRules.jumpHold,
    releaseNow:heatRules.releaseNow,pauseNow:heatRules.pauseNow,stunned:heatRules.stunned,
    dash:heatRules.dash,charging:heatRules.charging,cleared:heatRules.cleared
  },{
    baseAdvance:true,baseMiss:true,baseHit:true,baseAttack:'jab',highMiss:true,highHit:true,
    jReach:195,jLast:true,jHit:true,jMiss:true,
    jumpBlocked:true,jumpHold:0,releaseNow:0,pauseNow:0,
    stunned:true,dash:{type:'flash',blocked:true},charging:{charge:true,blocked:true},cleared:0
  })
  assert(Math.abs(heatRules.jAdvance-145*.35*.77)<1e-9,JSON.stringify(heatRules))
  assert(heatRules.holding>.25&&heatRules.holding<.4,JSON.stringify(heatRules))
  assert(heatRules.beforeRelease>.15&&heatRules.beforeRelease<.25,JSON.stringify(heatRules))
  assert(Math.abs(heatRules.beforePause-1.4)<.03,JSON.stringify(heatRules))
  assert(heatRules.reheld>0&&heatRules.reheld<.05,JSON.stringify(heatRules))
  assert(heatRules.resumed>0&&heatRules.resumed<.05,JSON.stringify(heatRules))
  const intermission=await heatRuleLevel.evaluate(()=>{
    const api=window.arenaQA()
    api.resetRush();api.resetInputs();api.clearDrops();api.spawn(0);api.begin()
    api.foes.length=0
    Object.assign(api.me,{x:300,z:0,vz:0,dx:0,stun:0})
    api.update(1/120);api.dropOrb(390)
    api.press('KeyD','right')
    for(let i=0;i<30;i++)api.update(1/120)
    api.release('KeyD')
    for(let i=0;i<200&&api.between>.15;i++)api.update(1/120)
    const inReach=!!api.pickupOrb(),before=api.hexOrbs.length,wasPaused=api.hexPaused
    api.press('KeyJ','jab')
    const immediate={paused:api.hexPaused,orbs:api.hexOrbs.length}
    api.release('KeyJ');api.press('KeyJ','jab')
    for(let i=0;i<182;i++)api.update(1/120)
    return {inReach,before,wasPaused,immediate,paused:api.hexPaused,orbs:api.hexOrbs.length,safe:api.between>0}
  })
  assert.deepEqual(intermission,{inReach:true,before:1,wasPaused:false,immediate:{paused:true,orbs:0},paused:true,orbs:0,safe:true})
  await heatRulePage.close()
  console.log('热量城实际普攻范围、上下层判定、跳跃/受击/冲刺/蓄力及松手暂停即时清零通过')

  const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const phone=await mobile.newPage()
  phone.on('pageerror',error=>errors.push(error.stack))
  await phone.goto(url)
  await phone.locator('button').first().tap()
  await phone.waitForSelector('iframe')
  let phoneLevel=phone.frames()[1]
  await phoneLevel.waitForFunction(()=>typeof assets!=='undefined')
  await phoneLevel.evaluate(()=>Promise.all(assets))
  await phoneLevel.waitForFunction(()=>playable,null,{timeout:4000})
  await phoneLevel.evaluate(()=>{
    boss=null;enter(0);shots=[];fruit=[];hexOrbs=[];hexPaused=false;started=true
    // Keep a remote live enemy: this contract tests combat-time long hold,
    // not the new quick-pickup action in a cleared district.
    enemies=[enemies[0]];Object.assign(enemies[0],{hp:999,x:1000,spawn:0,stun:999,prep:0,delay:999,push:0})
    hero.x=300;hero.y=roads[0][2];hero.vy=0;hero.ground=true;hero.inv=999
    hero.act=null;hero.charge=0;hero.stun=0
    hexOrbs=[{x:hero.x,y:hero.y-66,vy:0,floor:hero.y-66,phase:0,hold:0}]
    frame()
  })
  const attackPoint=await phoneLevel.evaluate(()=>{
    const b=buttons.find(b=>b.key==='attack'),r=canvas.getBoundingClientRect()
    const rotated=r.height>r.width,lx=b.x+b.w/2,ly=b.y+b.h/2
    const u=rotated?1-ly/720:lx/1280,v=rotated?lx/1280:ly/720
    return {x:r.left+u*r.width,y:r.top+v*r.height}
  })
  const cdp=await mobile.newCDPSession(phone)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',
    touchPoints:[{x:attackPoint.x,y:attackPoint.y,id:1,radiusX:5,radiusY:5,force:1}]})
  await phoneLevel.waitForFunction(()=>hexPaused,null,{polling:20,timeout:4000})
  await phone.waitForSelector('.hex-layer')
  // 手指仍按在普攻键上时弹层不能被这一按误选。
  await phone.waitForTimeout(650)
  assert.equal(await phone.locator('.hex-layer').count(),1)
  assert.equal(await phoneLevel.evaluate(()=>Hex.activeCount()),0)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await phone.waitForTimeout(250)
  assert.equal(await phone.locator('.hex-layer').count(),1)
  assert.equal(await phoneLevel.evaluate(()=>Hex.activeCount()),0)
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
  // 竖屏设备上关卡画布旋转 90°，宿主弹层必须跟着转回横屏方向，否则会以竖屏排版盖在横屏画面上。
  const portraitLayer=await phone.evaluate(()=>{
    const layer=document.querySelector('.hex-layer')
    const matrix=new DOMMatrixReadOnly(getComputedStyle(layer).transform)
    const box=layer.getBoundingClientRect()
    const cards=[...layer.querySelectorAll('.hex-choice')]
    return {a:matrix.a,b:matrix.b,c:matrix.c,d:matrix.d,
      box:{x:box.x,y:box.y,width:box.width,height:box.height},
      columns:cards.length===3&&new Set(cards.map(card=>card.offsetTop)).size===1&&
        cards.every((card,index)=>index===0||card.offsetLeft>cards[index-1].offsetLeft)}
  })
  assert(Math.abs(portraitLayer.a)<1e-5&&Math.abs(portraitLayer.b-1)<1e-5&&Math.abs(portraitLayer.c+1)<1e-5&&Math.abs(portraitLayer.d)<1e-5)
  assert(portraitLayer.box.x>=-1&&portraitLayer.box.y>=-1&&portraitLayer.box.x+portraitLayer.box.width<=391&&portraitLayer.box.y+portraitLayer.box.height<=845)
  assert.equal(portraitLayer.columns,true)
  await phone.locator('.hex-choice').first().dispatchEvent('click')
  await phoneLevel.waitForFunction(()=>Hex.activeCount()===1)
  await phone.setViewportSize({width:844,height:390})
  await phoneLevel.evaluate(()=>{if(Hex.open())hexPaused=true})
  await phone.waitForSelector('.hex-layer')
  const landscapeBox=await phone.locator('.hex-choice').first().boundingBox()
  assert(landscapeBox.x>=0&&landscapeBox.y>=0&&landscapeBox.x+landscapeBox.width<=844)
  assert.equal(await phone.evaluate(()=>getComputedStyle(document.querySelector('.hex-layer')).transform),'none')
  const landscapeView=await phone.evaluate(()=>{
    const panel=document.querySelector('.hex-panel')
    return {width:panel.offsetWidth,height:panel.offsetHeight,viewport:innerWidth,room:innerHeight}
  })
  assert(landscapeView.width<=680&&landscapeView.width<landscapeView.viewport-100,'横屏弹层应是小卡片')
  assert(landscapeView.height>0&&landscapeView.height<landscapeView.room-40,'横屏弹层应给游戏留出画面')
  await phone.locator('.hex-choice').last().dispatchEvent('click')
  await phoneLevel.waitForFunction(()=>Hex.activeCount()===2)
  await phone.waitForSelector('.hex-layer',{state:'detached'})
  for(let count=3;count<=4;count++){
    await phoneLevel.evaluate(()=>{if(Hex.open())hexPaused=true})
    await phone.waitForSelector('.hex-layer')
    await phone.locator('.hex-choice').first().dispatchEvent('click')
    await phoneLevel.waitForFunction(c=>Hex.activeCount()===c,count)
    await phone.waitForSelector('.hex-layer',{state:'detached'})
  }
  await phone.setViewportSize({width:390,height:844})
  await phoneLevel.evaluate(()=>{if(Hex.open())hexPaused=true})
  await phone.waitForSelector('.hex-layer')
  await phone.locator('.hex-choice').first().dispatchEvent('click')
  await phone.waitForSelector('.hex-swap')
  await phone.waitForTimeout(720)
  const swapBoxes=await phone.locator('.hex-swap .hex-choice').evaluateAll(els=>els.map(e=>{
    const r=e.getBoundingClientRect()
    return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth
  }))
  assert.equal(swapBoxes.length,4)
  assert(swapBoxes.every(Boolean))
  await phone.locator('.hex-swap .hex-choice').first().dispatchEvent('click')
  await phoneLevel.waitForFunction(()=>Hex.activeCount()===4&&!hexPaused)
  await phone.waitForSelector('.hex-layer',{state:'detached'})

  // 通关后的保留海克斯界面同样跟随横屏画布旋转，按钮可点并进入下一关。
  await phoneLevel.evaluate(()=>send('win',0,100))
  await phone.getByText(/通关成功/).waitFor()
  await phone.waitForSelector('.hex-reward')
  const keepPortrait=await phone.evaluate(()=>{
    const main=document.querySelector('main')
    const matrix=new DOMMatrixReadOnly(getComputedStyle(main).transform)
    const box=main.getBoundingClientRect()
    return {a:matrix.a,b:matrix.b,c:matrix.c,d:matrix.d,
      box:{x:box.x,y:box.y,width:box.width,height:box.height},
      scrollable:getComputedStyle(main).overflowY==='auto'}
  })
  assert(Math.abs(keepPortrait.a)<1e-5&&Math.abs(keepPortrait.b-1)<1e-5&&Math.abs(keepPortrait.c+1)<1e-5&&Math.abs(keepPortrait.d)<1e-5)
  assert(keepPortrait.box.x>=-1&&keepPortrait.box.y>=-1&&keepPortrait.box.x+keepPortrait.box.width<=391&&keepPortrait.box.y+keepPortrait.box.height<=845)
  assert.equal(keepPortrait.scrollable,true)
  await phone.locator('.hex-reward button').first().tap()
  await phone.waitForSelector('iframe')
  phoneLevel=phone.frames()[1]
  await phoneLevel.waitForFunction(()=>typeof assets!=='undefined')
  await phoneLevel.evaluate(()=>Promise.all(assets))
  assert.equal(await phoneLevel.evaluate(()=>run.stage),'carrot-rescue')
  assert.equal(await phone.evaluate(()=>document.querySelector('main').classList.contains('follow-canvas')),false)
  await mobile.close()

  assert.deepEqual(errors,[])
  console.log('Hex pools, stacks, replace on fifth, boss keep, resume and touch OK')
}finally{
  await browser.close()
}
