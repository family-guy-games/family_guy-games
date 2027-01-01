import {offlineFile,screenshotDir,webDir} from '../platform/output.mjs'
import {pathToFileURL} from 'node:url'
import {createServer} from 'node:http'
import {chromium} from 'playwright-core'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {pack,launcher,catalog,miniCatalog,entryId} from '../platform/levels.mjs'

const template=pack('qa-sample','platform/template')
const online=readFileSync(webDir+'/index.html','utf8')
const offline=readFileSync(offlineFile,'utf8')
const entry={id:entryId,title:'鸡汁斗界',maxKills:21,file:readdirSync(webDir).find(f=>f.startsWith('level-'+entryId+'.'))}
assert(entry.file&&online.includes(entry.file))
const levels=catalog()
// Published order is intentional; draft levels must stay out of the main run.
assert.deepEqual([entryId,...levels.filter(l=>l.published).map(l=>l.id)],
  ['upside-down-street','carrot-rescue','next-stop','gold-coast','mushroom-street'])
assert.equal(online,launcher([entry,...levels.filter(l=>l.published)],false))
for(const item of levels){
  assert.equal(online.includes(item.file),item.published)
  assert.equal(offline.includes(item.bundle),item.published)
  if(item.published)assert.equal(readFileSync(webDir+'/'+item.file,'utf8'),item.bundle)
}
const minis=miniCatalog()
assert.equal(online,launcher([entry,...levels.filter(l=>l.published)],false,false,false,minis))
const roll=minis.find(m=>m.id==='roll-blocks')
assert(roll?.published)
const testMinis=[roll]
for(const item of minis){
  assert.match(item.file,/^mini-[a-z][a-z0-9-]{0,39}\.[0-9a-f]{10}\.js$/)
  assert(item.bundle.startsWith('window.registerMiniGame('))
  assert.equal(online.includes(item.file),item.published)
  assert.equal(offline.includes(item.bundle),item.published)
  if(item.published)assert.equal(readFileSync(webDir+'/'+item.file,'utf8'),item.bundle)
}

