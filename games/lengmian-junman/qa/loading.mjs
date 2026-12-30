import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readdirSync,readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {pack,launcher} from '../platform/levels.mjs'
import {offlineFile,screenshotDir,webDir} from '../platform/output.mjs'

mkdirSync(screenshotDir,{recursive:true})
const slow=page=>page.addInitScript(()=>{
  function installLoadGate(){
  // srcdoc can initialize twice in one window; keep the original gate closures.
  if(window.__qaLoad)return
  const audio={started:0,resolved:0,released:false,waiters:[]}
  const images={started:0,resolved:0,released:false,waiters:[],targets:[],reject:null}
  window.__qaLoad={audio,images,go:0,messages:[]}
  window.__qaReleaseImages=()=>{
    images.released=true
    for(const done of images.waiters.splice(0))done()
  }
  window.__qaReleaseAudio=()=>{
    audio.released=true
    for(const done of audio.waiters.splice(0))done()
  }
  addEventListener('message',event=>{
    if(event.data?.type==='go')window.__qaLoad.go++
    if(window===top&&event.source===document.querySelector('iframe')?.contentWindow&&
      ['ready','error'].includes(event.data?.type))window.__qaLoad.messages.push(event.data.type)
  })
  const decode=Image.prototype.decode
  Image.prototype.decode=function(){
    // Real decoding is still required, but a fixed delay is not an observation gate:
    // the image-only stage could finish before Playwright reaches the loading assertion.
    images.started++
    images.targets.push(this)
    const pending=decode.call(this)
    const gate=new Promise(resolve=>images.released?resolve():images.waiters.push(resolve))
    return Promise.all([pending,gate]).then(([value])=>{
      if(images.reject===this)throw new DOMException('QA image decode failure','EncodingError')
      images.resolved++
      return value
    })
  }
  const Audio=window.AudioContext||window.webkitAudioContext
  if(Audio){
    const decodeAudio=Audio.prototype.decodeAudioData
    Audio.prototype.decodeAudioData=function(...args){
      audio.started++
      const pending=decodeAudio.apply(this,args)
      return new Promise((resolve,reject)=>{
        const wait=()=>pending.then(value=>{
          audio.resolved++
          resolve(value)
        },reject)
        if(audio.released)wait()
        else audio.waiters.push(wait)
      })
    }
  }
  }
  installLoadGate()
  if(window===top){
    // Install inside srcdoc's first script as well: frame init hooks can arrive
    // after inline scene code on a busy browser. Both paths share one gate.
    const descriptor=Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype,'srcdoc')
    Object.defineProperty(HTMLIFrameElement.prototype,'srcdoc',{
      ...descriptor,
      set(html){
        const setup='('+installLoadGate.toString()+')();'
        descriptor.set.call(this,html.replace(/<script(?:\s[^>]*)?>/i,tag=>tag+setup))
      }
    })
  }
})
const gameUrl=name=>{
  const file=screenshotDir+'/'+name+'.html'
  writeFileSync(file,launcher([pack(name)],true,true))
  return pathToFileURL(file).href
}
const state=frame=>frame.evaluate(()=>{
  if(window.qaSnapshot)return window.qaSnapshot()
  return {
    x:hero.x,hp:hero.hp,energy:hero.energy,started,mode,
    cd:{...hero.cd}
  }
})
const isPlayable=frame=>frame.evaluate(()=>{try{return playable}catch{return false}})
async function spam(page){
  const until=Date.now()+180
  const box=await page.locator('iframe').boundingBox()
  const keys=['KeyD','KeyJ','KeyU','KeyK','Escape','Space','Enter','ArrowRight']
  let index=0
  while(Date.now()<until){
    await page.keyboard.press(keys[index++%keys.length])
    await page.mouse.click(box.x+box.width*.5,box.y+box.height*.35)
  }
}
async function waitPlayable(page,frame){
  await page.locator('.loading').waitFor({state:'detached',timeout:8000})
  await frame.waitForFunction(()=>{try{return playable}catch{return false}},null,{polling:30,timeout:6000})
}
const browser=await chromium.launch({channel:'chrome'})
try{
  const heat=pack('next-stop')
  heat.bundle=heat.bundle.replace('// 热量城 · 夜市码头',
    "window.qaSnapshot=()=>({x:me.x,hp:level.player.hp,energy:level.player.energy,started,mode:paused?'pause':ended?'over':'play',cd:{...level.player.cd}});")
  const heatFile=screenshotDir+'/loading-next-stop.html'
  writeFileSync(heatFile,launcher([heat],true,true))
  const cases=[
    {name:'upside-down-street',url:pathToFileURL(offlineFile).href+'?practice=1',ready:()=>typeof hero!=='undefined'&&typeof stage!=='undefined',audio:true},
    {name:'carrot-rescue',url:gameUrl('carrot-rescue'),ready:()=>typeof startCarrot==='function',select:true,audio:true},
    {name:'next-stop',url:pathToFileURL(heatFile).href,ready:()=>typeof window.qaSnapshot==='function',select:true}
  ]
  for(const item of cases){
    console.log('loading gate',item.name)
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await slow(page)
    await page.goto(item.url)
    if(item.name==='next-stop'){
      // Hold the actual post-fade callback so we can deliver input in the real
      // unsealed-but-not-yet-go interval, without racing a fixed 260ms window.
      await page.evaluate(()=>{
        const schedule=window.setTimeout
        window.setTimeout=function(fn,delay,...args){
          if(delay===260&&document.querySelector('.loading.done'))
            return schedule(()=>{window.__qaReleaseReveal=()=>fn(...args)},delay)
          return schedule(fn,delay,...args)
        }
      })
    }
    if(item.select)await page.getByText('麦给',{exact:true}).click({timeout:5000})
    await page.waitForSelector('iframe')
    const frame=page.frames()[1]
    await frame.waitForFunction(item.ready,null,{polling:20,timeout:6000})
    await frame.waitForFunction(()=>window.__qaLoad.images.started>0,null,{polling:20,timeout:6000})
    await page.locator('.loading').waitFor()
    assert.equal(await frame.evaluate(()=>window.__qaLoad.images.resolved),0,item.name+' images wait for explicit test release')
    assert.equal(await page.evaluate(()=>document.querySelector('iframe').inert),true,item.name+' sandbox is inert')
    assert.equal(await page.evaluate(()=>document.activeElement?.className),'loading',item.name+' owns focus')
    assert.equal(await isPlayable(frame),false,item.name+' is locked while decoding')
    const beforeImage=await state(frame)
    await spam(page)
    assert.deepEqual(await state(frame),beforeImage,item.name+' ignores input while decoding')
    await frame.evaluate(()=>window.__qaReleaseImages())
    if(item.audio){
      await frame.waitForFunction(()=>window.__qaLoad.audio.started>0,null,{polling:20,timeout:6000})
      const beforeAudio=await state(frame)
      assert.equal(await isPlayable(frame),false,item.name+' waits for audio prewarm')
      await spam(page)
      assert.deepEqual(await state(frame),beforeAudio,item.name+' ignores input while audio prewarms')
      await frame.evaluate(()=>window.__qaReleaseAudio?.())
      await frame.waitForFunction(()=>window.__qaLoad.audio.resolved>0,null,{polling:20,timeout:6000})
      assert.equal(await isPlayable(frame),false,item.name+' waits for the final load gate')
    }
    if(item.name==='next-stop'){
      await page.waitForFunction(()=>typeof window.__qaReleaseReveal==='function',null,{polling:20,timeout:6000})
      assert.equal(await page.evaluate(()=>document.querySelector('iframe').inert),false,'fade has unsealed the iframe')
      assert.equal(await frame.evaluate(()=>window.__qaLoad.go),0,'the actual host go is still held')
      assert.equal(await isPlayable(frame),false,'an unsealed iframe is not yet playable')
      const beforeReveal=await state(frame)
      await frame.evaluate(()=>{
        window.__qaRaw={keys:0,pointers:0}
        addEventListener('keydown',()=>window.__qaRaw.keys++)
        addEventListener('pointerdown',()=>window.__qaRaw.pointers++)
      })
      const box=await frame.locator('canvas').boundingBox()
      await page.mouse.click(box.x+box.width*1190/1280,box.y+box.height*628/720)
      await page.keyboard.press('KeyJ')
      await page.keyboard.press('KeyD')
      const raw=await frame.evaluate(()=>window.__qaRaw)
      assert(raw.keys>=2&&raw.pointers>=1,'real input reached the unsealed child: '+JSON.stringify(raw))
      assert.deepEqual(await state(frame),beforeReveal,'real input before go cannot start or alter the game')
      await page.evaluate(()=>window.__qaReleaseReveal())
      console.log('Third-stage unsealed fade still rejects real pointer and keyboard input')
    }
    await waitPlayable(page,frame)
    assert.equal(await frame.evaluate(()=>window.__qaLoad.go),1,item.name+' starts exactly once')
    assert.equal(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME',item.name+' takes focus after reveal')
    await page.keyboard.press('Escape')
    await frame.waitForFunction(()=>{try{return window.qaSnapshot?window.qaSnapshot().mode==='pause':mode==='pause'}catch{return false}},null,{polling:30,timeout:3000})
    assert.deepEqual(errors,[],item.name+' has no page errors')
    await page.close()
  }

  {
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await slow(page)
    await page.goto(pathToFileURL(offlineFile).href)
    await page.evaluate(()=>{
      const run=Adventure.begin('maigei','upside-down-street')
      run.xp=30
      run.skillBase=1
      run.skillLevels={jab:0,punch:0,kick:0,step:0,ultimate:0}
      run.skillPending={level:2,offer:['jab','punch','kick']}
      run.hex={...run.hex,active:[],kept:[],
        pending:{stage:'upside-down-street',offer:['gongji','tipo','zhuanzhu']},luck:0,dice:0,stacks:{}}
      localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify({...run,revision:'loading-pending'}))
    })
    await page.reload()
    await page.locator('.loading').waitFor({timeout:8000})
    const frame=page.frames()[1]
    await frame.waitForFunction(()=>typeof hero!=='undefined'&&typeof stage!=='undefined',null,{polling:20,timeout:6000})
    assert.equal(await page.locator('.hex-layer').count(),0,'pending rewards wait for the loading gate')
    const pendingBefore=await page.evaluate(()=>localStorage.getItem('junman.v1:'+location.pathname))
    await frame.evaluate(()=>window.__qaReleaseImages())
    await frame.waitForFunction(()=>window.__qaLoad.audio.started>0,null,{polling:20,timeout:6000})
    assert.equal(await isPlayable(frame),false,'pending rewards keep the sandbox locked while loading')
    await spam(page)
    assert.equal(await page.evaluate(()=>localStorage.getItem('junman.v1:'+location.pathname)),pendingBefore,
      'loading accepts no reward or game input')
    await frame.evaluate(()=>window.__qaReleaseAudio?.())
    await waitPlayable(page,frame)
    await page.waitForSelector('.hex-layer')
    assert.equal(await page.locator('.hex-layer').count(),1,'pending rewards mount only after reveal')
    assert.equal(await page.evaluate(()=>document.querySelector('iframe').inert),true,'pending reward keeps the sandbox sealed')
    assert.equal(await page.locator('.hex-layer').getAttribute('class'),'hex-layer')
    assert.equal(await page.locator('.skill-layer').count(),0,'旧档的技能候选在读档时自动补学，不再弹层')
    const settled=await page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
    assert.equal(settled.skillPending,null)
    assert.equal(Object.values(settled.skillLevels).reduce((sum,n)=>sum+n,0),1)
    assert.notEqual(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME','reward owns focus after reveal')
    assert.deepEqual(errors,[])
    await page.close()
  }

  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await slow(page)
  await page.goto(gameUrl('carrot-rescue'))
  await page.getByText('麦给',{exact:true}).click()
  await page.waitForSelector('iframe')
  let frame=page.frames()[1]
  await frame.waitForFunction(()=>typeof startCarrot==='function',null,{polling:20,timeout:6000})
  await frame.waitForFunction(()=>window.__qaLoad.images.started>0,null,{polling:20,timeout:6000})
  await page.getByText('取消加载',{exact:true}).click()
  await page.locator('iframe').waitFor({state:'detached'})
  assert.equal(await page.evaluate(()=>document.activeElement?.tagName==='IFRAME'),false)
  await page.waitForTimeout(1100)
  assert.equal(await page.locator('iframe').count(),0,'cancelled iframe never returns')
  assert.equal(await page.evaluate(()=>document.activeElement?.tagName==='IFRAME'),false,'cancelled iframe cannot refocus')
  await page.getByText('麦给',{exact:true}).click()
  await page.waitForSelector('iframe')
  frame=page.frames()[1]
  await frame.waitForFunction(()=>typeof startCarrot==='function',null,{polling:20,timeout:6000})
  await frame.evaluate(()=>window.__qaReleaseImages())
  await frame.waitForFunction(()=>window.__qaLoad.audio.started>0,null,{polling:20,timeout:6000})
  await frame.evaluate(()=>window.__qaReleaseAudio?.())
  await waitPlayable(page,frame)
  assert.equal(await page.locator('iframe').count(),1)
  assert.equal(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME')
  await page.keyboard.press('Escape')
  await frame.waitForFunction(()=>mode==='pause',null,{polling:30,timeout:3000})
  assert.deepEqual(errors,[])
  console.log('Loading input gate, cancel cleanup and fresh session OK')
  await page.close()

  // ---- 竖屏手机：每关结束后的加载页跟随横屏画布旋转 90° ----
  {
    const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
    const phone=await mobile.newPage()
    const phoneErrors=[]
    phone.on('pageerror',error=>phoneErrors.push(error.message))
    await slow(phone)
    await phone.goto(pathToFileURL(offlineFile).href+'?practice=1')
    await phone.waitForSelector('iframe')
    await phone.locator('.loading').waitFor({timeout:8000})
    const portrait=await phone.evaluate(()=>{
      const layer=document.querySelector('.loading')
      const matrix=new DOMMatrixReadOnly(getComputedStyle(layer).transform)
      const box=layer.getBoundingClientRect()
      const section=layer.querySelector('section')
      return {a:matrix.a,b:matrix.b,c:matrix.c,d:matrix.d,
        box:{x:box.x,y:box.y,width:box.width,height:box.height},
        section:{width:section.offsetWidth,height:section.offsetHeight}}
    })
    assert(Math.abs(portrait.a)<1e-5&&Math.abs(portrait.b-1)<1e-5&&Math.abs(portrait.c+1)<1e-5&&Math.abs(portrait.d)<1e-5,
      '竖屏加载页应旋转 90°，与横屏画布同向: '+JSON.stringify(portrait))
    assert(portrait.box.x>=-1&&portrait.box.y>=-1&&
      portrait.box.x+portrait.box.width<=391&&portrait.box.y+portrait.box.height<=845,
      '旋转后的加载页要铺满竖屏: '+JSON.stringify(portrait))
    assert(portrait.section.width>300&&portrait.section.width<=540,
      '旋转后的加载卡片按横屏宽度排版: '+JSON.stringify(portrait))
    const phoneFrame=phone.frames()[1]
    await phoneFrame.evaluate(()=>{window.__qaReleaseImages();window.__qaReleaseAudio()})
    await phone.locator('.loading').waitFor({state:'detached',timeout:8000})
    assert.deepEqual(phoneErrors,[])
    await mobile.close()
  }
  // Use the actual online build and a second-stage settlement checkpoint, so that
  // loading/retry exercises the same host path and save as a player entering stage 3.
  const files=new Set(readdirSync(webDir))
  const server=createServer((req,res)=>{
    const name=req.url.split('?')[0].split('/').pop()
    if(!files.has(name))return res.writeHead(404).end()
    res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.webp')?'image/webp':'text/html')
    res.end(readFileSync(webDir+'/'+name))
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const url='http://127.0.0.1:'+server.address().port+'/toy/sub/index.html'
    for(const [heroId,fault,mobile] of [
      ['lengmian-junman','decode',false],['maigei','paint',true]
    ]){
      const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:720},
        hasTouch:mobile,isMobile:mobile})
      const game=await context.newPage()
      const errors=[]
      game.on('pageerror',error=>errors.push(error.message))
      await slow(game)
      await game.goto(url)
      await game.evaluate(id=>{
        const run=Adventure.begin(id,'carrot-rescue')
        Object.assign(run,{completed:['upside-down-street'],xp:200,hp:75,pending:true,
          revivesLeft:4,boons:['power'],skillLevels:{jab:1,punch:1,kick:1,step:1,ultimate:1}})
        run.hex={...run.hex,active:['gongji'],kept:['tipo'],dice:4}
        localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(run))
      },heroId)
      await game.reload()
      const save=()=>game.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
      const pattern='**/level-next-stop.*.js'
      let requests=0
      // Fail both fetch and script fallback in the cold desktop case.
      if(!mobile)await game.route(pattern,route=>{requests++;return route.abort()})
      await game.locator('.hex-reward button').first().click()
      await game.waitForFunction(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)).stage==='next-stop')
      const checkpoint=await save()
      assert.equal(checkpoint.xp,200)
      assert.equal(checkpoint.hp,100)
      assert.equal(checkpoint.revivesLeft,4)
      assert.deepEqual(checkpoint.completed,['upside-down-street','carrot-rescue'])
      assert.deepEqual(checkpoint.hex.kept,['tipo','gongji'])
      assert.deepEqual(checkpoint.hex.active,[])
      assert.equal(checkpoint.hex.dice,4)
      assert.deepEqual(checkpoint.skillLevels,{jab:1,punch:1,kick:1,step:1,ultimate:1})
      if(!mobile){
        await game.getByText('关卡加载失败',{exact:true}).waitFor()
        assert.equal(requests,2,'both network loader and fallback must be exercised')
        assert.equal(await game.locator('iframe').count(),0)
        assert.equal(await game.locator('.loading').count(),0)
        assert.deepEqual(await save(),checkpoint)
        await game.unroute(pattern)
        await game.getByRole('button',{name:'重试本关'}).click()
      }
      async function getHeat(){
        try{
          // Navigation may attach a blank iframe before its large inline bundle is parsed.
          // Check canvas construction separately from the decode gate; both must succeed.
          await game.frameLocator('iframe').locator('canvas').waitFor({timeout:10000})
          const frame=game.frames()[1]
          await frame.waitForFunction(()=>window.__qaLoad?.images.started>0,null,{polling:20,timeout:6000})
          await game.locator('.loading').waitFor()
          return frame
        }catch(error){
          const host=await game.evaluate(()=>({
            text:document.querySelector('main')?.innerText,loader:document.querySelector('.loading')?.innerText,
            events:window.__qaLoad.messages,frames:document.querySelectorAll('iframe').length
          }))
          console.error('Third-stage load diagnostic',heroId,host,errors)
          throw error
        }
      }
      let heat=await getHeat()
      assert.equal(await isPlayable(heat),false)
      const initial=await heat.evaluate(()=>({
        hp:level.player.hp,energy:level.player.energy,playable:window.playable,revives:run.revivesLeft,kills:level.kills
      }))
      // Even an early host go cannot start the loop on an unfinished scene.
      await game.evaluate(()=>document.querySelector('iframe').contentWindow.postMessage({type:'go'},'*'))
      await heat.waitForFunction(()=>window.__qaLoad.go===1,null,{polling:20,timeout:6000})
      assert.equal(await isPlayable(heat),false,'early go cannot start third stage before scene ready')
      assert.deepEqual(await heat.evaluate(()=>({
        hp:level.player.hp,energy:level.player.energy,playable:window.playable,revives:run.revivesLeft,kills:level.kills
      })),initial)
      await heat.evaluate(kind=>{
        if(kind==='decode')window.__qaLoad.images.reject=window.__qaLoad.images.targets[0]
        else{
          const draw=CanvasRenderingContext2D.prototype.drawImage
          CanvasRenderingContext2D.prototype.drawImage=function(...args){
            CanvasRenderingContext2D.prototype.drawImage=draw
            throw Error('QA first frame paint failure')
          }
        }
        window.__qaReleaseImages()
      },fault)
      await game.getByText('关卡运行出错',{exact:true}).waitFor()
      assert.equal(await game.locator('.loading').count(),0)
      assert.equal(await game.locator('iframe').count(),0)
      assert.deepEqual(await game.evaluate(()=>window.__qaLoad.messages),['error'],
        'a scene that never finished must not report ready')
      assert.deepEqual(await save(),checkpoint,'a technical failure cannot lose the checkpoint')
      assert.equal(errors.length,1)
      assert.match(errors[0],fault==='decode'?/QA image decode failure/:/QA first frame paint failure/)
      await game.evaluate(()=>window.__qaLoad.messages.length=0)
      await game.getByRole('button',{name:'重试本关'}).click()
      heat=await getHeat()
      const retry=await heat.evaluate(()=>({
        hp:level.player.hp,energy:level.player.energy,playable:window.playable,revives:run.revivesLeft,kills:level.kills
      }))
      assert.deepEqual(retry,initial)
      assert.equal(await game.evaluate(()=>document.querySelector('iframe').inert),true)
      await heat.evaluate(()=>window.__qaReleaseImages())
      await waitPlayable(game,heat)
      const loaded=await heat.evaluate(()=>({
        loaded:window.__qaLoad.images.resolved,total:window.__qaLoad.images.started,go:window.__qaLoad.go,
        hp:level.player.hp,xp:run.xp,revives:run.revivesLeft,kept:run.hex.kept,dice:run.hex.dice,skillLevels:run.skillLevels
      }))
      assert.equal(loaded.loaded,heroId==='maigei'?11:9) // Cold Junman now decodes one dedicated action atlas.
      assert.equal(loaded.loaded,loaded.total)
      assert.equal(loaded.go,1)
      for(const key of ['hp','xp','revives','kept','dice','skillLevels']){
        const expected={hp:100,xp:200,revives:4,kept:['tipo','gongji'],dice:4,
          skillLevels:{jab:1,punch:1,kick:1,step:1,ultimate:1}}
        assert.deepEqual(loaded[key],expected[key])
      }
      assert.deepEqual(await game.evaluate(()=>window.__qaLoad.messages),['ready'])
      assert.deepEqual(await save(),checkpoint)
      // Observe a real rendered pause/resume response, not synthetic calls to the controller.
      await heat.evaluate(()=>{
        const fill=CanvasRenderingContext2D.prototype.fillText
        window.__qaPausePaint=0
        CanvasRenderingContext2D.prototype.fillText=function(text,...args){
          if(String(text).includes('继续战斗'))window.__qaPausePaint++
          return fill.call(this,text,...args)
        }
      })
      async function pauseInput(resume=false){
        if(!mobile)return game.keyboard.press('Escape')
        const point=await heat.evaluate(resume=>{
          const r=document.querySelector('canvas').getBoundingClientRect()
          const [x,y]=resume?[790,514]:[1220,55]
          return [r.left+(1-y/720)*r.width,r.top+x/1280*r.height]
        },resume)
        await game.touchscreen.tap(...point)
      }
      await pauseInput()
      await heat.waitForFunction(()=>window.__qaPausePaint>0,null,{polling:30,timeout:3000})
      await pauseInput(true)
      await game.waitForTimeout(120)
      const paintings=await heat.evaluate(()=>window.__qaPausePaint)
      await game.waitForTimeout(120)
      assert.equal(await heat.evaluate(()=>window.__qaPausePaint),paintings,'pause menu stops painting after real resume input')
      assert.equal(errors.length,1,'recovered gameplay has no additional errors')
      await context.close()
      console.log('Third-stage loading recovery',heroId,fault,mobile?'portrait touch':'desktop keyboard')
    }
  }finally{
    await new Promise(resolve=>server.close(resolve))
  }
}finally{
  await browser.close()
}
