import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {offlineFile} from '../../platform/output.mjs'

// Use the packed level, real Hex rewards and real shared skill adapter. Only
// animation scheduling and the task's fixed 18-damage fixture are controlled.
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const name of ['冷面俊男','麦给']){
    const page=await browser.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
    await page.goto(pathToFileURL(offlineFile).href)
    await page.evaluate(()=>localStorage.clear())
    await page.reload()
    await page.getByText(name,{exact:true}).click()
    await page.waitForSelector('iframe')
    const scene=page.frames()[1]
    await scene.waitForFunction(()=>typeof assets!=='undefined',null,{polling:30})
    await scene.evaluate(()=>Promise.all(assets))
    await page.locator('.loading').waitFor({state:'detached'})
    const result=await scene.evaluate(()=>{
      const check=(ok,why)=>{if(!ok)throw Error(why)}
      const originalDamage=damage,originalSend=send
      const messages=[]
      send=(...args)=>messages.push(args)
      let rewards=0
      const originalKill=Hex.kill
      Hex.kill=(...args)=>{rewards++;return originalKill(...args)}
      const advance=n=>{for(let i=0;i<n;i++)step(1/120)}
      const until=phase=>{
        for(let i=0;i<1600&&boss.phase!==phase&&mode==='play';i++)step(1/120)
        check(boss.phase===phase,'reach '+phase+', got '+boss.phase+' / '+mode)
      }
      function setup({hp=12,shield=0,rage=true,hit=18,cards=['common-kill-shield']}={}){
        damage=hit===null?originalDamage:(d,...args)=>originalDamage(hit,...args)
        Hex.attach({...Hex.begin(),active:cards},run.hero)
        reset();checkpoint=2;reset(true);started=true
        Object.assign(boss,{phase:'rest',rage,rate:rage?1.4:1,speed:rage?1.35:1,defense:0,hp:1})
        Object.assign(hero,{x:boss.x-100,dir:1,hp,shield,inv:0})
        messages.length=0;rewards=0
      }
      function emptyBar(){
        action('hit',8,.2,0,122,25)
        strike(hero.act);strike(hero.act)
        hero.act=null;freeze=0
      }
      function pending(label){
        check(kills===2&&rewards===0&&!messages.length,label+': no kill, reward or win')
      }
      function restartState(){
        check(hero.hp===hero.maxHp&&hero.x===cam+200&&hero.y===arenaY,'revive resets hero')
        check(boss.hp===roosterBars[0]&&boss.phase==='intro'&&!boss.rage&&!boss.finale&&!boss.death,
          'revive resets both bars and death state')
        check(!boss.killReward&&!boss.killSettled&&boss.t===0&&boss.dig===1&&!boss.regen,
          'revive discards pending rewards and timers')
        check(kills===2&&rewards===0,'previous ordinary kills retained without boss reward')
      }
      try{
        setup({rage:false,hp:100,hit:null,cards:[]})
        boss.hp=boss.observedHp=boss.max;boss.phase='stalk'
        // Real shared melee connections must contribute once to the counter,
        // including the sword adapter which resolves HP inside connect().
        for(let i=0;i<16&&!boss.windPending;i++){
          hero.x=boss.x-80;hero.dir=1
          if(sword()){
            blade.press('jab');check(!!blade.move,'sword starts real jab')
            const a=sideAction(blade.move);strike(a);strike(a);blade.interrupt()
          }else{action('hit',8,.2,0,122,22);strike(hero.act);strike(hero.act)}
        }
        check(boss.windPending&&boss.damageLog.reduce((n,h)=>n+h.amount,0)===boss.max-boss.hp,'real damage counted once toward wind')
        hero.act=null;freeze=0;hero.inv=0;const beforeWind=hero.x
        advance(120)
        check(hero.hp===100&&hero.x<beforeWind-150&&boss.windCooldown>5,'shared hero is pushed without losing HP')
        reset(true)
        check(!boss.windPending&&!boss.gust&&!boss.damageLog.length,'wind cannot leak into rematch')
        for(const hit of [null,18]){
          setup({hit});emptyBar()
          emptyBar() // A new attack during the counter is also ignored.
          pending('empty final bar')
          check(!hero.shield,'no premature shield')
          until('lock');activate('pause');const t=boss.t;advance(240)
          check(boss.t===t,'pause freezes final counter');pending('paused')
          activate('accept');advance(720)
          check(mode==='lost'&&hero.hp===0&&boss.hp===1&&boss.phase==='fallen','final peck must kill 12 HP')
          pending('lethal finale')
          revive();restartState();advance(120);pending('revive has no late reward')
        }
        setup({rage:false});emptyBar();until('tunnel')
        check(boss.rage&&boss.hp===roosterBars[1],'first bar refills')
        pending('first bar');check(!hero.shield,'first bar gives no shield')

        setup({hit:null,cards:[]});kills=checkpoint=3;emptyBar()
        check(kills===3&&hero.hp===12&&hero.maxHp===100,'no premature fourth-kill level-up heal')
        advance(720)
        check(mode==='lost'&&kills===3&&hero.hp===0&&hero.maxHp===100,'level-up cannot rescue an unearned kill')

        for(const scenario of [{hp:30},{hp:12,shield:8},{hp:12,shield:25},{hp:12,dodge:true}]){
          setup(scenario);emptyBar();until('lock');pending('before final peck')
          if(scenario.dodge)hero.x=cam+60
          until('escape');pending('counter completed, escape pending')
          const after=hero.hp
          check(after>0,'survives with existing defense or dodge')
          if(scenario.shield===8)check(after===2,'existing shield absorbs 8 of 18')
          if(scenario.shield===25)check(after===12,'fully absorbed peck preserves HP')
          advance(720)
          check(mode==='won'&&kills===3&&rewards===1&&messages.length===1,'survival settles once')
          check(hero.shield===(scenario.shield===25?15:8),'one shield reward after counter')
          advance(720);tickBoss(10)
          check(kills===3&&rewards===1&&messages.length===1,'duplicate updates never settle twice')
        }

        // A legal poison tick on the last escape frame must win over settlement.
        setup({hp:30});emptyBar();until('escape')
        Object.assign(hero,{hp:1,inv:0,poison:1,poisonTick:0,poisonLeft:1,poisonTotal:70})
        boss.t=dig.escape-1/240;step(1/120)
        check(mode==='lost'&&hero.hp===0,'same-frame poison death remains a loss')
        pending('same-frame death')

        setup();emptyBar();until('lock');reset(true);started=true;restartState()
        advance(120);pending('manual rematch has no late reward')
        Object.assign(boss,{phase:'rest',rage:true,rate:1.4,defense:0,hp:1})
        Object.assign(hero,{x:boss.x-100,dir:1,hp:30,inv:0})
        emptyBar();advance(720)
        check(mode==='won'&&kills===3&&rewards===1,'fresh successful attempt settles only its own kill')

        if(sword()){
          // Third jab has 1 legal on-hit heal and 3 additional on-kill healing.
          function thirdJab(rage){
            setup({rage,hp:11,cards:['maigei-jKill']})
            for(let i=0;i<2;i++){
              boss.hp=1000;hero.x=boss.x-70
              blade.press('jab');strike(sideAction(blade.move));blade.tick(.25)
            }
            hero.hp=11;hero.x=boss.x-70;boss.hp=1
            blade.press('jab');strike(sideAction(blade.move));freeze=0
            check(hero.hp===12,'only legal jab on-hit heal before counter')
            return boss.killReward
          }
          thirdJab(false);check(!boss.killReward,'first bar does not queue a kill bonus')
          const stale=thirdJab(true)
          check(typeof stale==='function','final bar queues skill kill benefit')
          advance(720);check(mode==='lost','jab kill bonus cannot save a lethal counter');pending('sword loss')
          revive();restartState();hero.hp=50;stale()
          check(hero.hp===50&&rewards===0,'old callback cannot affect revived attempt')
          thirdJab(true);until('lock');hero.x=cam+60;until('escape')
          check(hero.hp===12,'jab kill heal still pending during escape')
          advance(720)
          check(hero.hp===15&&rewards===1&&kills===3,'deferred jab heal paid once on confirmed kill')
        }
        return {hero:run.hero,passed:true}
      }finally{damage=originalDamage;send=originalSend;Hex.kill=originalKill}
    })
    assert.deepEqual(errors,[])
    console.log('Final counter settlement:',result)
    // Exercise the real host -> mini-game -> grant -> revive message path too.
    // The mini's documented win hook skips puzzle solving, not the host grant.
    await scene.evaluate(()=>{
      Hex.attach({...Hex.begin(),active:['common-kill-shield']},run.hero)
      reset();checkpoint=2;reset(true);started=true
      Object.assign(boss,{phase:'rest',rage:true,rate:1.4,defense:0,hp:1})
      Object.assign(hero,{x:boss.x-100,dir:1,hp:12,inv:0})
      action('hit',8,.2,0,122,25);strike(hero.act)
      for(let i=0;i<720;i++)step(1/120)
      if(mode!=='lost'||kills!==2)throw Error('real mini entry requires an uncredited boss loss')
      activate('mini')
    })
    // Multiple published minis show a picker; a single mini opens immediately.
    const picker=page.getByRole('button',{name:'翻滚方阵',exact:true})
    await page.waitForFunction(()=>document.querySelectorAll('iframe').length>1||document.body.textContent.includes('选择小游戏'),null,{polling:30})
    if(await picker.count())await picker.click()
    const mini=await (await page.locator('iframe[title="翻滚方阵"]').elementHandle()).contentFrame()
    assert(mini,'mini iframe is mounted beside the retained battle')
    await mini.waitForFunction(()=>!!window.miniGame,null,{polling:30})
    await mini.evaluate(()=>window.miniGame.win())
    await page.getByRole('button',{name:'体魄 · 生命上限 +25'}).click()
    await scene.waitForFunction(()=>mode==='play'&&boss.phase==='intro',null,{polling:30})
    assert.deepEqual(await scene.evaluate(()=>({hp:hero.hp,max:hero.maxHp,kills,bossHp:boss.hp,
      initial:roosterBars[0],rage:boss.rage,pending:!!boss.killReward,settled:boss.killSettled,
      revives:run.revivesLeft})),{hp:125,max:125,kills:2,bossHp:440,initial:440,
      rage:false,pending:false,settled:false,revives:4})
    console.log('Final counter mini-game revive:',name,'OK')
    assert.deepEqual(errors,[])
    await page.close()
  }
  // Real packed-game same-frame poison settlement, with a loaded orb whose hold
  // is about to finish. Keep the genuine host dice and Hex-open event paths.
  for(const name of ['冷面俊男','麦给'])for(const kind of ['berry','stink'])for(const lethal of [true,false]){
    const page=await browser.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
    await page.goto(pathToFileURL(offlineFile).href)
    await page.getByText(name,{exact:true}).click()
    await page.waitForSelector('iframe')
    const scene=page.frames()[1]
    await scene.waitForFunction(()=>typeof assets!=='undefined',null,{polling:30})
    await scene.evaluate(()=>Promise.all(assets))
    await page.locator('.loading').waitFor({state:'detached'})
    const result=await scene.evaluate(({kind,lethal})=>{
      reset();started=true;enemies=[];shots=[];cleared=false;freeze=0
      const p=hero
      Object.assign(p,{hp:lethal?1:50,inv:0,x:210,y:554,vy:0,ground:true})
      fruit=['heal','dice','energy','speed'].map(kind=>({x:p.x,y:p.y-49,kind}))
      hexOrbs=[{x:p.x,y:p.y-43,floor:p.y-43,vy:0,phase:0,hold:Hex.HOLD_TIME-1/240}]
      if(kind==='berry')Object.assign(p,{poison:1,poisonTick:0,poisonLeft:1,poisonTotal:70})
      else{stinkEggHit();p.eggPoisonTick=0}
      held.add('attack')
      if(pickupOrb()!==hexOrbs[0])throw Error('fixture orb is not actually pickable')
      step(1/120)
      return {mode,hp:p.hp,used:fruit.filter(x=>x.used).map(x=>x.kind),energy:p.energy,haste:p.haste,
        hexPaused,orbs:hexOrbs.length,held:hexOrbs[0]?.hold,initialDice:run.hex.dice}
    },{kind,lethal})
    const dice=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)).hex.dice)
    if(lethal){
      assert.equal(result.mode,'lost');assert.equal(result.hp,0)
      assert.deepEqual(result.used,[]);assert.equal(result.energy,0);assert.equal(result.haste,0)
      assert.equal(result.hexPaused,false);assert.equal(result.orbs,1)
      assert(result.held>1.49&&result.held<1.5)
      await page.waitForTimeout(120)
      assert.equal(await dice(),0,'lost frame must not give a persistent dice')
    }else{
      assert.equal(result.mode,'play');assert(result.hp>50&&result.hp<=75)
      assert.deepEqual(result.used,['heal','dice','energy','speed'])
      assert.equal(result.energy,20);assert.equal(result.haste,6)
      assert.equal(result.hexPaused,true);assert.equal(result.orbs,0)
      // requestAnimationFrame is frozen in this fixture, so use time-based
      // observation instead of the default RAF polling on the host.
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)).hex.dice===1,
        null,{polling:30})
      await page.waitForFunction(()=>!!JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)).hex.pending,
        null,{polling:30})
      assert.equal(await dice(),1)
    }
    assert.deepEqual(errors,[])
    console.log('Poison settlement:',name,kind,lethal?'lethal':'survives',result)
    await page.close()
  }
}finally{await browser.close()}