const server=createServer((req,res)=>{
  const name=req.url.split('?')[0].slice('/toy/sub/'.length)
  const mime=name.endsWith('.js')?'text/javascript':name.endsWith('.webp')?'image/webp':'text/html'
  res.setHeader('Content-Type',mime)
  if(name==='test.html')return res.end(launcher([entry,template],false,false,false,testMinis))
  if(name==='boss.html')return res.end(launcher([{...template,maxKills:1}],true))
  if(name==='debug.html')return res.end(launcher([template],true,true,false,testMinis))
  if(name===roll.file)return res.end(roll.bundle)
  if(name==='single.html')return res.end(launcher([template],true,true,true))
  if(name===template.file)return res.end(template.bundle)
  if(readdirSync(webDir).includes(name))return res.end(readFileSync(webDir+'/'+name))
  res.writeHead(404).end()
})
const browser=await chromium.launch({channel:'chrome'})
try{
  const context=await browser.newContext({hasTouch:true,viewport:{width:844,height:390}})
  context.setDefaultTimeout(10000)
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const base='http://127.0.0.1:'+server.address().port+'/toy/sub/'
  const child=()=>page.frames()[1]
  const scene=page.frameLocator('iframe')
  async function ready(){
    await scene.locator('canvas').waitFor()
    await child().evaluate(()=>Promise.all(assets))
    await page.locator('.loading').waitFor({state:'detached',timeout:8000})
    await child().waitForFunction(()=>{try{return playable}catch{return true}},null,{polling:50,timeout:4000})
  }
  // Exercise the custom defeat screens with actual release assets, not the template.
  for(const [heroId,stage,offlineMode,width,height] of [
    ['lengmian-junman',entryId,false,1060,660],
    ['qiao-bu-re','carrot-rescue',true,390,844],
    ['maigei',entryId,true,844,390],
    ['xiao-cheng-xu','carrot-rescue',true,390,844]
  ]){
    const touch=offlineMode
    const game=await browser.newPage({hasTouch:touch,viewport:{width,height}})
    game.setDefaultTimeout(8000)
    game.on('pageerror',e=>errors.push(e.message))
    await game.goto(offlineMode?pathToFileURL(offlineFile).href:base+'index.html')
    const name=await game.evaluate(([id,stage])=>{
      const state=Adventure.begin(id,stage)
      if(stage==='carrot-rescue')state.completed=['upside-down-street']
      if(id==='maigei')state.revivesLeft=1
      if(id==='lengmian-junman'||id==='xiao-cheng-xu'){
        state.hp=5
        state.hex.active=['fruit']
      }
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(state))
      return Adventure.roster[id].name
    },[heroId,stage])
    await game.reload()
    await game.getByRole('button',{name:/继续 ·/}).click()
    await game.locator('iframe').waitFor()
    const scene=game.frames()[1]
    await scene.waitForFunction(()=>typeof damage==='function')
    await game.locator('.loading').waitFor({state:'detached'})
    await scene.evaluate(async()=>{
      await Promise.all(assets)
      started=true
      if(run.hero==='maigei'){
        kills=4
        startBoss()
        boss.rage=true;boss.phase='rest';boss.hp=123
      }else if(run.hero==='xiao-cheng-xu'){
        kills=6;startRabbit()
        boss.hp=234;boss.x=hero.x+120
      }else if(run.hero==='qiao-bu-re'){
        enter(2)
        hero.hp=40
        feed.full=1;feed.time=0;carrots=0
        tickFeed(0)
      }else{
        enter(1)
        enemies.shift()
        hero.x=enemies[0].x-45;hero.y=530
      }
      if(run.hero!=='xiao-cheng-xu')kills=4;hero.energy=55
      if(run.hero==='maigei')damage(999,1)
    })
    // Low-HP fixtures let an enemy or the rabbit boss land the lethal hit.
    await scene.waitForFunction(()=>mode==='lost',null,{timeout:15000})
    const point=await scene.evaluate(()=>{
      frame()
      const {x,y,w,h}=buttons.find(b=>b.key==='mini')
      const r=canvas.getBoundingClientRect(),u=(x+w/2)/1280,v=(y+h/2)/720
      return r.height>r.width?[r.left+(1-v)*r.width,r.top+u*r.height]:[r.left+u*r.width,r.top+v*r.height]
    })
    const progress=()=>scene.evaluate(()=>[stage,hero.x,kills,hero.energy,enemies.length,boss?.hp,boss?.rage])
    const atDeath=await progress()
    if(touch)await game.touchscreen.tap(...point)
    else await game.keyboard.press('g')
    await game.frameLocator('iframe:visible').locator('#start').waitFor()
    const miniFrame=()=>game.frames().find(f=>f!==game.mainFrame()&&f!==scene)
    if(heroId==='maigei'){
      await miniFrame().locator('#exit').tap()
      await game.getByText('玩小游戏变强').tap()
      await game.frameLocator('iframe:visible').locator('#start').waitFor()
      assert.deepEqual(await progress(),atDeath)
    }
    const mini=miniFrame()
    await mini.waitForFunction(()=>document.getElementById('scenery').naturalWidth>0)
    assert.equal(await mini.locator('#player').textContent(),name)
    assert(await mini.evaluate(stage=>document.body.classList.contains(stage==='carrot-rescue'?'farm':'street'),stage))
    const sticker='data:image/webp;base64,'+readFileSync('characters/'+heroId+'/sticker.webp').toString('base64')
    await mini.evaluate(image=>{
      const orig=CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
        if(this.canvas.id==='board'&&img.src===image)window.paintedHero=true
        return orig.call(this,img,...args)
      }
      miniGame.debug.setSeed(303)
    },sticker)
    await mini.locator('#start').click()
    await mini.waitForFunction(()=>window.paintedHero)
    await game.screenshot({path:screenshotDir+'/roll-'+heroId+'.png'})
    const life=heroId==='xiao-cheng-xu'
    const feeding=heroId==='qiao-bu-re'
    if(life||heroId==='lengmian-junman'){
      for(let layer=1;layer<=3;layer++){
        await mini.waitForFunction(n=>miniGame.debug.snapshot().layer===n,layer)
        const path=await mini.evaluate(()=>RollBlocks.solvePath(miniGame.debug.snapshot().level))
        for(const [i,dir] of path.entries()){
          if(touch)await mini.locator('#dir-'+dir).tap()
          else await game.keyboard.press('Arrow'+dir[0].toUpperCase()+dir.slice(1))
          if(i+1<path.length)await mini.waitForFunction(n=>miniGame.debug.snapshot().moves===n,i+1)
        }
      }
    }else await mini.evaluate(()=>miniGame.win())
    await game.getByText('小游戏通关 · 选择一项强化').waitFor()
    assert.match(await game.locator('main').innerText(),feeding?/生命 40\//:/生命 0\//)
    const choice=game.getByRole('button',{name:life?/体魄/:/强攻/})
    if(touch)await choice.tap()
    else await choice.click()
    await scene.waitForFunction(()=>mode==='play')
    const hp=life?125:100
    const left=heroId==='maigei'?0:4
    const boons=[life?'life':'power']
    assert.deepEqual(await scene.evaluate(()=>[run.hero,run.stage,run.boons,hero.hp,hero.maxHp,run.revivesLeft]),
      [heroId,stage,boons,hp+5,hp+5,left])
    if(heroId==='maigei'){
      // This death happened in the rooster arena. Revive restarts the whole duel
      // instead of leaving the boss at its residual second-phase HP.
      const restarted=await scene.evaluate(()=>({stage,kills,foes:enemies.length,hp:boss?.hp,
        max:boss?.max,rage:boss?.rage,phase:boss?.phase,finale:boss?.finale,death:boss?.death,
        heroHp:hero.hp,heroMax:hero.maxHp}))
      assert.deepEqual([restarted.stage,restarted.kills,restarted.foes,restarted.hp,restarted.max,restarted.rage],
        [3,4,0,440,440,false])
      assert(restarted.phase!=='fallen'&&!restarted.finale&&!restarted.death)
      assert.equal(restarted.heroHp,restarted.heroMax)
    }else if(life){
      // Rabbit encounters now restart from P1 after the real revive mini-game:
      // six already-cleared farm enemies and owned cards remain; transient objects and old bar do not.
      const restarted=await scene.evaluate(()=>({stage,kills,energy:hero.energy,enemy:enemies.length,
        hp:boss.hp,max:boss.max,rage:boss.rage,phase:boss.phase,bugs:bugs.length,shots:shots.length,
        fruit:fruit.length,feed,cratesUp,active:run.hex.active}))
      assert.equal(restarted.stage,2);assert.equal(restarted.kills,6);assert.equal(restarted.energy,0)
      assert.equal(restarted.enemy,0);assert.equal(restarted.hp,560);assert.equal(restarted.max,560)
      assert.equal(restarted.rage,false);assert.equal(restarted.phase,'intro')
      assert.equal(restarted.bugs,0);assert.equal(restarted.shots,0);assert.equal(restarted.fruit,0)
      assert.equal(restarted.feed,null);assert.equal(restarted.cratesUp,false);assert.deepEqual(restarted.active,['fruit'])
    }else assert.deepEqual(await progress(),atDeath)
    assert(await scene.evaluate(life=>hero.level===2&&hero.attack===(life?1.04:1.19)&&hero.inv>0,life))
    if(heroId==='qiao-bu-re')assert(await scene.evaluate(()=>feed.phase==='play'&&feed.full===1&&feed.time>0&&carrots===feed.bank))
    const saved=await game.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
    assert.deepEqual([saved.hero,saved.stage,saved.boons,saved.hp,saved.revivesLeft],[heroId,stage,boons,hp,left])
    if(!left){
      await scene.evaluate(()=>{hero.inv=0;damage(999,1);frame()})
      assert(await scene.evaluate(()=>mode==='lost'&&!buttons.some(b=>b.key==='mini')))
      await game.keyboard.press('g')
      assert.equal(await scene.evaluate(()=>resumeLevel),null)
    }
    assert.equal(await game.getByText('玩小游戏变强').count(),0)
    if(life||heroId==='lengmian-junman'){
      assert.deepEqual(await scene.evaluate(()=>run.hex.active),['fruit'])
      await scene.evaluate(()=>{hero.inv=0;damage(999,1);frame()})
      await scene.waitForFunction(()=>mode==='lost'&&buttons.some(b=>b.key==='mini'))
      await game.reload()
      await game.getByText(/继续 ·/).waitFor()
      const loaded=await game.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
      assert.deepEqual([loaded.hp,loaded.boons,loaded.revivesLeft],[hp,boons,4])
    }
    await game.close()
  }
  // Heat City must resume the same arena for all five rewards.
  {
    const game=await browser.newPage()
    game.setDefaultTimeout(10000)
    await game.goto(base+'index.html')
    await game.evaluate(()=>{
      const state=Adventure.begin('lengmian-junman','next-stop')
      state.completed=['upside-down-street','carrot-rescue']
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(state))
    })
    await game.reload()
    await game.getByText('继续 · 热量城').click()
    const canvas=game.frameLocator('iframe').locator('canvas[aria-label^="热量城"]')
    await canvas.waitFor()
    await game.locator('.loading').waitFor({state:'detached'})
    const old=game.frames()[1]
    await game.keyboard.press('d')
    await old.evaluate(()=>{level.player.energy=37})
    for(let left=5;left>=0;left--){
      await old.evaluate(()=>{level.player.hp=0})
      await game.getByText('挑战失败').waitFor()
      if(!left)break
      await game.getByText('玩小游戏变强').click()
      await game.frameLocator('iframe:visible').locator('#start').waitFor()
      const mini=game.frames().find(f=>f!==old&&f!==game.mainFrame())
      await mini.evaluate(()=>miniGame.win())
      await game.getByRole('button',{name:/体魄/}).click()
      await old.waitForFunction(n=>run.revivesLeft===n,left-1)
      const hp=100+25*(6-left)
      assert.deepEqual(await old.evaluate(()=>[level.player.hp,level.player.maxHp,level.player.energy,run.boons.length]),
        [hp,hp,37,6-left])
    }
    assert.equal(await game.getByText('玩小游戏变强').count(),0)
    await game.getByText('本轮复活次数已用完').waitFor()
    await game.reload()
    await game.getByText('本轮复活次数已用完').waitFor()
    await game.getByText('新冒险',{exact:true}).click()
    await game.getByText('重新选人').click()
    await game.getByText('冷面俊男',{exact:true}).click()
    await game.locator('iframe').waitFor()
    await game.frames()[1].waitForFunction(()=>run.revivesLeft===5&&run.boons.length===0)
    await game.close()
  }
  // Simulate a previous offline installation and verify migration is one-way.
  const url=pathToFileURL(offlineFile).href
  await page.goto(url+'?practice=1')
  // 历史文件名固定，用它验证旧安装仍能迁移到当前离线版。
  const legacyKey='junman.v1:'+pathToFileURL('倒悬街区-离线试玩.html').pathname
  await page.evaluate(key=>{
    const legacy=Adventure.begin('qiao-bu-re','upside-down-street')
    delete legacy.completed
    localStorage.setItem(key,JSON.stringify(legacy))
  },legacyKey)
  await page.goto(url)
  await page.getByText(/翘不惹 · Lv/).waitFor()
  await page.getByRole('button',{name:'继续 · 鸡汁斗界',exact:true}).waitFor()
  const migrated=await page.evaluate(legacyKey=>({
    current:JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)),
    legacy:JSON.parse(localStorage.getItem(legacyKey))
  }),legacyKey)
  assert.equal(migrated.current.stage,entryId,'更名后旧档仍定位原关卡 ID')
  assert.deepEqual(migrated.current.completed,[],'无完成记录的旧档仍从首关继续')
  for(const [key,value] of Object.entries(migrated.legacy)){
    assert.deepEqual(migrated.current[key],value,'迁移保留旧档字段 '+key)
  }
  assert.equal(Object.hasOwn(migrated.legacy,'completed'),false,'迁移不回写历史存档')
  await page.evaluate(key=>{
    localStorage.setItem(key,JSON.stringify(Adventure.begin('xiao-cheng-xu','upside-down-street')))
  },legacyKey)
  await page.reload()
  await page.getByText(/翘不惹 · Lv/).waitFor()
  await page.goto(base+'index.html')
  // Disabled native buttons must reject pointer / touch and be skipped by Tab.
  async function publicSelection(){
    assert.deepEqual(await page.locator('.card:not(:disabled) strong').allTextContents(),['冷面俊男','麦给'])
    assert.deepEqual(await page.locator('.card:disabled strong').allTextContents(),['翘不惹','萧承煦'])
    assert.deepEqual(await page.locator('.card:disabled .coming-soon').allTextContents(),['待发布','待发布'])
    const before=await page.evaluate(()=>localStorage.getItem('junman.v1:'+location.pathname))
    for(const card of await page.locator('.card:disabled').all()){
      const box=await card.boundingBox()
      assert(box)
      await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
      await card.evaluate(b=>b.click())
    }
    assert.equal(await page.locator('iframe').count(),0)
    assert.equal(await page.evaluate(()=>localStorage.getItem('junman.v1:'+location.pathname)),before)
    await page.locator('.card:not(:disabled)').first().focus()
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(()=>document.activeElement.querySelector('strong')?.textContent),'麦给')
    await page.keyboard.press('Shift+Tab')
    assert.equal(await page.evaluate(()=>document.activeElement.querySelector('strong')?.textContent),'冷面俊男')
  }
  await publicSelection()
  await page.screenshot({path:screenshotDir+'/selection.png'})
  await page.evaluate(()=>{
    window.__steps=[]
    addEventListener('message',event=>{if(event.data?.type==='progress')window.__steps.push(event.data.value)})
  })
  await page.keyboard.press('Enter')
  await page.locator('.loading [role=progressbar]').waitFor()
  await ready()
  await page.locator('.loading').waitFor({state:'detached'})
  const steps=await page.evaluate(()=>window.__steps)
  assert(steps.length>=3&&steps.at(-1)===1&&steps.every((value,index)=>index===0||value>=steps[index-1]),'关卡加载进度')
  await page.keyboard.press('Escape')
  assert.equal(await child().evaluate(()=>mode),'pause')
  await page.keyboard.press('Enter')
  assert.equal(await child().evaluate(()=>mode),'play')
  await page.setViewportSize({width:390,height:844})
  await page.goto(base+'single.html')
  await publicSelection()
  await page.goto(base+'test.html')
  await publicSelection()
  // A formerly selectable character's saved adventure remains valid and playable.
  await page.evaluate(()=>localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(Adventure.begin('xiao-cheng-xu','upside-down-street'))))
  await page.reload()
  await page.getByText(/萧承煦 · Lv.1/).waitFor()
  await page.evaluate(()=>localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(Adventure.begin('qiao-bu-re','upside-down-street'))))
  await page.reload()
  await page.getByText('继续 · 鸡汁斗界').tap()
  await ready()
  await page.screenshot({path:screenshotDir+'/selected.png'})
  await page.touchscreen.tap(360,736)
  assert.equal(await child().evaluate(()=>mode),'pause')
  await page.touchscreen.tap(43,422)
  await page.getByText('继续 · 鸡汁斗界').tap()
  await ready()
  // Finish the second bar, then attempt a duplicate settlement from the old frame.
  await child().evaluate(()=>{
    hero.hp=50
    for(let i=0;i<4;i++)defeated()
  })
  // Main grants level-up training automatically; wait for its state sync.
  await child().waitForFunction(()=>!Training.paused())
  assert.equal(await page.locator('.skill-choice').count(),0,'automatic training has no choice modal')
  await child().evaluate(()=>{
    startBoss();started=true;boss.phase='rest';boss.rage=true;boss.hp=1
    hero.x=boss.x-85;attack();strike(hero.act)
    // Play out the burrow and escape. Invulnerability keeps the final peck from changing the reported HP.
    hero.inv=99
    for(let i=0;i<1200&&mode==='play';i++)step(1/120)
    if(mode!=='won'||kills!==5)throw Error('natural boss settlement must precede the duplicate report')
    send('win',13,100)
  })
  await page.getByText(/通关成功/).waitFor()
  await page.reload()
  await page.getByText('继续冒险',{exact:true}).tap()
  await scene.getByText(/矿虫/).waitFor()
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)).completed),
    [entryId],'更名后通关和领奖仍只记录原关卡一次')
  const snapshot=()=>child().evaluate(()=>[run.hero,run.xp,run.boons,level.player.hp,level.player.energy])
  const expected=['qiao-bu-re',50,[],100,0]
  assert.deepEqual(await snapshot(),expected)
  await child().evaluate(()=>{level.lose();level.win()})
  await page.getByText('重试本关').tap()
  await scene.getByText(/矿虫/).waitFor()
  assert.deepEqual(await snapshot(),expected)
  await page.reload()
  await page.getByText('继续 · 回声矿井').tap()
  await scene.getByText(/矿虫/).waitFor()
  assert.deepEqual(await snapshot(),expected)
  await child().evaluate(()=>{for(let i=0;i<45;i++)document.querySelector('button').click()})
  await page.getByText('继续冒险',{exact:true}).tap()
  await page.getByText('冒险完成').waitFor()
  await page.goto(base+'debug.html')
  assert.equal(await page.locator('.card:disabled').count(),0)
  assert.equal(await page.locator('.card:not(:disabled)').count(),4)
  await page.locator('select').last().selectOption({label:'100'})
  await page.getByText('萧承煦',{exact:true}).tap()
  await scene.getByText(/矿虫/).waitFor()
  await page.locator('.loading').waitFor({state:'detached',timeout:8000})
  await scene.getByText('K 力场').tap()
  assert.equal(await child().evaluate(()=>level.player.energy),0)
  await child().evaluate(()=>{for(let i=0;i<4;i++)document.querySelector('button').click()})
  await scene.getByText('U 冲拳').tap()
  assert.equal(await child().evaluate(()=>level.player.energy),15)
  await page.reload()
  await page.locator('select').last().selectOption({label:'100'})
  await page.getByText('麦给',{exact:true}).tap()
  await page.locator('.loading').waitFor({state:'detached',timeout:8000})
  await scene.getByText('K 侬撒宁啊！').tap()
  await scene.getByText(/攻防 .*5 回合/).waitFor()
  await child().evaluate(()=>{level.player.hp=50})
  await scene.getByText('U 连刺').tap()
  assert.equal(await child().evaluate(()=>level.player.hp),58)
  // Each contact rounds separately. Three 9s and a 16 leave 42.
  await scene.getByText(/铁甲虫 · 生命 42/).waitFor()
  assert.equal(await child().evaluate(()=>level.player.energy),0)
  await scene.getByText('I 拔刀斩').tap()
  await scene.getByText(/矿虫 · 生命 65/).waitFor()
  // Start fresh so the finisher cannot also trigger a fourth-kill level-up.
  await page.reload()
  await page.getByText('麦给',{exact:true}).tap()
  await scene.getByText('U 连刺').waitFor()
  const probe=await child().evaluate(()=>{
    const p=level.player
    const attack=Adventure.stats({...run,xp:200,boons:['power','focus']}).attack
    const rounded=[Combat.damage(13.49,1),Combat.damage(10,attack),Combat.damage(13.51,1),
      Combat.damage(10,1.2+.15),Combat.damage(25,1.08,.5),Combat.damage(25,1.08,.2),
      Combat.damage(13.4999999,1),Combat.damage(145*1.2,1.58)]
    function stab(hp,targets,cards=[]){
      Object.assign(p,{hp,energy:0,attack:1,cd:{punch:0,kick:0,step:0}})
      const foes=targets.map(hp=>({hp,x:380,z:0,h:120}))
      const trace=[]
      const noOp=()=>{}
      const skills=level.skills.realtime({
        level,me:{x:300,z:0,dir:1,stun:0,immune:0,jumps:0},floor:0,width:1280,
        foes,alive:()=>foes,axis:()=>0,held:()=>false,lift:noOp,has:id=>cards.includes(id),
        colors:{},events:{sound:noOp,pop:noOp,effect:noOp,burst:noOp,ripple:noOp,quake:noOp},
        hit(e,a){
          if(skills.connect(a,e))trace.push(p.hp)
          if(skills.connect(a,e))throw Error('duplicate contact')
        }
      })
      skills.press('punch')
      const cd=p.cd.punch
      for(let i=0;i<75;i++)skills.tick(.01)
      return [p.hp,trace,foes.map(e=>e.hp),cd]
    }
    return {rounded,once:stab(50,[7]),low:stab(1,[100]),multi:stab(50,[100,100]),miss:stab(50,[]),
      dead:stab(50,[0]),capped:stab(99,[100]),full:stab(100,[100]),
      fifth:stab(50,[100],['uCount']),finisher:stab(50,[33],['uHeal'])}
  })
  assert.deepEqual(probe.rounded,[13,14,14,14,14,22,13,275])
  assert.deepEqual(probe.once,[52,[52],[0],2.8])
  assert.deepEqual(probe.low,[9,[3,5,7,9],[67],2.8])
  assert.deepEqual(probe.multi,[58,[52,52,54,54,56,56,58,58],[67,67],2.8])
  assert.deepEqual(probe.miss,[50,[],[],2.8])
  assert.deepEqual(probe.dead,[50,[],[0],2.8])
  assert.equal(probe.capped[0],100)
  assert.equal(probe.full[0],100)
  assert.deepEqual(probe.fifth,[60,[52,54,56,58,60],[61],2.8])
  assert.equal(probe.finisher[0],63)
  console.log('Damage rounding, turn and real-time thrust healing OK')
  await page.goto(base+'test.html')
  await page.getByText('冒险完成').waitFor()
  // Reordering paid stages must not revive them. A genuinely new ID is playable.
  const progress=await page.evaluate(()=>{
    const list=['a','b','c'].map(id=>({id}))
    const reordered=[list[0],list[2],list[1]]
    const clear=run=>Adventure.clear(run,{kills:1,hp:run.hp},1)
    let state=Adventure.begin('qiao-bu-re','a')
    for(const item of list)state=Adventure.choose(clear(state),'power',list)
    const restored=Adventure.resume(JSON.parse(JSON.stringify(state)),reordered)
    const inserted=[list[0],{id:'d'},list[2],list[1]]
    const next=Adventure.resume(restored,inserted)
    const end=Adventure.choose(clear(next),'life',inserted)
    const legacy={...state}
    delete legacy.completed
    const migrated=Adventure.resume(legacy,[...reordered,{id:'e'}])
    return [restored.done,restored.completed,restored.xp,restored.boons.length,
      next.stage,end.done,end.completed,end.xp,end.boons.length,migrated.stage]
  })
  assert.deepEqual(progress,[true,['a','b','c'],30,3,'d',true,['a','b','c','d'],40,4,'e'])

  // Mini-game: fail -> play -> pick an upgrade -> retry the boss, with persistence and both layouts.
  {
    const miniCtx=await browser.newContext({hasTouch:true,viewport:{width:390,height:844}})
    miniCtx.setDefaultTimeout(15000)
    const mp=await miniCtx.newPage()
    const miniErrors=[]
    mp.on('pageerror',e=>miniErrors.push(e.message))
    const saveKey='junman.v1:/toy/sub/test.html'
    const status=()=>mp.evaluate(key=>{
      const s=JSON.parse(localStorage.getItem(key))
      return {hp:s.hp,revivesLeft:s.revivesLeft,boons:s.boons,pending:s.pending,done:s.done,completed:s.completed,stage:s.stage}
    },saveKey)
    const topFrame=()=>mp.frames().find(f=>f!==mp.mainFrame())
    async function enterMini(){
      await mp.locator('iframe').waitFor()
      const f=topFrame()
      await f.waitForSelector('#start')
      return f
    }
    const noScroll=f=>f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)

    await mp.goto(base+'test.html')
    await mp.evaluate(key=>localStorage.setItem(key,JSON.stringify(Adventure.begin('qiao-bu-re','qa-sample'))),saveKey)
    await mp.reload()
    await mp.getByText('继续 · 回声矿井').tap()
    await mp.frameLocator('iframe').getByText(/矿虫/).waitFor()
    const initial=await status()
    await topFrame().evaluate(()=>level.lose())
    await mp.getByText('挑战失败').waitFor()
    assert.deepEqual(await mp.locator('main button').allTextContents(),['重试本关','玩小游戏变强','返回菜单'])
    assert.equal(await mp.evaluate(()=>document.activeElement.textContent),'重试本关')
    // Portrait 390x844: start and exit using touch without scrolling.
    await mp.getByText('玩小游戏变强').tap()
    let miniFrame=await enterMini()
    await miniFrame.locator('#start').tap()
    await miniFrame.waitForSelector('#board')
    assert(await noScroll(miniFrame))
    await miniFrame.locator('#exit').tap()
    await mp.getByText('挑战失败').waitFor()
    assert.equal(await mp.getByText('玩小游戏变强').count(),1)
    // Mini lose keeps the chance too.
    await mp.getByText('玩小游戏变强').tap()
    miniFrame=await enterMini()
    await miniFrame.evaluate(()=>window.miniGame.lose())
    await mp.getByText('挑战失败').waitFor()
    assert.equal(await mp.getByText('玩小游戏变强').count(),1)
    // Mini win uses the shared upgrade picker, grants without touching settlement fields.
    await mp.getByText('玩小游戏变强').tap()
    miniFrame=await enterMini()
    await miniFrame.evaluate(()=>window.miniGame.win())
    await mp.getByText('小游戏通关 · 选择一项强化').waitFor()
    assert.deepEqual(await mp.locator('main section button').allTextContents(),
      ['强攻 · 伤害 +15%','体魄 · 生命上限 +25','专注 · 主动技能冷却缩短'])
    assert((await mp.evaluate(()=>document.activeElement.textContent)).startsWith('强攻'))
    assert.deepEqual(await status(),initial)
    await mp.getByText(/强攻/).tap()
    // Choosing a boon immediately restarts the same level with it applied.
    await mp.frameLocator('iframe').getByText(/矿虫/).waitFor()
    assert.deepEqual(await status(),{...initial,hp:100,revivesLeft:4,boons:['power']})
    assert(Math.abs(await topFrame().evaluate(()=>level.player.attack)-1.15)<1e-9)
    // Failing again still allows a revival while charges remain.
    await topFrame().evaluate(()=>level.lose())
    await mp.getByText('挑战失败').waitFor()
    await mp.getByText('玩小游戏变强').waitFor()
    // Both the reward and the remaining count survive a reload.
    await mp.reload()
    await mp.getByText('继续 · 回声矿井').waitFor()
    assert.deepEqual((await status()).boons,['power'])
    assert.equal(await mp.getByText(/强攻/).count(),1)
    // Landscape 844x390 touch still fits, then exits to the failure screen.
    await mp.setViewportSize({width:844,height:390})
    await mp.getByText('继续 · 回声矿井').tap()
    await mp.frameLocator('iframe').getByText(/矿虫/).waitFor()
    await topFrame().evaluate(()=>level.lose())
    await mp.getByText('玩小游戏变强').tap()
    miniFrame=await enterMini()
    await miniFrame.locator('#start').tap()
    await miniFrame.waitForSelector('#board')
    assert(await noScroll(miniFrame))
    await miniFrame.locator('#exit').tap()
    await mp.getByText('挑战失败').waitFor()
    await mp.getByText('玩小游戏变强').waitFor()
    // Practice mode never offers the entrance.
    const pp=await miniCtx.newPage()
    await pp.goto(base+'test.html?practice=1')
    await pp.locator('iframe').waitFor()
    const pf=pp.frames().find(f=>f!==pp.mainFrame())
    await pf.waitForFunction(()=>typeof send==='function')
    await pf.evaluate(()=>send('lose'))
    await pp.getByText('挑战失败').waitFor()
    assert.equal(await pp.getByText('玩小游戏变强').count(),0)
    await pp.close()
    // Adventure.grant is additive and leaves pending/done/completed/stage untouched.
    const grant=await mp.evaluate(()=>{
      const list=[{id:'a'}]
      const begin=()=>Adventure.begin('qiao-bu-re','a')
      const seed={...begin(),pending:true}
      const power=Adventure.grant(seed,'power')
      const life=Adventure.grant({...begin(),hp:90},'life')
      const doneRun={...begin(),done:true,completed:['a']}
      const focus=Adventure.grant(doneRun,'focus')
      return {
        unknown:Adventure.grant(seed,'nope'),
        seed:[seed.boons.length,seed.pending],
        power:[power.boons,power.hp,power.pending,power.done,power.completed,power.stage,Adventure.valid(power,list)],
        life:[life.boons,life.hp,Adventure.stats(life).maxHp,Adventure.valid(life,list)],
        focus:[focus.boons,focus.hp,focus.pending,focus.done,focus.completed,focus.stage,Adventure.valid(focus,list)],
        doneRun:doneRun.boons.length
      }
    })
    assert.equal(grant.unknown,null)
    assert.deepEqual(grant.seed,[0,true])
    assert.deepEqual(grant.power,[['power'],100,true,false,[],'a',true])
    assert.deepEqual(grant.life,[['life'],125,125,true])
    assert.deepEqual(grant.focus,[['focus'],100,false,true,['a'],'a',true])
    assert.equal(grant.doneRun,0)
    const limits=await mp.evaluate(()=>{
      const list=[{id:'a'},{id:'b'}]
      const legacy=Adventure.begin('qiao-bu-re','a')
      delete legacy.revivesLeft
      let state=Adventure.resume(legacy,list)
      const initial=state.revivesLeft
      state=Adventure.grant(state,'power')
      state=Adventure.keepHex(Adventure.clear(state,{kills:0,hp:70},0),null,list)
      const next=[state.stage,state.revivesLeft]
      for(let i=0;i<4;i++)state=Adventure.grant(state,'life')
      const loaded=Adventure.resume(JSON.parse(JSON.stringify(state)),list)
      return [initial,next,loaded.revivesLeft,Adventure.grant(loaded,'power'),loaded.boons.length,
        [-1,1.5,6,null].every(revivesLeft=>!Adventure.valid({...loaded,revivesLeft},list))]
    })
    assert.deepEqual(limits,[5,['b',4],0,null,5,true])
    assert.deepEqual(miniErrors,[])
    await miniCtx.close()
  }
  {
    // Debug preview plays the mini game but never writes localStorage.
    const debugCtx=await browser.newContext({hasTouch:true,viewport:{width:844,height:390}})
    debugCtx.setDefaultTimeout(15000)
    const dp=await debugCtx.newPage()
    const debugErrors=[]
    dp.on('pageerror',e=>debugErrors.push(e.message))
    await dp.goto(base+'debug.html')
    await dp.getByText('翘不惹',{exact:true}).click()
    await dp.frameLocator('iframe').getByText(/矿虫/).waitFor()
    await dp.frames()[1].evaluate(()=>level.lose())
    await dp.getByText('玩小游戏变强').click()
    await dp.locator('iframe').waitFor()
    const df=dp.frames().find(f=>f!==dp.mainFrame())
    await df.waitForSelector('#start')
    await df.evaluate(()=>window.miniGame.win())
    await dp.getByText(/强攻/).click()
    await dp.frameLocator('iframe').getByText(/矿虫/).waitFor()
    assert.deepEqual(await dp.frames()[1].evaluate(()=>level.run.boons),['power'])
    assert.equal(await dp.evaluate(()=>localStorage.length),0)
    assert.equal(await dp.getByText('玩小游戏变强').count(),0)
    assert.deepEqual(debugErrors,[])
    await debugCtx.close()
  }

  // Exercise the public API, not the first level's custom boss implementation.
  await page.goto(base+'boss.html')
  await page.evaluate(()=>localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(Adventure.begin('qiao-bu-re','qa-sample'))))
  await page.reload()
  await page.getByText('继续 · 回声矿井').click()
  await scene.getByText(/矿虫/).waitFor()
  const bars=await child().evaluate(()=>{
    const boss=level.boss(10,20)
    const swing=level.attack(99)
    level.player.hp=60
    const hit=a=>[level.hit(a,boss),boss.bar,boss.hp,level.kills,level.player.hp,level.player.energy]
    return [hit(swing),hit(swing),hit(level.attack(22)),hit(level.attack(22))]
  })
  assert.deepEqual(bars,[[true,2,20,0,60,10],[false,2,20,0,60,10],
    [true,2,0,1,64,20],[false,2,0,1,64,20]])
  await child().evaluate(()=>level.win())
  await page.getByText(/通关成功/).waitFor()
  // Leave this page on its reward screen while a second tab replaces the run.
  const other=await context.newPage()
  await other.goto(base+'boss.html')
  await other.getByText('继续冒险',{exact:true}).click()
  await other.getByText('新冒险',{exact:true}).click()
  await other.getByText('重新选人').click()
  await other.getByText('麦给',{exact:true}).click()
  await other.frameLocator('iframe').getByText(/矿虫/).waitFor()
  await page.getByText('继续冒险',{exact:true}).click()
  await page.getByText('其他页面已更新存档').waitFor()
  await page.getByRole('button',{name:'重新加载'}).click()
  await page.getByText(/麦给 · Lv.1 · 生命 100\/100 · 经验 0/).waitFor()
  await other.close()
  assert.deepEqual(errors,[])
  console.log('Toy subpath, character lock, growth, checkpoint, retry and preview OK')
}finally{server.close();await browser.close()}
