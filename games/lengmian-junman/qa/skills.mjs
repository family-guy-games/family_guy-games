// Exercise the actual packed scenes. Only the test page exposes the heat scene's closure.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {catalog,wrap,launcher} from '../platform/levels.mjs'
import {screenshotDir} from '../platform/output.mjs'
import {buildEntry} from '../levels/upside-down-street/build.mjs'

const {meta,offline}=buildEntry()
const levels=catalog()
const heat=levels.find(l=>l.id==='next-stop')
if(heat)heat.bundle=heat.bundle.replace('// 热量城 · 夜市码头',
  'window.arenaQA=()=>({skills,deck,me,p,foes,update,render,hurt,ready,spawn,startBoss});')
const scenes=[wrap(meta,offline),levels.find(l=>l.id==='carrot-rescue')]
scenes[1].bundle=scenes[1].bundle.replace('let blade,bladeView,deck','window.getDeck=()=>deck;let blade,bladeView,deck')
if(heat)scenes.push(heat)
// Test-only closure hook: carrot is wrapped inside the shared level frame.
function captureHud(){
  const saved={level:hero.level,hp:hero.hp,maxHp:hero.maxHp}
  const original=text,calls=[]
  Object.assign(hero,{level:7,hp:90,maxHp:150})
  text=(...args)=>{
    const [value,x,y,size,fill,stroke,limit,align]=args
    if([fighter.name,'Lv.7','90 / 150'].includes(value))
      calls.push({value,x,y,limit,align})
    return original(...args)
  }
  try{status()}finally{text=original;Object.assign(hero,saved)}
  return calls
}
for(const scene of scenes.slice(0,2)){
  const anchor='function status(){'
  assert(scene.bundle.includes(anchor),'HUD function not found: '+scene.id)
  const hook=JSON.stringify('window.hudQA=('+captureHud.toString()+');').slice(1,-1)
  scene.bundle=scene.bundle.replace(anchor,()=>hook+anchor)
}
function deviceScene(scene,touch){
  // srcdoc can run before Chrome installs touch emulation. Declare the device
  // before input captures it, as qa/check.mjs does; taps still use real events.
  const anchor='const touch=phonePad||navigator.maxTouchPoints>0'
  assert(scene.bundle.includes(anchor),'device fixture anchor: '+scene.id)
  return {...scene,bundle:scene.bundle.replaceAll(anchor,
    "Object.defineProperty(navigator,'maxTouchPoints',{value:"+(touch?1:0)+",configurable:true});"+anchor)}
}
mkdirSync(screenshotDir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const level of scenes){
    const file=screenshotDir+'/skills-'+level.id+'.html'
    for(const [width,height] of [[1280,720],[844,390],[390,844]]){
      const touch=width!==1280
      writeFileSync(file,launcher([deviceScene(level,touch)],true,true))
      const page=await browser.newPage({viewport:{width,height},hasTouch:touch})
      const errors=[]
      page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
      page.setDefaultTimeout(20000)
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
      await page.goto(pathToFileURL(file).href)
      await page.getByText('麦给',{exact:true}).click()
      await page.frameLocator('iframe').locator('canvas').waitFor()
      const frame=page.frames()[1]
      if(level===heat)await frame.waitForFunction(()=>window.arenaQA?.().ready,null,{polling:30})
      else await frame.evaluate(()=>Promise.all(assets))
      await page.locator('.loading').waitFor({state:'detached',timeout:8000})
      await frame.waitForFunction(()=>{try{return playable}catch{return true}},null,{polling:30,timeout:6000})
      assert.equal(await frame.evaluate(()=>navigator.maxTouchPoints),touch?1:0)
      await frame.evaluate(()=>{
        const city=window.arenaQA?.()
        const s=city?.skills||blade,player=city?.p||hero,body=city?.me||hero
        const target=(city?.foes||enemies)[0]
        if('spawn' in target)target.spawn=0
        // Keep one high-HP sparring partner within reach. Do not replace collision or hit logic.
        if(city)city.foes.splice(1)
        else enemies.splice(1)
        target.hp=target.max=2000
        player.hp=75
        const draw=city?.render||frame
        window.test={
          s,deck:city?.deck||window.getDeck?.()||deck,player,body,target,draw,
          position(){
            target.x=body.x+80
            target.dir=-1;body.dir=1
            target.delay=target.cd=90
            if(city){target.state='dizzy';target.left=target.duration=.9;target.dx=0}
          },
          hurt(){body.immune=body.inv=0;return city?city.hurt(10,-1,target):damage(10,-1,false,target)},
          advance(n){
            for(let i=0;i<n;i++){
              if(city)city.update(1/120)
              else step(1/120)
              if(i%6===0)draw()
            }
            draw()
          }
        }
        test.position()
        draw()
      })
      const advance=n=>frame.evaluate(n=>test.advance(n),n)
      const pad={h:[972,627],f:[972,627],k:[866,627],u:[975,518],i:[1086,496],o:[1197,494],j:[1100,610]}
      const box=await page.frameLocator('iframe').locator('canvas').boundingBox()
      const tap=(x,y)=>page.touchscreen.tap(
        box.x+box.width*(width<height?1-y/720:x/1280),
        box.y+box.height*(width<height?x/1280:y/720))
      const key=k=>touch?tap(...pad[k]):page.keyboard.press(k)
      const move=()=>frame.evaluate(()=>test.s.move?.type)
      const position=()=>frame.evaluate(()=>test.position())
      console.log(level.id,width,height)
      await key('h');await advance(1)
      assert(await frame.evaluate(()=>test.deck.book))
      await frame.evaluate(()=>window.dispatchEvent(new Event('blur')))
      if(touch){await tap(335,345);await tap(1080,630)}
      else{await page.keyboard.press('2');await key('h')}
      await advance(1)
      assert(await frame.evaluate(()=>!test.deck.book&&test.deck.selectedCards.has('longJ')))
      for(const damage of [11,12,22]){
        await position()
        await key('j')
        assert.deepEqual(await frame.evaluate(()=>[test.s.move?.attack.damage,test.s.move?.reach]),[damage,169])
        await advance(36)
      }
      await advance(20)
      await position()
      await key('u')
      assert.equal(await move(),'thrust')
      await advance(85)
      assert.deepEqual(await frame.evaluate(()=>[test.player.hp,test.player.energy,test.target.hp]),[83,40,1922])
      if(!touch){
        await page.keyboard.down('i');await advance(130);await page.keyboard.up('i')
        assert.equal(await frame.evaluate(()=>test.s.move.reach),248)
      }else await key('i')
      assert.equal(await move(),'draw')
      await advance(60)
      await position()
      await key('o')
      assert.equal(await move(),'flash')
      await advance(61)
      assert(await frame.evaluate(()=>test.s.chargedSword&&test.s.steps===1))
      await position()
      await frame.evaluate(()=>test.hurt())
      await advance(1)
      await key('f')
      assert.equal(await move(),'lasso')
      await advance(80)
      assert(await frame.evaluate(()=>test.player.cd.lasso>4&&!test.s.anger))
      await key('k')
      assert.equal(await move(),undefined)
      await position()
      const before=await frame.evaluate(()=>{test.player.energy=100;return test.target.hp})
      await key('k')
      assert.equal(await move(),'dragon')
      await advance(86)
      const delta=await frame.evaluate(()=>{
        const {target,s,player}=test
        return [kit.ultimate.name,player.energy,s.sword.boost,target.hp,target.state==='dizzy'?target.left:target.stun]
      })
      assert.deepEqual(delta.slice(0,4),['侬撒宁啊！',0,5,before-151])
      assert(delta[4]>1.47&&delta[4]<=1.5)
      await advance(45)
      assert.deepEqual(await frame.evaluate(()=>{
        const hp=test.player.hp
        test.hurt()
        return [hp-test.player.hp,test.s.anger]
      }),[7,null])
      if(!touch){
        const result=await frame.evaluate(()=>{
          const city=window.arenaQA?.()
          if(city)city.startBoss()
          else if(typeof startRabbit==='function')startRabbit()
          else startBoss()
          const b=city?arenaQA().foes[0]:boss
          const s=city?test.s:blade
          test.body.x=b.x-120
          test.body.dir=1
          test.body.stun=0
          s.sword.boost=0
          test.player.energy=100
          if(!city){
            s.press('jab')
            for(let i=0;i<40;i++)s.tick(1/120)
            if(b.hp!==b.max)throw Error('intro immunity')
            b.phase='stalk'
          }
          const before=b.hp
          s.press('field')
          for(let i=0;i<86;i++)s.tick(1/120)
          test.draw()
          const result=[before-b.hp,b.stun]
          for(let i=0;i<40;i++)s.tick(1/120)
          b.hp=1
          s.press('jab')
          s.tick(1/120)
          s.tick(1/120)
          // The rooster now starts its second bar underground. Wait out the burrow.
          if(!city&&typeof startBoss==='function'){
            started=true
            for(let i=0;i<900&&!b.rage;i++)step(1/120)
          }
          test.draw()
          return [...result,b.bar??(b.rage?2:1),b.hp,b.stun??0]
        })
        const expected={'upside-down-street':[116,440],'carrot-rescue':[123,610],'next-stop':[145,1420]}
        const [hit,hp]=expected[level.id]
        assert.deepEqual(result,[hit,1.5,2,hp,0])
      }
      assert.deepEqual(errors,[])
      await page.close()
    }
    writeFileSync(file,launcher([deviceScene(level,false)],true,true))
    for(const [name,passive,heavy,heal] of [['冷面俊男','回牙',10,0],['翘不惹','花愈',10,4],['萧承煦','蓄压',15,0]]){
      const page=await browser.newPage()
      await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
      await page.goto(pathToFileURL(file).href)
      await page.getByText(name,{exact:true}).click()
      await page.frameLocator('iframe').locator('canvas').waitFor({timeout:6000})
      const frame=page.frames()[1]
      if(level===heat)await frame.waitForFunction(()=>window.arenaQA?.().ready,null,{polling:30,timeout:6000})
      else await frame.evaluate(()=>Promise.all(assets))
      await page.locator('.loading').waitFor({state:'detached',timeout:8000})
      await frame.waitForFunction(()=>{try{return playable}catch{return true}},null,{polling:30,timeout:6000})
      if(level!==heat){
        // Capture the real HUD draw calls with the reported Lv.7 / 90-of-150
        // state. The horizontal max-width boxes must not overlap and HP must
        // render separately inside the green health bar.
        const layout=await frame.evaluate(()=>window.hudQA())
        const [nameBox,levelBox,hpBox]=layout
        assert.equal(layout.length,3)
        assert.deepEqual(layout.map(b=>b.value),[name,'Lv.7','90 / 150'])
        assert.equal(nameBox.align,'left')
        assert.equal(levelBox.align,'right')
        assert(nameBox.x+nameBox.limit<levelBox.x-levelBox.limit)
        assert.equal(nameBox.y,levelBox.y)
        assert.equal(hpBox.align,'center')
        assert(hpBox.y>=39&&hpBox.y<=61&&hpBox.y>nameBox.y)
      }
      const stats=await frame.evaluate(()=>{
        const city=window.arenaQA?.()
        const s=city?.skills,p=city?.p||hero
        p.energy=100
        const use=city?s.press:press
        use('field')
        use('punch')
        const damage=city?s.move.attack.damage:p.act.damage
        const dummy={hp:400}
        Combat.hit(p,{damage,hit:new Set()},dummy,false)
        p.hp=40
        Combat.reward(p,1)
        if(city)city.render()
        else frame()
        return [kit.trait,city?s.field:field,damage,p.energy,p.hp-40]
      })
      assert.deepEqual(stats,[passive,level===heat&&passive==='回牙'?4:6,level===heat?28:29,heavy,heal])
      await page.close()
    }
  }
  // A new level must obtain the current kit instead of bringing back local damage tables.
  const paths=['platform/template',...levels.map(l=>'levels/'+l.id)]
  for(const path of paths){
    const source=readFileSync(path+'/game.js','utf8')
    assert.match(source,/level\.skills\.(realtime|turns)\(|\/\* side-scroller \*\//,path)
    assert.doesNotMatch(source,/swordGain|function (swordAction|beginDragon|beginLasso|swordDamage)|回旋重斩|持剑闪避|上海色霸气/)
  }
  assert.doesNotMatch(offline,/swordGain|回旋重斩|持剑闪避|上海色霸气/)
  console.log('Cross-level actions, touch, boss transitions and original fighter values OK')
}finally{await browser.close()}
